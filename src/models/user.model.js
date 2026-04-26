import mongoose from "mongoose";

// You must import the models you need to clean up.
import Assignment from "./assignment.model.js";
import Course from "./course.model.js"
import Event from "./event.model.js";
import Subscription from "./subscription.model.js";

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Name is a required field."],
    trim: true,
    minlength: 3,
    maxlength: 50,
  },
  email: {
    type: String,
    required: [true, "Email is a required field."],
    trim: true,
    unique: true,
    lowercase: true,
    // Allow modern / institutional TLDs (e.g. .education), not only 2–3 letter TLDs.
    match: [/^\w+([.-]?\w+)*@[\w.-]+\.[a-zA-Z]{2,}$/, 'Please fill a valid email address'],
  },
  password: {
    type: String,
    required: [true, "Password is a required field."],
    minlength: 6,
    select: false,
  },
  dob: {
    type: Date,
    required: [true, "Date of birth is a required field."],
  },
  phoneNumber: {
    type: String,
    required: [true, "Phone Number is required."]
  },
  location: {
    type: String,
    required: [true, "Location is a required field."],
    trim: true,
  },
  profilePic: {
    type: String,
  },
  college:{
    type: String,
    required: [true, "College is a required field."],
    trim: true,
  },
  yearOfStudy: {
    type: String,
    required: [true, "Year of Study is a required field."],
    min: 1,
    max: 10,
  },
  semester: {
    type: String,
    required: [true, "Semester is a required field."],  
    min: 1,
  },
  domain:{
    type: String,
    required: [true, "Domain is a required field."],
    trim: true,
  },
  branch:{
    type: String,
    required: [true, "Branch is a required field."],
    trim: true,
  },
  recommendedCourseIds: {
    type: [mongoose.Schema.Types.ObjectId],
    ref: 'Course',
    default: [],
  },
  recommendationReasons: {
    type: [
      new mongoose.Schema(
        {
          courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
          reasons: [String],
        },
        { _id: false }
      ),
    ],
    default: [],
  },
  preferredClusterId: {
    type: Number,
    default: null,
  },
  mlUpdatedAt: {
    type: Date,
    default: null,
  },
}, {
  timestamps: true,
});


// --- MONGOOSE MIDDLEWARE ---

// HOOK 1: Runs before a new user document is saved (`.save()`).
userSchema.pre('save', function (next) {
  if (this.isNew && !this.profilePic) {
    const formattedName = this.name.split(' ').join('+');
    this.profilePic = `https://ui-avatars.com/api/?name=${formattedName}&background=random`;
  }
  next();
});

// HOOK 2: Runs before a user document is deleted (`.findOneAndDelete()`).
userSchema.pre('findOneAndDelete', async function (next) {
  try {
    const userId = this.getQuery()['_id'];

    // Action 1: Delete all assignments linked to this user.
    await Assignment.deleteMany({ assignedTo: userId });

    // Action 2: Remove this user from any course they are enrolled in.
    await Course.updateMany(
      { 'enrollments.user': userId },
      { $pull: { enrollments: { user: userId } } }
    );

    // Action 3: Remove this user from any event they are an attendee of.
    await Event.updateMany(
      { 'attendees.user': userId },
      { $pull: { attendees: { user: userId } } }
    );

    // Action 4: Delete all subscriptions linked to this user.
    await Subscription.deleteMany({ user: userId });

    next();
  } catch (error) {
    next(error);
  }
});


// --- MODEL COMPILATION ---
const User = mongoose.model('User', userSchema);

export default User;
