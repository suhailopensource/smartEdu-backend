// Feature-engineering helpers for the course recommender.
// Shared vector layout for courses and user-taste vectors:
//   [domain one-hot | courseType one-hot | level one-hot (b/i/a)
//    | log1p(completions) | log1p(assignments) | completionRate | ageDays
//    | min(prereqCount/5,1) | requestPressure ]
// User taste vectors are built as a status-weighted, recency-decayed mean of
// the normalised vectors of every course they have engaged with PLUS a synthetic
// vector per attended event (weighted by attendance status).

import { inferEventDomains } from '../utils/eventDomainHints.js';

// Adaptive signal strength: verified mastery carries the most weight, then
// completed, enrolled, requested. Gaps are wide enough that engagement
// history dominates a flat domain one-hot when they compete.
const STATUS_WEIGHT = {
    verified: 1.6,
    completed: 1.0,
    enrolled: 0.55,
    sent: 0.35,
    requested: 0.2,
    rejected: 0.0,
};

// Weight multipliers for synthetic event vectors mixed into the taste mean.
// Lower than course weights so events nudge but don't dominate enrollment.
const EVENT_STATUS_WEIGHT = {
    verified: 0.7,
    attended: 0.45,
    suggested: 0.1,
};

const COMPLETED_STATUSES = new Set(['completed', 'verified']);
const ACTIVE_STATUSES = new Set(['sent', 'enrolled', 'completed', 'verified']);

export const LEVEL_LIST = ['beginner', 'intermediate', 'advanced'];
export const LEVEL_IDX = new Map(LEVEL_LIST.map((l, i) => [l, i]));

// Half-life in days for engagement-recency decay. Older interactions weigh
// less so a student's taste vector tracks their *current* trajectory.
const RECENCY_HALF_LIFE_DAYS = 90;

function recencyMultiplier(date) {
    if (!date) return 0.6;
    const ageDays = Math.max(0, (Date.now() - new Date(date).getTime()) / (1000 * 60 * 60 * 24));
    return Math.pow(0.5, ageDays / RECENCY_HALF_LIFE_DAYS);
}

export function buildVocab(courses) {
    const domains = new Set();
    const types = new Set();
    for (const c of courses) {
        if (c.domain) domains.add(c.domain.toLowerCase());
        if (c.courseType) types.add(c.courseType);
    }
    const domainList = [...domains].sort();
    const typeList = [...types].sort();
    return {
        domainList,
        typeList,
        domainIdx: new Map(domainList.map((d, i) => [d, i])),
        typeIdx: new Map(typeList.map((t, i) => [t, i])),
    };
}

export function computeCourseStats(course) {
    const enrollments = course.enrollments || [];
    const completions = enrollments.filter(e => COMPLETED_STATUSES.has(e.status)).length;
    const assigned = enrollments.filter(e => ACTIVE_STATUSES.has(e.status)).length;
    const requests = enrollments.filter(e => e.status === 'requested').length;
    const completionRate = assigned > 0 ? completions / assigned : 0;
    const ageDays = Math.max(
        0,
        (Date.now() - new Date(course.createdAt || Date.now()).getTime()) / (1000 * 60 * 60 * 24)
    );
    return { completions, assigned, requests, completionRate, ageDays };
}

// Stats(4) + prereqDepth(1) + requestPressure(1)
export function featureDim(vocab) {
    return vocab.domainList.length + vocab.typeList.length + LEVEL_LIST.length + 6;
}

export function buildCourseVector(course, vocab) {
    const dim = featureDim(vocab);
    const v = new Array(dim).fill(0);
    const domainBase = 0;
    const typeBase = vocab.domainList.length;
    const levelBase = typeBase + vocab.typeList.length;
    const statsBase = levelBase + LEVEL_LIST.length;

    const domKey = (course.domain || '').toLowerCase();
    if (vocab.domainIdx.has(domKey)) v[domainBase + vocab.domainIdx.get(domKey)] = 1;
    if (vocab.typeIdx.has(course.courseType)) v[typeBase + vocab.typeIdx.get(course.courseType)] = 1;
    if (LEVEL_IDX.has(course.level)) v[levelBase + LEVEL_IDX.get(course.level)] = 1;

    const stats = computeCourseStats(course);
    v[statsBase + 0] = Math.log1p(stats.completions);
    v[statsBase + 1] = Math.log1p(stats.assigned);
    v[statsBase + 2] = stats.completionRate;
    v[statsBase + 3] = Math.min(1, stats.ageDays / 365);
    // Depth proxy — how many prereqs this course chains off of (capped).
    const prereqCount = (course.prerequisites || []).length;
    v[statsBase + 4] = Math.min(1, prereqCount / 5);
    // Request pressure — students asking for a course is a soft popularity signal
    // distinct from raw completions (which lag).
    v[statsBase + 5] = Math.log1p(stats.requests) / Math.log(10);

    return v;
}

