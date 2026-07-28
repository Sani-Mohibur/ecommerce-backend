import { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/app-error';
import { sendError } from '../utils/response';
import { logger } from '../../lib/logger';
import { Prisma } from '@prisma/client';

/**
 * Global error handler. Centralized — no stack traces or internal details leak to the client.
 */
export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Log the error
  logger.error(err.message, {
    name: err.name,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });

  // Operational errors (AppError subclasses)
  if (err instanceof AppError) {
    sendError(res, err.message, err.statusCode, err.errors);
    return;
  }

  // Prisma known request errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002': {
        // Unique constraint violation
        const target = (err.meta?.target as string[])?.join(', ') || 'field';
        sendError(res, `A record with this ${target} already exists`, 409, [
          { field: target, message: 'Already exists' },
        ]);
        return;
      }
      case 'P2003': {
        // Foreign key constraint violation
        sendError(res, 'Referenced record does not exist', 400);
        return;
      }
      case 'P2025': {
        // Record not found
        sendError(res, 'Record not found', 404);
        return;
      }
      default: {
        sendError(res, 'Database error', 500);
        return;
      }
    }
  }

  // Prisma validation errors
  if (err instanceof Prisma.PrismaClientValidationError) {
    sendError(res, 'Invalid data provided', 400);
    return;
  }

  // Multer errors
  if (err.name === 'MulterError') {
    const multerErr = err as any;
    if (multerErr.code === 'LIMIT_FILE_SIZE') {
      sendError(res, 'File size exceeds the maximum allowed size', 400);
      return;
    }
    sendError(res, `Upload error: ${multerErr.message}`, 400);
    return;
  }

  // Unexpected errors — never expose internals
  sendError(res, 'Internal server error', 500);
}
