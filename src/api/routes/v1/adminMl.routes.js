import express from 'express';
import { protect, isAdmin } from '../../../middlewares/admin.middleware.js';
import { trainMlNow, getMlStatus } from '../../controllers/v1/adminMl.controller.js';

const adminMlRoutes = express.Router();

adminMlRoutes.post('/ml/train', protect, isAdmin, trainMlNow);
adminMlRoutes.get('/ml/status', protect, isAdmin, getMlStatus);

export default adminMlRoutes;
