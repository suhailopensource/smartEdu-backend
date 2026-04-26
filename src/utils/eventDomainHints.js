/**
 * Infer which course-domain(s) an event signals interest in.
 * Used by both the K-Means taste vector and the heuristic scorer so attended
 * events influence course recommendations.
 *
 * The inference is intentionally simple — matched keyword in title/description
 * → set of domains. Multi-keyword matches accumulate. Generic events
 * (no keyword hit) get no domain weight, only an overall engagement signal.
 */

// Each rule: keyword (case-insensitive) → list of canonical course domains.
// Order matters only for readability; weights are summed across rules.
const KEYWORD_DOMAIN_RULES = [
    // ML / AI / data
    [/\b(llm|gpt|prompt|generative\s*ai|transformer|rag)\b/, ['Artificial Intelligence']],
    [/\b(deep\s*learning|neural\s*network|reinforcement|nlp|computer\s*vision)\b/, ['Artificial Intelligence']],
    [/\b(machine\s*learning|ml\b|kaggle|model|classifier)\b/, ['Artificial Intelligence', 'Data Science']],
    [/\b(data\s*science|analytics|pandas|numpy|jupyter|notebook|eda|statistics)\b/, ['Data Science']],
    [/\b(ai\b|artificial\s*intelligence|alignment)\b/, ['Artificial Intelligence']],
    // Web & TS
    [/\b(react|next\.?js|frontend|front-end|typescript|tailwind)\b/, ['Web Development']],
    [/\b(node|express|backend|back-end|api|graphql|mern)\b/, ['Web Development']],
    [/\b(web\s*dev|web\b)\b/, ['Web Development']],
    // Mobile
    [/\b(android|kotlin|jetpack|compose|droidcon)\b/, ['Mobile Development']],
    [/\b(ios|swift|swiftui)\b/, ['Mobile Development']],
    [/\b(flutter|dart|react\s*native|kmp|kotlin\s*multiplatform)\b/, ['Mobile Development']],
    [/\b(mobile\s*dev|mobile\b)\b/, ['Mobile Development']],
    // Cybersecurity
    [/\b(ctf|owasp|pentest|penetration|exploit|vulnerability|red\s*team|blue\s*team)\b/, ['Cybersecurity']],
    [/\b(cyber|security|infosec|cryptography|encryption|forensics)\b/, ['Cybersecurity']],
    // Design
    [/\b(figma|design\s*system|ux|ui\b|product\s*design|typography)\b/, ['Design']],
    // DevOps / cloud
    [/\b(kubernetes|k8s|docker|container|helm|argo|service\s*mesh)\b/, ['DevOps']],
    [/\b(devops|sre|ci\/cd|github\s*actions|jenkins|terraform|ansible|pipeline)\b/, ['DevOps']],
    [/\b(cloud\s*native|prometheus|observability|grafana|monitoring)\b/, ['DevOps']],
    [/\b(aws|gcp|azure|cloud)\b/, ['DevOps', 'Cybersecurity']],
    // Computer Science (foundations)
    [/\b(algorithm|data\s*structures?|dsa|operating\s*system|system\s*design|distributed)\b/, ['Computer Science']],
    [/\b(compiler|database|sql|nosql|leetcode|interview)\b/, ['Computer Science']],
];

// Soft prior by event type: hackathons skew toward shipping (web/mobile/CS),
// symposia toward research (AI/DS), workshops are domain-neutral.
const EVENT_TYPE_PRIOR = {
    hackathon: ['Web Development', 'Mobile Development', 'Computer Science'],
    symposium: ['Artificial Intelligence', 'Data Science'],
    conference: [],
    workshop: [],
    webinar: [],
    meetup: [],
};

const STATUS_WEIGHT_EVENT = {
    verified: 1.0,    // admin verified attendance
    attended: 0.7,    // self-marked attended (proof submitted)
    suggested: 0.15,  // only suggested — small interest signal
};

/**
 * Returns { domainScores: { domain: weight }, totalSignal: number }.
 * @param {object} event - lean event with title, description, eventType
 * @param {string} status - attendee status (verified/attended/suggested)
 */
export function inferEventDomains(event, status) {
    const blob = `${event.title || ''} ${event.description || ''}`.toLowerCase();
    const matched = new Map();

    for (const [pattern, domains] of KEYWORD_DOMAIN_RULES) {
        if (pattern.test(blob)) {
            for (const d of domains) {
                matched.set(d, (matched.get(d) || 0) + 1);
            }
        }
    }

    // Soft prior from event type — half-weight a keyword hit so explicit
    // mentions still dominate.
    const prior = EVENT_TYPE_PRIOR[event.eventType] || [];
    for (const d of prior) {
        matched.set(d, (matched.get(d) || 0) + 0.5);
    }

    const sw = STATUS_WEIGHT_EVENT[status] ?? 0;
    if (sw === 0 || matched.size === 0) {
        return { domainScores: {}, totalSignal: 0 };
    }

    // Normalise per-event so a single noisy event can't dominate.
    const total = [...matched.values()].reduce((a, b) => a + b, 0);
    const domainScores = {};
    for (const [d, raw] of matched) {
        domainScores[d] = (raw / total) * sw;
    }
    return { domainScores, totalSignal: sw };
}

/**
 * Aggregate per-domain event interest for a single user across all their
 * event attendance entries. Returns { [domain]: weight, ... } plus a short
 * list of evidence events (title + status) for UI explanation.
 */
export function buildUserEventSignal(events, userIdStr) {
    const totals = {};
    const evidence = [];

    for (const ev of events) {
        const att = (ev.attendees || []).find((a) => {
            if (!a.user) return false;
            const uid = typeof a.user === 'object' ? String(a.user._id || a.user) : String(a.user);
            return uid === userIdStr;
        });
        if (!att) continue;

        const { domainScores, totalSignal } = inferEventDomains(ev, att.status);
        if (totalSignal === 0) continue;

        for (const [d, w] of Object.entries(domainScores)) {
            totals[d] = (totals[d] || 0) + w;
        }
        // Keep the strongest events for evidence (cap to 3).
        evidence.push({
            eventId: ev._id,
            title: ev.title,
            status: att.status,
            eventType: ev.eventType,
            signal: totalSignal,
            inferredDomains: Object.keys(domainScores),
        });
    }

    evidence.sort((a, b) => b.signal - a.signal);
    return { totals, evidence: evidence.slice(0, 3) };
}

export { STATUS_WEIGHT_EVENT };
