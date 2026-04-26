import Course from '../../../models/course.model.js';
import mongoose from 'mongoose';
import { imagekit } from '../../../config/index.js';

export const getMyCourses = async (req, res) => {
    try {
        const userId = req.user._id;

        const courses = await Course.find({ 'enrollments.user': userId })
            .sort({ createdAt: -1 })
            .lean(); // Use .lean() for faster performance

        // --- FIX: Filter the enrollments array for each course ---
        const filteredCourses = courses.map(course => {
            const myEnrollment = course.enrollments.find(e => e.user.toString() === userId.toString());
            return {
                ...course,
                enrollments: [myEnrollment] // Replace with an array containing only the user's enrollment
            };
        });

        res.status(200).json({
            message: 'Your suggested courses have been retrieved successfully.',
            count: filteredCourses.length,
            data: filteredCourses,
        });

    } catch (error) {
        console.error('Error fetching user courses:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

/**
 * @desc    Get a single course by ID, showing only the user's enrollment data.
 * @route   GET /api/v2/user/courses/:id
 * @access  Private (User's own)
 */
export const getMyCourseById = async (req, res) => {
    try {
        const { id: courseId } = req.params;
        const userId = req.user._id;

        if (!mongoose.Types.ObjectId.isValid(courseId)) {
            return res.status(400).json({ message: 'Invalid course ID format.' });
        }

        const course = await Course.findOne({
            _id: courseId,
            'enrollments.user': userId
        }).lean(); // Use .lean() for faster performance

        if (!course) {
            return res.status(404).json({ message: 'Course not found or you are not enrolled in it.' });
        }

        // --- FIX: Filter the enrollments array ---
        const myEnrollment = course.enrollments.find(e => e.user.toString() === userId.toString());
        course.enrollments = [myEnrollment];

        res.status(200).json({
            message: 'Course details retrieved successfully.',
            data: course,
        });

    } catch (error) {
        console.error('Error fetching single course:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};





export const submitCertificate = async (req, res) => {
    try {
        const { id: courseId } = req.params;
        const userId = req.user._id;

        // 1. --- Validation ---
        if (!req.file) {
            return res.status(400).json({ message: 'Certificate file is required.' });
        }
        if (!mongoose.Types.ObjectId.isValid(courseId)) {
            return res.status(400).json({ message: 'Invalid course ID format.' });
        }

        // 2. --- Find the course and the user's specific enrollment ---
        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({ message: 'Course not found.' });
        }

        const enrollment = course.enrollments.find(
            (enrl) => enrl.user.toString() === userId.toString()
        );

        if (!enrollment) {
            return res.status(403).json({ message: 'You are not enrolled in this course.' });
        }
        if (enrollment.status === 'completed' || enrollment.status === 'verified') {
            return res.status(400).json({ message: 'A certificate has already been submitted for this course.' });
        }

        // 3. --- Upload Certificate to ImageKit ---
        const uploadResult = await imagekit.upload({
            file: req.file.buffer,
            fileName: `certificate_${userId}_${courseId}_${Date.now()}`,
            folder: '/course-certificates/'
        });

        // 4. --- Update the Enrollment Record ---
        enrollment.certificateUrl = uploadResult.url;
        enrollment.status = 'completed'; // Update status to 'completed'

        // 5. --- Save and Respond ---
        await course.save();

        res.status(200).json({
            message: 'Certificate submitted successfully. Your status is now "completed".',
            data: course
        });

    } catch (error) {
        console.error('Error submitting certificate:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};
