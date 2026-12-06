import 'dotenv/config';
import path from 'path';
import { pathToFileURL } from 'url';
import { getPrisma, disconnectPrisma } from '../server/prisma';
import { ROLE_PERMISSIONS, hashPassword } from '../server/middleware/auth';
import type { UserRole } from '../server/models/User';

const PERMISSION_DESCRIPTIONS: Record<string, string> = {
  read: 'Read ERP records',
  create: 'Create orders and customers',
  update: 'Update orders and department statuses',
  deleteArchive: 'Archive or delete records',
  approve: 'Approve QC and design workflows',
  export: 'Export reports and data',
  financial: 'Access billing, payments and accounts',
  allBranches: 'Access all branches across the organization',
  inventory: 'Manage workshop inventory and stock movements',
  production: 'Access cutting, stitching, QC and dispatch boards',
  admin: 'Full administrative control',
};

const ROLE_DISPLAY_NAMES: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  OWNER: 'Owner',
  BRANCH_MANAGER: 'Branch Manager',
  FRONT_DESK: 'Front Desk',
  CUTTING: 'Cutting Master',
  STITCHING: 'Stitching Tailor',
  QC: 'Quality Control',
  DISPATCH: 'Dispatch',
  ACCOUNTS: 'Accounts',
  INVENTORY: 'Inventory Manager',
  CUSTOMER: 'Customer Portal',
};

export async function seedSuperAdminFromEnv() {
  const prisma = getPrisma();
  const adminEmail = String(process.env.SEED_SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = String(process.env.SEED_SUPER_ADMIN_PASSWORD || '');
  if (!adminEmail || !adminPassword) return;
  const passwordHash = await hashPassword(adminPassword);
  const existing = await prisma.staffUser.findFirst({
    where: { OR: [{ email: adminEmail }, { username: adminEmail }] },
  });
  const userId = existing?.userId || `USR-SUPER-${Date.now().toString(36).toUpperCase()}`;
  await prisma.staffUser.upsert({
    where: { userId },
    update: {
      email: adminEmail,
      passwordHash,
      roleCode: 'SUPER_ADMIN',
      isActive: true,
    },
    create: {
      userId,
      username: adminEmail,
      fullName: 'Super Admin',
      email: adminEmail,
      phone: '',
      passwordHash,
      roleCode: 'SUPER_ADMIN',
      isActive: true,
    },
  });
  await prisma.userBranchAccess.upsert({
    where: { userId_branchId: { userId, branchId: 'BR-001' } },
    update: {},
    create: { userId, branchId: 'BR-001' },
  });

  // Also seed independent E-Commerce Management Super Admin in commerce_admin_users
  const commerceAdminId = `CADM-SUPER-${Date.now().toString(36).toUpperCase()}`;
  const existingCommerce = await prisma.commerceAdminUser.findFirst({
    where: { OR: [{ email: adminEmail }, { username: adminEmail }] },
  });
  await prisma.commerceAdminUser.upsert({
    where: { adminId: existingCommerce?.adminId || commerceAdminId },
    update: {
      email: adminEmail,
      passwordHash,
      roleCode: 'COMMERCE_SUPER_ADMIN',
      isActive: true,
    },
    create: {
      adminId: existingCommerce?.adminId || commerceAdminId,
      username: adminEmail,
      email: adminEmail,
      fullName: 'Commerce Super Admin',
      passwordHash,
      roleCode: 'COMMERCE_SUPER_ADMIN',
      isActive: true,
    },
  });
  console.log(`Seeded SUPER_ADMIN & COMMERCE_SUPER_ADMIN accounts for ${adminEmail}`);
}

export async function seedCoreRbacAndDefaults() {
  const prisma = getPrisma();
  const [roleCount, permCount] = await Promise.all([
    prisma.role.count(),
    prisma.permission.count(),
  ]);
  if (roleCount >= Object.keys(ROLE_PERMISSIONS).length && permCount >= Object.keys(PERMISSION_DESCRIPTIONS).length) {
    await prisma.branch.upsert({
      where: { branchId: 'BR-001' },
      update: {},
      create: {
        branchId: 'BR-001',
        name: 'Giriraj City Garments — Main Branch',
        address: '',
        phone: '',
        managerName: '',
        status: 'ACTIVE',
      },
    });
    return;
  }

  await prisma.permission.createMany({
    data: Object.entries(PERMISSION_DESCRIPTIONS).map(([code, description]) => ({ code, description })),
    skipDuplicates: true,
  });

  await prisma.role.createMany({
    data: (Object.keys(ROLE_PERMISSIONS) as UserRole[]).map((roleCode) => ({
      code: roleCode,
      displayName: ROLE_DISPLAY_NAMES[roleCode] || roleCode,
      description: `${ROLE_DISPLAY_NAMES[roleCode] || roleCode} role`,
    })),
    skipDuplicates: true,
  });

  const rpRows: Array<{ roleCode: string; permissionCode: string }> = [];
  for (const [roleCode, perms] of Object.entries(ROLE_PERMISSIONS) as Array<[UserRole, Record<string, boolean>]>) {
    for (const [permCode, enabled] of Object.entries(perms)) {
      if (enabled) rpRows.push({ roleCode, permissionCode: permCode });
    }
  }
  if (rpRows.length > 0) {
    await prisma.rolePermission.createMany({ data: rpRows, skipDuplicates: true });
  }

  await prisma.branch.upsert({
    where: { branchId: 'BR-001' },
    update: {},
    create: {
      branchId: 'BR-001',
      name: 'Giriraj City Garments — Main Branch',
      address: '',
      phone: '',
      managerName: '',
      status: 'ACTIVE',
    },
  });

  await prisma.tailoringSettings.upsert({
    where: { key: 'GLOBAL' },
    update: {},
    create: {
      key: 'GLOBAL',
      advancePercentage: 50,
      deliveryCharge: 0,
    },
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  seedCoreRbacAndDefaults()
    .then(() => seedSuperAdminFromEnv())
    .then(async () => {
      console.log('Seeded core RBAC roles, permissions, BR-001, and tailoring settings.');
      await disconnectPrisma();
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await disconnectPrisma();
      process.exit(1);
    });
}
