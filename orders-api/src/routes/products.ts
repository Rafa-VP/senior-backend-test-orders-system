import express from 'express';
import productsController from '../controllers/products';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

// Protected routes (require JWT)
router.post('/', authenticateToken, productsController.create);
router.patch('/:id', authenticateToken, productsController.update);
router.get('/:id', authenticateToken, productsController.getById);
router.get('/', authenticateToken, productsController.search);

export default router;
