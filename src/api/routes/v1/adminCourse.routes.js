import express from 'express';
import { isAdmin, protect } from '../../../middlewares/admin.middleware.js';
import { getCourseById, assignCourseToUser, bulkAssignCourseToUsers, createCourse, deleteCourse, getAllCourses, getCoursesForUser, unenrollUserFromCourse, updateCourse, updateEnrollmentStatus } from '../../controllers/v1/adminCourse.controller.js';
const adminCourseRoutes = express.Router();

// Admin routes
adminCourseRoutes.post('/courses', protect,isAdmin,createCourse);
adminCourseRoutes.post('/courses/:courseId/assign', protect,isAdmin,assignCourseToUser);
adminCourseRoutes.post('/courses/:courseId/bulk-assign', protect,isAdmin,bulkAssignCourseToUsers);

adminCourseRoutes.get('/courses',protect,isAdmin,getAllCourses)
adminCourseRoutes.get('/courses/user/:id',protect,isAdmin,getCoursesForUser)
adminCourseRoutes.get('/courses/:id', protect,isAdmin,getCourseById);

adminCourseRoutes.put('/course/:id',protect,isAdmin,updateCourse);
adminCourseRoutes.put('/course/status/:id',protect,isAdmin,updateEnrollmentStatus);

adminCourseRoutes.delete('/courses/:courseId/enrollments/:userId', protect,isAdmin,unenrollUserFromCourse);
adminCourseRoutes.delete('/course/:id', protect,isAdmin,deleteCourse);



// to submit cirtificate for a course check userRoutes 

export default adminCourseRoutes;