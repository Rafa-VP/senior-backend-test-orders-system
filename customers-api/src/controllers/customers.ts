import { Request, Response } from 'express';
import { Op } from 'sequelize';
import { Customer, CustomerCreationAttributes } from '../models/Customer';
import {
  createCustomerSchema,
  updateCustomerSchema,
  searchCustomersSchema,
  CreateCustomerInput,
  UpdateCustomerInput,
} from '../schemas/customer.schema';
import { z } from 'zod';
import bcrypt from 'bcrypt';

const customersController = {
  async getById(req: Request, res: Response): Promise<void> {
    try {
      // Validate params
      const paramsSchema = z.object({
        id: z.string().regex(/^\d+$/, 'ID must be a number'),
      });

      const validatedParams = paramsSchema.parse(req.params);
      const customer = await Customer.findByPk(validatedParams.id);

      if (!customer) {
        res.status(404).json({ error: 'Customer not found' });
        return;
      }

      res.json(customer);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Validation failed', details: error.errors });
        return;
      }
      res.status(500).json({ error: error.message });
    }
  },

  async search(req: Request, res: Response): Promise<void> {
    try {
      // Validate query params
      const validatedQuery = searchCustomersSchema.parse(req.query);
      const { search, cursor, limit = '10' } = validatedQuery;
      const limitNum = parseInt(limit, 10);

      // Additional validation
      if (limitNum > 100) {
        res.status(400).json({ error: 'Limit cannot exceed 100' });
        return;
      }

      const where: any = {};

      if (search) {
        where[Op.or] = [
          { name: { [Op.like]: `%${search}%` } },
          { email: { [Op.like]: `%${search}%` } },
        ];
      }

      if (cursor) {
        const cursorNum = parseInt(cursor, 10);
        if (isNaN(cursorNum)) {
          res.status(400).json({ error: 'Invalid cursor format' });
          return;
        }
        where.id = { [Op.gt]: cursorNum };
      }

      const customers = await Customer.findAll({
        where,
        limit: limitNum + 1,
        order: [['id', 'ASC']],
      });

      const hasMore = customers.length > limitNum;
      const results = hasMore ? customers.slice(0, limitNum) : customers;
      const nextCursor = hasMore ? results[results.length - 1].id : null;

      res.json({
        data: results,
        nextCursor,
        hasMore,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Validation failed', details: error.errors });
        return;
      }
      res.status(500).json({ error: error.message });
    }
  },

  async create(req: Request, res: Response): Promise<void> {
    try {
      // Validate request body
      const validatedData: CreateCustomerInput = createCustomerSchema.parse(req.body);

      // Hash password
      const hashedPassword = await bcrypt.hash(validatedData.password, 10);

      const customerData: CustomerCreationAttributes = {
        name: validatedData.name,
        email: validatedData.email,
        password: hashedPassword,
        phone: validatedData.phone || '',
      };

      const customer = await Customer.create(customerData);

      // Don't return password in response
      const { password, ...customerWithoutPassword } = customer.toJSON();

      res.status(201).json(customerWithoutPassword);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Validation failed', details: error.errors });
        return;
      }
      if (error.name === 'SequelizeUniqueConstraintError') {
        res.status(409).json({ error: 'Email already exists' });
        return;
      }
      res.status(500).json({ error: error.message });
    }
  },

  async update(req: Request, res: Response): Promise<void> {
    try {
      // Validate params
      const paramsSchema = z.object({
        id: z.string().regex(/^\d+$/, 'ID must be a number'),
      });
      const validatedParams = paramsSchema.parse(req.params);

      // Validate request body
      const validatedData: UpdateCustomerInput = updateCustomerSchema.parse(req.body);

      const customer = await Customer.findByPk(validatedParams.id);

      if (!customer) {
        res.status(404).json({ error: 'Customer not found' });
        return;
      }

      const updateData: any = {
        name: validatedData.name,
        email: validatedData.email,
        phone: validatedData.phone,
      };

      // Hash password if provided
      if (validatedData.password) {
        updateData.password = await bcrypt.hash(validatedData.password, 10);
      }

      await customer.update(updateData);
      await customer.reload();

      // Don't return password in response
      const { password, ...customerWithoutPassword } = customer.toJSON();

      res.json(customerWithoutPassword);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Validation failed', details: error.errors });
        return;
      }
      if (error.name === 'SequelizeUniqueConstraintError') {
        res.status(409).json({ error: 'Email already exists' });
        return;
      }
      res.status(500).json({ error: error.message });
    }
  },

  async delete(req: Request, res: Response): Promise<void> {
    try {
      // Validate params
      const paramsSchema = z.object({
        id: z.string().regex(/^\d+$/, 'ID must be a number'),
      });
      const validatedParams = paramsSchema.parse(req.params);

      const customer = await Customer.findByPk(validatedParams.id);

      if (!customer) {
        res.status(404).json({ error: 'Customer not found' });
        return;
      }

      // Soft delete
      await customer.destroy();

      res.status(204).send();
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Validation failed', details: error.errors });
        return;
      }
      res.status(500).json({ error: error.message });
    }
  },
};

export default customersController;