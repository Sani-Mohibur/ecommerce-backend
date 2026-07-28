import { z } from 'zod';
import { paginationSchema } from '../../common/utils/pagination';

const attributeValueSchema = z.object({
  value: z.string().min(1, 'Value is required'),
  slug: z.string().min(1).optional(),
  referenceValue: z.string().optional().nullable(),
});

export const createAttributeSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  slug: z.string().min(1).max(120).optional(),
  type: z.enum(['DROPDOWN', 'RADIO', 'CHECKBOX', 'COLOR_SWATCH', 'IMAGE_SWATCH']),
  values: z.array(attributeValueSchema).default([]),
});

export const updateAttributeSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  slug: z.string().min(1).max(120).optional(),
  type: z.enum(['DROPDOWN', 'RADIO', 'CHECKBOX', 'COLOR_SWATCH', 'IMAGE_SWATCH']).optional(),
});

export const createAttributeValueSchema = z.object({
  value: z.string().min(1, 'Value is required'),
  slug: z.string().min(1).optional(),
  referenceValue: z.string().optional().nullable(),
});

export const updateAttributeValueSchema = z.object({
  value: z.string().min(1).optional(),
  slug: z.string().min(1).optional(),
  referenceValue: z.string().optional().nullable(),
});

export const attributeListQuerySchema = paginationSchema.extend({
  search: z.string().optional(),
  type: z.enum(['DROPDOWN', 'RADIO', 'CHECKBOX', 'COLOR_SWATCH', 'IMAGE_SWATCH']).optional(),
});

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const valueIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  valueId: z.coerce.number().int().positive(),
});

export type CreateAttributeInput = z.infer<typeof createAttributeSchema>;
export type UpdateAttributeInput = z.infer<typeof updateAttributeSchema>;
export type CreateAttributeValueInput = z.infer<typeof createAttributeValueSchema>;
export type UpdateAttributeValueInput = z.infer<typeof updateAttributeValueSchema>;
export type AttributeListQuery = z.infer<typeof attributeListQuerySchema>;
