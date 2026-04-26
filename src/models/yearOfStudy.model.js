import mongoose from "mongoose";

const yearOfStudySchema = new mongoose.Schema({
  year: {
    type: Number,
    required: [true, "Year is required"],
    min: 1
  },
}, {
  timestamps: true
});

export default mongoose.model("YearOfStudy", yearOfStudySchema);
