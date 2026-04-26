import express from 'express';
import {protect,isAdmin} from "../../../middlewares/admin.middleware.js"
import { createAssignment, deleteAssignment, getAssignmentById, getAssignmentsOfUser, updateAssignmentByAdmin, bulkAssign, getTemplates, createTemplate, bulkAssignTemplate, gradeAssignment } from '../../controllers/v1/adminAssignment.controller.js';
const adminAssignmentRoutes = express.Router();


// --- Assignment Management ---
adminAssignmentRoutes.post('/assignments',protect,isAdmin,createAssignment);
adminAssignmentRoutes.get('/assignments/:id', protect,isAdmin,getAssignmentsOfUser);
adminAssignmentRoutes.get('/assignment/:id',protect,isAdmin,getAssignmentById)
adminAssignmentRoutes.put('/assignment/:id/grade', protect, isAdmin, gradeAssignment); // New route for grading
adminAssignmentRoutes.put("/assignments/:id",protect,isAdmin,updateAssignmentByAdmin)
adminAssignmentRoutes.delete("/assignment/:id",protect,isAdmin,deleteAssignment)
adminAssignmentRoutes.post("/assignments/bulk-assign",protect,isAdmin,bulkAssign)
// --- Template Management ---
adminAssignmentRoutes.get('/templates',protect,isAdmin,getTemplates);
adminAssignmentRoutes.post('/templates',protect,isAdmin,createTemplate);
adminAssignmentRoutes.post('/templates/bulk-assign',protect,isAdmin,bulkAssignTemplate);
export default adminAssignmentRoutes
