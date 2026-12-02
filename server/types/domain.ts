export type UserRole =
  | 'SUPER_ADMIN'
  | 'OWNER'
  | 'BRANCH_MANAGER'
  | 'FRONT_DESK'
  | 'CUTTING'
  | 'STITCHING'
  | 'QC'
  | 'DISPATCH'
  | 'ACCOUNTS'
  | 'INVENTORY'
  | 'CUSTOMER';

export type ChecklistDepartment = 'CUTTING' | 'STITCHING' | 'QC' | 'DISPATCH';
