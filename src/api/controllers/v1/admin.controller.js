import User from "../../../models/user.model.js"
import mongoose from "mongoose";

export const getAllUsers = async (req, res) => {
    try {
        // --- Optimization: Pagination ---
        // Get page and limit from query params, with default values
        const page = parseInt(req.query.page, 10) || 1;
        const limit = parseInt(req.query.limit, 10) || 10;
        const skip = (page - 1) * limit;

        // --- Optimization: Parallel DB Queries ---
        // Execute find and count queries concurrently for better performance
        const [users, totalUsers] = await Promise.all([
            User.find()
                .select('-password') // --- Security: Exclude sensitive fields ---
                .sort({ createdAt: -1 }) // Show newest users first
                .skip(skip)
                .limit(limit)
                .lean(), // .lean() for faster read-only operations in Mongoose
            User.countDocuments()
        ]);

        // --- Standardized JSON Response ---
        res.status(200).json({
            message: 'Users retrieved successfully',
            data: users,
            pagination: {
                totalUsers,
                totalPages: Math.ceil(totalUsers / limit),
                currentPage: page,
                limit
            }
        });

    } catch (error) {
        // --- Robust Error Handling ---
        console.error('Error fetching users:', error);
        res.status(500).json({ message: 'An unexpected error occurred on the server.' });
    }
};



export const getUserById = async (req, res) => {
    try {
        const { id } = req.params;

        // 1. Validate the ID format to prevent DB errors
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid user ID format.' });
        }

        // 2. Find the user by ID and exclude the password
        const user = await User.findById(id).select('-password').lean();

        // 3. Handle the "Not Found" case
        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }

        // 4. Send the successful response
        res.status(200).json({
            message: 'User retrieved successfully',
            data: user,
        });

    } catch (error) {
        // 5. Handle any unexpected server errors
        console.error('Error fetching user by ID:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};



export const updateUserByAdmin = async (req, res) => {
    try {
        const { id } = req.params;
        const updateData = req.body;

        // 1. --- ID Format Validation ---
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid user ID format.' });
        }

        // 2. --- Security: Prevent Password Updates ---
        // This endpoint should not be used to change passwords.
        // A separate, dedicated 'change-password' route is the best practice.
        // We remove the password field from the update data if it exists.
        if (updateData.password) {
            delete updateData.password;
        }

        // 3. --- Find and Update the User ---
        // We use { new: true } to get the updated document back from the query.
        // We use { runValidators: true } to ensure updates respect your schema rules (e.g., minlength).
        const updatedUser = await User.findByIdAndUpdate(id, updateData, {
            new: true,
            runValidators: true,
        }).select('-password'); // Ensure the password is not returned even if it was in the DB

        // 4. --- Handle "Not Found" ---
        if (!updatedUser) {
            return res.status(404).json({ message: 'User not found.' });
        }

        // 5. --- Success Response ---
        res.status(200).json({
            message: 'User updated successfully',
            data: updatedUser,
        });

    } catch (error) {
        // 6. --- Advanced Error Handling ---
        // Handle specific error for duplicate email (unique constraint)
        if (error.code === 11000 && error.keyPattern && error.keyPattern.email) {
            return res.status(409).json({ message: 'Email address is already in use.' });
        }

        // Handle other validation errors
        if (error.name === 'ValidationError') {
            return res.status(400).json({ message: error.message });
        }
        
        console.error('Error updating user:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};




export const deleteUser = async (req, res) => {
    try {
        const { id } = req.params;

        // 1. Validate the user ID format
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid user ID format.' });
        }

        // 2. --- TRIGGER THE HOOK ---
        // This command initiates the deletion process. Mongoose will now
        // automatically run your pre('findOneAndDelete') hook before
        // removing the user from the database.
        const deletedUser = await User.findByIdAndDelete(id);

        // 3. Handle the case where the user was not found
        if (!deletedUser) {
            return res.status(404).json({ message: 'User not found.' });
        }

        // 4. Send a success response
        res.status(200).json({
            message: 'User and all related data were deleted successfully.',
            userId: deletedUser._id,
        });

    } catch (error) {
        // This will catch errors from both the controller and the cleanup hook
        console.error('Error during user deletion process:', error);
        res.status(500).json({ message: 'An error occurred on the server during the deletion process.' });
    }
};