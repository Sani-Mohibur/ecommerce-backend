import { Response, NextFunction } from 'express';
import { userService } from './user.service';
import { AuthenticatedRequest } from '../../common/types';
import { sendSuccess, sendCreated } from '../../common/utils/response';
import { CreateUserInput, UpdateUserInput, UserListQuery } from './user.schema';

export class UserController {
  async list(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as UserListQuery;
      const result = await userService.list(query);
      sendSuccess(res, result.data, 'Users retrieved', 200, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async create(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const input = req.body as CreateUserInput;
      const user = await userService.create(input);
      sendCreated(res, user, 'User created');
    } catch (error) {
      next(error);
    }
  }

  async getById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const user = await userService.getById(id);
      sendSuccess(res, user, 'User retrieved');
    } catch (error) {
      next(error);
    }
  }

  async update(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const input = req.body as UpdateUserInput;
      const user = await userService.update(id, input, req.user!.id);
      sendSuccess(res, user, 'User updated');
    } catch (error) {
      next(error);
    }
  }

  async delete(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const result = await userService.delete(id, req.user!.id);
      sendSuccess(res, result, 'User deleted');
    } catch (error) {
      next(error);
    }
  }
}

export const userController = new UserController();
