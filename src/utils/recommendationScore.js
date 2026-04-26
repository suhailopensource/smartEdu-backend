/**
 * Adaptive course-recommendation scorer.
 *
 * Signals (weights sum to 1.0):
 *   - Profile domain          (W_PROFILE)     declared profile.domain
 *   - History from courses    (W_HISTORY)     status-weighted enrollments + recency decay;
 *                                               full weight only when completed/verified share the signal
 *   - Events attended         (W_EVENTS)      domain-inferred from event title/desc/type
 *   - Level / progression fit (W_LEVEL)       compared to user's max level in domain
 *   - Prerequisite alignment  (W_PREREQ)      candidate's prereqs the user has completed
 *   - Cohort fit              (W_COHORT)      same branch+year peers who completed it
 *   - Cohort popularity       (W_POPULARITY)  global completions/assignments
 *
 * All sub-scores are clamped to [0,1] then weighted; the final score is
 * `Math.round(raw * 1000) / 10` (one decimal). Reasons are emitted as a
 * structured list `{ kind, label, detail, weight, contribution }` so the UI can
 * render iconography + sort + filter.
 */

import { buildUserEventSignal } from './eventDomainHints.js';

const COMPLETED_STATUSES = ['completed', 'verified'];
const LEVEL_NUM = { beginner: 0, intermediate: 1, advanced: 2 };
const LEVEL_FOR_YEAR = { 1: 'beginner', 2: 'beginner', 3: 'intermediate', 4: 'advanced' };

// Tunable weights — must sum to 1. Enrollment/completion interest (history)
// ~25%; declared profile.domain gets the remainder of what history used to take
// so domain match is a bit stronger vs pure behaviour.
const W_PROFILE = 0.14;
const W_HISTORY = 0.25;
const W_EVENTS = 0.16;
const W_LEVEL = 0.18;
const W_PREREQ = 0.10;
const W_COHORT = 0.10;
const W_POPULARITY = 0.07;

// Recency half-life for enrollment weight (days).
const RECENCY_HALF_LIFE_DAYS = 90;

// History (W_HISTORY) reaches full strength only when some of the signal in that
// domain comes from completed/verified enrollments. Pure enrolled/sent/requested
// activity scales down toward this floor (still visible, not full points).
const HISTORY_SOFT_FLOOR = 0.68;

function recencyMultiplier(date) {
    if (!date) return 0.6;
    const ageDays = Math.max(0, (Date.now() - new Date(date).getTime()) / (1000 * 60 * 60 * 24));
    return Math.pow(0.5, ageDays / RECENCY_HALF_LIFE_DAYS);
}

export function normalizeDomain(d) {
    return (d || 'General').trim().toLowerCase();
}

// Verified mastery >> completed >> enrolled >> requested. Gaps are
// non-linear so a single verified course outweighs several requests.
function statusWeight(status) {
    switch (status) {
        case 'verified': return 8;
        case 'completed': return 5;
        case 'enrolled': return 2.5;
        case 'sent': return 1.5;
        case 'requested': return 1;
        default: return 0;
    }
}

/**
 * Build per-domain interest signals + cohort + event evidence for a single
 * user. Returns a `signals` object that scoreCourseForUser uses.
 *
 * Backwards-compatible: if `events` and `usersForCohort` are omitted those
 * sub-scores fall back to neutral.
 *
 * @param {string|mongoose.Types.ObjectId} userId
 * @param {object} userProfile - { domain, branch, yearOfStudy }
 * @param {Array} allCourses    - lean courses with enrollments, domain, level, prerequisites
 * @param {Array} [allEvents]   - lean events with attendees
 * @param {Array} [allUsers]    - lean users (for cohort similarity)
 */
