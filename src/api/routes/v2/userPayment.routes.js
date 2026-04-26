import express from 'express';
import { userAuthMiddleware } from '../../../middlewares/auth.middleware.js';
import {
    createSubscription,
    verifySubscriptionPayment,
    getSubscription,
    cancelSubscription,
    createDemoCheckout,
    completeDemoPayment,
} from '../../controllers/v2/userPayment.controller.js';

const userPaymentRoutes = express.Router();

// ===============================================
// --- User-POV Subscription Routes ---
// ===============================================

// @route   POST /subscribe/preview/create-checkout
// @desc    Preview checkout (no Razorpay / no charge)
userPaymentRoutes.post(
    '/subscribe/preview/create-checkout',
    userAuthMiddleware,
    createDemoCheckout
);

// @route   POST /subscribe/preview/complete
// @desc    Complete preview checkout and activate subscription locally
userPaymentRoutes.post(
    '/subscribe/preview/complete',
    userAuthMiddleware,
    completeDemoPayment
);

// @route   POST /subscribe/create-subscription
// @desc    Step 1: User creates a subscription on Razorpay
userPaymentRoutes.post(
    '/subscribe/create-subscription',
    userAuthMiddleware,
    createSubscription
);

// @route   POST /subscribe/verify-payment
// @desc    Step 2: User verifies the payment to activate their subscription
userPaymentRoutes.post(
    '/subscribe/verify-payment',
    userAuthMiddleware,
    verifySubscriptionPayment
);

// @route   GET /subscription
// @desc    User gets their own subscription status
userPaymentRoutes.get(
    '/subscription',
    userAuthMiddleware,
    getSubscription
);

// @route   DELETE /subscription
// @desc    User cancels their own subscription
userPaymentRoutes.delete(
    '/subscription',
    userAuthMiddleware,
    cancelSubscription
);


export default userPaymentRoutes;