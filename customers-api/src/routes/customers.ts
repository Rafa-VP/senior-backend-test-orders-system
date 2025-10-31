import express from 'express';
import customersController from '../controllers/customers';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

// Public route for registration
router.post('/', customersController.create);

// Protected routes (require JWT)
router.get('/:id', authenticateToken, customersController.getById);
router.get('/', authenticateToken, customersController.search);
router.put('/:id', authenticateToken, customersController.update);
router.delete('/:id', authenticateToken, customersController.delete);

export default router;
