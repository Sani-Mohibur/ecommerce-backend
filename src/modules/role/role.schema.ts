import { z } from 'zod';
import { paginationSchema } from '../../common/utils/pagination';

export const createRoleSchema = z.object({
  name: z.string().min(1, 'Role name is required').max(100),
  description: z.string().optional(),
  status: z.boolean().default(true),
  permissionIds: z.array(z.number().int().positive()).min(0).default([]),
});

export const updateRoleSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional(),
  status: z.boolean().optional(),
  permissionIds: z.array(z.number().int().positive()).optional(),
});

export const roleListQuerySchema = paginationSchema.extend({
  search: z.string().optional(),
  status: z.enum(['true', 'false']).optional(),
});

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type RoleListQuery = z.infer<typeof roleListQuerySchema>;
