import express from 'express';
import { protect, isAdmin } from '../../../middlewares/admin.middleware.js';
import {
  createBranch,
  getAllBranches,
  getBranchById,
  updateBranch,
  deleteBranch
} from '../../controllers/v1/branch.controller.js';

const branchRoutes = express.Router();

// Branch Management Routes
branchRoutes.post('/branches',createBranch);
branchRoutes.get('/branches', getAllBranches);
branchRoutes.get('/branches/:id', getBranchById);
branchRoutes.put('/branches/:id',  updateBranch);
branchRoutes.delete('/branches/:id', deleteBranch);

export default branchRoutes;
