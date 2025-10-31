import { Request, Response } from 'express';
import { Op } from 'sequelize';
import sequelize from '../db/connection';
import { Product } from '../models/Product';
import { Order, OrderStatus, OrderCreationAttributes } from '../models/Order';
import { OrderItem, OrderItemCreationAttributes } from '../models/OrderItem';
import { IdempotencyKey, IdempotencyKeyCreationAttributes } from '../models/IdempotencyKey';
import axios from 'axios';
import { z } from 'zod';
import {
  createOrderSchema,
  searchOrdersSchema,
} from '../schemas/order.schema';

const CUSTOMERS_API_BASE = process.env.CUSTOMERS_API_BASE || 'http://customers-api:3001';

interface OrderItemRequest {
  product_id: number;
  qty: number;
}

const ordersController = {
  async create(req: Request, res: Response): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      // Validate request body
      const validatedData = createOrderSchema.parse(req.body);
      const { customer_id, items } = validatedData;

      // Use the JWT token from the request header
      const authHeader = req.headers.authorization;
      const token = authHeader?.split(' ')[1] || '';

      // Validate customer exists (reuse the user's JWT token)
      try {
        const response = await axios.get(`${CUSTOMERS_API_BASE}/customers/${customer_id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.data) {
          throw new Error('Customer not found');
        }
      } catch (error: any) {
        console.error('[Orders API] Customer validation failed:', {
          customer_id,
          error: error.message,
          response: error.response?.data,
          status: error.response?.status,
          url: `${CUSTOMERS_API_BASE}/customers/${customer_id}`
        });
        await transaction.rollback();
        if (error.response?.status === 404) {
          res.status(404).json({ error: 'Customer not found' });
          return;
        }
        res.status(500).json({ error: 'Failed to validate customer', details: error.message });
        return;
      }

      // Verify stock and calculate totals
      let totalCents = 0;
      const orderItemsData: Array<{ product_id: number; qty: number; unit_price_cents: number; subtotal_cents: number }> = [];

      for (const item of items as OrderItemRequest[]) {
        const product = await Product.findByPk(item.product_id, {
          lock: true,
          transaction,
        });

        if (!product) {
          await transaction.rollback();
          res.status(404).json({ error: `Product ${item.product_id} not found` });
          return;
        }

        if (product.stock < item.qty) {
          await transaction.rollback();
          res.status(400).json({ error: `Insufficient stock for product ${item.product_id}` });
          return;
        }

        const subtotal = product.priceCents * item.qty;
        totalCents += subtotal;

        orderItemsData.push({
          product_id: item.product_id,
          qty: item.qty,
          unit_price_cents: product.priceCents,
          subtotal_cents: subtotal,
        });

        // Deduct stock
        await product.update(
          { stock: product.stock - item.qty },
          { transaction }
        );
      }

      // Create order
      const orderData: OrderCreationAttributes = {
        customerId: customer_id,
        status: OrderStatus.CREATED,
        totalCents: totalCents,
      };

      const order = await Order.create(orderData, { transaction });

      // Create order items
      for (const item of orderItemsData) {
        const orderItemData: OrderItemCreationAttributes = {
          orderId: order.id,
          productId: item.product_id,
          qty: item.qty,
          unitPriceCents: item.unit_price_cents,
          subtotalCents: item.subtotal_cents,
        };

        await OrderItem.create(orderItemData, { transaction });
      }

      await transaction.commit();

      // Fetch complete order with items
      const completeOrder = await Order.findByPk(order.id, {
        include: [{ model: OrderItem, as: 'items' }],
      });

      res.status(201).json(completeOrder);
    } catch (error: any) {
      await transaction.rollback();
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
      const { id } = validatedParams;

      const order = await Order.findByPk(id, {
        include: [{ model: OrderItem, as: 'items' }],
      });

      if (!order) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }

      res.json(order);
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
      const validatedQuery = searchOrdersSchema.parse(req.query);
      const { status, from, to, cursor, limit = '10' } = validatedQuery;
      const limitNum = parseInt(limit as string, 10);

      const where: any = {};

      if (status) {
        where.status = status;
      }

      if (from) {
        where.createdAt = { ...where.createdAt, [Op.gte]: new Date(from as string) };
      }

      if (to) {
        where.createdAt = { ...where.createdAt, [Op.lte]: new Date(to as string) };
      }

      if (cursor) {
        where.id = { [Op.gt]: cursor };
      }

      const orders = await Order.findAll({
        where,
        limit: limitNum + 1,
        order: [['id', 'ASC']],
      });

      const hasMore = orders.length > limitNum;
      const results = hasMore ? orders.slice(0, limitNum) : orders;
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

  async confirm(req: Request, res: Response): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      // Validate params
      const paramsSchema = z.object({
        id: z.string().regex(/^\d+$/, 'ID must be a number'),
      });
      const validatedParams = paramsSchema.parse(req.params);
      const { id } = validatedParams;

      // Validate idempotency key
      const idempotencyKey = req.headers['x-idempotency-key'] as string;
      if (!idempotencyKey) {
        await transaction.rollback();
        res.status(400).json({ error: 'X-Idempotency-Key header is required' });
        return;
      }

      // Check idempotency
      const existingKey = await IdempotencyKey.findOne({
        where: { keyValue: idempotencyKey },
        transaction,
      });

      if (existingKey) {
        const existingOrder = await Order.findByPk(existingKey.orderId, {
          include: [{ model: OrderItem, as: 'items' }],
          transaction,
        });
        await transaction.commit();
        res.status(200).json(existingOrder ? existingOrder.toJSON() : {});
        return;
      }

      // Get order with lock
      const order = await Order.findByPk(id, {
        lock: true,
        transaction,
      });

      if (!order) {
        await transaction.rollback();
        res.status(404).json({ error: 'Order not found' });
        return;
      }

      if (order.status !== OrderStatus.CREATED) {
        await transaction.rollback();
        res.status(400).json({ error: `Order is already ${order.status}` });
        return;
      }

      // Update order status
      await order.update(
        { status: OrderStatus.CONFIRMED },
        { transaction }
      );

      // Store idempotency key
      const response = { ...order.toJSON(), status: OrderStatus.CONFIRMED };
      const idempotencyData: IdempotencyKeyCreationAttributes = {
        keyValue: idempotencyKey,
        orderId: parseInt(id, 10),
      };

      await IdempotencyKey.create(idempotencyData, { transaction });

      await transaction.commit();

      // Reload with items to ensure response includes order items
      const confirmedWithItems = await Order.findByPk(id, {
        include: [{ model: OrderItem, as: 'items' }],
      });

      res.status(200).json(confirmedWithItems ? confirmedWithItems.toJSON() : response);
    } catch (error: any) {
      await transaction.rollback();
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Validation failed', details: error.errors });
        return;
      }
      if (error.name === 'SequelizeUniqueConstraintError') {
        // Race condition - return current order state
        const idempotencyKey = req.headers['x-idempotency-key'] as string;
        const existingKey = await IdempotencyKey.findOne({ where: { keyValue: idempotencyKey } });
        if (existingKey) {
          const order = await Order.findByPk((existingKey as any).orderId, { include: [{ model: OrderItem, as: 'items' }] });
          if (order) {
            res.status(200).json(order.toJSON());
            return;
          }
        }
      }
      res.status(500).json({ error: error.message });
    }
  },

  async cancel(req: Request, res: Response): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      // Validate params
      const paramsSchema = z.object({
        id: z.string().regex(/^\d+$/, 'ID must be a number'),
      });
      const validatedParams = paramsSchema.parse(req.params);
      const { id } = validatedParams;

      const order = await Order.findByPk(id, {
        lock: true,
        transaction,
        include: [{ model: OrderItem, as: 'items' }],
      });

      if (!order) {
        await transaction.rollback();
        res.status(404).json({ error: 'Order not found' });
        return;
      }

      if (order.status === OrderStatus.CANCELLED) {
        await transaction.rollback();
        res.status(400).json({ error: 'Order is already canceled' });
        return;
      }

      // If CONFIRMED, check if within 10 minutes
      if (order.status === OrderStatus.CONFIRMED) {
        const createdAt = new Date(order.createdAt);
        const now = new Date();
        const diffMinutes = (now.getTime() - createdAt.getTime()) / (1000 * 60);

        if (diffMinutes > 10) {
          await transaction.rollback();
          res.status(400).json({ error: 'Cannot cancel confirmed order after 10 minutes' });
          return;
        }
      }

      // Restore stock if CREATED
      if (order.status === OrderStatus.CREATED && order.items) {
        for (const item of order.items) {
          const product = await Product.findByPk(item.productId, {
            lock: true,
            transaction,
          });

          if (product) {
            await product.update(
              { stock: product.stock + item.qty },
              { transaction }
            );
          }
        }
      }

      // Update order status
      await order.update(
        { status: OrderStatus.CANCELLED },
        { transaction }
      );

      await transaction.commit();

      const updatedOrder = { ...order.toJSON(), status: OrderStatus.CANCELLED };
      res.json(updatedOrder);
    } catch (error: any) {
      await transaction.rollback();
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Validation failed', details: error.errors });
        return;
      }
      res.status(500).json({ error: error.message });
    }
  },
};

export default ordersController;