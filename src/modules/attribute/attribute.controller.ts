import { Response, NextFunction } from 'express';
import { attributeService } from './attribute.service';
import { AuthenticatedRequest } from '../../common/types';
import { sendSuccess, sendCreated } from '../../common/utils/response';
import {
  CreateAttributeInput,
  UpdateAttributeInput,
  CreateAttributeValueInput,
  UpdateAttributeValueInput,
  AttributeListQuery,
} from './attribute.schema';

export class AttributeController {
  async list(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as AttributeListQuery;
      const result = await attributeService.list(query);
      sendSuccess(res, result.data, 'Attributes retrieved', 200, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async create(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const input = req.body as CreateAttributeInput;
      const attribute = await attributeService.create(input);
      sendCreated(res, attribute, 'Attribute created');
    } catch (error) {
      next(error);
    }
  }

  async getById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const attribute = await attributeService.getById(id);
      sendSuccess(res, attribute, 'Attribute retrieved');
    } catch (error) {
      next(error);
    }
  }

  async update(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const input = req.body as UpdateAttributeInput;
      const attribute = await attributeService.update(id, input);
      sendSuccess(res, attribute, 'Attribute updated');
    } catch (error) {
      next(error);
    }
  }

  async delete(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const result = await attributeService.delete(id);
      sendSuccess(res, result, 'Attribute deleted');
    } catch (error) {
      next(error);
    }
  }

  // ─── Value Operations ─────────────────────────────────────

  async addValue(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const input = req.body as CreateAttributeValueInput;
      const value = await attributeService.addValue(id, input);
      sendCreated(res, value, 'Attribute value added');
    } catch (error) {
      next(error);
    }
  }

  async updateValue(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const valueId = parseInt(req.params.valueId, 10);
      const input = req.body as UpdateAttributeValueInput;
      const value = await attributeService.updateValue(id, valueId, input);
      sendSuccess(res, value, 'Attribute value updated');
    } catch (error) {
      next(error);
    }
  }

  async deleteValue(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const valueId = parseInt(req.params.valueId, 10);
      const result = await attributeService.deleteValue(id, valueId);
      sendSuccess(res, result, 'Attribute value deleted');
    } catch (error) {
      next(error);
    }
  }
}

export const attributeController = new AttributeController();
