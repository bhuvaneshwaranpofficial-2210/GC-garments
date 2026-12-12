# GCG ROLE & PERMISSION AUDIT

## 1. Centralized RBAC Alignment
All sidebar visibility and module access checks derive from `src/utils/rbac.ts` (`ROLE_ALLOWED_MODULES`, `getDefaultModuleForRole`, `isModuleAllowedForRole`) and backend authorization middleware.

| Role / Module Change | Status | Details |
|---|---|---|
| `FRONT_DESK` -> `DISPATCH_DEPT` | Implemented & Tested | Added `'DISPATCH_DEPT'` to `ROLE_ALLOWED_MODULES.FRONT_DESK` in `src/utils/rbac.ts` |
| `QC` -> `ORDERS` | Implemented & Tested | Added `'ORDERS'` to `ROLE_ALLOWED_MODULES.QC` in `src/utils/rbac.ts` so QC accesses QC workspace via Existing Order Book |
| `+ New Order` Sidebar Button Gating | Implemented & Tested | Gated `+ New Order` in `src/components/SidebarNav.tsx` with `isModuleAllowedForRole(staffRole, 'FRONT_DESK', staffTabPermissions)` |
| `STITCHING_DEPT` Under `PRODUCTION` | Implemented & Tested | Added `STITCHING_DEPT` (`Stitching Workspace`) below `CUTTING_DEPT` in `src/components/SidebarNav.tsx` |
| Duplicate Sidebar Entries Removed | Implemented & Tested | Removed `ONLINE_ORDERS` and `INCOMING_COMMERCE` from walk-in ERP sidebar (`IncomingCommerceWorkView` moved into `StitchingDashboard`) |

## 2. Verification
- `tests/erpWorkflowRestructure.test.ts`: 3/3 passed (verifies `ROLE_ALLOWED_MODULES` mappings for `FRONT_DESK`, `QC`, and centralized RBAC rules)
- `npx tsc --noEmit`: 0 errors
- `npm run build`: Passed
