import Branch from "../../../models/branch.model.js";
import mongoose from "mongoose";

// CREATE - Add new branch
export const createBranch = async (req, res) => {
  try {
    const { name, code } = req.body;

    if (!name || !code) {
      return res.status(400).json({ message: "Branch name and code are required." });
    }

    const existingBranch = await Branch.findOne({ code: code.toUpperCase() });

    if (existingBranch) {
      return res.status(409).json({ message: "Branch with this code already exists." });
    }

    const branch = new Branch({
      name,
      code: code.toUpperCase(),
    });

    await branch.save();

    res.status(201).json({
      message: "Branch created successfully",
      data: branch,
    });
  } catch (error) {
    console.error("Error creating branch:", error);
    res.status(500).json({ message: "An error occurred while creating the branch." });
  }
};

// READ - Get all branches
export const getAllBranches = async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const [branches, totalBranches] = await Promise.all([
      Branch.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Branch.countDocuments()
    ]);

    res.status(200).json({
      message: "Branches retrieved successfully",
      data: branches,
      pagination: {
        totalBranches,
        totalPages: Math.ceil(totalBranches / limit),
        currentPage: page,
        limit
      }
    });
  } catch (error) {
    console.error("Error fetching branches:", error);
    res.status(500).json({ message: "An error occurred while fetching branches." });
  }
};

// READ - Get branch by ID
export const getBranchById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid branch ID format." });
    }

    const branch = await Branch.findById(id).lean();

    if (!branch) {
      return res.status(404).json({ message: "Branch not found." });
    }

    res.status(200).json({
      message: "Branch retrieved successfully",
      data: branch,
    });
  } catch (error) {
    console.error("Error fetching branch:", error);
    res.status(500).json({ message: "An error occurred while fetching the branch." });
  }
};

// UPDATE - Update branch by ID
export const updateBranch = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid branch ID format." });
    }

    if (updateData.code) {
      updateData.code = updateData.code.toUpperCase();
    }

    const updatedBranch = await Branch.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!updatedBranch) {
      return res.status(404).json({ message: "Branch not found." });
    }

    res.status(200).json({
      message: "Branch updated successfully",
      data: updatedBranch,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Branch with this code already exists." });
    }
    console.error("Error updating branch:", error);
    res.status(500).json({ message: "An error occurred while updating the branch." });
  }
};

// DELETE - Delete branch by ID
export const deleteBranch = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid branch ID format." });
    }

    const deletedBranch = await Branch.findByIdAndDelete(id);

    if (!deletedBranch) {
      return res.status(404).json({ message: "Branch not found." });
    }

    res.status(200).json({
      message: "Branch deleted successfully",
      branchId: deletedBranch._id,
    });
  } catch (error) {
    console.error("Error deleting branch:", error);
    res.status(500).json({ message: "An error occurred while deleting the branch." });
  }
};