// Min-max normalisation column-wise. Returns { normalised, mins, maxs }.
export function minMaxNormalise(matrix) {
    if (matrix.length === 0) return { normalised: [], mins: [], maxs: [] };
    const dim = matrix[0].length;
    const mins = new Array(dim).fill(Infinity);
    const maxs = new Array(dim).fill(-Infinity);
    for (const row of matrix) {
        for (let j = 0; j < dim; j++) {
            if (row[j] < mins[j]) mins[j] = row[j];
            if (row[j] > maxs[j]) maxs[j] = row[j];
        }
    }
    const normalised = matrix.map((row) =>
        row.map((x, j) => {
            const range = maxs[j] - mins[j];
            return range > 0 ? (x - mins[j]) / range : 0;
        })
    );
    return { normalised, mins, maxs };
}

export function applyNormalisation(vec, mins, maxs) {
    return vec.map((x, j) => {
        const range = maxs[j] - mins[j];
        return range > 0 ? (x - mins[j]) / range : 0;
    });
}

/**
 * Build a synthetic course-shaped vector for a single event by inferring its
 * domain(s) from title/description/type. Spreads the event's signal across all
 * inferred domains. Returns null if the event yields no domain hits.
 */
function buildEventVector(event, attendeeStatus, vocab, mins, maxs) {
    const { domainScores, totalSignal } = inferEventDomains(event, attendeeStatus);
    if (totalSignal === 0) return null;
    const dim = featureDim(vocab);
    const synth = new Array(dim).fill(0);
    let any = false;
    for (const [domain, weight] of Object.entries(domainScores)) {
        const idx = vocab.domainIdx.get(domain.toLowerCase());
        if (idx !== undefined) {
            synth[idx] = Math.max(synth[idx], weight);
            any = true;
        }
    }
    if (!any) return null;
    return applyNormalisation(synth, mins, maxs);
}

/**
 * Build a user's taste vector. Inputs:
 *   enrollmentsForUser: [{ courseId, status, recievedAt? }, ...]
 *   eventsForUser:      [{ event, status }, ...]    // status is attendee status
 * Each contribution is weighted by status-weight × recency-decay so the taste
 * vector tracks the student's current trajectory.
 */
export function buildUserTasteVector(
    user,
    enrollmentsForUser,
    normalisedByCourseId,
    vocab,
    mins,
    maxs,
    eventsForUser = [],
) {
    const dim = featureDim(vocab);
    const accum = new Array(dim).fill(0);
    let totalWeight = 0;

    for (const e of enrollmentsForUser) {
        const baseW = STATUS_WEIGHT[e.status] ?? 0;
        if (baseW === 0) continue;
        const vec = normalisedByCourseId.get(String(e.courseId));
        if (!vec) continue;
        const w = baseW * recencyMultiplier(e.recievedAt);
        for (let j = 0; j < dim; j++) accum[j] += w * vec[j];
        totalWeight += w;
    }

    for (const { event, status } of eventsForUser) {
        const baseW = EVENT_STATUS_WEIGHT[status] ?? 0;
        if (baseW === 0) continue;
        const synth = buildEventVector(event, status, vocab, mins, maxs);
        if (!synth) continue;
        const w = baseW * recencyMultiplier(event.updatedAt || event.createdAt);
        for (let j = 0; j < dim; j++) accum[j] += w * synth[j];
        totalWeight += w;
    }

    if (totalWeight > 0) {
        return accum.map((x) => x / totalWeight);
    }

    // Cold start: fall back to declared profile domain only.
    const synth = new Array(dim).fill(0);
    const domKey = (user.domain || '').toLowerCase();
    if (vocab.domainIdx.has(domKey)) synth[vocab.domainIdx.get(domKey)] = 1;
    return applyNormalisation(synth, mins, maxs);
}

export function cosine(a, b) {
    let dot = 0, na = 0, nb = 0;
    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        na += a[i] * a[i];
        nb += b[i] * b[i];
    }
    const denom = Math.sqrt(na) * Math.sqrt(nb);
    return denom > 0 ? dot / denom : 0;
}

export {
    STATUS_WEIGHT,
    EVENT_STATUS_WEIGHT,
    COMPLETED_STATUSES,
    ACTIVE_STATUSES,
    recencyMultiplier,
    RECENCY_HALF_LIFE_DAYS,
};
