"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma = new client_1.PrismaClient();
async function main() {
    console.log('🌱 Starting database seed...');
    // 1. Define all system permissions
    const modules = [
        { name: 'permission', actions: ['read', 'create', 'update', 'delete', 'watch'] },
        { name: 'role', actions: ['read', 'create', 'update', 'delete', 'watch'] },
        { name: 'user', actions: ['read', 'create', 'update', 'delete', 'watch'] },
        { name: 'media', actions: ['read', 'upload', 'write', 'delete', 'watch'] },
        { name: 'category', actions: ['read', 'create', 'update', 'delete', 'watch'] },
        { name: 'brand', actions: ['read', 'create', 'update', 'delete', 'watch'] },
        { name: 'attribute', actions: ['read', 'create', 'update', 'delete', 'watch'] },
        { name: 'product', actions: ['read', 'create', 'update', 'delete', 'watch'] },
    ];
    console.log('🔑 Seeding permissions...');
    const allPermissionIds = [];
    for (const mod of modules) {
        // Create or find group
        const group = await prisma.permissionGroup.upsert({
            where: { name: mod.name },
            update: {},
            create: {
                name: mod.name,
                description: `Permissions for ${mod.name} module`,
            },
        });
        // Create permissions for this group
        for (const action of mod.actions) {
            const permName = `${mod.name}:${action}`;
            const perm = await prisma.permission.upsert({
                where: { name: permName },
                update: {},
                create: {
                    name: permName,
                    description: `Can ${action} ${mod.name}`,
                    groupId: group.id,
                },
            });
            allPermissionIds.push(perm.id);
        }
    }
    // 2. Create Super Admin Role
    console.log('🛡️ Seeding Super Admin role...');
    const superAdminRole = await prisma.role.upsert({
        where: { name: 'Super Admin' },
        update: {},
        create: {
            name: 'Super Admin',
            description: 'System administrator with full access',
            status: true,
        },
    });
    // 3. Attach ALL permissions to Super Admin Role
    console.log('🔗 Attaching permissions to Super Admin role...');
    // Clear existing to avoid duplicates in case of re-run
    await prisma.rolePermission.deleteMany({
        where: { roleId: superAdminRole.id },
    });
    await prisma.rolePermission.createMany({
        data: allPermissionIds.map((permissionId) => ({
            roleId: superAdminRole.id,
            permissionId,
        })),
    });
    // 4. Create Super Admin User
    console.log('👤 Seeding Super Admin user...');
    const adminEmail = 'admin@ecommerce.com';
    const adminPassword = await bcryptjs_1.default.hash('admin123', 12);
    const superAdmin = await prisma.user.upsert({
        where: { email: adminEmail },
        update: {},
        create: {
            name: 'Super Admin',
            email: adminEmail,
            password: adminPassword,
            roleId: superAdminRole.id,
            isActive: true,
        },
    });
    console.log(`✅ Seed completed successfully!`);
    console.log(`
  Default Super Admin Credentials:
  Email: ${superAdmin.email}
  Password: admin123
  `);
}
main()
    .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=seed.js.map