import mongoose from 'mongoose';

// bro just gave required fields and basic structure, you can add more fields according to razorpay modifications.

const subscriptionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', // Links to the User who is subscribed
    required: true,
    unique: true, // Typically, a user has only one active subscription
  },
  planName: {
    type: String,
    enum: ['free', 'basic', 'premium'], // The different subscription tiers
    required: [true, "A plan name is required."],
  },
  planPrice: {
    type: Number,
    required: [true, "A price for the plan is required."],
    default: 0,
  },
  status: {
    type: String,
    enum: ['active', 'canceled', 'past_due'],
    default: 'active',
  },
  startDate: {
    type: Date,
    default: Date.now,
  },
  // The date when the next payment is due or the subscription expires
  nextBillingDate: {
    type: Date,
    required: true,
  },

  // Optional: Store the ID from your payment provider (e.g., Stripe, Razorpay)
  paymentProviderId: {
    type: String,
    trim: true,
  }
}, {
  timestamps: true // Automatically adds createdAt and updatedAt
});

const Subscription = mongoose.model('Subscription', subscriptionSchema);

export default Subscription;