import { Router } from 'express';
import { mediaController } from './media.controller';
import { requirePermission } from '../../common/middleware/permission.middleware';
import { validate, validateQuery, validateParams } from '../../common/middleware/validate.middleware';
import { updateMediaSchema, mediaListQuerySchema, idParamSchema } from './media.schema';
import { upload } from './media.upload';

const router = Router();

router.get(
  '/',
  requirePermission('media:watch'),
  validateQuery(mediaListQuerySchema),
  mediaController.list
);

// Upload single or multiple files — permission guarded!
router.post(
  '/upload',
  requirePermission('media:upload'),
  upload.array('files', 10),
  mediaController.upload
);

router.get(
  '/:id',
  requirePermission('media:read'),
  validateParams(idParamSchema),
  mediaController.getById
);

router.put(
  '/:id',
  requirePermission('media:write'),
  validateParams(idParamSchema),
  validate(updateMediaSchema),
  mediaController.update
);

router.delete(
  '/:id',
  requirePermission('media:delete'),
  validateParams(idParamSchema),
  mediaController.delete
);

export default router;
