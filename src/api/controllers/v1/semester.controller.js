import Semester from "../../../models/semester.model.js";
import mongoose from "mongoose";

// CREATE - Add new semester
export const createSemester = async (req, res) => {
  try {
    const { semesterNumber, name, code } = req.body;

    if (!semesterNumber || !name || !code) {
      return res.status(400).json({ message: "Semester number, name and code are required." });
    }

    const existingSemester = await Semester.findOne({
      $or: [{ semesterNumber }, { code }]
    });

    if (existingSemester) {
      return res.status(409).json({ message: "Semester with this number or code already exists." });
    }

    const semester = new Semester({
      semesterNumber,
      name,
      code: code.toUpperCase(),
    });

    await semester.save();

    res.status(201).json({
      message: "Semester created successfully",
      data: semester,
    });
  } catch (error) {
    console.error("Error creating semester:", error);
    res.status(500).json({ message: "An error occurred while creating the semester." });
  }
};

// READ - Get all semesters
export const getAllSemesters = async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const [semesters, totalSemesters] = await Promise.all([
      Semester.find()
        .sort({ semesterNumber: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Semester.countDocuments()
    ]);

    res.status(200).json({
      message: "Semesters retrieved successfully",
      data: semesters,
      pagination: {
        totalSemesters,
        totalPages: Math.ceil(totalSemesters / limit),
        currentPage: page,
        limit
      }
    });
  } catch (error) {
    console.error("Error fetching semesters:", error);
    res.status(500).json({ message: "An error occurred while fetching semesters." });
  }
};

// READ - Get semester by ID
export const getSemesterById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid semester ID format." });
    }

    const semester = await Semester.findById(id).lean();

    if (!semester) {
      return res.status(404).json({ message: "Semester not found." });
    }

    res.status(200).json({
      message: "Semester retrieved successfully",
      data: semester,
    });
  } catch (error) {
    console.error("Error fetching semester:", error);
    res.status(500).json({ message: "An error occurred while fetching the semester." });
  }
};

// UPDATE - Update semester by ID
export const updateSemester = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid semester ID format." });
    }

    if (updateData.code) {
      updateData.code = updateData.code.toUpperCase();
    }

    const updatedSemester = await Semester.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!updatedSemester) {
      return res.status(404).json({ message: "Semester not found." });
    }

    res.status(200).json({
      message: "Semester updated successfully",
      data: updatedSemester,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Semester with this number or code already exists." });
    }
    console.error("Error updating semester:", error);
    res.status(500).json({ message: "An error occurred while updating the semester." });
  }
};

// DELETE - Delete semester by ID
export const deleteSemester = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid semester ID format." });
    }

    const deletedSemester = await Semester.findByIdAndDelete(id);

    if (!deletedSemester) {
      return res.status(404).json({ message: "Semester not found." });
    }

    res.status(200).json({
      message: "Semester deleted successfully",
      semesterId: deletedSemester._id,
    });
  } catch (error) {
    console.error("Error deleting semester:", error);
    res.status(500).json({ message: "An error occurred while deleting the semester." });
  }
};
