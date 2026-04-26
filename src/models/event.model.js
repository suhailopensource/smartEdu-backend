import mongoose from 'mongoose';

//suhail bro also check this model before moving ahead

const attendeeSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', // Links to the User who is attending
    required: true,
  },
  status: {
    type: String,
    enum: ['suggested', 'attended', 'verified'],
    default: 'suggested',
  },
  attendanceProofUrl: {
    type: String, // URL of the uploaded proof of attendance
    default: '',
  },
}, { _id: true });

const eventSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, "Event title is required."],
    trim: true,
  },
  description: {
    type: String,
    required: [true, "Event description is required."],
    trim: true,
  },
  eventType: {
    type: String,
    enum: ['hackathon', 'symposium', 'webinar', 'conference','workshop','meetup'],
    required: [true, "Event type is required."],
  },
  eventPicture:
  {
    type:String,
    required:true,
    default:"https://example.com/default-avatar.png"

  },
  eventUrl: {
    type: String,
    trim: true,
    required:false
  },
  suggestedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin', // Links to the Admin who suggested the event
    required: true,
  },
  // An array to track all users who are suggested or attending this event
  attendees: [attendeeSchema],
}, {
  timestamps: true // Automatically adds createdAt and updatedAt
});

const Event = mongoose.model('Event', eventSchema);

export default Event;