import { prisma } from '../../lib/prisma';
import { BadRequestError, ConflictError, NotFoundError } from '../../common/errors/app-error';
import { generateSlug } from '../../common/utils/slug';
import { getPaginationParams, buildPaginationMeta } from '../../common/utils/pagination';
import {
  CreateAttributeInput,
  UpdateAttributeInput,
  CreateAttributeValueInput,
  UpdateAttributeValueInput,
  AttributeListQuery,
} from './attribute.schema';

export class AttributeService {
  async list(query: AttributeListQuery) {
    const { page, limit, skip } = getPaginationParams(query);

    const where: any = {};
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { slug: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.type) {
      where.type = query.type;
    }

    const [attributes, total] = await Promise.all([
      prisma.attribute.findMany({
        where,
        include: {
          values: { orderBy: { value: 'asc' } },
          _count: { select: { values: true } },
        },
        orderBy: { name: 'asc' },
        skip,
        take: limit,
      }),
      prisma.attribute.count({ where }),
    ]);

    return {
      data: attributes,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async create(input: CreateAttributeInput) {
    const slug = input.slug || generateSlug(input.name);

    const existingName = await prisma.attribute.findUnique({ where: { name: input.name } });
    if (existingName) {
      throw new ConflictError(`Attribute "${input.name}" already exists`);
    }

    const existingSlug = await prisma.attribute.findUnique({ where: { slug } });
    if (existingSlug) {
      throw new ConflictError(`Attribute with slug "${slug}" already exists`);
    }

    return prisma.attribute.create({
      data: {
        name: input.name,
        slug,
        type: input.type,
        values: {
          create: input.values.map((v) => ({
            value: v.value,
            slug: v.slug || generateSlug(v.value),
            referenceValue: v.referenceValue,
          })),
        },
      },
      include: {
        values: { orderBy: { value: 'asc' } },
      },
    });
  }

  async getById(id: number) {
    const attribute = await prisma.attribute.findUnique({
      where: { id },
      include: {
        values: { orderBy: { value: 'asc' } },
      },
    });

    if (!attribute) {
      throw new NotFoundError('Attribute not found');
    }

    return attribute;
  }

  async update(id: number, input: UpdateAttributeInput) {
    const attribute = await prisma.attribute.findUnique({ where: { id } });

    if (!attribute) {
      throw new NotFoundError('Attribute not found');
    }

    if (input.name && input.name !== attribute.name) {
      const existing = await prisma.attribute.findUnique({ where: { name: input.name } });
      if (existing) {
        throw new ConflictError(`Attribute "${input.name}" already exists`);
      }
    }

    if (input.slug && input.slug !== attribute.slug) {
      const existing = await prisma.attribute.findUnique({ where: { slug: input.slug } });
      if (existing) {
        throw new ConflictError(`Attribute with slug "${input.slug}" already exists`);
      }
    }

    return prisma.attribute.update({
      where: { id },
      data: {
        name: input.name,
        slug: input.slug,
        type: input.type,
      },
      include: {
        values: { orderBy: { value: 'asc' } },
      },
    });
  }

  async delete(id: number) {
    const attribute = await prisma.attribute.findUnique({
      where: { id },
      include: {
        values: {
          include: {
            _count: { select: { variants: true } },
          },
        },
      },
    });

    if (!attribute) {
      throw new NotFoundError('Attribute not found');
    }

    // Check if any value is used by variants
    const usedValues = attribute.values.filter((v) => v._count.variants > 0);
    if (usedValues.length > 0) {
      throw new BadRequestError(
        `Cannot delete attribute "${attribute.name}" because values [${usedValues
          .map((v) => v.value)
          .join(', ')}] are used by product variants.`
      );
    }

    await prisma.attribute.delete({ where: { id } });

    return { message: 'Attribute deleted successfully' };
  }

  // ─── Value Operations ─────────────────────────────────────

  async addValue(attributeId: number, input: CreateAttributeValueInput) {
    const attribute = await prisma.attribute.findUnique({ where: { id: attributeId } });
    if (!attribute) {
      throw new NotFoundError('Attribute not found');
    }

    const slug = input.slug || generateSlug(input.value);

    // Check uniqueness within attribute
    const existing = await prisma.attributeValue.findFirst({
      where: { attributeId, value: input.value },
    });
    if (existing) {
      throw new ConflictError(
        `Value "${input.value}" already exists for attribute "${attribute.name}"`
      );
    }

    return prisma.attributeValue.create({
      data: {
        value: input.value,
        slug,
        referenceValue: input.referenceValue,
        attributeId,
      },
    });
  }

  async updateValue(attributeId: number, valueId: number, input: UpdateAttributeValueInput) {
    const value = await prisma.attributeValue.findFirst({
      where: { id: valueId, attributeId },
    });

    if (!value) {
      throw new NotFoundError('Attribute value not found');
    }

    // Check uniqueness if changing value
    if (input.value && input.value !== value.value) {
      const existing = await prisma.attributeValue.findFirst({
        where: { attributeId, value: input.value, id: { not: valueId } },
      });
      if (existing) {
        throw new ConflictError(`Value "${input.value}" already exists for this attribute`);
      }
    }

    return prisma.attributeValue.update({
      where: { id: valueId },
      data: {
        value: input.value,
        slug: input.slug,
        referenceValue: input.referenceValue,
      },
    });
  }

  async deleteValue(attributeId: number, valueId: number) {
    const value = await prisma.attributeValue.findFirst({
      where: { id: valueId, attributeId },
      include: { _count: { select: { variants: true } } },
    });

    if (!value) {
      throw new NotFoundError('Attribute value not found');
    }

    if (value._count.variants > 0) {
      throw new BadRequestError(
        `Cannot delete value "${value.value}" because it is used by ${value._count.variants} product variant(s).`
      );
    }

    await prisma.attributeValue.delete({ where: { id: valueId } });

    return { message: 'Attribute value deleted successfully' };
  }
}

export const attributeService = new AttributeService();
