import mongoose from "mongoose";

const semesterSchema = new mongoose.Schema({
  semesterNumber: {
    type: Number,
    required: [true, "Semester number is required"],
    min: 1,
    max: 8,
  },
  name: {
    type: String,
    required: [true, "Semester name is required"],
    trim: true,
  },
  code: {
    type: String,
    required: [true, "Semester code is required"],
    unique: true,
    trim: true,
    uppercase: true,
  },
}, {
  timestamps: true
});

export default mongoose.model("Semester", semesterSchema);
