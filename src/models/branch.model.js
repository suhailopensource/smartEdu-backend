import mongoose from "mongoose";

const branchSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Branch name is required"],
    trim: true,
    minlength: 3,
    maxlength: 100,
  },
  code: {
    type: String,
    required: [true, "Branch code is required"],
    unique: true,
    trim: true,
    uppercase: true,
  },
}, {
  timestamps: true
});

export default mongoose.model("Branch", branchSchema);
