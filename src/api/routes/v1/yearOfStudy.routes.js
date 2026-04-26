import express from 'express';
import { protect, isAdmin } from '../../../middlewares/admin.middleware.js';
import {
  createYearOfStudy,
  getAllYearsOfStudy,
  getYearOfStudyById,
  updateYearOfStudy,
  deleteYearOfStudy
} from '../../controllers/v1/yearOfStudy.controller.js';

const yearOfStudyRoutes = express.Router();

// Year of Study Management Routes
yearOfStudyRoutes.post('/years-of-study',  createYearOfStudy);
yearOfStudyRoutes.get('/years-of-study', getAllYearsOfStudy);
yearOfStudyRoutes.get('/years-of-study/:id', getYearOfStudyById);
yearOfStudyRoutes.put('/years-of-study/:id',  updateYearOfStudy);
yearOfStudyRoutes.delete('/years-of-study/:id', deleteYearOfStudy);

export default yearOfStudyRoutes;
