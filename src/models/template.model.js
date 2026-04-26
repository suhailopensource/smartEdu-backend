import mongoose from 'mongoose';

const templateSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, "Template title is required."],
    trim: true,
  },
  description: {
    type: String,
    required: [true, "Template description is required."],
    trim: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    required: true,
  }
}, {
  timestamps: true
});

const Template = mongoose.model('Template', templateSchema);
export default Template;