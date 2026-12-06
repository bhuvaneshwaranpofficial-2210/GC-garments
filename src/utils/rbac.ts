import { AppModule } from '../context/OrderContext';

export const ROLE_ALLOWED_MODULES: Record<string, AppModule[]> = {
  SUPER_ADMIN: [
    'OVERVIEW', 'CUSTOMERS', 'ORDERS', 'ONLINE_ORDERS', 'INCOMING_COMMERCE', 'FRONT_DESK',
    'CUTTING_DEPT', 'STITCHING_DEPT', 'QC_DEPT', 'DISPATCH_DEPT',
    'INVENTORY', 'TAILORS', 'BRANCHES', 'ECOMMERCE', 'WEBSITE_MANAGEMENT', 'ACCOUNTS', 'WHATSAPP_INBOX', 'REPORTS', 'ACTIVITY_LOGS', 'SETTINGS',
  ],
  OWNER: [
    'OVERVIEW', 'CUSTOMERS', 'ORDERS', 'ONLINE_ORDERS', 'INCOMING_COMMERCE', 'FRONT_DESK',
    'CUTTING_DEPT', 'STITCHING_DEPT', 'QC_DEPT', 'DISPATCH_DEPT',
    'INVENTORY', 'TAILORS', 'BRANCHES', 'ECOMMERCE', 'WEBSITE_MANAGEMENT', 'ACCOUNTS', 'WHATSAPP_INBOX', 'REPORTS', 'ACTIVITY_LOGS', 'SETTINGS',
  ],
  BRANCH_MANAGER: [
    'OVERVIEW', 'CUSTOMERS', 'ORDERS', 'ONLINE_ORDERS', 'INCOMING_COMMERCE', 'FRONT_DESK',
    'CUTTING_DEPT', 'STITCHING_DEPT', 'QC_DEPT', 'DISPATCH_DEPT',
    'INVENTORY', 'TAILORS', 'ECOMMERCE', 'ACCOUNTS', 'WHATSAPP_INBOX', 'REPORTS', 'ACTIVITY_LOGS',
  ],
  FRONT_DESK: ['CUSTOMERS', 'FRONT_DESK', 'ORDERS', 'WHATSAPP_INBOX'],
  CUTTING: ['CUTTING_DEPT', 'INCOMING_COMMERCE', 'OVERVIEW', 'ORDERS'],
  STITCHING: ['STITCHING_DEPT', 'INCOMING_COMMERCE'],
  QC: ['QC_DEPT', 'INCOMING_COMMERCE'],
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

export function isModuleAllowedForRole(role: string | undefined, mod: AppModule): boolean {
  if (!role) return false;
  const list = ROLE_ALLOWED_MODULES[role];
  if (!list) return false;
  return list.includes(mod);
}
