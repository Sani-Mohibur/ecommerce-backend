import { Router } from 'express';
import { categoryController } from './category.controller';
import { requirePermission } from '../../common/middleware/permission.middleware';
import { validate, validateQuery, validateParams } from '../../common/middleware/validate.middleware';
import { createCategorySchema, updateCategorySchema, categoryListQuerySchema, idParamSchema } from './category.schema';

const router = Router();

router.get(
  '/',
  requirePermission('category:watch'),
  validateQuery(categoryListQuerySchema),
  categoryController.list
);

router.get(
  '/tree',
  requirePermission('category:watch'),
  categoryController.getTree
);

router.post(
  '/',
  requirePermission('category:create'),
  validate(createCategorySchema),
  categoryController.create
);

router.get(
  '/:id',
  requirePermission('category:read'),
  validateParams(idParamSchema),
  categoryController.getById
);

router.put(
  '/:id',
  requirePermission('category:update'),
  validateParams(idParamSchema),
  validate(updateCategorySchema),
  categoryController.update
);

router.delete(
  '/:id',
  requirePermission('category:delete'),
  validateParams(idParamSchema),
  categoryController.delete
);

export default router;
