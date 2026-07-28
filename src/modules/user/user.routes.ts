import { Router } from 'express';
import { userController } from './user.controller';
import { requirePermission } from '../../common/middleware/permission.middleware';
import { validate, validateQuery, validateParams } from '../../common/middleware/validate.middleware';
import { createUserSchema, updateUserSchema, userListQuerySchema, idParamSchema } from './user.schema';

const router = Router();

router.get(
  '/',
  requirePermission('user:watch'),
  validateQuery(userListQuerySchema),
  userController.list
);

router.post(
  '/',
  requirePermission('user:create'),
  validate(createUserSchema),
  userController.create
);

router.get(
  '/:id',
  requirePermission('user:read'),
  validateParams(idParamSchema),
  userController.getById
);

router.put(
  '/:id',
  requirePermission('user:update'),
  validateParams(idParamSchema),
  validate(updateUserSchema),
  userController.update
);

router.delete(
  '/:id',
  requirePermission('user:delete'),
  validateParams(idParamSchema),
  userController.delete
);

export default router;
