import bcrypt from 'bcryptjs';
import { prisma } from '../../lib/prisma';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../common/errors/app-error';
import { getPaginationParams, buildPaginationMeta } from '../../common/utils/pagination';
import { CreateUserInput, UpdateUserInput, UserListQuery } from './user.schema';

// Fields to never return
const userSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  gender: true,
  avatar: true,
  isActive: true,
  roleId: true,
  createdAt: true,
  updatedAt: true,
  role: {
    select: {
      id: true,
      name: true,
    },
  },
};

export class UserService {
  /**
   * List users with search, filters, and pagination.
   */
  async list(query: UserListQuery) {
    const { page, limit, skip } = getPaginationParams(query);

    const where: any = {};
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.roleId) {
      where.roleId = query.roleId;
    }
    if (query.status !== undefined) {
      where.isActive = query.status === 'true';
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: userSelect,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    return {
      data: users,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  /**
   * Create a user with an explicit role.
   */
  async create(input: CreateUserInput) {
    // Check email uniqueness
    const existing = await prisma.user.findUnique({
      where: { email: input.email },
    });
    if (existing) {
      throw new ConflictError('Email already exists', [
        { field: 'email', message: 'This email is already registered' },
      ]);
    }

    // Verify role exists
    const role = await prisma.role.findUnique({
      where: { id: input.roleId },
    });
    if (!role) {
      throw new BadRequestError('Invalid role ID');
    }

    const hashedPassword = await bcrypt.hash(input.password, 12);

    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        password: hashedPassword,
        phone: input.phone,
        gender: input.gender,
        avatar: input.avatar,
        roleId: input.roleId,
        isActive: input.isActive,
      },
      select: userSelect,
    });

    return user;
  }

  /**
   * Read a single user.
   */
  async getById(id: number) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: userSelect,
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    return user;
  }

  /**
   * Update a user. Prevents self-escalation (can't change own role).
   */
  async update(id: number, input: UpdateUserInput, currentUserId: number) {
    const user = await prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    // Prevent self-escalation
    if (id === currentUserId && input.roleId !== undefined && input.roleId !== user.roleId) {
      throw new ForbiddenError('You cannot change your own role');
    }

    // Check email uniqueness if changing
    if (input.email && input.email !== user.email) {
      const existing = await prisma.user.findUnique({
        where: { email: input.email },
      });
      if (existing) {
        throw new ConflictError('Email already exists', [
          { field: 'email', message: 'This email is already registered' },
        ]);
      }
    }

    // Verify new role exists
    if (input.roleId) {
      const role = await prisma.role.findUnique({
        where: { id: input.roleId },
      });
      if (!role) {
        throw new BadRequestError('Invalid role ID');
      }
    }

    const updateData: any = { ...input };

    // Hash password if being changed
    if (input.password) {
      updateData.password = await bcrypt.hash(input.password, 12);
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      select: userSelect,
    });

    return updated;
  }

  /**
   * Delete a user (hard delete).
   */
  async delete(id: number, currentUserId: number) {
    const user = await prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    if (id === currentUserId) {
      throw new BadRequestError('You cannot delete your own account');
    }

    await prisma.user.delete({ where: { id } });

    return { message: 'User deleted successfully' };
  }
}

export const userService = new UserService();
