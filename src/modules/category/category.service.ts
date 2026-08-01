import { prisma } from '../../lib/prisma';
import { BadRequestError, ConflictError, NotFoundError } from '../../common/errors/app-error';
import { generateSlug } from '../../common/utils/slug';
import { getPaginationParams, buildPaginationMeta } from '../../common/utils/pagination';
import { CreateCategoryInput, UpdateCategoryInput, CategoryListQuery } from './category.schema';

export class CategoryService {
  /**
   * List categories (flat) with pagination, search, and filters.
   */
  async list(query: CategoryListQuery) {
    const { page, limit, skip } = getPaginationParams(query);

    const where: any = {};
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { slug: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.parentId !== undefined) {
      where.parentId = query.parentId === 0 ? null : query.parentId;
    }
    if (query.status !== undefined) {
      where.isActive = query.status === 'true';
    }

    const [categories, total] = await Promise.all([
      prisma.category.findMany({
        where,
        include: {
          parent: { select: { id: true, name: true } },
          image: { select: { id: true, thumbnailUrl: true, publicUrl: true } },
          _count: { select: { children: true, products: true } },
        },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.category.count({ where }),
    ]);

    return {
      data: categories,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  /**
   * Get category tree (recursive).
   */
  async getTree() {
    const allCategories = await prisma.category.findMany({
      include: {
        image: { select: { id: true, thumbnailUrl: true, publicUrl: true } },
        _count: { select: { children: true, products: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    // Build tree from flat list
    return this.buildTree(allCategories);
  }

  /**
   * Create a category.
   */
  async create(input: CreateCategoryInput) {
    const slug = input.slug || generateSlug(input.name);

    // Check slug uniqueness
    const existing = await prisma.category.findUnique({ where: { slug } });
    if (existing) {
      throw new ConflictError(`Category with slug "${slug}" already exists`, [
        { field: 'slug', message: 'Slug already exists' },
      ]);
    }

    // Verify parent exists if provided
    if (input.parentId) {
      const parent = await prisma.category.findUnique({
        where: { id: input.parentId },
      });
      if (!parent) {
        throw new BadRequestError('Parent category not found');
      }
    }

    return prisma.category.create({
      data: {
        name: input.name,
        slug,
        description: input.description,
        imageId: input.imageId,
        parentId: input.parentId,
        isActive: input.isActive,
        sortOrder: input.sortOrder,
      },
      include: {
        parent: { select: { id: true, name: true } },
        image: { select: { id: true, thumbnailUrl: true, publicUrl: true } },
      },
    });
  }

  /**
   * Read a single category.
   */
  async getById(id: number) {
    const category = await prisma.category.findUnique({
      where: { id },
      include: {
        parent: { select: { id: true, name: true } },
        children: {
          select: { id: true, name: true, slug: true },
          orderBy: { sortOrder: 'asc' },
        },
        image: { select: { id: true, thumbnailUrl: true, publicUrl: true } },
        _count: { select: { products: true } },
      },
    });

    if (!category) {
      throw new NotFoundError('Category not found');
    }

    return category;
  }

  /**
   * Update a category. Rejects cycles.
   */
  async update(id: number, input: UpdateCategoryInput) {
    const category = await prisma.category.findUnique({ where: { id } });

    if (!category) {
      throw new NotFoundError('Category not found');
    }

    // Check slug uniqueness if changing
    if (input.slug && input.slug !== category.slug) {
      const existing = await prisma.category.findUnique({ where: { slug: input.slug } });
      if (existing) {
        throw new ConflictError(`Category with slug "${input.slug}" already exists`, [
          { field: 'slug', message: 'Slug already exists' },
        ]);
      }
    }

    // Reject cycles: a category cannot become its own ancestor
    if (input.parentId !== undefined && input.parentId !== null) {
      if (input.parentId === id) {
        throw new BadRequestError('A category cannot be its own parent');
      }
      await this.checkForCycle(id, input.parentId);
    }

    return prisma.category.update({
      where: { id },
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description,
        imageId: input.imageId,
        parentId: input.parentId,
        isActive: input.isActive,
        sortOrder: input.sortOrder,
      },
      include: {
        parent: { select: { id: true, name: true } },
        image: { select: { id: true, thumbnailUrl: true, publicUrl: true } },
      },
    });
  }

  /**
   * Delete a category. Refuse if children or products exist.
   */
  async delete(id: number) {
    const category = await prisma.category.findUnique({
      where: { id },
      include: {
        _count: { select: { children: true, products: true } },
      },
    });

    if (!category) {
      throw new NotFoundError('Category not found');
    }

    if (category._count.children > 0) {
      throw new BadRequestError(
        `Cannot delete category "${category.name}" because it has ${category._count.children} child categories. Move or delete them first.`
      );
    }

    if (category._count.products > 0) {
      throw new BadRequestError(
        `Cannot delete category "${category.name}" because it has ${category._count.products} products. Remove them first.`
      );
    }

    await prisma.category.delete({ where: { id } });

    return { message: 'Category deleted successfully' };
  }

  /**
   * Check for cycles: ensure newParentId is not a descendant of categoryId.
   */
  private async checkForCycle(categoryId: number, newParentId: number): Promise<void> {
    let currentId: number | null = newParentId;
    const visited = new Set<number>();

    while (currentId !== null) {
      if (currentId === categoryId) {
        throw new BadRequestError(
          'This change would create a cycle in the category tree. A category cannot become its own ancestor.'
        );
      }

      if (visited.has(currentId)) {
        break; // Already checked
      }
      visited.add(currentId);

      const parent = await prisma.category.findUnique({
        where: { id: currentId },
        select: { parentId: true },
      }) as { parentId: number | null } | null;

      currentId = parent?.parentId ?? null;
    }
  }

  /**
   * Build a tree structure from a flat list.
   */
  private buildTree(categories: any[]): any[] {
    const map = new Map<number, any>();
    const roots: any[] = [];

    // First pass: create map
    for (const cat of categories) {
      map.set(cat.id, { ...cat, children: [] });
    }

    // Second pass: build tree
    for (const cat of categories) {
      const node = map.get(cat.id);
      if (cat.parentId && map.has(cat.parentId)) {
        map.get(cat.parentId).children.push(node);
      } else {
        roots.push(node);
      }
    }

    return roots;
  }
}

export const categoryService = new CategoryService();
