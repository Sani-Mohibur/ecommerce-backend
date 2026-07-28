import { Router } from 'express';
import { permissionController } from './permission.controller';
import { requirePermission } from '../../common/middleware/permission.middleware';
import { validate, validateQuery, validateParams } from '../../common/middleware/validate.middleware';
import {
  createPermissionGroupSchema,
  updatePermissionGroupSchema,
  permissionListQuerySchema,
  idParamSchema,
} from './permission.schema';

const router = Router();

// List permissions grouped by module
router.get(
  '/',
  requirePermission('permission:watch'),
  validateQuery(permissionListQuerySchema),
  permissionController.list
);

// Get all permissions as flat list (for role grid)
router.get(
  '/all',
  requirePermission('permission:read'),
  permissionController.getAllFlat
);

// Create a permission group with actions
router.post(
  '/groups',
  requirePermission('permission:create'),
  validate(createPermissionGroupSchema),
  permissionController.createGroup
);

// Read a single group
router.get(
  '/groups/:id',
  requirePermission('permission:read'),
  validateParams(idParamSchema),
  permissionController.getGroup
);

// Update a group (add/remove actions)
router.put(
  '/groups/:id',
  requirePermission('permission:update'),
  validateParams(idParamSchema),
  validate(updatePermissionGroupSchema),
  permissionController.updateGroup
);

// Delete a group
router.delete(
  '/groups/:id',
  requirePermission('permission:delete'),
  validateParams(idParamSchema),
  permissionController.deleteGroup
);

// Delete a single permission
router.delete(
  '/:id',
  requirePermission('permission:delete'),
  validateParams(idParamSchema),
  permissionController.deletePermission
);

export default router;
