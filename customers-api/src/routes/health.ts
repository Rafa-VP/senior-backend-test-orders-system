import express, { Request, Response } from 'express';
import sequelize from '../db/connection';

const router = express.Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    // Test database connection
    await sequelize.authenticate();
    res.json({ status: 'ok', service: 'customers-api' });
  } catch (error: any) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

export default router;
