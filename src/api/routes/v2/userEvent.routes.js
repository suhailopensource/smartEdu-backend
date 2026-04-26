import express from 'express';
import upload from '../../../middlewares/multer.middleware.js';
import { userAuthMiddleware } from '../../../middlewares/auth.middleware.js';
import { getMyEventById, getMyEvents, submitEventProof } from '../../controllers/v2/userEvent.controller.js';
const userEventRoutes = express.Router();

// Public routes
userEventRoutes.get('/events', userAuthMiddleware,getMyEvents);
userEventRoutes.get('/events/:id', userAuthMiddleware,getMyEventById);
userEventRoutes.post('/events/:id/submit-proof', upload.single('attendanceProofUrl'), userAuthMiddleware,submitEventProof);



export default userEventRoutes