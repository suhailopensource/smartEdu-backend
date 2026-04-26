import express from 'express';
import { protect, isAdmin } from '../../../middlewares/admin.middleware.js';
import {
  createSemester,
  getAllSemesters,
  getSemesterById,
  updateSemester,
  deleteSemester
} from '../../controllers/v1/semester.controller.js';

const semesterRoutes = express.Router();

// Semester Management Routes
semesterRoutes.post('/semesters', createSemester);
semesterRoutes.get('/semesters', getAllSemesters);
semesterRoutes.get('/semesters/:id', getSemesterById);
semesterRoutes.put('/semesters/:id', updateSemester);
semesterRoutes.delete('/semesters/:id', deleteSemester);

export default semesterRoutes;
