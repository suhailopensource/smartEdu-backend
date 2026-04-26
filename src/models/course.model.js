import mongoose from 'mongoose';

//suhail bro also check this model before moving ahead

const enrollmentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', // Links to the User who enrolled
    required: true,
  },
  status: {
    type: String,
    enum: ['requested', 'rejected', 'sent', 'enrolled', 'completed', 'verified'],
    default: 'sent',
  },
  source: {
    type: String,
    enum: ['admin', 'request'],
    default: 'admin',
  },
  certificateUrl: {
    type: String,
    default: '',
  },
  recievedAt: {
    type: Date,
    default: Date.now,
  }
}, { _id: true });

const courseSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, "Course title is required."],
    trim: true,
  },
  description: {
    type: String,
    required: [true, "Course description is required."],
    trim: true,
  },
  courseUrl: {
    type: String,
    required: [true, "A URL for the course is required."],
    trim: true,
  },
  domain: {
    type: String,
    trim: true,
    default: 'General',
  },
  /** Optional: demo / bulk seed identifier (safe to omit in production) */
  seedKey: {
    type: String,
    trim: true,
    sparse: true,
    index: true,
  },
  outcomes: {
    type: [String],
    default: [],
  },
  level: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced'],
    default: 'beginner',
  },
  courseType: {
    type: String,
    enum: ['video', 'project', 'reading', 'workshop', 'mixed'],
    default: 'video',
  },
  prerequisites: {
    type: [mongoose.Schema.Types.ObjectId],
    ref: 'Course',
    default: [],
  },
  clusterId: {
    type: Number,
    default: null,
  },
  featureVector: {
    type: [Number],
    default: undefined,
  },
  typicalWeeks: {
    type: Number,
    min: 1,
    max: 52,
  },
  /** Curator note shown in UI — why this course is worth highlighting */
  spotlightNote: {
    type: String,
    trim: true,
  },
  sharedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    required: true,
  },
  enrollments: [enrollmentSchema],
}, {
  timestamps: true
});

const Course = mongoose.model('Course', courseSchema);

export default Course;