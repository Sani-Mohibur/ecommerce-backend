import { z } from 'zod';
import { paginationSchema } from '../../common/utils/pagination';

export const createBrandSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  slug: z.string().min(1).max(120).optional(),
  logoId: z.number().int().positive().optional().nullable(),
  status: z.boolean().default(true),
  description: z.string().optional(),
});

export const updateBrandSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  slug: z.string().min(1).max(120).optional(),
  logoId: z.number().int().positive().optional().nullable(),
  status: z.boolean().optional(),
  description: z.string().optional().nullable(),
});

export const brandListQuerySchema = paginationSchema.extend({
  search: z.string().optional(),
  status: z.enum(['true', 'false']).optional(),
});

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type CreateBrandInput = z.infer<typeof createBrandSchema>;
export type UpdateBrandInput = z.infer<typeof updateBrandSchema>;
export type BrandListQuery = z.infer<typeof brandListQuerySchema>;
