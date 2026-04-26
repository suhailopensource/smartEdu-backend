import Assignment from '../../../models/assignment.model.js';
import mongoose from 'mongoose';
import {imagekit} from "../../../config/index.js"
/**
 * @desc    Get all assignments for the currently logged-in user.
 * @route   GET /api/v2/user/assignments
 * @access  Private (User's own)
 */
export const getMyAssignments = async (req, res) => {
    try {
        // The user's ID is attached to the request object by the 'protect' middleware.
        const {id:userId} = req.params
        // Find all documents in the Assignment collection where the 'assignedTo'
        // field matches the ID of the currently logged-in user.
        const assignments = await Assignment.find({ assignedTo: userId })
            .sort({ dueDate: 1 }); // Sort by the nearest due date first for convenience

        // Send the found assignments back to the user.
        // If the user has no assignments, this will correctly return an empty array.
        res.status(200).json({
            message: 'Your assignments have been retrieved successfully.',
            count: assignments.length,
            data: assignments,
        });

    } catch (error) {
        console.error('Error fetching user assignments:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};



export const getMyAssignmentById = async (req, res) => {
    try {
        const { id: assignmentId } = req.params;
        const userId = req.user._id;

        // Validate the assignment ID format
        if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
            return res.status(400).json({ message: 'Invalid assignment ID format.' });
        }

        // --- Security: Find the assignment ONLY if it belongs to the logged-in user ---
        const assignment = await Assignment.findOne({
            _id: assignmentId,
            assignedTo: userId
        });

        // If no assignment is found, it's either non-existent or doesn't belong to the user.
        // In either case, we send a 404 to prevent information leakage.
        if (!assignment) {
            return res.status(404).json({ message: 'Assignment not found or you do not have permission to view it.' });
        }

        res.status(200).json({
            message: 'Assignment details retrieved successfully.',
            data: assignment,
        });

    } catch (error) {
        console.error('Error fetching single assignment:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};



export const submitAssignment = async (req, res) => {
    try {
        const { id: assignmentId } = req.params;
        const userId = req.user._id;
        // Get text fields from the body
        const { notes, deployedUrl, linkUrl } = req.body;

        // 1. --- Validation and Security ---
        if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
            return res.status(400).json({ message: 'Invalid assignment ID format.' });
        }

        const assignment = await Assignment.findOne({ _id: assignmentId, assignedTo: userId });
        if (!assignment) {
            return res.status(404).json({ message: 'Assignment not found or you do not have permission to submit to it.' });
        }
        if (['submitted', 'graded'].includes(assignment.status)) {
            return res.status(400).json({ message: `Cannot resubmit as its status is '${assignment.status}'.` });
        }

        let pictureUrls = [];

        // 2. --- Handle File Uploads (if they exist) ---
        if (req.files && req.files.length > 0) {
            const uploadPromises = req.files.map(file =>
                imagekit.upload({
                    file: file.buffer,
                    fileName: `submission_${userId}_${Date.now()}_${file.originalname}`,
                    folder: '/assignment-submissions/'
                })
            );
            const uploadResults = await Promise.all(uploadPromises);
            // Collect all the resulting URLs into an array
            pictureUrls = uploadResults.map(result => result.url);
        }

        // 3. --- Create a Single, Comprehensive Submission Object ---
        // This object now perfectly matches your refined submissionSchema
        const newSubmission = {
            linkUrl: linkUrl || '',
            assignmentPictures: pictureUrls, // Array of uploaded image URLs
            notes: notes || '',
            deployedUrl: deployedUrl || ''
            // 'submittedAt' is set automatically by the model's default value
        };

        // 4. --- Update the Assignment Document ---
        assignment.submissions = [newSubmission]; // Replace previous submissions with this new one
        assignment.status = (new Date() > new Date(assignment.dueDate)) ? 'late' : 'submitted';

        // 5. --- Save and Respond ---
        const updatedAssignment = await assignment.save();

        res.status(200).json({
            message: 'Assignment submitted successfully.',
            data: updatedAssignment
        });

    } catch (error) {
        console.error('Error submitting assignment:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

