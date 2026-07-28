import { Response, NextFunction } from 'express';
import { brandService } from './brand.service';
import { AuthenticatedRequest } from '../../common/types';
import { sendSuccess, sendCreated } from '../../common/utils/response';
import { CreateBrandInput, UpdateBrandInput, BrandListQuery } from './brand.schema';

export class BrandController {
  async list(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as BrandListQuery;
      const result = await brandService.list(query);
      sendSuccess(res, result.data, 'Brands retrieved', 200, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async create(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const input = req.body as CreateBrandInput;
      const brand = await brandService.create(input);
      sendCreated(res, brand, 'Brand created');
    } catch (error) {
      next(error);
    }
  }

  async getById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const brand = await brandService.getById(id);
      sendSuccess(res, brand, 'Brand retrieved');
    } catch (error) {
      next(error);
    }
  }

  async update(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const input = req.body as UpdateBrandInput;
      const brand = await brandService.update(id, input);
      sendSuccess(res, brand, 'Brand updated');
    } catch (error) {
      next(error);
    }
  }

  async delete(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const result = await brandService.delete(id);
      sendSuccess(res, result, 'Brand deleted');
    } catch (error) {
      next(error);
    }
  }
}

export const brandController = new BrandController();
