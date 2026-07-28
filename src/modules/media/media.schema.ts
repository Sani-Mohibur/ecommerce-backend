import { z } from 'zod';
import { paginationSchema } from '../../common/utils/pagination';

export const updateMediaSchema = z.object({
  altText: z.string().optional().nullable(),
  title: z.string().optional().nullable(),
});

export const mediaListQuerySchema = paginationSchema.extend({
  search: z.string().optional(),
  type: z.enum(['IMAGE', 'VIDEO', 'DOCUMENT']).optional(),
});

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type UpdateMediaInput = z.infer<typeof updateMediaSchema>;
export type MediaListQuery = z.infer<typeof mediaListQuerySchema>;
