import { Response, NextFunction } from 'express';
import { categoryService } from './category.service';
import { AuthenticatedRequest } from '../../common/types';
import { sendSuccess, sendCreated } from '../../common/utils/response';
import { CreateCategoryInput, UpdateCategoryInput, CategoryListQuery } from './category.schema';

export class CategoryController {
  async list(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as CategoryListQuery;
      const result = await categoryService.list(query);
      sendSuccess(res, result.data, 'Categories retrieved', 200, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async getTree(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const tree = await categoryService.getTree();
      sendSuccess(res, tree, 'Category tree retrieved');
    } catch (error) {
      next(error);
    }
  }

  async create(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const input = req.body as CreateCategoryInput;
      const category = await categoryService.create(input);
      sendCreated(res, category, 'Category created');
    } catch (error) {
      next(error);
    }
  }

  async getById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const category = await categoryService.getById(id);
      sendSuccess(res, category, 'Category retrieved');
    } catch (error) {
      next(error);
    }
  }

  async update(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const input = req.body as UpdateCategoryInput;
      const category = await categoryService.update(id, input);
      sendSuccess(res, category, 'Category updated');
    } catch (error) {
      next(error);
    }
  }

  async delete(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const result = await categoryService.delete(id);
      sendSuccess(res, result, 'Category deleted');
    } catch (error) {
      next(error);
    }
  }
}

export const categoryController = new CategoryController();
