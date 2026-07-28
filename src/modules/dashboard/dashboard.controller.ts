import { Request, Response, NextFunction } from 'express';
import { dashboardService } from './dashboard.service';
import { sendSuccess } from '../../common/utils/response';

export class DashboardController {
  async getStats(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await dashboardService.getStats();
      sendSuccess(res, data, 'Dashboard stats retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const dashboardController = new DashboardController();
