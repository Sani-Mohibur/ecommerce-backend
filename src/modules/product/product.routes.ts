import { Router } from 'express';
import { productController } from './product.controller';
import { requirePermission } from '../../common/middleware/permission.middleware';
import { validate, validateQuery, validateParams } from '../../common/middleware/validate.middleware';
import { createProductSchema, updateProductSchema, productListQuerySchema, idParamSchema } from './product.schema';

const router = Router();

router.get('/', requirePermission('product:watch'), validateQuery(productListQuerySchema), productController.list);
router.post('/', requirePermission('product:create'), validate(createProductSchema), productController.create);
router.get('/:id', requirePermission('product:read'), validateParams(idParamSchema), productController.getById);
router.put('/:id', requirePermission('product:update'), validateParams(idParamSchema), validate(updateProductSchema), productController.update);
router.delete('/:id', requirePermission('product:delete'), validateParams(idParamSchema), productController.delete);

export default router;
