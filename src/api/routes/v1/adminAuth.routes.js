import express from 'express';
const adminAuthRoutes = express.Router();
import { loginAdmin } from '../../controllers/v1/adminAuth.controller.js';

adminAuthRoutes.post('/admin-login', loginAdmin);

export default adminAuthRoutes;