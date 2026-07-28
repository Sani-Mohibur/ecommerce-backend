import { Response, NextFunction } from 'express';
import { roleService } from './role.service';
import { AuthenticatedRequest } from '../../common/types';
import { sendSuccess, sendCreated } from '../../common/utils/response';
import { CreateRoleInput, UpdateRoleInput, RoleListQuery } from './role.schema';

export class RoleController {
  async list(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as RoleListQuery;
      const result = await roleService.list(query);
      sendSuccess(res, result.data, 'Roles retrieved', 200, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async create(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const input = req.body as CreateRoleInput;
      const role = await roleService.create(input);
      sendCreated(res, role, 'Role created');
    } catch (error) {
      next(error);
    }
  }

  async getById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const role = await roleService.getById(id);
      sendSuccess(res, role, 'Role retrieved');
    } catch (error) {
      next(error);
    }
  }

  async update(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const input = req.body as UpdateRoleInput;
      const role = await roleService.update(id, input);
      sendSuccess(res, role, 'Role updated');
    } catch (error) {
      next(error);
    }
  }

  async delete(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const result = await roleService.delete(id);
      sendSuccess(res, result, 'Role deleted');
    } catch (error) {
      next(error);
    }
  }

  async grantAll(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const role = await roleService.grantAll(id);
      sendSuccess(res, role, 'All permissions granted');
    } catch (error) {
      next(error);
    }
  }
}

export const roleController = new RoleController();
