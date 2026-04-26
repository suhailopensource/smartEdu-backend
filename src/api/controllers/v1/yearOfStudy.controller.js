import YearOfStudy from "../../../models/yearOfStudy.model.js";
import mongoose from "mongoose";

// CREATE - Add new year of study
export const createYearOfStudy = async (req, res) => {
  try {
    const { year } = req.body;

    if (!year) {
      return res.status(400).json({ message: "Year is required." });
    }

    const existingYear = await YearOfStudy.findOne({ year });

    if (existingYear) {
      return res.status(409).json({ message: "Year of study already exists." });
    }

    const yearOfStudy = new YearOfStudy({ year });

    await yearOfStudy.save();

    res.status(201).json({
      message: "Year of study created successfully",
      data: yearOfStudy,
    });
  } catch (error) {
    console.error("Error creating year of study:", error);
    res.status(500).json({ message: "An error occurred while creating the year of study." });
  }
};

// READ - Get all years of study
export const getAllYearsOfStudy = async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const [yearsOfStudy, totalYears] = await Promise.all([
      YearOfStudy.find()
        .sort({ year: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      YearOfStudy.countDocuments()
    ]);

    res.status(200).json({
      message: "Years of study retrieved successfully",
      data: yearsOfStudy,
      pagination: {
        totalYears,
        totalPages: Math.ceil(totalYears / limit),
        currentPage: page,
        limit
      }
    });
  } catch (error) {
    console.error("Error fetching years of study:", error);
    res.status(500).json({ message: "An error occurred while fetching years of study." });
  }
};

// READ - Get year of study by ID
export const getYearOfStudyById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid year of study ID format." });
    }

    const yearOfStudy = await YearOfStudy.findById(id).lean();

    if (!yearOfStudy) {
      return res.status(404).json({ message: "Year of study not found." });
    }

    res.status(200).json({
      message: "Year of study retrieved successfully",
      data: yearOfStudy,
    });
  } catch (error) {
    console.error("Error fetching year of study:", error);
    res.status(500).json({ message: "An error occurred while fetching the year of study." });
  }
};

// UPDATE - Update year of study by ID
export const updateYearOfStudy = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid year of study ID format." });
    }

    const updatedYearOfStudy = await YearOfStudy.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!updatedYearOfStudy) {
      return res.status(404).json({ message: "Year of study not found." });
    }

    res.status(200).json({
      message: "Year of study updated successfully",
      data: updatedYearOfStudy,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Year of study already exists." });
    }
    console.error("Error updating year of study:", error);
    res.status(500).json({ message: "An error occurred while updating the year of study." });
  }
};

// DELETE - Delete year of study by ID
export const deleteYearOfStudy = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid year of study ID format." });
    }

    const deletedYearOfStudy = await YearOfStudy.findByIdAndDelete(id);

    if (!deletedYearOfStudy) {
      return res.status(404).json({ message: "Year of study not found." });
    }

    res.status(200).json({
      message: "Year of study deleted successfully",
      yearOfStudyId: deletedYearOfStudy._id,
    });
  } catch (error) {
    console.error("Error deleting year of study:", error);
    res.status(500).json({ message: "An error occurred while deleting the year of study." });
  }
};
