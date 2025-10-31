import { Request, Response } from 'express';
import { Customer } from '../models/Customer';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretjelou';

const authController = {
  async login(req: Request, res: Response): Promise<void> {
    try {
      // Validate request body
      const loginSchema = z.object({
        email: z.string().email('Invalid email format'),
        password: z.string().min(1, 'Password is required'),
      });

      const { email, password } = loginSchema.parse(req.body);

      // Find customer by email
      const customer = await Customer.findOne({ where: { email } });

      if (!customer) {
        res.status(401).json({ error: 'Invalid credentials' });
        return;
      }

      // Verify password
      const isValidPassword = await bcrypt.compare(password, customer.password);

      if (!isValidPassword) {
        res.status(401).json({ error: 'Invalid credentials' });
        return;
      }

      // Generate JWT token
      const token = jwt.sign(
        {
          userId: customer.id,
          email: customer.email,
          name: customer.name,
        },
        JWT_SECRET,
        { expiresIn: '7d' }
      );

      res.json({
        token,
        customer: {
          id: customer.id,
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
        },
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Validation failed', details: error.errors });
        return;
      }
      res.status(500).json({ error: error.message });
    }
  },
};

export default authController;

