import express from 'express';
import { isAdmin, protect } from '../../../middlewares/admin.middleware.js';
import { deleteUser, getAllUsers,getUserById, updateUserByAdmin } from '../../controllers/v1/admin.controller.js';
const adminRoutes = express.Router();

// User Management
adminRoutes.get('/users',protect,isAdmin,getAllUsers);
adminRoutes.get('/users/:id',protect,isAdmin,getUserById );
adminRoutes.put('/users/:id', protect,isAdmin, updateUserByAdmin);
adminRoutes.delete('/users/:id', protect,isAdmin,deleteUser);


// course and event creation done at their respective routes

export default adminRoutes;