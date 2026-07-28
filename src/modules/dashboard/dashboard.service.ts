import { prisma } from '../../lib/prisma';

export class DashboardService {
  async getStats() {
    const [totalProducts, totalCategories, totalBrands, activeUsers] = await Promise.all([
      prisma.product.count(),
      prisma.category.count(),
      prisma.brand.count(),
      prisma.user.count({ where: { isActive: true } }),
    ]);

    // For recent activity, let's just get the 5 most recently created products
    const recentProducts = await prisma.product.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        name: true,
        createdAt: true,
        slug: true,
      }
    });

    return {
      stats: {
        totalProducts,
        totalCategories,
        totalBrands,
        activeUsers,
      },
      recentActivity: recentProducts.map(p => ({
        id: p.id,
        type: 'PRODUCT_CREATED',
        message: `New product "${p.name}" was added`,
        date: p.createdAt,
      })),
    };
  }
}

export const dashboardService = new DashboardService();
