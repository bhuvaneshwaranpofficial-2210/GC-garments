import 'dotenv/config';
import path from 'path';
import { pathToFileURL } from 'url';
import { getPrisma, disconnectPrisma } from '../server/prisma';
import { ROLE_PERMISSIONS } from '../server/middleware/auth';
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

  for (const [code, description] of Object.entries(PERMISSION_DESCRIPTIONS)) {
    await prisma.permission.upsert({
      where: { code },
      update: { description },
      create: { code, description },
    });
  }

  for (const [roleCode, perms] of Object.entries(ROLE_PERMISSIONS) as Array<[UserRole, Record<string, boolean>]>) {
    await prisma.role.upsert({
      where: { code: roleCode },
      update: { displayName: ROLE_DISPLAY_NAMES[roleCode] || roleCode },
      create: {
        code: roleCode,
        displayName: ROLE_DISPLAY_NAMES[roleCode] || roleCode,
        description: `${ROLE_DISPLAY_NAMES[roleCode] || roleCode} role`,
      },
    });

    for (const [permCode, enabled] of Object.entries(perms)) {
      if (enabled) {
        await prisma.rolePermission.upsert({
          where: { roleCode_permissionCode: { roleCode, permissionCode: permCode } },
          update: {},
          create: { roleCode, permissionCode: permCode },
        });
      }
    }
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
