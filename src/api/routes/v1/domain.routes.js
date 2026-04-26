import express from 'express';
import { protect, isAdmin } from '../../../middlewares/admin.middleware.js';
import {
  createDomain,
  getAllDomains,
  getDomainById,
  updateDomain,
  deleteDomain
} from '../../controllers/v1/domain.controller.js';

const domainRoutes = express.Router();

// Domain Management Routes
domainRoutes.post('/domains', createDomain);
domainRoutes.get('/domains', getAllDomains);
domainRoutes.get('/domains/:id', getDomainById);
domainRoutes.put('/domains/:id',  updateDomain);
domainRoutes.delete('/domains/:id', deleteDomain);

export default domainRoutes;
