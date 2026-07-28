import { prisma } from '../../lib/prisma';
import { BadRequestError, ConflictError, NotFoundError } from '../../common/errors/app-error';
import { generateSlug } from '../../common/utils/slug';
import { getPaginationParams, buildPaginationMeta } from '../../common/utils/pagination';
import { CreateBrandInput, UpdateBrandInput, BrandListQuery } from './brand.schema';

export class BrandService {
  async list(query: BrandListQuery) {
    const { page, limit, skip } = getPaginationParams(query);

    const where: any = {};
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { slug: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.status !== undefined) {
      where.status = query.status === 'true';
    }

    const [brands, total] = await Promise.all([
      prisma.brand.findMany({
        where,
        include: {
          logo: { select: { id: true, thumbnailUrl: true, publicUrl: true } },
          _count: { select: { products: true } },
        },
        orderBy: { name: 'asc' },
        skip,
        take: limit,
      }),
      prisma.brand.count({ where }),
    ]);

    return {
      data: brands,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async create(input: CreateBrandInput) {
    const slug = input.slug || generateSlug(input.name);

    // Check uniqueness
    const existingName = await prisma.brand.findUnique({ where: { name: input.name } });
    if (existingName) {
      throw new ConflictError(`Brand "${input.name}" already exists`, [
        { field: 'name', message: 'Name already exists' },
      ]);
    }

    const existingSlug = await prisma.brand.findUnique({ where: { slug } });
    if (existingSlug) {
      throw new ConflictError(`Brand with slug "${slug}" already exists`, [
        { field: 'slug', message: 'Slug already exists' },
      ]);
    }

    return prisma.brand.create({
      data: {
        name: input.name,
        slug,
        logoId: input.logoId,
        status: input.status,
        description: input.description,
      },
      include: {
        logo: { select: { id: true, thumbnailUrl: true, publicUrl: true } },
      },
    });
  }

  async getById(id: number) {
    const brand = await prisma.brand.findUnique({
      where: { id },
      include: {
        logo: { select: { id: true, thumbnailUrl: true, publicUrl: true } },
        _count: { select: { products: true } },
      },
    });

    if (!brand) {
      throw new NotFoundError('Brand not found');
    }

    return brand;
  }

  async update(id: number, input: UpdateBrandInput) {
    const brand = await prisma.brand.findUnique({ where: { id } });

    if (!brand) {
      throw new NotFoundError('Brand not found');
    }

    if (input.name && input.name !== brand.name) {
      const existing = await prisma.brand.findUnique({ where: { name: input.name } });
      if (existing) {
        throw new ConflictError(`Brand "${input.name}" already exists`, [
          { field: 'name', message: 'Name already exists' },
        ]);
      }
    }

    if (input.slug && input.slug !== brand.slug) {
      const existing = await prisma.brand.findUnique({ where: { slug: input.slug } });
      if (existing) {
        throw new ConflictError(`Brand with slug "${input.slug}" already exists`, [
          { field: 'slug', message: 'Slug already exists' },
        ]);
      }
    }

    return prisma.brand.update({
      where: { id },
      data: {
        name: input.name,
        slug: input.slug,
        logoId: input.logoId,
        status: input.status,
        description: input.description,
      },
      include: {
        logo: { select: { id: true, thumbnailUrl: true, publicUrl: true } },
      },
    });
  }

  async delete(id: number) {
    const brand = await prisma.brand.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });

    if (!brand) {
      throw new NotFoundError('Brand not found');
    }

    if (brand._count.products > 0) {
      throw new BadRequestError(
        `Cannot delete brand "${brand.name}" because ${brand._count.products} products still reference it.`
      );
    }

    await prisma.brand.delete({ where: { id } });

    return { message: 'Brand deleted successfully' };
  }
}

export const brandService = new BrandService();
