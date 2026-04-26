import express from 'express';
import upload from '../../../middlewares/multer.middleware.js';
import { userAuthMiddleware } from '../../../middlewares/auth.middleware.js';
import { getMyAssignments, submitAssignment } from '../../controllers/v2/userAssignment.controller.js';
import { getAssignmentById } from '../../controllers/v1/adminAssignment.controller.js';

const userAssignmentRoutes = express.Router();

// Assignments
userAssignmentRoutes.get('/assignments/:id',userAuthMiddleware,getMyAssignments);
userAssignmentRoutes.get('/assignment/:id',userAuthMiddleware,getAssignmentById);
userAssignmentRoutes.post('/assignments/:id/submit', upload.array('assignmentPictures', 3), userAuthMiddleware,submitAssignment);

export default userAssignmentRoutes