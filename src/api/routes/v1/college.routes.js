import express from 'express';
import { protect, isAdmin } from '../../../middlewares/admin.middleware.js';
import {
  createCollege,
  getAllColleges,
  getCollegeById,
  updateCollege,
  deleteCollege
} from '../../controllers/v1/college.controller.js';

const collegeRoutes = express.Router();

// College Management Routes
collegeRoutes.post('/colleges', createCollege);
collegeRoutes.get('/colleges', getAllColleges);
collegeRoutes.get('/colleges/:id',  getCollegeById);
collegeRoutes.put('/colleges/:id',  updateCollege);
collegeRoutes.delete('/colleges/:id',deleteCollege);

export default collegeRoutes;
