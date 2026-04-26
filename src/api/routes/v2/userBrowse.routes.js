import express from 'express';
import { userAuthMiddleware } from '../../../middlewares/auth.middleware.js';
import { browseTopCourses, requestCourse } from '../../controllers/v2/userBrowse.controller.js';

const userBrowseRoutes = express.Router();

userBrowseRoutes.get('/browse-courses', userAuthMiddleware, browseTopCourses);
userBrowseRoutes.post('/courses/:id/request', userAuthMiddleware, requestCourse);

export default userBrowseRoutes;
