import { Router } from 'express';
import { authController } from './auth.controller';
import { publicRoute, authGuard, activeUserGuard } from '../../common/middleware/auth.middleware';
import { validate } from '../../common/middleware/validate.middleware';
import { loginSchema, refreshSchema, logoutSchema } from './auth.schema';

const router = Router();

// Public routes — opt out of global auth guard
router.post('/login', publicRoute, validate(loginSchema), authController.login);
router.post('/refresh', publicRoute, validate(refreshSchema), authController.refresh);
router.post('/logout', publicRoute, validate(logoutSchema), authController.logout);

// Protected route — requires authentication
router.get('/session', authGuard, activeUserGuard, authController.session);

export default router;
