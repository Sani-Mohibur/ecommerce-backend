import { Router } from 'express';
import { dashboardController } from './dashboard.controller';
import { activeUserGuard } from '../../common/middleware/auth.middleware';

const router = Router();

// Dashboard routes (all protected)
router.use(activeUserGuard);

router.get('/stats', dashboardController.getStats.bind(dashboardController));

export default router;
