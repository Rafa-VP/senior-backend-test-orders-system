import { z } from 'zod';

export const createProductSchema = z.object({
  sku: z.string().min(1, 'SKU is required').max(100, 'SKU is too long'),
  name: z.string().min(1, 'Name is required').max(255, 'Name is too long'),
  price_cents: z.number().int('Price must be an integer').positive('Price must be positive'),
  stock: z.number().int('Stock must be an integer').nonnegative('Stock cannot be negative'),
});

export const updateProductSchema = z.object({
  price_cents: z.number().int('Price must be an integer').positive('Price must be positive').optional(),
  stock: z.number().int('Stock must be an integer').nonnegative('Stock cannot be negative').optional(),
}).refine(data => data.price_cents !== undefined || data.stock !== undefined, {
  message: 'At least one field (price_cents or stock) must be provided',
});

export const searchProductsSchema = z.object({
  search: z.string().optional(),
  cursor: z.string().optional(),
  limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional(),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type SearchProductsInput = z.infer<typeof searchProductsSchema>;
