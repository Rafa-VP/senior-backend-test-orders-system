import 'reflect-metadata';
import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import sequelize from './db/connection';
import customersRoutes from './routes/customers';
import internalRoutes from './routes/internal';
import authRoutes from './routes/auth';
import healthRoutes from './routes/health';
import swaggerUi from 'swagger-ui-express';
import fs from 'fs';
import path from 'path';

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize Sequelize
sequelize.authenticate().then(() => {
  console.log('Database connection established successfully.');
}).catch((error: Error) => {
  console.error('Unable to connect to the database:', error);
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/health', healthRoutes);
app.use('/auth', authRoutes);
app.use('/customers', customersRoutes);
app.use('/internal/customers', internalRoutes);

// Swagger UI
app.use('/docs', swaggerUi.serve, async (_req: Request, res: Response) => {
  const specPath = path.join(__dirname, '..', 'openapi.yaml');
  const spec = fs.readFileSync(specPath, 'utf8');
  return res.send(swaggerUi.generateHTML(JSON.parse(JSON.stringify(require('yamljs').parse(spec)))));
});

app.get('/', (req: Request, res: Response) => {
  res.json({ message: 'Customers API', version: '1.0.0' });
});

// Error handler
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error(err.stack);
  res.status(500).json({
    error: err.message || 'Internal server error',
  });
});

app.listen(PORT, () => {
  console.log(`Customers API running on port ${PORT}`);
});

export default app;
