import Course from '../../../models/course.model.js';
import User from '../../../models/user.model.js';
import Event from '../../../models/event.model.js';
import mongoose from 'mongoose';
import { buildCourseInsights, explainEnrollmentStatus } from '../../../utils/courseInsights.js';
import {
    buildLearningSignals,
    scoreCourseForUser,
    maxPopularityMetric,
} from '../../../utils/recommendationScore.js';

const COMPLETED_STATUSES = ['completed', 'verified'];
const ACTIVE_ENROLLED_STATUSES = ['sent', 'enrolled', 'completed', 'verified'];

// GET /api/v1/admin/analytics/overview
export const getOverview = async (req, res) => {
    try {
        const [totalUsers, totalCourses, courses] = await Promise.all([
            User.countDocuments(),
            Course.countDocuments(),
            Course.find().select('title domain enrollments').lean(),
        ]);

        let totalAssignments = 0;
        let totalCompletions = 0;
        let totalRequests = 0;
        const perCourse = courses.map((c) => {
            const enrollments = c.enrollments || [];
            const assigned = enrollments.filter(e => ACTIVE_ENROLLED_STATUSES.includes(e.status)).length;
            const completed = enrollments.filter(e => COMPLETED_STATUSES.includes(e.status)).length;
            const pendingRequests = enrollments.filter(e => e.status === 'requested').length;
            totalAssignments += assigned;
            totalCompletions += completed;
            totalRequests += pendingRequests;
            const insights = buildCourseInsights({
                userDomain: null,
                courseDomain: c.domain,
                assigned,
                completed,
                myStatus: null,
            });
            return {
                _id: c._id,
                title: c.title,
                domain: c.domain,
                assigned,
                completed,
                completionRate: assigned > 0 ? Math.round((completed / assigned) * 100) : 0,
                insights,
            };
        });

        const topCourses = [...perCourse]
            .sort((a, b) => b.completed - a.completed || b.assigned - a.assigned)
            .slice(0, 10);

        res.status(200).json({
            message: 'Analytics overview retrieved successfully.',
            data: {
                totals: {
                    users: totalUsers,
                    courses: totalCourses,
                    assignments: totalAssignments,
                    completions: totalCompletions,
                    pendingRequests: totalRequests,
                    overallCompletionRate: totalAssignments > 0
                        ? Math.round((totalCompletions / totalAssignments) * 100)
                        : 0,
                },
                topCourses,
            },
        });
    } catch (error) {
        console.error('Error fetching analytics overview:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

// GET /api/v1/admin/analytics/top-courses
export const getTopCourses = async (req, res) => {
    try {
        const limit = parseInt(req.query.limit, 10) || 10;
        const courses = await Course.find().populate('sharedBy', 'name').lean();

        const ranked = courses.map((c) => {
            const enrollments = c.enrollments || [];
            const assigned = enrollments.filter(e => ACTIVE_ENROLLED_STATUSES.includes(e.status)).length;
            const completed = enrollments.filter(e => COMPLETED_STATUSES.includes(e.status)).length;
            const insights = buildCourseInsights({
                userDomain: null,
                courseDomain: c.domain,
                assigned,
                completed,
                myStatus: null,
            });
            return {
                _id: c._id,
                title: c.title,
                description: c.description,
                domain: c.domain,
                courseUrl: c.courseUrl,
                assigned,
                completed,
                completionRate: assigned > 0 ? Math.round((completed / assigned) * 100) : 0,
                insights,
            };
        });

        ranked.sort((a, b) => b.completed - a.completed || b.assigned - a.assigned);

        res.status(200).json({
            message: 'Top courses retrieved successfully.',
            data: ranked.slice(0, limit),
        });
    } catch (error) {
        console.error('Error fetching top courses:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

// GET /api/v1/admin/analytics/course/:courseId
export const getCourseAnalytics = async (req, res) => {
    try {
        const { courseId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(courseId)) {
            return res.status(400).json({ message: 'Invalid course ID format.' });
        }

        const course = await Course.findById(courseId)
            .populate('enrollments.user', 'name email domain branch college profilePic')
            .lean();

        if (!course) {
            return res.status(404).json({ message: 'Course not found.' });
        }

        const enrollments = course.enrollments || [];
        const assigned = enrollments.filter(e => ACTIVE_ENROLLED_STATUSES.includes(e.status)).length;
        const completed = enrollments.filter(e => COMPLETED_STATUSES.includes(e.status)).length;
        const inProgress = enrollments.filter(e => ['sent', 'enrolled'].includes(e.status)).length;
        const requested = enrollments.filter(e => e.status === 'requested').length;

        res.status(200).json({
            message: 'Course analytics retrieved successfully.',
            data: {
                _id: course._id,
                title: course.title,
                description: course.description,
                domain: course.domain,
                stats: {
                    assigned,
                    completed,
                    inProgress,
                    requested,
                    completionRate: assigned > 0 ? Math.round((completed / assigned) * 100) : 0,
                },
                enrollments,
            },
        });
    } catch (error) {
        console.error('Error fetching course analytics:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

// GET /api/v1/admin/analytics/student/:userId
// Returns the student's completion stats + recommended courses matching their interest/domain.
export const getStudentAnalytics = async (req, res) => {
    try {
        const { userId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid user ID format.' });
        }

        const user = await User.findById(userId).lean();
        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }

        const [allCourses, allEvents, allUsers] = await Promise.all([
            Course.find()
                .select('title description domain courseUrl enrollments outcomes level typicalWeeks spotlightNote prerequisites')
                .lean(),
            Event.find().lean(),
            User.find().select('_id branch yearOfStudy').lean(),
        ]);

        const enrolledCourses = [];
        const enrolledCourseIds = new Set();
        let completedCount = 0;
        let inProgressCount = 0;
        let requestedCount = 0;

        for (const c of allCourses) {
            const myEnrollment = (c.enrollments || []).find(e => e.user.toString() === userId.toString());
            if (myEnrollment) {
                enrolledCourseIds.add(c._id.toString());
                enrolledCourses.push({
                    _id: c._id,
                    title: c.title,
                    domain: c.domain,
                    status: myEnrollment.status,
                    statusExplain: explainEnrollmentStatus(myEnrollment.status),
                });
                if (COMPLETED_STATUSES.includes(myEnrollment.status)) completedCount++;
                else if (['sent', 'enrolled'].includes(myEnrollment.status)) inProgressCount++;
                else if (myEnrollment.status === 'requested') requestedCount++;
            }
        }

        const profile = {
            domain: user.domain,
            branch: user.branch,
            yearOfStudy: user.yearOfStudy,
        };
        const signals = buildLearningSignals(userId, profile, allCourses, allEvents, allUsers);
        const candidates = allCourses.filter(c => !enrolledCourseIds.has(c._id.toString()));
        const maxPop = maxPopularityMetric(candidates);

        const reasonsByCourseId = new Map(
            (user.recommendationReasons || []).map(r => [String(r.courseId), r.reasons || []])
        );

        const enrich = (c) => {
            const enrollments = c.enrollments || [];
            const assigned = enrollments.filter(e => ACTIVE_ENROLLED_STATUSES.includes(e.status)).length;
            const completed = enrollments.filter(e => COMPLETED_STATUSES.includes(e.status)).length;
            const domainMatch = c.domain && user.domain &&
                c.domain.toLowerCase() === user.domain.toLowerCase();
            const insights = buildCourseInsights({
                userDomain: user.domain,
                courseDomain: c.domain,
                assigned,
                completed,
                myStatus: null,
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
                clusterId: c.clusterId ?? null,
                mlReasons: reasonsByCourseId.get(String(c._id)) || [],
                insights,
                recommendation,
            };
        };

        const FRESH_MS = 24 * 60 * 60 * 1000;
        const mlFresh = user.mlUpdatedAt && (Date.now() - new Date(user.mlUpdatedAt).getTime()) < FRESH_MS;
        const mlIds = Array.isArray(user.recommendedCourseIds) ? user.recommendedCourseIds.map(String) : [];

        let recommended;
        let source = 'heuristic';
        if (mlFresh && mlIds.length > 0) {
            const candidateById = new Map(candidates.map(c => [String(c._id), c]));
            const ordered = [];
            for (const id of mlIds) {
                const c = candidateById.get(String(id));
                if (c) {
                    ordered.push(enrich(c));
                    candidateById.delete(String(id));
                }
            }
            for (const c of candidateById.values()) ordered.push(enrich(c));
            recommended = ordered;
            source = 'ml';
        } else {
            recommended = candidates
                .map(enrich)
                .sort((a, b) => {
                    const ds = (b.recommendation?.score || 0) - (a.recommendation?.score || 0);
                    if (ds !== 0) return ds;
                    return b.completed - a.completed;
                });
        }

        // Surface the event signal driving the recommendation shift so the
        // admin can see *why* this student's list now looks the way it does.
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
            message: 'Student analytics retrieved successfully.',
            data: {
                user: {
                    _id: user._id,
                    name: user.name,
                    email: user.email,
                    domain: user.domain,
                    branch: user.branch,
                    college: user.college,
                    yearOfStudy: user.yearOfStudy,
                    semester: user.semester,
                    profilePic: user.profilePic,
                    preferredClusterId: user.preferredClusterId ?? null,
                    mlUpdatedAt: user.mlUpdatedAt ?? null,
                },
                stats: {
                    totalEnrolled: enrolledCourses.length,
                    completed: completedCount,
                    inProgress: inProgressCount,
                    requested: requestedCount,
                },
                enrolledCourses,
                recommendedCourses: recommended,
                recommendationSource: source,
                eventEngagement,
            },
        });
    } catch (error) {
        console.error('Error fetching student analytics:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

// GET /api/v1/admin/course-requests
export const listCourseRequests = async (req, res) => {
    try {
        const courses = await Course.find({ 'enrollments.status': 'requested' })
            .populate('enrollments.user', 'name email domain branch college')
            .lean();

        const requests = [];
        for (const c of courses) {
            for (const e of c.enrollments || []) {
                if (e.status === 'requested') {
                    requests.push({
                        enrollmentId: e._id,
                        courseId: c._id,
                        courseTitle: c.title,
                        courseDomain: c.domain,
                        user: e.user,
                        recievedAt: e.recievedAt,
                    });
                }
            }
        }

        requests.sort((a, b) => new Date(b.recievedAt) - new Date(a.recievedAt));

        res.status(200).json({
            message: 'Course requests retrieved successfully.',
            count: requests.length,
            data: requests,
        });
    } catch (error) {
        console.error('Error listing course requests:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

// PUT /api/v1/admin/course-requests/:courseId/:userId  body: { action: 'approve' | 'reject' }
export const respondToCourseRequest = async (req, res) => {
    try {
        const { courseId, userId } = req.params;
        const { action } = req.body;
        if (!['approve', 'reject'].includes(action)) {
            return res.status(400).json({ message: "Action must be 'approve' or 'reject'." });
        }
        if (!mongoose.Types.ObjectId.isValid(courseId) || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid course or user ID format.' });
        }

        const course = await Course.findById(courseId);
        if (!course) return res.status(404).json({ message: 'Course not found.' });

        const enrollment = course.enrollments.find(
            e => e.user.toString() === userId.toString() && e.status === 'requested'
        );
        if (!enrollment) {
            return res.status(404).json({ message: 'No pending request for this user on this course.' });
        }

        enrollment.status = action === 'approve' ? 'enrolled' : 'rejected';
        await course.save();

        res.status(200).json({
            message: `Course request ${action === 'approve' ? 'approved' : 'rejected'} successfully.`,
            data: { courseId, userId, newStatus: enrollment.status },
        });
    } catch (error) {
        console.error('Error responding to course request:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};
