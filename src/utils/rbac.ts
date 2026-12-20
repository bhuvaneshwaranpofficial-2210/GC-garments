import { AppModule } from '../context/OrderContext';

export const ROLE_ALLOWED_MODULES: Record<string, AppModule[]> = {
  SUPER_ADMIN: [
    'OVERVIEW', 'SHOP_DASHBOARD', 'ORDER_INTAKE', 'SHOP_ORDERS', 'SHOP_CUTTING_DEPT', 'SHOP_CUSTOMERS', 'CUSTOMERS', 'ORDERS', 'ONLINE_ORDERS', 'INCOMING_COMMERCE', 'FRONT_DESK',
    'CUTTING_DEPT', 'STITCHING_DEPT', 'QC_DEPT', 'DISPATCH_DEPT',
    'INVENTORY', 'TAILORS', 'ECOMMERCE', 'WEBSITE_MANAGEMENT', 'ACCOUNTS', 'CUSTOMER_COMMUNICATION', 'REPORTS', 'WORKER_MANAGEMENT', 'SETTINGS',
  ],
  OWNER: [
    'OVERVIEW', 'SHOP_DASHBOARD', 'ORDER_INTAKE', 'SHOP_ORDERS', 'SHOP_CUTTING_DEPT', 'SHOP_CUSTOMERS', 'CUSTOMERS', 'ORDERS', 'ONLINE_ORDERS', 'INCOMING_COMMERCE', 'FRONT_DESK',
    'CUTTING_DEPT', 'STITCHING_DEPT', 'QC_DEPT', 'DISPATCH_DEPT',
    'INVENTORY', 'TAILORS', 'ECOMMERCE', 'WEBSITE_MANAGEMENT', 'ACCOUNTS', 'CUSTOMER_COMMUNICATION', 'REPORTS', 'SETTINGS',
  ],
  BRANCH_MANAGER: [
    'OVERVIEW', 'SHOP_DASHBOARD', 'ORDER_INTAKE', 'SHOP_ORDERS', 'SHOP_CUTTING_DEPT', 'SHOP_CUSTOMERS', 'CUSTOMERS', 'ORDERS', 'ONLINE_ORDERS', 'INCOMING_COMMERCE', 'FRONT_DESK',
    'CUTTING_DEPT', 'STITCHING_DEPT', 'QC_DEPT', 'DISPATCH_DEPT',
    'INVENTORY', 'TAILORS', 'ECOMMERCE', 'ACCOUNTS', 'CUSTOMER_COMMUNICATION', 'REPORTS',
  ],
  FRONT_DESK: ['SHOP_DASHBOARD', 'ORDER_INTAKE', 'SHOP_ORDERS', 'SHOP_CUTTING_DEPT', 'SHOP_CUSTOMERS', 'CUSTOMERS', 'FRONT_DESK', 'ORDERS', 'CUSTOMER_COMMUNICATION'],
  CUTTING: ['SHOP_CUTTING_DEPT', 'CUTTING_DEPT', 'INCOMING_COMMERCE', 'OVERVIEW', 'ORDERS'],
  STITCHING: ['STITCHING_DEPT', 'INCOMING_COMMERCE'],
  QC: ['ORDERS', 'QC_DEPT', 'INCOMING_COMMERCE'],
  DISPATCH: ['DISPATCH_DEPT', 'INCOMING_COMMERCE'],
  ACCOUNTS: ['ACCOUNTS', 'ORDERS', 'REPORTS'],
  INVENTORY: ['INVENTORY'],
};

export function getDefaultModuleForRole(role?: string): AppModule {
  switch (role) {
    case 'CUTTING': return 'CUTTING_DEPT';
    case 'STITCHING': return 'STITCHING_DEPT';
    case 'QC': return 'QC_DEPT';
    case 'DISPATCH': return 'DISPATCH_DEPT';
    case 'ACCOUNTS': return 'ACCOUNTS';
    case 'INVENTORY': return 'INVENTORY';
    case 'FRONT_DESK': return 'FRONT_DESK';
    default: return 'CUTTING_DEPT';
  }
}

export function isModuleAllowedForRole(
  role: string | undefined,
  mod: AppModule,
  tabPermissions?: Record<string, any>
): boolean {
  if (!role) return false;
  if (role === 'SUPER_ADMIN') return true;
  if (tabPermissions && typeof tabPermissions === 'object') {
    return Boolean(tabPermissions[mod]?.view);
  }
  const list = ROLE_ALLOWED_MODULES[role];
  if (!list) return false;
  return list.includes(mod);
}
