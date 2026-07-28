import { Response, NextFunction } from 'express';
import { mediaService } from './media.service';
import { AuthenticatedRequest } from '../../common/types';
import { sendSuccess, sendCreated } from '../../common/utils/response';
import { BadRequestError } from '../../common/errors/app-error';
import { UpdateMediaInput, MediaListQuery } from './media.schema';

export class MediaController {
  async upload(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const files = req.files as Express.Multer.File[] | undefined;

      if (!files || files.length === 0) {
        throw new BadRequestError('No files uploaded');
      }

      const media = await mediaService.upload(files, req.user!.id);
      sendCreated(
        res,
        media,
        `${media.length} file(s) uploaded successfully`
      );
    } catch (error) {
      next(error);
    }
  }

  async list(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as MediaListQuery;
      const result = await mediaService.list(query);
      sendSuccess(res, result.data, 'Media retrieved', 200, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async getById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const media = await mediaService.getById(id);
      sendSuccess(res, media, 'Media retrieved');
    } catch (error) {
      next(error);
    }
  }

  async update(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const input = req.body as UpdateMediaInput;
      const media = await mediaService.update(id, input);
      sendSuccess(res, media, 'Media updated');
    } catch (error) {
      next(error);
    }
  }

  async delete(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const result = await mediaService.delete(id);
      sendSuccess(res, result, 'Media deleted');
    } catch (error) {
      next(error);
    }
  }
}

export const mediaController = new MediaController();
