import Course from '../../../models/course.model.js';
import User from "../../../models/user.model.js";
import mongoose from 'mongoose';
import { getMyCourseById } from '../v2/userCourse.controller.js';


export const createCourse = async (req, res) => {
    try {
        const { title, description, courseUrl, domain } = req.body;
        if (!title || !description || !courseUrl) {
            return res.status(400).json({ message: 'Please provide title, description, and courseUrl.' });
        }

        const courseExists = await Course.findOne({ title });
        if (courseExists) {
            return res.status(409).json({ message: 'A course with this title already exists.' });
        }

        const newCourse = new Course({
            title,
            description,
            courseUrl,
            domain: domain || 'General',
            sharedBy: req.admin._id,
            enrollments: []
        });

        const savedCourse = await newCourse.save();
        res.status(201).json({
            message: 'Course created successfully.',
            data: savedCourse
        });
    } catch (error) {
        console.error('Error creating course:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

/**
 * @desc    Admin gets a paginated list of all courses.
 * @route   GET /api/admin/courses
 * @access  Private (Admin)
 */
export const getAllCourses = async (req, res) => {
    try {
        const page = parseInt(req.query.page, 10) || 1;
        const limit = parseInt(req.query.limit, 10) || 10;
        const skip = (page - 1) * limit;

        const [courses, totalCourses] = await Promise.all([
            Course.find()
                .populate('sharedBy', 'name')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            Course.countDocuments()
        ]);

        res.status(200).json({
            message: 'Courses retrieved successfully',
            data: courses,
            pagination: {
                totalCourses,
                totalPages: Math.ceil(totalCourses / limit),
                currentPage: page,
            }
        });
    } catch (error) {
        console.error('Error fetching all courses:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};



/**
 * @desc    Admin assigns an existing course to a user.
 * @route   POST /api/admin/courses/:courseId/assign
 * @access  Private (Admin)
 */
export const assignCourseToUser = async (req, res) => {
    try {
        const { courseId } = req.params;
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({ message: 'User ID is required in the body.' });
        }
        if (!mongoose.Types.ObjectId.isValid(courseId) || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid course or user ID format.' });
        }

        const course = await Course.findById(courseId);
        const user = await User.findById(userId);

        if (!course) return res.status(404).json({ message: 'Course not found.' });
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const isAlreadyEnrolled = course.enrollments && course.enrollments.some(e => e.user.toString() === userId);

        if (isAlreadyEnrolled) {
            return res.status(409).json({ message: 'User is already enrolled in this course.' });
        }

                // --- FIX ---
        // If the enrollments array doesn't exist, initialize it.
        if (!course.enrollments) {
            course.enrollments = [];
        }

        course.enrollments.push({ user: userId, status: 'sent' });
        await course.save();

        // // --- FIX ---
        // // Explicitly tell Mongoose that the array has been modified.
        // course.markModified('enrollments');

        res.status(200).json({
            message: `Successfully assigned course to ${user.name}.`,
            data: course
        });
    } catch (error) {
        console.error('Error assigning course:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};


export const getCoursesForUser = async (req, res) => {
    try {
        // 1. Get the User ID from the URL.
        const { id: userId } = req.params;

        // 2. Validate the ID format.
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid user ID format.' });
        }

        // 3. Find all courses where the 'enrollments' array contains this user's ID.
        // We use dot notation to query inside the array of objects.
        const courses = await Course.find({ 'enrollments.user': userId })
            .sort({ createdAt: -1 });

        // 4. Send the response.
        // If the user has no suggested courses, this will correctly return an empty array.
        res.status(200).json({
            message: `Courses for user ${userId} retrieved successfully.`,
            count: courses.length,
            data: courses
        });

    } catch (error) {
        console.error('Error fetching courses for user:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};



export const updateCourse = async (req, res) => {
    try {
        const { id: courseId } = req.params;
        const updateData = req.body;

        // 1. --- ID Format Validation ---
        if (!mongoose.Types.ObjectId.isValid(courseId)) {
            return res.status(400).json({ message: 'Invalid course ID format.' });
        }

        // 2. --- Input Validation ---
        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({ message: 'Request body cannot be empty. Please provide fields to update.' });
        }

        // 3. --- Security: Sanitize the update data ---
        // Only allow specific fields to be updated to prevent changing sensitive data.
        const allowedUpdates = ['title', 'description', 'courseUrl', 'domain'];
        const sanitizedData = {};
        Object.keys(updateData).forEach(key => {
            if (allowedUpdates.includes(key)) {
                sanitizedData[key] = updateData[key];
            }
        });
        
        if (Object.keys(sanitizedData).length === 0) {
            return res.status(400).json({ message: 'No valid fields provided for update. You can only update title, description, or courseUrl.' });
        }

        // 4. --- Find and Update the Course ---
        const updatedCourse = await Course.findByIdAndUpdate(
            courseId,
            sanitizedData,
            { new: true, runValidators: true }
        );

        // 5. --- Handle "Not Found" ---
        if (!updatedCourse) {
            return res.status(404).json({ message: 'Course not found.' });
        }

        // 6. --- Success Response ---
        res.status(200).json({
            message: 'Course updated successfully',
            data: updatedCourse,
        });

    } catch (error) {
        if (error.name === 'ValidationError') {
            return res.status(400).json({ message: error.message });
        }
        console.error('Error updating course:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};


export const updateEnrollmentStatus = async (req, res) => {
    try {
        const {id:courseId} = req.params;
        const { userId, status } = req.body;

        // 1. --- Validation ---
        if (!userId || !status) {
            return res.status(400).json({ message: 'Please provide both userId and status.' });
        }
        if (!mongoose.Types.ObjectId.isValid(courseId) || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid course or user ID format.' });
        }
        const allowedStatus = ['verified'];
        if (!allowedStatus.includes(status)) {
            return res.status(400).json({ message: `Invalid status. Must be one of: ${allowedStatus.join(', ')}` });
        }

        // 2. --- Find the Course Document First ---
        const course = await Course.findById(courseId);

        if (!course) {
            return res.status(404).json({ message: 'Course not found.' });
        }

        // 3. --- Find the Specific Enrollment in the Array ---
        const enrollment = course.enrollments.find(
            (enrl) => enrl.user.toString() === userId
        );

        if (!enrollment) {
            return res.status(404).json({ message: 'User was not found in this course\'s enrollment list.' });
        }
        
        // --- This is a crucial check ---
        if (enrollment.status === status) {
            return res.status(200).json({ message: `User's status is already '${status}'. No changes made.` });
        }


        // 4. --- Modify the Status in JavaScript ---
        enrollment.status = status;

        // 5. --- Save the Entire Course Document ---
        // The .save() method is more reliable as it triggers Mongoose's change tracking.
        await course.save();

        // 6. --- Success Response ---
        res.status(200).json({
            message: `Enrollment status for user ${userId} has been successfully updated to '${status}'.`
        });

    } catch (error) {
        console.error('Error updating enrollment status:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};


export const deleteCourse = async (req, res) => {
    try {
        const { id: courseId } = req.params;
        
        // 1. --- ID Format Validation ---
        if (!mongoose.Types.ObjectId.isValid(courseId)) {
            return res.status(400).json({ message: 'Invalid course ID format.' });
        }

        // 2. --- Find and Delete the Course ---
        const deletedCourse = await Course.findByIdAndDelete(courseId);

        // 3. --- Handle "Not Found" Case ---
        // If findByIdAndDelete returns null, no course with that ID was found.
        if (!deletedCourse) {
            return res.status(404).json({ message: 'Course not found.' });
        }

        // 4. --- Send Success Response ---
        // It's crucial to send a response to complete the request cycle.
        res.status(200).json({
            message: `Course '${deletedCourse.title}' was successfully deleted.`,
        });

    } catch (error) {
        console.error('Error deleting course:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};



export const unenrollUserFromCourse = async (req, res) => {
    try {
        const { courseId, userId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(courseId) || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid course or user ID format.' });
        }

        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({ message: 'Course not found.' });
        }

        const enrollmentIndex = course.enrollments.findIndex(e => e.user.toString() === userId);
        if (enrollmentIndex === -1) {
            return res.status(404).json({ message: 'User is not enrolled in this course.' });
        }

        course.enrollments.splice(enrollmentIndex, 1);
        await course.save();

        res.status(200).json({
            message: 'User successfully unenrolled from the course.',
            data: course
        });
    } catch (error) {
        console.error('Error un-enrolling user:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

    export const getCourseById = async (req, res) => {
    try {
        const { id: courseId } = req.params;

        // 1. --- ID Format Validation ---
        if (!mongoose.Types.ObjectId.isValid(courseId)) {
            return res.status(400).json({ message: 'Invalid course ID format.' });
        }   
        // 2. --- Find the Course by ID ---
        const course = await Course.findById(courseId).populate('sharedBy', 'name');
        // 3. --- Handle "Not Found" ---
        if (!course) {
            return res.status(404).json({ message: 'Course not found.' });
        }
        // 4. --- Success Response ---
        res.status(200).json({
            message: 'Course retrieved successfully',
            data: course,
        });
    }
    catch (error) {
        console.error('Error fetching course by ID:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }

}


/**
 * @desc    Admin bulk-assigns a course to multiple users in a single request.
 * @route   POST /api/v1/admin/courses/:courseId/bulk-assign
 * @access  Private (Admin)
 * @body    { userIds: string[] }
 */
export const bulkAssignCourseToUsers = async (req, res) => {
    try {
        const { courseId } = req.params;
        const { userIds } = req.body;

        if (!mongoose.Types.ObjectId.isValid(courseId)) {
            return res.status(400).json({ message: 'Invalid course ID format.' });
        }
        if (!Array.isArray(userIds) || userIds.length === 0) {
            return res.status(400).json({ message: 'userIds must be a non-empty array.' });
        }

        // Validate all IDs before touching the DB
        const invalidIds = userIds.filter(id => !mongoose.Types.ObjectId.isValid(id));
        if (invalidIds.length > 0) {
            return res.status(400).json({ message: `Invalid user ID(s): ${invalidIds.join(', ')}` });
        }

        const course = await Course.findById(courseId);
        if (!course) return res.status(404).json({ message: 'Course not found.' });

        const enrolledSet = new Set(
            (course.enrollments || []).map(e => e.user.toString())
        );

        let enrolled = 0;
        let skipped = 0;

        for (const userId of userIds) {
            if (enrolledSet.has(userId)) {
                skipped++;
            } else {
                course.enrollments.push({ user: userId, status: 'sent' });
                enrolledSet.add(userId);
                enrolled++;
            }
        }

        await course.save();

        res.status(200).json({
            message: `Bulk enrollment complete. ${enrolled} enrolled, ${skipped} already enrolled (skipped).`,
            enrolled,
            skipped,
        });
    } catch (error) {
        console.error('Error bulk-assigning course:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};
