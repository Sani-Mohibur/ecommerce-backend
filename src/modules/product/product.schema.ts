import { z } from 'zod';
import { paginationSchema } from '../../common/utils/pagination';

export const createProductVariantSchema = z.object({
  sku: z.string().min(1, 'SKU is required'),
  price: z.coerce.number().positive('Price must be positive'),
  stock: z.coerce.number().int().nonnegative('Stock cannot be negative').default(0),
  imageId: z.number().int().positive().optional().nullable(),
  attributeValueIds: z.array(z.number().int().positive()).min(1, 'Variant must have at least one attribute value'),
});

export const createProductSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200),
  slug: z.string().min(1).max(250).optional(),
  description: z.string().optional(),
  shortDescription: z.string().max(500).optional(),
  type: z.enum(['SIMPLE', 'VARIABLE']),
  
  categoryId: z.number().int().positive('Category is required'),
  brandId: z.number().int().positive().optional().nullable(),
  
  isPublished: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  
  // For SIMPLE products
  basePrice: z.coerce.number().positive().optional().nullable(),
  sku: z.string().optional().nullable(),
  stock: z.coerce.number().int().nonnegative().optional().nullable(),
  
  // For VARIABLE products
  attributeIds: z.array(z.number().int().positive()).optional(),
  variants: z.array(createProductVariantSchema).optional(),

  // Media
  mediaIds: z.array(z.number().int().positive()).optional(), // First ID will be primary
});

export const updateProductSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  slug: z.string().min(1).max(250).optional(),
  description: z.string().optional().nullable(),
  shortDescription: z.string().max(500).optional().nullable(),
  
  categoryId: z.number().int().positive().optional(),
  brandId: z.number().int().positive().optional().nullable(),
  
  isPublished: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  
  basePrice: z.coerce.number().positive().optional().nullable(),
  sku: z.string().optional().nullable(),
  stock: z.coerce.number().int().nonnegative().optional().nullable(),
  
  // Full replacement for attributes/variants/media if provided
  attributeIds: z.array(z.number().int().positive()).optional(),
  variants: z.array(createProductVariantSchema).optional(),
  mediaIds: z.array(z.number().int().positive()).optional(),
});

export const productListQuerySchema = paginationSchema.extend({
  search: z.string().optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  brandId: z.coerce.number().int().positive().optional(),
  isPublished: z.enum(['true', 'false']).optional(),
  isFeatured: z.enum(['true', 'false']).optional(),
  type: z.enum(['SIMPLE', 'VARIABLE']).optional(),
});

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ProductListQuery = z.infer<typeof productListQuerySchema>;
