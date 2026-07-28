import { Response, NextFunction } from 'express';
import { prisma } from '../../lib/prisma';
import { AuthenticatedRequest } from '../types';
import { ForbiddenError, UnauthorizedError } from '../errors/app-error';

/**
 * Permission guard factory.
 * Checks that the authenticated user's role holds the required permission.
 *
 * Usage: `router.get('/products', requirePermission('product:watch'), controller.list)`
 */
export function requirePermission(permissionName: string) {
  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const role = await prisma.role.findUnique({
        where: { id: req.user.roleId },
        include: {
          permissions: {
            include: {
              permission: {
                select: { name: true },
              },
            },
          },
        },
      });

      if (!role || !role.status) {
        throw new ForbiddenError('Your role is inactive or does not exist');
      }

      const userPermissions = role.permissions.map((rp) => rp.permission.name);

      if (!userPermissions.includes(permissionName)) {
        throw new ForbiddenError(
          `You do not have the required permission: ${permissionName}`
        );
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
