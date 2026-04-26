import User from '../../../models/user.model.js';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import {imagekit} from '../../../config/index.js'; // Assuming you have this config

//optimized code
export const updateUserProfile = async (req, res) => {
    try {
        // --- 1. Security Check: User can only update their own profile ---
        // req.user._id comes from your authentication middleware (e.g., protectUser)
        // req.params.id is the ID from the URL
        if (req.user._id.toString() !== req.params.id) {
            return res.status(403).json({ message: 'Forbidden. You can only update your own profile.' });
        }

        const { id: userId } = req.params;
        const updateData = req.body;

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid user ID format.' });
        }

        // --- 2. Sanitize Data: Only allow specific fields to be changed ---
        const allowedUpdates = ['name', 'dob', 'phoneNumber', 'location'];
        const sanitizedData = {};
        Object.keys(updateData).forEach(key => {
            if (allowedUpdates.includes(key)) {
                sanitizedData[key] = updateData[key];
            }
        });

        // --- 3. Handle Optional Profile Picture Upload ---
        if (req.file) {
            const uploadResult = await imagekit.upload({
                file: req.file.buffer,
                fileName: `profile_${userId}_${Date.now()}`,
                folder: '/user-profiles/'
            });
            sanitizedData.profilePic = uploadResult.url;
        }

        if (Object.keys(sanitizedData).length === 0 && !req.file) {
            return res.status(400).json({ message: 'No valid fields provided for update.' });
        }

        // --- 4. Find and Update the User ---
        const updatedUser = await User.findByIdAndUpdate(
            userId,
            sanitizedData,
            { new: true, runValidators: true }
        );

        if (!updatedUser) {
            return res.status(404).json({ message: 'User not found.' });
        }

        res.status(200).json({
            message: 'Profile updated successfully.',
            data: updatedUser,
        });

    } catch (error) {
        console.error('Error updating user profile:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};



// i gave a specified route+ controller for updating mail, to make the application more secure and structured
export const updateUserEmail = async (req, res) => {
    try {
        // --- 1. Security Check: User must match the token ---
        if (req.user._id.toString() !== req.params.id) {
            return res.status(403).json({ message: 'Forbidden. You can only update your own email.' });
        }

        const { id: userId } = req.params;
        const { email } = req.body;

        // --- 2. Validation ---
        if (!email) {
            return res.status(400).json({ message: 'Email is a required field.' });
        }
        
        // --- 3. Security Check: Ensure the new email is not already in use ---
        const existingUser = await User.findOne({ email });
        if (existingUser && existingUser._id.toString() !== userId) {
            return res.status(409).json({ message: 'This email address is already in use by another account.' });
        }

        // --- 4. Find and Update the User's Email ---
        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { email: email }, // Only update the email field
            { new: true, runValidators: true }
        );

        if (!updatedUser) {
            return res.status(404).json({ message: 'User not found.' });
        }

        res.status(200).json({
            message: 'Email updated successfully. Please note you will need to log in with this new email.',
            data: updatedUser
        });

    } catch (error) {
        if (error.name === 'ValidationError') {
            return res.status(400).json({ message: error.message });
        }
        console.error('Error updating user email:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

// NEW: Get full user profile (all fields)
export const getFullUserProfile = async (req, res) => {
    try {
        if (req.user._id.toString() !== req.params.id) {
            return res.status(403).json({ message: 'Forbidden. You can only view your own profile.' });
        }

        const user = await User.findById(req.params.id).select('-password');
        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }

        res.status(200).json({ success: true, data: user });
    } catch (error) {
        console.error('Error fetching full profile:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

// NEW: Change password
export const changePassword = async (req, res) => {
    try {
        if (req.user._id.toString() !== req.params.id) {
            return res.status(403).json({ message: 'Forbidden. You can only change your own password.' });
        }

        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ message: 'Please provide both current and new password.' });
        }
        if (newPassword.length < 6) {
            return res.status(400).json({ message: 'New password must be at least 6 characters long.' });
        }

        const user = await User.findById(req.params.id).select('+password');
        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Current password is incorrect.' });
        }

        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(newPassword, salt);
        await user.save();

        res.status(200).json({ success: true, message: 'Password changed successfully.' });
    } catch (error) {
        console.error('Error changing password:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

// NEW: Update academic info
export const updateAcademicInfo = async (req, res) => {
    try {
        if (req.user._id.toString() !== req.params.id) {
            return res.status(403).json({ message: 'Forbidden. You can only update your own profile.' });
        }

        const { id: userId } = req.params;
        const updateData = req.body;

        const allowedUpdates = ['college', 'yearOfStudy', 'semester', 'domain', 'branch'];
        const sanitizedData = {};
        Object.keys(updateData).forEach(key => {
            if (allowedUpdates.includes(key)) {
                sanitizedData[key] = updateData[key];
            }
        });

        if (Object.keys(sanitizedData).length === 0) {
            return res.status(400).json({ message: 'No valid academic fields provided for update.' });
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            sanitizedData,
            { new: true, runValidators: true }
        );

        if (!updatedUser) {
            return res.status(404).json({ message: 'User not found.' });
        }

        res.status(200).json({
            message: 'Academic info updated successfully.',
            data: updatedUser,
        });
    } catch (error) {
        console.error('Error updating academic info:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};
