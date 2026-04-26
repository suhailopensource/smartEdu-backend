import Course from '../../../models/course.model.js';
import Assignment from '../../../models/assignment.model.js';
import Event from '../../../models/event.model.js';

export const getUserProgress = async (req, res) => {
    try {
        const userId = req.user._id;

        const [courses, assignments, events] = await Promise.all([
            Course.find({ 'enrollments.user': userId }).lean(),
            Assignment.find({ assignedTo: userId }).lean(),
            Event.find({ 'attendees.user': userId }).lean()
        ]);

        const courseStats = courses.reduce((acc, course) => {
            const myEnrollment = course.enrollments.find(
                e => e.user.toString() === userId.toString()
            );

            if (myEnrollment) {
                if (myEnrollment.status === 'verified') {
                    acc.verified++;
                } else if (myEnrollment.status === 'completed') {
                    acc.completed++;
                } else {

                    acc.inProgress++;
                }
            }
            return acc;
        }, {
            total: courses.length,
            completed: 0,
            verified: 0,
            inProgress: 0
        });

        const assignmentStats = assignments.reduce((acc, assignment) => {
            if (assignment.status === 'graded') {
                acc.graded++;
            } else if (assignment.status === 'submitted') {
                acc.submitted++;
            } else if (assignment.status === 'late') {
                acc.late++;
            } else {

                acc.pending++;
            }
            return acc;
        }, {
            total: assignments.length,
            graded: 0,
            submitted: 0,
            late: 0,
            pending: 0
        });

        const eventStats = events.reduce((acc, event) => {
            const myAttendance = event.attendees.find(
                a => a.user.toString() === userId.toString()
            );

            if (myAttendance) {
                if (myAttendance.status === 'verified') {
                    acc.verified++;
                } else if (myAttendance.status === 'attended') {
                    acc.attended++;
                } else {

                    acc.suggested++;
                }
            }
            return acc;
        }, {
            total: events.length,
            attended: 0,
            verified: 0,
            suggested: 0
        });

        const progressData = {
            courses: courseStats,
            assignments: assignmentStats,
            events: eventStats
        };

        res.status(200).json({
            message: 'User progress retrieved successfully.',
            data: progressData
        });

    } catch (error) {
        console.error('Error fetching user progress:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};