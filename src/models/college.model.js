import mongoose from "mongoose";

const collegeSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "College name is required"],
    trim: true,
    minlength: 3,
    maxlength: 100,
    unique: true,
  },
  code: {
    type: String,
    required: [true, "College code is required"],
    unique: true,
    trim: true,
    uppercase: true,
  },
}, {
  timestamps: true
});

export default mongoose.model("College", collegeSchema);
