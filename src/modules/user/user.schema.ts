import { z } from 'zod';
import { paginationSchema } from '../../common/utils/pagination';

export const createUserSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  email: z.string().email('Invalid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  phone: z.string().optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  avatar: z.string().optional(),
  roleId: z.number().int().positive('Role is required'),
  isActive: z.boolean().default(true),
});

export const updateUserSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email().optional(),
  password: z.string().min(6).optional(),
  phone: z.string().optional().nullable(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional().nullable(),
  avatar: z.string().optional().nullable(),
  roleId: z.number().int().positive().optional(),
  isActive: z.boolean().optional(),
});

export const userListQuerySchema = paginationSchema.extend({
  search: z.string().optional(),
  roleId: z.coerce.number().int().positive().optional(),
  status: z.enum(['true', 'false']).optional(),
});

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UserListQuery = z.infer<typeof userListQuerySchema>;