export function buildLearningSignals(userId, userProfile, allCourses, allEvents = [], allUsers = []) {
    const uid = userId.toString();
    const profile = typeof userProfile === 'string'
        ? { domain: userProfile, branch: null, yearOfStudy: null }
        : (userProfile || {});

    const domainInterest = {};
    /** Same weighting/recency as domainInterest but only completed + verified rows. */
    const domainInterestMastery = {};
    const domainMaxLevelCompleted = {};
    const completedCourseIds = new Set();
    const completedTitleByDomain = new Map();    // domain → most recent completed title
    const recentDomain = new Map();              // domain → most recent recievedAt

    for (const c of allCourses) {
        const en = (c.enrollments || []).find(e => e.user && e.user.toString() === uid);
        if (!en) continue;
        const d = normalizeDomain(c.domain);
        const w = statusWeight(en.status) * recencyMultiplier(en.recievedAt);
        domainInterest[d] = (domainInterest[d] || 0) + w;
        if (COMPLETED_STATUSES.includes(en.status)) {
            domainInterestMastery[d] = (domainInterestMastery[d] || 0) + w;
            const lvl = LEVEL_NUM[c.level] ?? 0;
            const prev = domainMaxLevelCompleted[d];
            domainMaxLevelCompleted[d] = prev === undefined ? lvl : Math.max(prev, lvl);
            completedCourseIds.add(String(c._id));
            const at = en.recievedAt ? new Date(en.recievedAt).getTime() : 0;
            const cur = recentDomain.get(d) || 0;
            if (at >= cur) {
                recentDomain.set(d, at);
                completedTitleByDomain.set(d, c.title);
            }
        }
    }

    // Event-derived domain signal + evidence (one event title per domain).
    const { totals: eventTotals, evidence: eventEvidence } =
        buildUserEventSignal(allEvents || [], uid);
    const eventDomainInterest = {};
    for (const [d, w] of Object.entries(eventTotals)) {
        eventDomainInterest[normalizeDomain(d)] = w;
    }
    const eventEvidenceByDomain = new Map();
    for (const ev of eventEvidence) {
        for (const d of ev.inferredDomains) {
            const key = normalizeDomain(d);
            if (!eventEvidenceByDomain.has(key)) eventEvidenceByDomain.set(key, ev);
        }
    }

    // Cohort = same branch + year of study.
    const cohortKey = `${normalizeDomain(profile.branch)}|${String(profile.yearOfStudy || '')}`;
    const cohortPeerIds = new Set();
    for (const u of allUsers || []) {
        if (String(u._id) === uid) continue;
        const k = `${normalizeDomain(u.branch)}|${String(u.yearOfStudy || '')}`;
        if (k === cohortKey) cohortPeerIds.add(String(u._id));
    }

    const cohortCompletionsByCourse = new Map();
    if (cohortPeerIds.size > 0) {
        for (const c of allCourses) {
            let count = 0;
            for (const en of c.enrollments || []) {
                if (!COMPLETED_STATUSES.includes(en.status)) continue;
                if (en.user && cohortPeerIds.has(en.user.toString())) count++;
            }
            if (count > 0) cohortCompletionsByCourse.set(String(c._id), count);
        }
    }

    return {
        profileDomain: profile.domain ? normalizeDomain(profile.domain) : '',
        branch: profile.branch || '',
        yearOfStudy: profile.yearOfStudy || null,
        yearLevel: LEVEL_FOR_YEAR[Number(profile.yearOfStudy)] || null,
        domainInterest,
        domainInterestMastery,
        domainMaxLevelCompleted,
        completedCourseIds,
        completedTitleByDomain,
        eventDomainInterest,
        eventEvidenceByDomain,
        cohortPeerCount: cohortPeerIds.size,
        cohortCompletionsByCourse,
    };
}

function clamp01(x) {
    if (x < 0) return 0;
    if (x > 1) return 1;
    return x;
}

/**
 * @param {object} course - lean course with domain, level, prerequisites
 * @param {object} signals - from buildLearningSignals
 * @param {object} pop - { completed, assigned, maxPop }
 */
