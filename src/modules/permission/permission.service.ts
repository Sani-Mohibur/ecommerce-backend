import { prisma } from '../../lib/prisma';
import { BadRequestError, ConflictError, NotFoundError } from '../../common/errors/app-error';
import { normalizePermissionName } from '../../common/utils/slug';
import { getPaginationParams, buildPaginationMeta } from '../../common/utils/pagination';
import { CreatePermissionGroupInput, UpdatePermissionGroupInput, PermissionListQuery } from './permission.schema';

export class PermissionService {
  /**
   * List all permissions grouped by module, with search and pagination.
   */
  async list(query: PermissionListQuery) {
    const { page, limit, skip } = getPaginationParams(query);

    const where = query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' as const } },
            { permissions: { some: { name: { contains: query.search, mode: 'insensitive' as const } } } },
          ],
        }
      : {};

    const [groups, total] = await Promise.all([
      prisma.permissionGroup.findMany({
        where,
        include: {
          permissions: {
            orderBy: { name: 'asc' },
          },
        },
        orderBy: { name: 'asc' },
        skip,
        take: limit,
      }),
      prisma.permissionGroup.count({ where }),
    ]);

    return {
      data: groups,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  /**
   * Create a permission group with its actions in one step.
   * e.g., group "Product" with actions ["create", "read"] → product:create, product:read
   */
  async createGroup(input: CreatePermissionGroupInput) {
    const groupName = input.name.trim();

    // Check for existing group
    const existing = await prisma.permissionGroup.findUnique({
      where: { name: groupName },
    });
    if (existing) {
      throw new ConflictError(`Permission group "${groupName}" already exists`);
    }

    // Build permission names
    const permissionNames = input.actions.map((action) => {
      const raw = `${groupName}:${action}`;
      return normalizePermissionName(raw);
    });

    // Check for duplicate permission names
    const existingPerms = await prisma.permission.findMany({
      where: { name: { in: permissionNames } },
      select: { name: true },
    });
    if (existingPerms.length > 0) {
      throw new ConflictError(
        `Permissions already exist: ${existingPerms.map((p) => p.name).join(', ')}`
      );
    }

    // Create group + permissions in transaction
    const group = await prisma.permissionGroup.create({
      data: {
        name: groupName,
        description: input.description,
        permissions: {
          create: permissionNames.map((name, i) => ({
            name,
            description: `${input.actions[i]} permission for ${groupName}`,
          })),
        },
      },
      include: {
        permissions: true,
      },
    });

    return group;
  }

  /**
   * Read a single permission group with all its permissions.
   */
  async getGroup(id: number) {
    const group = await prisma.permissionGroup.findUnique({
      where: { id },
      include: {
        permissions: {
          orderBy: { name: 'asc' },
        },
      },
    });

    if (!group) {
      throw new NotFoundError('Permission group not found');
    }

    return group;
  }

  /**
   * Update a permission group: rename, change description, add/remove actions.
   */
  async updateGroup(id: number, input: UpdatePermissionGroupInput) {
    const group = await prisma.permissionGroup.findUnique({
      where: { id },
      include: { permissions: true },
    });

    if (!group) {
      throw new NotFoundError('Permission group not found');
    }

    const groupName = input.name?.trim() || group.name;

    // If renaming, check uniqueness and rename all permissions
    if (input.name && input.name.trim() !== group.name) {
      const existing = await prisma.permissionGroup.findUnique({
        where: { name: groupName },
      });
      if (existing) {
        throw new ConflictError(`Permission group "${groupName}" already exists`);
      }
    }

    return await prisma.$transaction(async (tx) => {
      // Update group name/description
      await tx.permissionGroup.update({
        where: { id },
        data: {
          name: groupName,
          description: input.description ?? group.description,
        },
      });

      // If renaming, update all permission names
      if (input.name && input.name.trim() !== group.name) {
        for (const perm of group.permissions) {
          const actionPart = perm.name.split(':').slice(1).join(':');
          const newName = normalizePermissionName(`${groupName}:${actionPart}`);
          await tx.permission.update({
            where: { id: perm.id },
            data: { name: newName },
          });
        }
      }

      // Add new actions
      if (input.addActions && input.addActions.length > 0) {
        const newPermNames = input.addActions.map((action) =>
          normalizePermissionName(`${groupName}:${action}`)
        );

        // Check for duplicates
        const existing = await tx.permission.findMany({
          where: { name: { in: newPermNames } },
          select: { name: true },
        });
        if (existing.length > 0) {
          throw new ConflictError(
            `Permissions already exist: ${existing.map((p) => p.name).join(', ')}`
          );
        }

        for (let i = 0; i < input.addActions.length; i++) {
          await tx.permission.create({
            data: {
              name: newPermNames[i],
              description: `${input.addActions[i]} permission for ${groupName}`,
              groupId: id,
            },
          });
        }
      }

      // Remove actions
      if (input.removeActions && input.removeActions.length > 0) {
        const removePermNames = input.removeActions.map((action) =>
          normalizePermissionName(`${groupName}:${action}`)
        );

        // Cascade: delete role links then permissions
        await tx.rolePermission.deleteMany({
          where: {
            permission: { name: { in: removePermNames } },
          },
        });

        await tx.permission.deleteMany({
          where: {
            name: { in: removePermNames },
            groupId: id,
          },
        });
      }

      // Return updated group
      return tx.permissionGroup.findUnique({
        where: { id },
        include: { permissions: { orderBy: { name: 'asc' } } },
      });
    });
  }

  /**
   * Delete a permission group and cascade role links.
   */
  async deleteGroup(id: number) {
    const group = await prisma.permissionGroup.findUnique({
      where: { id },
      include: { permissions: { select: { id: true } } },
    });

    if (!group) {
      throw new NotFoundError('Permission group not found');
    }

    // Cascade: remove role links for all permissions in this group, then delete group
    await prisma.$transaction(async (tx) => {
      const permIds = group.permissions.map((p) => p.id);

      await tx.rolePermission.deleteMany({
        where: { permissionId: { in: permIds } },
      });

      // Deleting the group cascades to its permissions (onDelete: Cascade in schema)
      await tx.permissionGroup.delete({ where: { id } });
    });

    return { message: 'Permission group deleted successfully' };
  }

  /**
   * Delete a single permission and cascade role links.
   */
  async deletePermission(id: number) {
    const permission = await prisma.permission.findUnique({ where: { id } });

    if (!permission) {
      throw new NotFoundError('Permission not found');
    }

    await prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({
        where: { permissionId: id },
      });

      await tx.permission.delete({ where: { id } });
    });

    return { message: 'Permission deleted successfully' };
  }

  /**
   * Get all permissions as a flat list (used internally).
   */
  async getAllFlat() {
    return prisma.permission.findMany({
      include: { group: { select: { name: true } } },
      orderBy: { name: 'asc' },
    });
  }
}

export const permissionService = new PermissionService();
