import mongoose from 'mongoose';
import 'dotenv/config';
import { kmeans } from 'ml-kmeans';
import connectDB from '../config/database.js';
import User from '../models/user.model.js';
import Course from '../models/course.model.js';
import Event from '../models/event.model.js';
import MlRunMetadata from '../models/mlRunMetadata.model.js';
import {
    STATUS_WEIGHT,
    buildVocab,
    buildCourseVector,
    minMaxNormalise,
    buildUserTasteVector,
    cosine,
    featureDim,
} from './features.js';
import { buildUserEventSignal } from '../utils/eventDomainHints.js';

const MIN_USERS = 5;
const MIN_COURSES = 6;
const TOP_K = 20;

export async function runTraining() {
    const started = Date.now();

    const [users, courses, events] = await Promise.all([
        User.find().lean(),
        Course.find().lean(),
        Event.find().lean(),
    ]);

    if (users.length < MIN_USERS || courses.length < MIN_COURSES) {
        const reason = `Insufficient data for ML (users=${users.length}, courses=${courses.length}). Skipping.`;
        console.log(reason);
        return { ok: false, reason };
    }

    const vocab = buildVocab(courses);
    const dim = featureDim(vocab);

    const rawMatrix = courses.map((c) => buildCourseVector(c, vocab));
    const { normalised, mins, maxs } = minMaxNormalise(rawMatrix);

    const k = Math.max(2, Math.min(8, Math.floor(Math.sqrt(courses.length))));
    const km = kmeans(normalised, k, { initialization: 'kmeans++', maxIterations: 100, seed: 42 });
    const clusters = km.clusters;
    const iterations = km.iterations;

    const clusterSizes = new Array(k).fill(0);
    for (const c of clusters) clusterSizes[c]++;

    const normalisedByCourseId = new Map();
    const courseBulk = courses.map((c, i) => {
        normalisedByCourseId.set(String(c._id), normalised[i]);
        return {
            updateOne: {
                filter: { _id: c._id },
                update: {
                    $set: {
                        clusterId: clusters[i],
                        featureVector: normalised[i],
                    },
                },
            },
        };
    });
    if (courseBulk.length) await Course.bulkWrite(courseBulk);

    // Index enrollments by user with their `recievedAt` so taste-vector recency
    // decay is accurate.
    const enrollmentsByUser = new Map();
    for (const c of courses) {
        for (const e of c.enrollments || []) {
            if (!e.user) continue;
            const uid = String(e.user);
            const list = enrollmentsByUser.get(uid) || [];
            list.push({ courseId: c._id, status: e.status, recievedAt: e.recievedAt });
            enrollmentsByUser.set(uid, list);
        }
    }

    // Index events by user — each entry is a (event, status) pair the
    // taste-vector builder folds into the synthetic event vectors.
    const eventsByUser = new Map();
    for (const ev of events) {
        for (const a of ev.attendees || []) {
            if (!a.user) continue;
            const uid = String(a.user);
            const list = eventsByUser.get(uid) || [];
            list.push({ event: ev, status: a.status });
            eventsByUser.set(uid, list);
        }
    }

    // Pre-index courses for O(1) lookup during scoring.
    const courseById = new Map(courses.map((c, i) => [String(c._id), { course: c, vec: normalised[i], cluster: clusters[i] }]));
    const LEVEL_RANK = { beginner: 0, intermediate: 1, advanced: 2 };
    const LEVEL_FOR_YEAR = { 1: 'beginner', 2: 'beginner', 3: 'intermediate', 4: 'advanced' };

    // Boost weights — additive on top of similarity score.
    // cosine ∈ [0,1] is multiplied by (1 + log1p(completions)) so popular
    // courses with similar features rank slightly higher; boosts are then
    // additive on the final score.
    const PREREQ_BOOST = 0.6;        // strong: candidate's prereq is something the user has completed
    const NEXT_STEP_BOOST = 0.3;     // gentler: candidate is the next level in domain user has completed
    const EVENT_DOMAIN_BOOST = 0.35; // event-attendance suggests interest in this domain
    const COHORT_BOOST = 0.18;       // peers in same branch+year completed this course
    const YEAR_LEVEL_BOOST = 0.12;   // course level matches their year of study
    const SAME_LEVEL_PENALTY = 0.1;  // tiny down-weight on level the user has already mastered

    // Build a "completed-by" map per course for cohort similarity.
    const completedByCourse = new Map();
    for (const c of courses) {
        completedByCourse.set(String(c._id), new Set(
            (c.enrollments || [])
                .filter(e => e.status === 'completed' || e.status === 'verified')
                .map(e => String(e.user)),
        ));
    }
    const userById = new Map(users.map(u => [String(u._id), u]));

    const now = new Date();
    const userBulk = [];
    for (const u of users) {
        const uid = String(u._id);
        const myEnrollments = enrollmentsByUser.get(uid) || [];
        const myEvents = eventsByUser.get(uid) || [];
        const enrolledIds = new Set(myEnrollments.map(e => String(e.courseId)));
        const completedIds = new Set(
            myEnrollments
                .filter(e => e.status === 'completed' || e.status === 'verified')
                .map(e => String(e.courseId))
        );

        // Highest level the user has completed *per domain* — drives next-step boost.
        const maxCompletedLevelByDomain = new Map();
        const completedTitleById = new Map();
        for (const cid of completedIds) {
            const entry = courseById.get(cid);
            if (!entry) continue;
            const dom = (entry.course.domain || '').toLowerCase();
            const lvl = LEVEL_RANK[entry.course.level] ?? 0;
            const prev = maxCompletedLevelByDomain.get(dom);
            if (prev === undefined || lvl > prev) maxCompletedLevelByDomain.set(dom, lvl);
            completedTitleById.set(cid, entry.course.title);
        }

        // Event-derived domain interest, with the strongest evidence event
        // captured for nice human-readable reasons.
        const { totals: eventDomainSignal, evidence: eventEvidence } =
            buildUserEventSignal(events, uid);
        const eventEvidenceByDomain = new Map();
        for (const ev of eventEvidence) {
            for (const d of ev.inferredDomains) {
                if (!eventEvidenceByDomain.has(d.toLowerCase())) {
                    eventEvidenceByDomain.set(d.toLowerCase(), ev);
                }
            }
        }

        // Cohort = same branch + year of study.
        const cohortKey = `${(u.branch || '').toLowerCase()}|${String(u.yearOfStudy || '')}`;
        const cohortPeerIds = new Set(
            users.filter(o => String(o._id) !== uid &&
                `${(o.branch || '').toLowerCase()}|${String(o.yearOfStudy || '')}` === cohortKey
            ).map(o => String(o._id))
        );

        const yearLevel = LEVEL_FOR_YEAR[Number(u.yearOfStudy)] || null;

        const taste = buildUserTasteVector(
            u, myEnrollments, normalisedByCourseId, vocab, mins, maxs, myEvents
        );

        const scored = courses
            .filter(c => !enrolledIds.has(String(c._id)))
            .map((c) => {
                const vec = normalisedByCourseId.get(String(c._id));
                const sim = cosine(taste, vec);
                const completions = (c.enrollments || []).filter(e => e.status === 'completed' || e.status === 'verified').length;
                const baseScore = sim * (1 + Math.log1p(completions));

                const reasons = [];
                let boost = 0;

                const dom = (c.domain || '').toLowerCase();

                // Prereq boost
                const prereqIds = (c.prerequisites || []).map(String);
                const matchedPrereqs = prereqIds.filter(pid => completedIds.has(pid));
                if (matchedPrereqs.length > 0) {
                    boost += PREREQ_BOOST;
                    const titles = matchedPrereqs.map(pid => completedTitleById.get(pid)).filter(Boolean);
                    reasons.push(`Builds on ${titles.join(', ')}`);
                }

                // Next-step boost
                const candLvl = LEVEL_RANK[c.level] ?? 0;
                const userMax = maxCompletedLevelByDomain.get(dom);
                if (userMax !== undefined) {
                    if (candLvl === userMax + 1) {
                        boost += NEXT_STEP_BOOST;
                        reasons.push(`Next ${c.level} step in ${c.domain}`);
                    } else if (candLvl <= userMax && candLvl < 2) {
                        boost -= SAME_LEVEL_PENALTY;
                    }
                }

                // Event-attendance boost
                const evWeight = eventDomainSignal[c.domain] || 0;
                if (evWeight > 0) {
                    const scaled = Math.min(EVENT_DOMAIN_BOOST, EVENT_DOMAIN_BOOST * evWeight);
                    boost += scaled;
                    const ev = eventEvidenceByDomain.get(dom);
                    reasons.push(ev
                        ? `Aligned with ${ev.title} (${ev.status})`
                        : `Aligns with events you've engaged with`);
                }

                // Cohort boost — peers in same branch+year completed it
                const peers = completedByCourse.get(String(c._id)) || new Set();
                let peerCount = 0;
                for (const pid of cohortPeerIds) if (peers.has(pid)) peerCount++;
                if (peerCount > 0 && cohortPeerIds.size > 0) {
                    const ratio = peerCount / cohortPeerIds.size;
                    const scaled = Math.min(COHORT_BOOST, COHORT_BOOST * ratio * 3);
                    boost += scaled;
                    reasons.push(`Popular with ${peerCount} ${u.branch || 'peer'}${peerCount === 1 ? '' : 's'} in year ${u.yearOfStudy}`);
                }

                // Year-of-study fit — recommend courses appropriate for their year
                if (yearLevel && c.level === yearLevel) {
                    boost += YEAR_LEVEL_BOOST;
                    reasons.push(`${c.level} level fits a year ${u.yearOfStudy} student`);
                }

                return {
                    id: c._id,
                    clusterId: courseById.get(String(c._id)).cluster,
                    score: baseScore + boost,
                    sim,
                    boost,
                    reasons,
                };
            })
            .sort((a, b) => b.score - a.score)
            .slice(0, TOP_K);

        const recommendedCourseIds = scored.map(s => s.id);
        const recommendationReasons = scored
            .filter(s => s.reasons.length > 0)
            .map(s => ({ courseId: s.id, reasons: s.reasons }));

        const clusterTally = new Map();
        for (const s of scored) {
            clusterTally.set(s.clusterId, (clusterTally.get(s.clusterId) || 0) + 1);
        }
        let preferredClusterId = null;
        let best = -1;
        for (const [cid, count] of clusterTally) {
            if (count > best) { best = count; preferredClusterId = cid; }
        }

        userBulk.push({
            updateOne: {
                filter: { _id: u._id },
                update: {
                    $set: {
                        recommendedCourseIds,
                        recommendationReasons,
                        preferredClusterId,
                        mlUpdatedAt: now,
                    },
                },
            },
        });
    }
    if (userBulk.length) await User.bulkWrite(userBulk);

    const durationMs = Date.now() - started;
    const meta = await MlRunMetadata.create({
        algo: 'kmeans',
        k,
        iterations,
        userCount: users.length,
        courseCount: courses.length,
        featureDim: dim,
        clusterSizes,
        normParams: { mins, maxs },
        domainVocab: vocab.domainList,
        typeVocab: vocab.typeList,
        durationMs,
    });

    console.log(`ML run done in ${durationMs}ms — k=${k}, iterations=${iterations}, clusters=${JSON.stringify(clusterSizes)}, events=${events.length}`);
    return { ok: true, meta };
}

const isDirect = process.argv[1] && process.argv[1].endsWith('train.js');
if (isDirect) {
    (async () => {
        try {
            await connectDB();
            await runTraining();
        } catch (err) {
            console.error('ML training failed:', err);
            process.exitCode = 1;
        } finally {
            await mongoose.disconnect();
            console.log('Database connection closed.');
        }
    })();
}
