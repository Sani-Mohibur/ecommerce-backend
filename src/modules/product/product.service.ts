import { prisma } from '../../lib/prisma';
import { BadRequestError, ConflictError, NotFoundError } from '../../common/errors/app-error';
import { generateSlug } from '../../common/utils/slug';
import { getPaginationParams, buildPaginationMeta } from '../../common/utils/pagination';
import { CreateProductInput, UpdateProductInput, ProductListQuery } from './product.schema';

// Helper to include standard product relations
const productInclude = {
  category: { select: { id: true, name: true, slug: true } },
  brand: { select: { id: true, name: true, slug: true } },
  media: {
    include: { media: { select: { id: true, thumbnailUrl: true, publicUrl: true } } },
    orderBy: { displayOrder: 'asc' },
  },
  attributes: {
    include: { attribute: { select: { id: true, name: true, type: true } } },
  },
  variants: {
    include: {
      image: { select: { id: true, thumbnailUrl: true, publicUrl: true } },
      attributeValues: {
        include: { attributeValue: { select: { id: true, value: true, attributeId: true } } },
      },
    },
  },
};

export class ProductService {
  async list(query: ProductListQuery) {
    const { page, limit, skip } = getPaginationParams(query);

    const where: any = {};
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { sku: { contains: query.search, mode: 'insensitive' } },
        { variants: { some: { sku: { contains: query.search, mode: 'insensitive' } } } },
      ];
    }
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.brandId) where.brandId = query.brandId;
    if (query.isPublished !== undefined) where.isPublished = query.isPublished === 'true';
    if (query.isFeatured !== undefined) where.isFeatured = query.isFeatured === 'true';
    if (query.type) where.type = query.type;

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: productInclude,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);

    return {
      data: products,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async getById(id: number) {
    const product = await prisma.product.findUnique({
      where: { id },
      include: productInclude,
    });

    if (!product) {
      throw new NotFoundError('Product not found');
    }

    return product;
  }

  async create(input: CreateProductInput) {
    const slug = input.slug || generateSlug(input.name);

    // Validate type requirements
    if (input.type === 'SIMPLE') {
      if (!input.sku || input.basePrice === undefined) {
        throw new BadRequestError('SIMPLE products require sku and basePrice');
      }
    } else if (input.type === 'VARIABLE') {
      if (!input.attributeIds || input.attributeIds.length === 0) {
        throw new BadRequestError('VARIABLE products require at least one attribute');
      }
      if (!input.variants || input.variants.length === 0) {
        throw new BadRequestError('VARIABLE products require at least one variant');
      }
    }

    // Check slug uniqueness
    const existingSlug = await prisma.product.findUnique({ where: { slug } });
    if (existingSlug) {
      throw new ConflictError(`Product with slug "${slug}" already exists`);
    }

    // Check SKU uniqueness (across both Product and ProductVariant)
    await this.validateSkus(input);

    return prisma.$transaction(async (tx) => {
      // 1. Create Base Product
      const product = await tx.product.create({
        data: {
          name: input.name,
          slug,
          description: input.description,
          shortDescription: input.shortDescription,
          type: input.type,
          categoryId: input.categoryId,
          brandId: input.brandId,
          isPublished: input.isPublished,
          isFeatured: input.isFeatured,
          
          // Simple fields
          basePrice: input.type === 'SIMPLE' ? input.basePrice : null,
          sku: input.type === 'SIMPLE' ? input.sku : null,
          stock: input.type === 'SIMPLE' ? (input.stock || 0) : null,
        },
      });

      // 2. Attach Media
      if (input.mediaIds && input.mediaIds.length > 0) {
        await tx.productMedia.createMany({
          data: input.mediaIds.map((mediaId, index) => ({
            productId: product.id,
            mediaId,
            isPrimary: index === 0,
            displayOrder: index,
          })),
        });
      }

      // 3. Attach Attributes (for variable products)
      if (input.type === 'VARIABLE' && input.attributeIds) {
        await tx.productAttribute.createMany({
          data: input.attributeIds.map((attributeId) => ({
            productId: product.id,
            attributeId,
          })),
        });
      }

      // 4. Create Variants
      if (input.type === 'VARIABLE' && input.variants) {
        for (const variant of input.variants) {
          const createdVariant = await tx.productVariant.create({
            data: {
              productId: product.id,
              sku: variant.sku,
              price: variant.price,
              stock: variant.stock,
              imageId: variant.imageId,
            },
          });

          // Link attribute values to this variant
          await tx.variantAttributeValue.createMany({
            data: variant.attributeValueIds.map((attributeValueId) => ({
              variantId: createdVariant.id,
              attributeValueId,
            })),
          });
        }
      }

      return tx.product.findUnique({
        where: { id: product.id },
        include: productInclude,
      });
    });
  }

  async update(id: number, input: UpdateProductInput) {
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) throw new NotFoundError('Product not found');

    if (input.slug && input.slug !== product.slug) {
      const existing = await prisma.product.findUnique({ where: { slug: input.slug } });
      if (existing) throw new ConflictError(`Product with slug "${input.slug}" already exists`);
    }

    // Validate SKU changes
    if (product.type === 'SIMPLE' && input.sku && input.sku !== product.sku) {
      await this.checkSkuExists(input.sku);
    }
    if (product.type === 'VARIABLE' && input.variants) {
      // Collect new SKUs from variants that don't match existing variants
      const existingVariants = await prisma.productVariant.findMany({ where: { productId: id } });
      const existingSkus = existingVariants.map(v => v.sku);
      
      for (const v of input.variants) {
        if (!existingSkus.includes(v.sku)) {
          await this.checkSkuExists(v.sku);
        }
      }
    }

    return prisma.$transaction(async (tx) => {
      // 1. Update Base Product
      const updateData: any = {
        name: input.name,
        slug: input.slug,
        description: input.description,
        shortDescription: input.shortDescription,
        categoryId: input.categoryId,
        brandId: input.brandId,
        isPublished: input.isPublished,
        isFeatured: input.isFeatured,
      };

      if (product.type === 'SIMPLE') {
        if (input.basePrice !== undefined) updateData.basePrice = input.basePrice;
        if (input.sku !== undefined) updateData.sku = input.sku;
        if (input.stock !== undefined) updateData.stock = input.stock;
      }

      await tx.product.update({
        where: { id },
        data: updateData,
      });

      // 2. Replace Media if provided
      if (input.mediaIds !== undefined) {
        await tx.productMedia.deleteMany({ where: { productId: id } });
        if (input.mediaIds.length > 0) {
          await tx.productMedia.createMany({
            data: input.mediaIds.map((mediaId, index) => ({
              productId: id,
              mediaId,
              isPrimary: index === 0,
              displayOrder: index,
            })),
          });
        }
      }

      // 3. Replace Attributes (Variable only)
      if (product.type === 'VARIABLE' && input.attributeIds !== undefined) {
        await tx.productAttribute.deleteMany({ where: { productId: id } });
        if (input.attributeIds.length > 0) {
          await tx.productAttribute.createMany({
            data: input.attributeIds.map((attributeId) => ({
              productId: id,
              attributeId,
            })),
          });
        }
      }

      // 4. Replace Variants (Variable only)
      // Note: In a production app, we would usually update existing variants by ID to preserve Order items.
      // For this assignment, we do a full replacement of variants if the array is provided.
      if (product.type === 'VARIABLE' && input.variants !== undefined) {
        // Delete old variants (Cascades to VariantAttributeValue)
        await tx.productVariant.deleteMany({ where: { productId: id } });
        
        for (const variant of input.variants) {
          const createdVariant = await tx.productVariant.create({
            data: {
              productId: id,
              sku: variant.sku,
              price: variant.price,
              stock: variant.stock,
              imageId: variant.imageId,
            },
          });

          await tx.variantAttributeValue.createMany({
            data: variant.attributeValueIds.map((attributeValueId) => ({
              variantId: createdVariant.id,
              attributeValueId,
            })),
          });
        }
      }

      return tx.product.findUnique({
        where: { id },
        include: productInclude,
      });
    });
  }

  async delete(id: number) {
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) throw new NotFoundError('Product not found');

    // Due to Cascade deletes in the schema, deleting the product will automatically delete:
    // ProductMedia, ProductAttribute, ProductVariant, and VariantAttributeValue
    await prisma.product.delete({ where: { id } });

    return { message: 'Product deleted successfully' };
  }

  // ─── Helpers ──────────────────────────────────────────────

  private async validateSkus(input: CreateProductInput) {
    if (input.type === 'SIMPLE' && input.sku) {
      await this.checkSkuExists(input.sku);
    } else if (input.type === 'VARIABLE' && input.variants) {
      const skus = input.variants.map((v) => v.sku);
      
      // Check internal duplicates in payload
      const uniqueSkus = new Set(skus);
      if (uniqueSkus.size !== skus.length) {
        throw new BadRequestError('Duplicate SKUs found in variant payload');
      }

      // Check DB
      for (const sku of skus) {
        await this.checkSkuExists(sku);
      }
    }
  }

  private async checkSkuExists(sku: string) {
    // Check SIMPLE products
    const pSku = await prisma.product.findFirst({ where: { sku } });
    if (pSku) throw new ConflictError(`SKU "${sku}" is already in use by a product`);

    // Check VARIABLE variants
    const vSku = await prisma.productVariant.findFirst({ where: { sku } });
    if (vSku) throw new ConflictError(`SKU "${sku}" is already in use by a variant`);
  }
}

export const productService = new ProductService();
