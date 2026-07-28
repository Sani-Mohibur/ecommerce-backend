import { prisma } from '../../lib/prisma';
import { BadRequestError, ConflictError, NotFoundError } from '../../common/errors/app-error';
import { getPaginationParams, buildPaginationMeta } from '../../common/utils/pagination';
import { CreateRoleInput, UpdateRoleInput, RoleListQuery } from './role.schema';

export class RoleService {
  /**
   * List roles with search, pagination, and user count.
   */
  async list(query: RoleListQuery) {
    const { page, limit, skip } = getPaginationParams(query);

    const where: any = {};
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.status !== undefined) {
      where.status = query.status === 'true';
    }

    const [roles, total] = await Promise.all([
      prisma.role.findMany({
        where,
        include: {
          _count: { select: { users: true } },
          permissions: {
            include: { permission: { select: { id: true, name: true } } },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.role.count({ where }),
    ]);

    const data = roles.map((role) => ({
      id: role.id,
      name: role.name,
      description: role.description,
      status: role.status,
      userCount: role._count.users,
      permissionCount: role.permissions.length,
      createdAt: role.createdAt,
      updatedAt: role.updatedAt,
    }));

    return {
      data,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  /**
   * Create a role with permissions.
   */
  async create(input: CreateRoleInput) {
    // Check for existing role name
    const existing = await prisma.role.findUnique({
      where: { name: input.name },
    });
    if (existing) {
      throw new ConflictError(`Role "${input.name}" already exists`);
    }

    // Verify all permission IDs exist
    if (input.permissionIds.length > 0) {
      const existingPerms = await prisma.permission.findMany({
        where: { id: { in: input.permissionIds } },
        select: { id: true },
      });
      if (existingPerms.length !== input.permissionIds.length) {
        throw new BadRequestError('One or more permission IDs are invalid');
      }
    }

    const role = await prisma.role.create({
      data: {
        name: input.name,
        description: input.description,
        status: input.status,
        permissions: {
          create: input.permissionIds.map((permissionId) => ({
            permissionId,
          })),
        },
      },
      include: {
        permissions: {
          include: {
            permission: {
              include: { group: { select: { name: true } } },
            },
          },
        },
      },
    });

    return role;
  }

  /**
   * Read a role with its full permission set.
   */
  async getById(id: number) {
    const role = await prisma.role.findUnique({
      where: { id },
      include: {
        _count: { select: { users: true } },
        permissions: {
          include: {
            permission: {
              include: { group: { select: { name: true } } },
            },
          },
        },
      },
    });

    if (!role) {
      throw new NotFoundError('Role not found');
    }

    return role;
  }

  /**
   * Update a role: name, description, status, permissions.
   * Includes safety guard against orphaning role management.
   */
  async update(id: number, input: UpdateRoleInput) {
    const role = await prisma.role.findUnique({
      where: { id },
      include: { permissions: { include: { permission: true } } },
    });

    if (!role) {
      throw new NotFoundError('Role not found');
    }

    // Check name uniqueness if changing
    if (input.name && input.name !== role.name) {
      const existing = await prisma.role.findUnique({
        where: { name: input.name },
      });
      if (existing) {
        throw new ConflictError(`Role "${input.name}" already exists`);
      }
    }

    // Safety guard: if removing permissions, check that role management won't be orphaned
    if (input.permissionIds !== undefined) {
      await this.checkRoleManagementSafety(id, input.permissionIds);
    }

    return await prisma.$transaction(async (tx) => {
      // Update basic fields
      const updateData: any = {};
      if (input.name !== undefined) updateData.name = input.name;
      if (input.description !== undefined) updateData.description = input.description;
      if (input.status !== undefined) updateData.status = input.status;

      await tx.role.update({
        where: { id },
        data: updateData,
      });

      // Replace permissions if provided
      if (input.permissionIds !== undefined) {
        await tx.rolePermission.deleteMany({ where: { roleId: id } });

        if (input.permissionIds.length > 0) {
          await tx.rolePermission.createMany({
            data: input.permissionIds.map((permissionId) => ({
              roleId: id,
              permissionId,
            })),
          });
        }
      }

      return tx.role.findUnique({
        where: { id },
        include: {
          _count: { select: { users: true } },
          permissions: {
            include: {
              permission: {
                include: { group: { select: { name: true } } },
              },
            },
          },
        },
      });
    });
  }

  /**
   * Delete a role. Refuse if users still hold it.
   */
  async delete(id: number) {
    const role = await prisma.role.findUnique({
      where: { id },
      include: { _count: { select: { users: true } } },
    });

    if (!role) {
      throw new NotFoundError('Role not found');
    }

    if (role._count.users > 0) {
      throw new BadRequestError(
        `Cannot delete role "${role.name}" because ${role._count.users} user(s) still hold it. Reassign them first.`
      );
    }

    // Safety guard
    await this.checkRoleManagementSafety(id, []);

    await prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId: id } });
      await tx.role.delete({ where: { id } });
    });

    return { message: 'Role deleted successfully' };
  }

  /**
   * Grant all permissions to a role (admin shortcut).
   */
  async grantAll(id: number) {
    const role = await prisma.role.findUnique({ where: { id } });
    if (!role) {
      throw new NotFoundError('Role not found');
    }

    const allPerms = await prisma.permission.findMany({ select: { id: true } });

    await prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId: id } });
      await tx.rolePermission.createMany({
        data: allPerms.map((p) => ({ roleId: id, permissionId: p.id })),
      });
    });

    return this.getById(id);
  }

  /**
   * Safety guard: prevent changes that would leave nobody able to manage roles.
   * Checks if removing certain permissions from this role would leave no role
   * with role:update capability.
   */
  private async checkRoleManagementSafety(roleId: number, newPermissionIds: number[]) {
    // Find the role:update permission
    const roleUpdatePerm = await prisma.permission.findUnique({
      where: { name: 'role:update' },
    });

    if (!roleUpdatePerm) return; // Permission doesn't exist yet

    // Check if the new set would still include role:update
    if (newPermissionIds.includes(roleUpdatePerm.id)) return; // Still has it

    // Check if any OTHER role still has role:update
    const otherRolesWithPermission = await prisma.rolePermission.count({
      where: {
        permissionId: roleUpdatePerm.id,
        roleId: { not: roleId },
        role: { status: true },
      },
    });

    if (otherRolesWithPermission === 0) {
      throw new BadRequestError(
        'Cannot remove role:update permission from this role — it is the only active role that has it. ' +
        'This would lock everyone out of role management.'
      );
    }
  }
}

export const roleService = new RoleService();
