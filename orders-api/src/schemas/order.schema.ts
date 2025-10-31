import { z } from 'zod';

export const orderItemSchema = z.object({
  product_id: z.number().int('Product ID must be an integer').positive('Product ID must be positive'),
  qty: z.number().int('Quantity must be an integer').positive('Quantity must be positive'),
});

export const createOrderSchema = z.object({
  customer_id: z.number().int('Customer ID must be an integer').positive('Customer ID must be positive'),
  items: z.array(orderItemSchema).min(1, 'At least one item is required'),
});

export const searchOrdersSchema = z.object({
  status: z.enum(['CREATED', 'CONFIRMED', 'CANCELED']).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  cursor: z.string().optional(),
  limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional(),
});

export const idempotencyKeySchema = z.object({
  'x-idempotency-key': z.string().min(1, 'Idempotency key is required'),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type SearchOrdersInput = z.infer<typeof searchOrdersSchema>;
export type OrderItemInput = z.infer<typeof orderItemSchema>;
