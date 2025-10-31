import { Request, Response } from 'express';
import { Op } from 'sequelize';
import { Product, ProductCreationAttributes } from '../models/Product';
import {
  createProductSchema,
  updateProductSchema,
  searchProductsSchema,
} from '../schemas/product.schema';
import { z } from 'zod';

const productsController = {
  async create(req: Request, res: Response): Promise<void> {
    try {
      // Validate request body
      const validatedData = createProductSchema.parse(req.body);

      const productData: ProductCreationAttributes = {
        sku: validatedData.sku,
        name: validatedData.name,
        priceCents: validatedData.price_cents,
        stock: validatedData.stock,
      };

      const product = await Product.create(productData);

      res.status(201).json(product);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Validation failed', details: error.errors });
        return;
      }
      if (error.name === 'SequelizeUniqueConstraintError') {
        res.status(409).json({ error: 'SKU already exists' });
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
      const validatedData = updateProductSchema.parse(req.body);

      const product = await Product.findByPk(validatedParams.id);

      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }

      const updates: any = {};
      if (validatedData.price_cents !== undefined) {
        updates.priceCents = validatedData.price_cents;
      }
      if (validatedData.stock !== undefined) {
        updates.stock = validatedData.stock;
      }

      await product.update(updates);
      await product.reload();

      res.json(product);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Validation failed', details: error.errors });
        return;
      }
      res.status(500).json({ error: error.message });
    }
  },

  async getById(req: Request, res: Response): Promise<void> {
    try {
      // Validate params
      const paramsSchema = z.object({
        id: z.string().regex(/^\d+$/, 'ID must be a number'),
      });
      const validatedParams = paramsSchema.parse(req.params);

      const product = await Product.findByPk(validatedParams.id);

      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }

      res.json(product);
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
      const validatedQuery = searchProductsSchema.parse(req.query);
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
          { sku: { [Op.like]: `%${search}%` } },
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

      const products = await Product.findAll({
        where,
        limit: limitNum + 1,
        order: [['id', 'ASC']],
      });

      const hasMore = products.length > limitNum;
      const results = hasMore ? products.slice(0, limitNum) : products;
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
};

export default productsController;