import express from 'express';
import upload from '../../../middlewares/multer.middleware.js';
import { userAuthMiddleware } from '../../../middlewares/auth.middleware.js';
import { getMyCourseById, getMyCourses, submitCertificate } from '../../controllers/v2/userCourse.controller.js';
const userCourseRoutes = express.Router();


// Public routes
userCourseRoutes.get('/courses',userAuthMiddleware,getMyCourses);
userCourseRoutes.get('/courses/:id', userAuthMiddleware,getMyCourseById);

// Courses (get route is a part coursesRoute)
userCourseRoutes.post('/courses/:id/submit-certificate', userAuthMiddleware,upload.single('certificateUrl'), submitCertificate);

export default userCourseRoutes