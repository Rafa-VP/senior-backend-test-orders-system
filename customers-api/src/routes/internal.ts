import express from 'express';
import customersController from '../controllers/customers';
import { authenticateServiceToken } from '../middleware/auth';

const router = express.Router();

// Internal routes (require service token for inter-service communication)
router.get('/:id', authenticateServiceToken, customersController.getById);

export default router;

