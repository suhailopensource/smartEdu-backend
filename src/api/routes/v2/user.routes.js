import express from 'express';
import upload from '../../../middlewares/multer.middleware.js';
import { userAuthMiddleware } from '../../../middlewares/auth.middleware.js';
import { updateUserEmail, updateUserProfile, getFullUserProfile, changePassword, updateAcademicInfo } from '../../controllers/v2/user.controller.js';

const userRoutes = express.Router();

// Profile (user's route)
userRoutes.put('/profile/:id', userAuthMiddleware, upload.single('profilePic'), updateUserProfile);
userRoutes.put('/profile/:id/change-email', userAuthMiddleware, updateUserEmail);

// New profile endpoints
userRoutes.get('/profile/:id', userAuthMiddleware, getFullUserProfile);
userRoutes.put('/profile/:id/change-password', userAuthMiddleware, changePassword);
userRoutes.put('/profile/:id/academic', userAuthMiddleware, updateAcademicInfo);

export default userRoutes;