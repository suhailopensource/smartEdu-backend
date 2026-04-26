import express from 'express';
import { protect, isAdmin } from '../../../middlewares/admin.middleware.js';
import {
    getOverview,
    getTopCourses,
    getCourseAnalytics,
    getStudentAnalytics,
    listCourseRequests,
    respondToCourseRequest,
} from '../../controllers/v1/adminAnalytics.controller.js';

const adminAnalyticsRoutes = express.Router();

adminAnalyticsRoutes.get('/analytics/overview', protect, isAdmin, getOverview);
adminAnalyticsRoutes.get('/analytics/top-courses', protect, isAdmin, getTopCourses);
adminAnalyticsRoutes.get('/analytics/course/:courseId', protect, isAdmin, getCourseAnalytics);
adminAnalyticsRoutes.get('/analytics/student/:userId', protect, isAdmin, getStudentAnalytics);

adminAnalyticsRoutes.get('/course-requests', protect, isAdmin, listCourseRequests);
adminAnalyticsRoutes.put('/course-requests/:courseId/:userId', protect, isAdmin, respondToCourseRequest);

export default adminAnalyticsRoutes;
