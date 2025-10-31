import express from 'express';
import ordersController from '../controllers/orders';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

// Protected routes (require JWT)
router.post('/', authenticateToken, ordersController.create);
router.get('/:id', authenticateToken, ordersController.getById);
router.get('/', authenticateToken, ordersController.search);
router.post('/:id/confirm', authenticateToken, ordersController.confirm);
router.post('/:id/cancel', authenticateToken, ordersController.cancel);

export default router;
