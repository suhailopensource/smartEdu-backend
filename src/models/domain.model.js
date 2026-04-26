import mongoose from "mongoose";

const domainSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Domain name is required"],
    trim: true,
    minlength: 3,
    maxlength: 100,
    unique: true,
  },
  code: {
    type: String,
    required: [true, "Domain code is required"],
    unique: true,
    trim: true,
    uppercase: true,
  },
}, {
  timestamps: true
});

export default mongoose.model("Domain", domainSchema);
