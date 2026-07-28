import { Router } from 'express';
import { attributeController } from './attribute.controller';
import { requirePermission } from '../../common/middleware/permission.middleware';
import { validate, validateQuery, validateParams } from '../../common/middleware/validate.middleware';
import {
  createAttributeSchema,
  updateAttributeSchema,
  createAttributeValueSchema,
  updateAttributeValueSchema,
  attributeListQuerySchema,
  idParamSchema,
  valueIdParamSchema,
} from './attribute.schema';

const router = Router();

// Attribute Operations
router.get('/', requirePermission('attribute:watch'), validateQuery(attributeListQuerySchema), attributeController.list);
router.post('/', requirePermission('attribute:create'), validate(createAttributeSchema), attributeController.create);
router.get('/:id', requirePermission('attribute:read'), validateParams(idParamSchema), attributeController.getById);
router.put('/:id', requirePermission('attribute:update'), validateParams(idParamSchema), validate(updateAttributeSchema), attributeController.update);
router.delete('/:id', requirePermission('attribute:delete'), validateParams(idParamSchema), attributeController.delete);

// Value Operations
router.post('/:id/values', requirePermission('attribute:update'), validateParams(idParamSchema), validate(createAttributeValueSchema), attributeController.addValue);
router.put('/:id/values/:valueId', requirePermission('attribute:update'), validateParams(valueIdParamSchema), validate(updateAttributeValueSchema), attributeController.updateValue);
router.delete('/:id/values/:valueId', requirePermission('attribute:delete'), validateParams(valueIdParamSchema), attributeController.deleteValue);

export default router;
