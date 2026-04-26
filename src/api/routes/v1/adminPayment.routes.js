import express from 'express';

const adminPaymentRoutes = express.Router();



// ===============================================
// --- Admin Management of Subscription Plans ---
// ===============================================

// @route   GET /admin/plans
// @desc    Admin gets all available subscription plans
adminPaymentRoutes.get('/admin/plans', (req, res) => {
    res.send('Endpoint for admin to get all subscription plans');
});

// @route   POST /admin/plans
// @desc    Admin creates a new subscription plan
adminPaymentRoutes.post('/admin/plans', (req, res) => {
    res.send('Endpoint for admin to create a new plan');
});

// @route   PUT /admin/plans/:planId
// @desc    Admin updates an existing subscription plan
adminPaymentRoutes.put('/admin/plans/:planId', (req, res) => {
    res.send(`Endpoint for admin to update plan ${req.params.planId}`);
});


export default adminPaymentRoutes;