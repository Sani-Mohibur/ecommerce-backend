import { Response, NextFunction } from 'express';
import { permissionService } from './permission.service';
import { AuthenticatedRequest } from '../../common/types';
import { sendSuccess, sendCreated } from '../../common/utils/response';
import { CreatePermissionGroupInput, UpdatePermissionGroupInput, PermissionListQuery } from './permission.schema';

export class PermissionController {
  async list(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as PermissionListQuery;
      const result = await permissionService.list(query);
      sendSuccess(res, result.data, 'Permissions retrieved', 200, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async createGroup(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const input = req.body as CreatePermissionGroupInput;
      const group = await permissionService.createGroup(input);
      sendCreated(res, group, 'Permission group created');
    } catch (error) {
      next(error);
    }
  }

  async getGroup(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const group = await permissionService.getGroup(id);
      sendSuccess(res, group, 'Permission group retrieved');
    } catch (error) {
      next(error);
    }
  }

  async updateGroup(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const input = req.body as UpdatePermissionGroupInput;
      const group = await permissionService.updateGroup(id, input);
      sendSuccess(res, group, 'Permission group updated');
    } catch (error) {
      next(error);
    }
  }

  async deleteGroup(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const result = await permissionService.deleteGroup(id);
      sendSuccess(res, result, 'Permission group deleted');
    } catch (error) {
      next(error);
    }
  }

  async deletePermission(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const result = await permissionService.deletePermission(id);
      sendSuccess(res, result, 'Permission deleted');
    } catch (error) {
      next(error);
    }
  }

  async getAllFlat(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const permissions = await permissionService.getAllFlat();
      sendSuccess(res, permissions, 'All permissions retrieved');
    } catch (error) {
      next(error);
    }
  }
}

export const permissionController = new PermissionController();