export function scoreCourseForUser(course, signals, pop) {
    const d = normalizeDomain(course.domain);

    // 1) profile match
    const profileMatch = signals.profileDomain && d === signals.profileDomain ? 1 : 0;

    // 2) history-derived domain interest (relative to user's strongest domain).
    // Full W_HISTORY multiplier only when completed/verified contribute to this
    // domain; otherwise scale down (enrolled/sent/requested alone ≠ full points).
    const maxInterest = Math.max(1e-6, ...Object.values(signals.domainInterest));
    const interestRatio = clamp01((signals.domainInterest[d] || 0) / maxInterest);
    const wMastery = signals.domainInterestMastery[d] || 0;
    const wAllInDomain = signals.domainInterest[d] || 0;
    const masteryShare = wAllInDomain > 0 ? clamp01(wMastery / wAllInDomain) : 0;
    const historyStrength =
        HISTORY_SOFT_FLOOR + (1 - HISTORY_SOFT_FLOOR) * masteryShare;
    const interestRaw = interestRatio * historyStrength;

    // 3) event-derived domain interest (relative to user's strongest event-domain)
    const maxEventInterest = Math.max(1e-6, ...Object.values(signals.eventDomainInterest));
    const eventRaw = clamp01((signals.eventDomainInterest[d] || 0) / maxEventInterest);

    // 4) level fit
    const userMax = signals.domainMaxLevelCompleted[d];
    const candLvl = LEVEL_NUM[course.level] ?? 0;
    let levelFit = 0.55;
    let levelLabel = 'Balanced for your level in this area';
    if (userMax === undefined) {
        if (candLvl === 0) {
            levelFit = 1;
            levelLabel = 'Good entry — no completed courses in this domain yet';
        } else {
            levelFit = 0.62;
            levelLabel = 'Stretch — build foundations in this domain first';
        }
    } else if (candLvl <= userMax) {
        levelFit = 0.58;
        levelLabel = 'Familiar level — solid for review or depth';
    } else if (candLvl === userMax + 1) {
        levelFit = 1;
        levelLabel = `Natural next step after your completed ${course.domain || ''} work`.trim();
    } else {
        levelFit = 0.42;
        levelLabel = 'Ambitious jump — finish a level in between first';
    }
    // Year-of-study soft alignment — bumps level fit up slightly when course
    // level matches what their year would naturally take.
    if (signals.yearLevel && course.level === signals.yearLevel) {
        levelFit = clamp01(levelFit + 0.08);
    }

    // 5) prerequisite alignment
    const prereqIds = (course.prerequisites || []).map(String);
    const matchedPrereqs = prereqIds.filter(pid => signals.completedCourseIds.has(pid));
    let prereqFit = 0;
    let prereqLabel = 'No declared prerequisites';
    if (prereqIds.length > 0) {
        prereqFit = matchedPrereqs.length / prereqIds.length;
        prereqLabel = matchedPrereqs.length === prereqIds.length
            ? 'You have completed all listed prerequisites'
            : matchedPrereqs.length > 0
                ? `Completed ${matchedPrereqs.length} of ${prereqIds.length} prerequisites`
                : 'Prerequisites not yet completed';
    } else {
        // Courses without declared prereqs get a small neutral credit so they
        // aren't penalised vs prereq-rich courses.
        prereqFit = 0.4;
    }

    // 6) cohort fit — peer completions
    let cohortFit = 0;
    let cohortLabel = 'No cohort signal yet';
    if (signals.cohortPeerCount > 0) {
        const peerCount = signals.cohortCompletionsByCourse.get(String(course._id)) || 0;
        if (peerCount > 0) {
            cohortFit = clamp01((peerCount / signals.cohortPeerCount) * 3);
            cohortLabel = `${peerCount} peer${peerCount === 1 ? '' : 's'} in your branch+year completed this`;
        } else {
            cohortLabel = 'No peers in your branch+year have completed this';
        }
    }

    // 7) global popularity
    const rawPop = (pop.completed || 0) * 2 + (pop.assigned || 0) * 0.45;
    const maxPop = Math.max(pop.maxPop || 0, 1e-6);
    const popNorm = clamp01(rawPop / maxPop);

    const cProfile = W_PROFILE * profileMatch;
    const cHistory = W_HISTORY * interestRaw;
    const cEvents = W_EVENTS * eventRaw;
    const cLevel = W_LEVEL * levelFit;
    const cPrereq = W_PREREQ * prereqFit;
    const cCohort = W_COHORT * cohortFit;
    const cPop = W_POPULARITY * popNorm;

    const raw = cProfile + cHistory + cEvents + cLevel + cPrereq + cCohort + cPop;
    const score = Math.round(raw * 1000) / 10;

    // Build a sortable list of structured reasons. Each entry has a `kind`
    // (icon + colour token in the UI), a `weight`, and a numeric `contribution`
    // so the front-end can render a "Why this" explanation that updates with
    // the data instead of being hard-coded copy.
    const reasons = [];
    const push = (kind, label, detail, weight, contribution) =>
        reasons.push({ kind, label, detail, weight, contribution: Math.round(contribution * 1000) / 10 });

    if (profileMatch) {
        push('profile', 'Matches your declared domain', `Your profile lists ${course.domain}.`, Math.round(W_PROFILE * 100), cProfile);
    }
    if (interestRaw >= 0.35) {
        const recentTitle = signals.completedTitleByDomain.get(d);
        const detail = recentTitle
            ? `You've engaged with this domain (most recent: ${recentTitle}).`
            : 'You have ongoing or completed work in this domain.';
        push('history', 'Aligned with your recent activity', detail, Math.round(W_HISTORY * 100), cHistory);
    }
    if (eventRaw >= 0.2) {
        const ev = signals.eventEvidenceByDomain.get(d);
        const detail = ev
            ? `Signal from "${ev.title}" (${ev.status}).`
            : 'You attended events related to this domain.';
        push('events', 'Reinforced by events you attended', detail, Math.round(W_EVENTS * 100), cEvents);
    }
    if (levelFit >= 0.9) {
        push('level', 'Right next step for your level', levelLabel, Math.round(W_LEVEL * 100), cLevel);
    } else if (levelFit < 0.5) {
        push('level', 'Level is a stretch', levelLabel, Math.round(W_LEVEL * 100), cLevel);
    }
    if (prereqIds.length > 0 && matchedPrereqs.length > 0) {
        push('prereq', 'Prerequisites cleared', prereqLabel, Math.round(W_PREREQ * 100), cPrereq);
    } else if (prereqIds.length > 0 && matchedPrereqs.length === 0) {
        push('prereq', 'Prereqs not yet completed', prereqLabel, Math.round(W_PREREQ * 100), cPrereq);
    }
    if (cohortFit > 0) {
        push('cohort', 'Popular with peers like you', cohortLabel, Math.round(W_COHORT * 100), cCohort);
    }
    if (popNorm >= 0.5) {
        push('popularity', 'Strong cohort interest', 'Compared to other courses in this list.', Math.round(W_POPULARITY * 100), cPop);
    }

    // Order by contribution desc so the UI shows the top-contributing reason first.
    reasons.sort((a, b) => b.contribution - a.contribution);

    const summary = reasons.length > 0
        ? `Recommended because: ${reasons.slice(0, 3).map(r => r.label.toLowerCase()).join('; ')}.`
        : 'Ranked from your profile, activity, level fit, and course activity.';

    return {
        score,
        breakdown: {
            profileDomain: {
                weight: Math.round(W_PROFILE * 100),
                contribution: Math.round(cProfile * 1000) / 10,
                label: 'Declared domain (profile)',
                detail: profileMatch ? 'Course domain matches your profile.' : 'Different from your profile domain.',
            },
            interestFromActivity: {
                weight: Math.round(W_HISTORY * 100),
                contribution: Math.round(cHistory * 1000) / 10,
                label: 'Interest from enrollments & completions',
                detail: (() => {
                    if (interestRaw <= 0) return 'No prior enrollments in this domain yet.';
                    if (masteryShare >= 0.999) {
                        return interestRatio >= 0.99
                            ? 'Strong, recent history in this domain (includes completed or verified work).'
                            : 'Completed or verified work anchors interest in this domain.';
                    }
                    if (masteryShare > 0) {
                        return 'Mix of completed/verified and lighter enrollments — history credit is partial until you finish more in this domain.';
                    }
                    return 'Activity is mostly enrolled or in progress — full history credit applies once you complete or verify courses here.';
                })(),
            },
            eventEngagement: {
                weight: Math.round(W_EVENTS * 100),
                contribution: Math.round(cEvents * 1000) / 10,
                label: 'Events you have attended',
                detail:
                    eventRaw >= 0.99
                        ? 'Strong event signal for this domain.'
                        : eventRaw > 0
                            ? 'Events you attended overlap this domain.'
                            : 'No events in this domain yet.',
            },
            levelFit: {
                weight: Math.round(W_LEVEL * 100),
                contribution: Math.round(cLevel * 1000) / 10,
                label: 'Level vs your completed work',
                detail: levelLabel,
            },
            prereq: {
                weight: Math.round(W_PREREQ * 100),
                contribution: Math.round(cPrereq * 1000) / 10,
                label: 'Prerequisite alignment',
                detail: prereqLabel,
            },
            cohortFit: {
                weight: Math.round(W_COHORT * 100),
                contribution: Math.round(cCohort * 1000) / 10,
                label: 'Peers in your branch+year',
                detail: cohortLabel,
            },
            popularity: {
                weight: Math.round(W_POPULARITY * 100),
                contribution: Math.round(cPop * 1000) / 10,
                label: 'Cohort activity',
                detail: 'Compared to other courses in this list.',
            },
        },
        reasons,
        summary,
    };
}

/**
 * Precompute max popularity metric across candidates for normalization.
 */
export function maxPopularityMetric(courses) {
    let m = 0;
    for (const c of courses) {
        const en = c.enrollments || [];
        const assigned = en.filter((e) =>
            ['sent', 'enrolled', 'completed', 'verified'].includes(e.status)
        ).length;
        const completed = en.filter((e) => COMPLETED_STATUSES.includes(e.status)).length;
        const metric = completed * 2 + assigned * 0.45;
        if (metric > m) m = metric;
    }
    return m || 1;
}
