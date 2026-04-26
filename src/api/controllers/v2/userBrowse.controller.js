import Course from '../../../models/course.model.js';
import User from '../../../models/user.model.js';
import Event from '../../../models/event.model.js';
import mongoose from 'mongoose';
import { buildCourseInsights } from '../../../utils/courseInsights.js';
import {
    buildLearningSignals,
    scoreCourseForUser,
    maxPopularityMetric,
} from '../../../utils/recommendationScore.js';

const COMPLETED_STATUSES = ['completed', 'verified'];
const ACTIVE_ENROLLED_STATUSES = ['sent', 'enrolled', 'completed', 'verified'];
const FRESH_MS = 24 * 60 * 60 * 1000;

// GET /api/v2/user/browse-courses — ranked by ML if fresh, else weighted heuristic.
export const browseTopCourses = async (req, res) => {
    try {
        const userId = req.user._id;
        const userDomain = req.user.domain;

        const [courses, userDoc, events, allUsers] = await Promise.all([
            Course.find().lean(),
            User.findById(userId).select('recommendedCourseIds recommendationReasons preferredClusterId mlUpdatedAt domain branch yearOfStudy').lean(),
            Event.find().lean(),
            User.find().select('_id branch yearOfStudy').lean(),
        ]);

        const profile = {
            domain: userDomain || userDoc?.domain,
            branch: userDoc?.branch,
            yearOfStudy: userDoc?.yearOfStudy,
        };
        const signals = buildLearningSignals(userId, profile, courses, events, allUsers);
        const maxPop = maxPopularityMetric(courses);

        const reasonsByCourseId = new Map(
            (userDoc?.recommendationReasons || []).map(r => [String(r.courseId), r.reasons || []])
        );

        const enrich = (c) => {
            const enrollments = c.enrollments || [];
            const assigned = enrollments.filter(e => ACTIVE_ENROLLED_STATUSES.includes(e.status)).length;
            const completed = enrollments.filter(e => COMPLETED_STATUSES.includes(e.status)).length;
            const myEnrollment = enrollments.find(e => e.user.toString() === userId.toString());
            const domainMatch = c.domain && userDomain &&
                c.domain.toLowerCase() === userDomain.toLowerCase();
            const myStatus = myEnrollment ? myEnrollment.status : null;
            const insights = buildCourseInsights({
                userDomain,
                courseDomain: c.domain,
                assigned,
                completed,
                myStatus,
            });
            const recommendation = scoreCourseForUser(
                { _id: c._id, domain: c.domain, level: c.level, prerequisites: c.prerequisites || [] },
                signals,
                { completed, assigned, maxPop },
            );
            return {
                _id: c._id,
                title: c.title,
                description: c.description,
                domain: c.domain,
                courseUrl: c.courseUrl,
                outcomes: c.outcomes || [],
                level: c.level,
                typicalWeeks: c.typicalWeeks,
                spotlightNote: c.spotlightNote,
                assigned,
                completed,
                domainMatch,
                myStatus,
                clusterId: c.clusterId ?? null,
                mlReasons: reasonsByCourseId.get(String(c._id)) || [],
                insights,
                recommendation,
            };
        };

        // Exclude courses the user already has any enrollment in (requested, sent, enrolled,
        // completed, verified, rejected) — recommendations should only surface fresh options.
        const candidates = courses.filter((c) => {
            const e = (c.enrollments || []).find(en => en.user.toString() === userId.toString());
            return !e;
        });
        const enriched = candidates.map(enrich);

        const mlFresh = userDoc?.mlUpdatedAt && (Date.now() - new Date(userDoc.mlUpdatedAt).getTime()) < FRESH_MS;
        const mlIds = Array.isArray(userDoc?.recommendedCourseIds) ? userDoc.recommendedCourseIds.map(String) : [];

        let ordered;
        let source = 'heuristic';
        if (mlFresh && mlIds.length > 0) {
            const rank = new Map(mlIds.map((id, i) => [id, i]));
            ordered = [...enriched].sort((a, b) => {
                const ai = rank.has(String(a._id)) ? rank.get(String(a._id)) : Infinity;
                const bi = rank.has(String(b._id)) ? rank.get(String(b._id)) : Infinity;
                if (ai !== bi) return ai - bi;
                return (b.recommendation?.score || 0) - (a.recommendation?.score || 0);
            });
            source = 'ml';
        } else {
            ordered = enriched.sort((a, b) => {
                const ds = (b.recommendation?.score || 0) - (a.recommendation?.score || 0);
                if (ds !== 0) return ds;
                return b.completed - a.completed || b.assigned - a.assigned;
            });
        }

        const eventEngagement = {
            cohortPeerCount: signals.cohortPeerCount,
            domainTotals: signals.eventDomainInterest,
            evidence: [...signals.eventEvidenceByDomain.entries()].map(([domain, ev]) => ({
                domain,
                title: ev.title,
                status: ev.status,
                eventType: ev.eventType,
            })),
        };

        res.status(200).json({
            message: 'Top courses retrieved successfully.',
            data: ordered,
            recommendationSource: source,
            mlUpdatedAt: userDoc?.mlUpdatedAt ?? null,
            eventEngagement,
        });
    } catch (error) {
        console.error('Error browsing top courses:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

// POST /api/v2/user/courses/:id/request — student requests to take a course.
export const requestCourse = async (req, res) => {
    try {
        const { id: courseId } = req.params;
        const userId = req.user._id;

        if (!mongoose.Types.ObjectId.isValid(courseId)) {
            return res.status(400).json({ message: 'Invalid course ID format.' });
        }

        const course = await Course.findById(courseId);
        if (!course) return res.status(404).json({ message: 'Course not found.' });

        const existing = (course.enrollments || []).find(e => e.user.toString() === userId.toString());
        if (existing) {
            if (existing.status === 'rejected') {
                existing.status = 'requested';
                existing.recievedAt = new Date();
                await course.save();
                return res.status(200).json({ message: 'Request re-submitted.', data: existing });
            }
            return res.status(409).json({
                message: `You already have an entry for this course (status: ${existing.status}).`,
            });
        }

        course.enrollments.push({ user: userId, status: 'requested', source: 'request' });
        await course.save();

        res.status(201).json({
            message: 'Course request submitted. Waiting for admin approval.',
            data: { courseId, status: 'requested' },
        });
    } catch (error) {
        console.error('Error requesting course:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};
