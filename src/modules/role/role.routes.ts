import { Router } from 'express';
import { roleController } from './role.controller';
import { requirePermission } from '../../common/middleware/permission.middleware';
import { validate, validateQuery, validateParams } from '../../common/middleware/validate.middleware';
import { createRoleSchema, updateRoleSchema, roleListQuerySchema, idParamSchema } from './role.schema';

const router = Router();

router.get(
  '/',
  requirePermission('role:watch'),
  validateQuery(roleListQuerySchema),
  roleController.list
);

router.post(
  '/',
  requirePermission('role:create'),
  validate(createRoleSchema),
  roleController.create
);

router.get(
  '/:id',
  requirePermission('role:read'),
  validateParams(idParamSchema),
  roleController.getById
);

router.put(
  '/:id',
  requirePermission('role:update'),
  validateParams(idParamSchema),
  validate(updateRoleSchema),
  roleController.update
);

router.delete(
  '/:id',
  requirePermission('role:delete'),
  validateParams(idParamSchema),
  roleController.delete
);

// Grant all permissions shortcut
router.post(
  '/:id/grant-all',
  requirePermission('role:update'),
  validateParams(idParamSchema),
  roleController.grantAll
);

export default router;
