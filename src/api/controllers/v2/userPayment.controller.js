import crypto from 'crypto';
import { razorpayInstance } from '../../../config/index.js';
import Subscription from '../../../models/subscription.model.js';
import User from '../../../models/user.model.js';


const RAZORPAY_PLANS = {
    'basic': {
        id: process.env.RAZORPAY_PLAN_ID_BASIC,
        price: 50000
    },
    'premium': {
        id: process.env.RAZORPAY_PLAN_ID_PREMIUM,
        price: 100000
    }
};

/** In-memory preview checkout sessions — no payment provider calls. */
const previewCheckoutSessions = new Map();
const PREVIEW_SESSION_TTL_MS = 20 * 60 * 1000;

function planMeta(planName) {
    const p = RAZORPAY_PLANS[planName];
    return p ? { pricePaise: p.price, priceInr: p.price / 100 } : null;
}

/** Local / preview subscriptions (no live payment provider id). */
function isPreviewBillingId(id) {
    return typeof id === 'string' && (id.startsWith('preview_') || id.startsWith('demo_'));
}


/**
 * Preview checkout: start a session without Razorpay (no charge).
 */
export const createDemoCheckout = async (req, res) => {
    try {
        const { planName } = req.body;
        const userId = req.user._id;
        const meta = planMeta(planName);
        if (!meta) {
            return res.status(400).json({ message: 'Invalid plan. Use basic or premium.' });
        }

        const existingSubscription = await Subscription.findOne({
            user: userId,
            status: 'active'
        });
        if (existingSubscription) {
            return res.status(400).json({
                message: 'You already have an active subscription. Cancel it before starting a new one.'
            });
        }

        const orderId = `preview_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
        previewCheckoutSessions.set(orderId, {
            userId: userId.toString(),
            planName,
            expiresAt: Date.now() + PREVIEW_SESSION_TTL_MS
        });

        res.status(201).json({
            message: 'Checkout started. No payment provider is called.',
            data: {
                orderId,
                planName,
                currency: 'INR',
                amountPaise: meta.pricePaise,
                amountInr: meta.priceInr,
            }
        });
    } catch (error) {
        console.error('Error creating preview checkout:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

/**
 * Preview checkout: confirm and persist subscription locally (no charge).
 */
export const completeDemoPayment = async (req, res) => {
    try {
        const orderId = req.body.orderId || req.body.demoOrderId;
        const { planName } = req.body;
        const userId = req.user._id.toString();

        const meta = planMeta(planName);
        if (!meta || !orderId) {
            return res.status(400).json({ message: 'Invalid plan or order.' });
        }

        const sess = previewCheckoutSessions.get(orderId);
        if (!sess || sess.userId !== userId || sess.planName !== planName) {
            return res.status(400).json({ message: 'Invalid or expired checkout session.' });
        }
        if (Date.now() > sess.expiresAt) {
            previewCheckoutSessions.delete(orderId);
            return res.status(400).json({ message: 'Checkout session expired. Start again.' });
        }

        const alreadyActive = await Subscription.findOne({ user: userId, status: 'active' });
        if (alreadyActive) {
            return res.status(400).json({
                message: 'You already have an active subscription.'
            });
        }

        previewCheckoutSessions.delete(orderId);

        const nextBillingDate = new Date();
        nextBillingDate.setMonth(nextBillingDate.getMonth() + 1);

        const newSubscription = await Subscription.findOneAndUpdate(
            { user: userId },
            {
                user: userId,
                planName,
                planPrice: meta.priceInr,
                status: 'active',
                startDate: new Date(),
                nextBillingDate,
                paymentProviderId: orderId
            },
            { upsert: true, new: true, runValidators: true }
        );

        res.status(200).json({
            message: 'Payment confirmed. Subscription activated.',
            data: newSubscription
        });
    } catch (error) {
        console.error('Error completing preview payment:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

export const createSubscription = async (req, res) => {
    try {
        const { planName } = req.body;
        const userId = req.user._id;


        const plan = RAZORPAY_PLANS[planName];
        if (!plan) {
            return res.status(400).json({ message: 'Invalid plan name.' });
        }


        const existingSubscription = await Subscription.findOne({
            user: userId,
            status: 'active'
        });
        if (existingSubscription) {
            return res.status(400).json({
                message: 'You already have an active subscription. Please cancel it before starting a new one.'
            });
        }


        const user = await User.findById(userId).select('name email phoneNumber');
        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }


        const razorpaySubscription = await razorpayInstance.subscriptions.create({
            plan_id: plan.id,
            customer_notify: 1,
            quantity: 1,
            total_count: 12,
            notes: {
                userId: userId.toString(),
                userEmail: user.email
            }
        });


        res.status(201).json({
            message: 'Subscription created successfully.',
            data: {
                subscriptionId: razorpaySubscription.id,
                razorpayKey: process.env.RAZORPAY_KEY_ID,
                planPrice: plan.price,
                userName: user.name,
                userEmail: user.email,
                userPhone: user.phoneNumber
            }
        });

    } catch (error) {
        console.error('Error creating subscription:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

export const verifySubscriptionPayment = async (req, res) => {
    try {
        const {
            razorpay_payment_id,
            razorpay_subscription_id,
            razorpay_signature,
            planName
        } = req.body;

        const userId = req.user._id;

        const plan = RAZORPAY_PLANS[planName];
        if (!plan) {
            return res.status(400).json({ message: 'Invalid plan name on verification.' });
        }


        const generated_signature = crypto
            .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
            .update(`${razorpay_payment_id}|${razorpay_subscription_id}`)
            .digest('hex');

        if (generated_signature !== razorpay_signature) {
            return res.status(400).json({ message: 'Invalid payment signature.' });
        }


        const sub = await razorpayInstance.subscriptions.fetch(razorpay_subscription_id);


        const nextBillingDate = new Date(sub.current_end * 1000);

        const newSubscription = await Subscription.findOneAndUpdate(
            { user: userId },
            {
                user: userId,
                planName: planName,
                planPrice: plan.price / 100,
                status: 'active',
                startDate: new Date(sub.start_at * 1000),
                nextBillingDate: nextBillingDate,
                paymentProviderId: razorpay_subscription_id
            },
            { upsert: true, new: true, runValidators: true }
        );



        res.status(200).json({
            message: 'Subscription verified and activated successfully!',
            data: newSubscription
        });

    } catch (error) {
        console.error('Error verifying subscription:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};


export const getSubscription = async (req, res) => {
    try {
        const userId = req.user._id;

        const subscription = await Subscription.findOne({ user: userId });

        if (!subscription) {
            return res.status(404).json({
                message: 'No subscription found for this user.'
            });
        }

        res.status(200).json({
            message: 'Subscription details retrieved.',
            data: subscription
        });

    } catch (error) {
        console.error('Error getting subscription:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};


export const cancelSubscription = async (req, res) => {
    try {
        const userId = req.user._id;


        const subscription = await Subscription.findOne({
            user: userId,
            status: 'active'
        });

        if (!subscription) {
            return res.status(404).json({ message: 'No active subscription found to cancel.' });
        }

        if (!isPreviewBillingId(subscription.paymentProviderId)) {
            await razorpayInstance.subscriptions.cancel(
                subscription.paymentProviderId,
                { cancel_at_cycle_end: true }
            );
        }

        subscription.status = 'canceled';
        await subscription.save();

        res.status(200).json({
            message: isPreviewBillingId(subscription.paymentProviderId)
                ? 'Subscription canceled.'
                : 'Subscription successfully canceled. It will remain active until your next billing date.',
            data: subscription
        });

    } catch (error) {
        console.error('Error canceling subscription:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};