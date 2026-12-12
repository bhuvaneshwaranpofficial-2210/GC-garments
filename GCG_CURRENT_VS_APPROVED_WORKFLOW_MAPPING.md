# Giriraj City Garments — Current vs Approved Workflow Mapping

| Approved Workflow Requirement | Previous State | Repaired State | Status |
|---|---|---|---|
| **New Orders** as primary intake + **Existing Order Book** mandatory | Both present; `+ New Order` button was visible regardless of role | Both preserved; `+ New Order` gated by `isModuleAllowedForRole(role, 'FRONT_DESK')` | **Implemented & Tested** |
| No duplicate e-commerce tabs in walk-in ERP sidebar | `ONLINE_ORDERS` & `INCOMING_COMMERCE` appeared in walk-in ERP sidebar | Removed from walk-in ERP sidebar; `App.tsx` routes preserved for compatibility | **Implemented** |
| **Cutting Admin** below Order Management | Present under `PRODUCTION` | Preserved under `PRODUCTION` directly below `ORDER MANAGEMENT` | **Implemented** |
| **Stitching** includes Incoming Confirmed E-commerce Work (separate dataset) | `STITCHING_DEPT` was missing from `SidebarNav.tsx`; `INCOMING_COMMERCE` was separate | Added `Stitching Workspace` (`STITCHING_DEPT`) to `SidebarNav.tsx` with `Incoming E-commerce Work` tab inside `StitchingDashboard.tsx` | **Implemented** |
| **QC** accessible through Existing Order Book | `QC_DEPT` was only accessible via hash | Added `Quality Control (QC)` toggle inside `OrdersManagementView.tsx` + `'ORDERS'` granted to `QC` role | **Implemented & Tested** |
| **Front Desk** includes Dispatch responsibilities | `FRONT_DESK` lacked `DISPATCH_DEPT` in `ROLE_ALLOWED_MODULES` | Added `'DISPATCH_DEPT'` to `ROLE_ALLOWED_MODULES.FRONT_DESK` | **Implemented & Tested** |
| **Business Reports** uses real MariaDB Revenue, Expenses & Profit | `ReportsView.tsx` lacked Expenses & Net Profit cards | Wired `/api/erp/analytics/finance` to `ReportsView.tsx` displaying real Expenses & Net Profit | **Implemented** |
