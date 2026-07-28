import { z } from 'zod';
import { paginationSchema } from '../../common/utils/pagination';

export const createPermissionGroupSchema = z.object({
  name: z.string().min(1, 'Group name is required').max(100),
  description: z.string().optional(),
  actions: z.array(z.string().min(1)).min(1, 'At least one action is required'),
});

export const updatePermissionGroupSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional(),
  addActions: z.array(z.string().min(1)).optional(),
  removeActions: z.array(z.string().min(1)).optional(),
});

export const permissionListQuerySchema = paginationSchema.extend({
  search: z.string().optional(),
});

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type CreatePermissionGroupInput = z.infer<typeof createPermissionGroupSchema>;
export type UpdatePermissionGroupInput = z.infer<typeof updatePermissionGroupSchema>;
export type PermissionListQuery = z.infer<typeof permissionListQuerySchema>;
