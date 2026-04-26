import express from 'express';
import { userAuthMiddleware } from '../../../middlewares/auth.middleware.js';

import { getUserProgress } from '../../controllers/v2/userProgress.controller.js';

const userProgressRoutes = express.Router();


userProgressRoutes.get('/progress', userAuthMiddleware, getUserProgress);

export default userProgressRoutes;