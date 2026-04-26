import Assignment from "../../../models/assignment.model.js";
import User from '../../../models/user.model.js';
import mongoose from 'mongoose';
import Template from '../../../models/template.model.js';



export const createAssignment = async (req, res) => {
    try {
        const { title, description, dueDate, assignedTo } = req.body;

        // 1. --- Basic Validation ---
        if (!title || !description || !dueDate || !assignedTo) {
            return res.status(400).json({ message: 'Please provide title, description, dueDate, and assignedTo user ID.' });
        }

        // 2. --- ID & User Existence Validation ---
        // First, check if the provided user ID is in a valid format.
        if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
            return res.status(400).json({ message: 'Invalid user ID format for assignedTo.' });
        }

        // Then, check if a user with that ID actually exists in the database.
        const userExists = await User.findById(assignedTo);
        if (!userExists) {
            return res.status(404).json({ message: 'The user you are trying to assign to does not exist.' });
        }

        // 3. --- Create and Save the Assignment ---
        const newAssignment = new Assignment({
            title,
            description,
            dueDate,
            assignedTo, // The ID of the user receiving the assignment
            createdBy: req.admin._id // The ID of the admin creating it (from middleware)
        });

        const savedAssignment = await newAssignment.save();

        // 4. --- Success Response ---
        res.status(201).json({
            message: 'Assignment created successfully.',
            data: savedAssignment
        });

    } catch (error) {
        // --- Error Handling ---
        console.error('Error creating assignment:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};


export const getAssignmentsOfUser = async (req, res) => {
    try {
        // 1. Get the User's ID from the URL.
        const { id: userId } = req.params;

        // 2. Validate that the ID is in a valid format.
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'The provided user ID is not in a valid format.' });
        }

        // 3. Perform the main task: Find all assignments for that user.
        // The unnecessary .populate() has been removed as you correctly pointed out.
        const assignments = await Assignment.find({ assignedTo: userId })
            .sort({ createdAt: -1 });

        // 4. Send the response.
        res.status(200).json({
            message: `Assignments retrieved successfully for user ${userId}`,
            count: assignments.length,
            data: assignments,
        });

    } catch (error) {
        console.error('Error fetching assignments for user:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};



export const getAssignmentById = async (req, res) => {
    try {
        // 1. Get the Assignment ID from the URL.
        const { id: assignmentId } = req.params;

        // 2. Validate the ID format.
        if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
            return res.status(400).json({ message: 'Invalid assignment ID format.' });
        }

        // 3. Find the assignment and populate it with the user's details.
        // This is useful so the admin knows who the assignment belongs to.
        const assignment = await Assignment.findById(assignmentId)
            .populate('assignedTo', 'name email profilePic'); // Get the user's name, email, and picture

        // 4. Handle the "Not Found" case.
        if (!assignment) {
            return res.status(404).json({ message: 'Assignment not found.' });
        }

        // 5. Send the successful response.
        res.status(200).json({
            message: 'Assignment retrieved successfully',
            data: assignment,
        });

    } catch (error) {
        console.error('Error fetching assignment by ID:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};


//update title,description,status,lastDate of the assignment
export const updateAssignmentByAdmin = async (req, res) => {
    try {
        const { id: assignmentId } = req.params;
        const updateData = req.body;

        // 1. --- ID Format Validation ---
        if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
            return res.status(400).json({ message: 'Invalid assignment ID format.' });
        }

        // 2. --- Input Validation ---
        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({ message: 'Request body cannot be empty. Please provide fields to update.' });
        }

        // 3. --- Security: Sanitize the update data ---
        // Prevent critical fields from being changed via this endpoint.
        const forbiddenFields = ['assignedTo', 'createdBy', 'submissions', '_id'];
        forbiddenFields.forEach(field => delete updateData[field]);
        // you are deleting the forbidden key value pairs in the updateData object

        // 4. --- Find and Update the Assignment ---
        // { new: true } returns the document *after* the update is applied.
        // { runValidators: true } ensures the update respects your schema rules (like the 'status' enum).
        const updatedAssignment = await Assignment.findByIdAndUpdate(
            assignmentId,
            updateData,
            { new: true, runValidators: true }
        ).populate('assignedTo', 'name email'); // Populate for a complete response

        // 5. --- Handle "Not Found" ---
        if (!updatedAssignment) {
            return res.status(404).json({ message: 'Assignment not found.' });
        }

        // 6. --- Success Response ---
        res.status(200).json({
            message: 'Assignment updated successfully',
            data: updatedAssignment,
        });

    } catch (error) {
        // --- Specific Error Handling ---
        if (error.name === 'ValidationError') {
            return res.status(400).json({ message: error.message });
        }
        console.error('Error updating assignment:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};





export const deleteAssignment = async (req, res) => {
    try {
        const { id: assignmentId } = req.params;

        // 1. Validate the ID format
        if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
            return res.status(400).json({ message: 'Invalid assignment ID format.' });
        }

        // 2. Find and delete the assignment
        const deletedAssignment = await Assignment.findByIdAndDelete(assignmentId);

        // 3. Handle case where assignment is not found
        if (!deletedAssignment) {
            return res.status(404).json({ message: 'Assignment not found.' });
        }

        // 4. Send success response
        res.status(200).json({
            message: `Assignment '${deletedAssignment.title}' was successfully deleted.`
        });

    } catch (error) {
        console.error('Error deleting assignment:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

export const gradeAssignment = async (req, res) => {
    try {
        const { id: assignmentId } = req.params;
        const { grade, feedback } = req.body;

        if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
            return res.status(400).json({ message: 'Invalid assignment ID format.' });
        }

        if (!grade) {
            return res.status(400).json({ message: 'Grade is required.' });
        }

        const assignment = await Assignment.findByIdAndUpdate(
            assignmentId,
            {
                grade,
                feedback,
                status: 'graded'
            },
            { new: true, runValidators: true }
        ).populate('assignedTo', 'name email');

        if (!assignment) {
            return res.status(404).json({ message: 'Assignment not found.' });
        }

        res.status(200).json({
            message: 'Assignment graded successfully',
            data: assignment,
        });

    } catch (error) {
        console.error('Error grading assignment:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};



    export const bulkAssign = async (req, res) => {
  const { templateId, userIds, dueDate } = req.body;

  try {
    // 1. Fetch the template details
    const template = await AssignmentTemplate.findById(templateId);
    
    // 2. Create an array of assignment objects
    const assignments = userIds.map(userId => ({
      title: template.title,
      description: template.description,
      dueDate: dueDate,
      assignedTo: userId,
      createdBy: req.admin.id,
      status: 'pending'
    }));

    // 3. Bulk insert into the Assignments collection
    await Assignment.insertMany(assignments);

    res.status(201).json({ message: `Successfully assigned to ${userIds.length} students.` });
  } catch (error) {
    res.status(500).json({ message: "Bulk assignment failed." });
  }
};

export const getTemplates = async (req, res) => {
  try {
    const templates = await Template.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: templates });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch templates" });
  }
};

// controllers/adminAssignmentController.js

export const createTemplate = async (req, res) => {
  const { title, description } = req.body;
  
  try {
    // 1. Determine the admin ID based on your middleware's setup
    // Check if it's req.user or req.admin, and if it's ._id or .id
    const adminId = req.user?._id || req.user?.id || req.admin?._id || req.admin?.id;

    if (!adminId) {
      return res.status(401).json({ message: "Admin authentication failed. User not found in request." });
    }

    const template = await Template.create({
      title,
      description,
      createdBy: adminId 
    });

    res.status(201).json({ success: true, data: template });
  } catch (error) {
    console.error("Create Template Error:", error);
    res.status(400).json({ message: error.message });
  }
};

export const bulkAssignTemplate = async (req, res) => {
  const { templateId, userIds, dueDate } = req.body;

  try {
    const adminId = req.user?._id || req.user?.id || req.admin?._id || req.admin?.id;

    const template = await Template.findById(templateId);
    if (!template) return res.status(404).json({ message: "Template not found" });

    const assignmentObjects = userIds.map(userId => ({
      title: template.title,
      description: template.description,
      dueDate: dueDate,
      assignedTo: userId,
      createdBy: adminId, // Use the detected adminId
      status: 'pending'
    }));

    await Assignment.insertMany(assignmentObjects);

    res.status(201).json({ 
      success: true, 
      message: `Successfully assigned to ${userIds.length} students.` 
    });
  } catch (error) {
    res.status(500).json({ message: "Bulk assignment failed", error: error.message });
  }
};