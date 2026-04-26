import College from "../../../models/college.model.js";
import mongoose from "mongoose";

// CREATE - Add new college
export const createCollege = async (req, res) => {
  try {
    const { name, code } = req.body;

    // Validation
    if (!name || !code) {
      return res.status(400).json({ message: "College name and code are required." });
    }

    // Check if college already exists
    const existingCollege = await College.findOne({
      $or: [{ name }, { code }]
    });

    if (existingCollege) {
      return res.status(409).json({ message: "College with this name or code already exists." });
    }

    const college = new College({
      name,
      code: code.toUpperCase(),
    });

    await college.save();

    res.status(201).json({
      message: "College created successfully",
      data: college,
    });
  } catch (error) {
    console.error("Error creating college:", error);
    res.status(500).json({ message: "An error occurred while creating the college." });
  }
};

// READ - Get all colleges
export const getAllColleges = async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const [colleges, totalColleges] = await Promise.all([
      College.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      College.countDocuments()
    ]);

    res.status(200).json({
      message: "Colleges retrieved successfully",
      data: colleges,
      pagination: {
        totalColleges,
        totalPages: Math.ceil(totalColleges / limit),
        currentPage: page,
        limit
      }
    });
  } catch (error) {
    console.error("Error fetching colleges:", error);
    res.status(500).json({ message: "An error occurred while fetching colleges." });
  }
};

// READ - Get college by ID
export const getCollegeById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid college ID format." });
    }

    const college = await College.findById(id).lean();

    if (!college) {
      return res.status(404).json({ message: "College not found." });
    }

    res.status(200).json({
      message: "College retrieved successfully",
      data: college,
    });
  } catch (error) {
    console.error("Error fetching college:", error);
    res.status(500).json({ message: "An error occurred while fetching the college." });
  }
};

// UPDATE - Update college by ID
export const updateCollege = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid college ID format." });
    }

    if (updateData.code) {
      updateData.code = updateData.code.toUpperCase();
    }

    const updatedCollege = await College.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!updatedCollege) {
      return res.status(404).json({ message: "College not found." });
    }

    res.status(200).json({
      message: "College updated successfully",
      data: updatedCollege,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "College with this name or code already exists." });
    }
    console.error("Error updating college:", error);
    res.status(500).json({ message: "An error occurred while updating the college." });
  }
};

// DELETE - Delete college by ID
export const deleteCollege = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid college ID format." });
    }

    const deletedCollege = await College.findByIdAndDelete(id);

    if (!deletedCollege) {
      return res.status(404).json({ message: "College not found." });
    }

    res.status(200).json({
      message: "College deleted successfully",
      collegeId: deletedCollege._id,
    });
  } catch (error) {
    console.error("Error deleting college:", error);
    res.status(500).json({ message: "An error occurred while deleting the college." });
  }
};
