import mongoose from 'mongoose';

// REFINED SUBMISSION SCHEMA
const submissionSchema = new mongoose.Schema({
  // A text field for a link (e.g., GitHub, Replit)
  linkUrl: {
    type: String,
    trim: true,
  },
  // An array to hold URLs of all uploaded images
  assignmentPictures: {
    type: [String],
    default: [],
  },
  submittedAt: {
    type: Date,
    default: Date.now,
  },
  notes: {
    type: String,
    trim: true,
  },
  deployedUrl: {
    type: String,
    trim: true,
  }
}, { _id: false });

const assignmentSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, "Assignment title is required."],
    trim: true,
  },
  description: {
    type: String,
    required: [true, "Assignment description is required."],
    trim: true,
  },
  dueDate: {
    type: Date,
    required: [true, "A due date is required."],
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    required: true,
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  status: {
    type: String,
    enum: ['pending', 'submitted', 'graded', 'late'],
    default: 'pending',
  },
  grade: {
    type: String, // Can be a letter grade (A, B) or number (85/100)
    trim: true,
  },
  feedback: {
    type: String,
    trim: true,
  },
  // The submissions array now holds objects matching the refined schema above
  submissions: [submissionSchema],
}, {
  timestamps: true
});

const Assignment = mongoose.model('Assignment', assignmentSchema);

export default Assignment;

