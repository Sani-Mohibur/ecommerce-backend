import { Router } from 'express';
import { brandController } from './brand.controller';
import { requirePermission } from '../../common/middleware/permission.middleware';
import { validate, validateQuery, validateParams } from '../../common/middleware/validate.middleware';
import { createBrandSchema, updateBrandSchema, brandListQuerySchema, idParamSchema } from './brand.schema';

const router = Router();

router.get('/', requirePermission('brand:watch'), validateQuery(brandListQuerySchema), brandController.list);
router.post('/', requirePermission('brand:create'), validate(createBrandSchema), brandController.create);
router.get('/:id', requirePermission('brand:read'), validateParams(idParamSchema), brandController.getById);
router.put('/:id', requirePermission('brand:update'), validateParams(idParamSchema), validate(updateBrandSchema), brandController.update);
router.delete('/:id', requirePermission('brand:delete'), validateParams(idParamSchema), brandController.delete);

export default router;
