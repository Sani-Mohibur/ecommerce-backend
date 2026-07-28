import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { AuthenticatedRequest } from '../types';
import { UnauthorizedError } from '../errors/app-error';

interface JwtPayload {
  id: number;
  email: string;
  roleId: number;
}

/**
 * Global authentication guard.
 * Every route is protected by default. Public routes opt out via `skipAuth`.
 */
export function authGuard(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  // Check if route is marked as public
  if ((req as any).skipAuth) {
    return next();
  }

  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Access token is required');
    }

    const token = authHeader.split(' ')[1];

    if (!token) {
      throw new UnauthorizedError('Access token is required');
    }

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload;

    req.user = {
      id: decoded.id,
      email: decoded.email,
      roleId: decoded.roleId,
      isActive: true,
    };

    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      next(new UnauthorizedError('Access token has expired'));
    } else if (error instanceof jwt.JsonWebTokenError) {
      next(new UnauthorizedError('Invalid access token'));
    } else if (error instanceof UnauthorizedError) {
      next(error);
    } else {
      next(new UnauthorizedError('Authentication failed'));
    }
  }
}

/**
 * Middleware to verify user is still active in the database.
 * Applied after authGuard on protected routes.
 */
export async function activeUserGuard(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  if ((req as any).skipAuth || !req.user) {
    return next();
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { isActive: true },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedError('Account is inactive or does not exist');
    }

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Mark a route as public (skip auth).
 */
export function publicRoute(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  (req as any).skipAuth = true;
  next();
}
