# Giriraj City Garments — Approved Final Sidebar Structure

Verified in `src/components/SidebarNav.tsx`:

1. **Quick Action**: `+ New Order` (`FRONT_DESK`) — visible only to roles with `FRONT_DESK` permission.
2. **OVERVIEW**: `Dashboard` (`OVERVIEW`)
3. **CUSTOMERS**: `Customer Management` (`CUSTOMERS`)
4. **ORDER MANAGEMENT**: `Existing Order Book` (`ORDERS`) — includes embedded **Quality Control (QC)** workspace toggle
5. **PRODUCTION**:
   - `Cutting Admin Panel` (`CUTTING_DEPT`)
   - `Stitching Workspace` (`STITCHING_DEPT`) — includes **Incoming E-commerce Work** tab (`<IncomingCommerceWorkView />`)
   - `Front Desk (Dispatch)` (`DISPATCH_DEPT`)
6. **CUSTOMER SUPPORT**: `Customer Communication` (`CUSTOMER_COMMUNICATION`)
7. **BUSINESS MANAGEMENT**: `Employee Management` (`TAILORS`)
8. **FINANCE**: `Accounts & Finance` (`ACCOUNTS`)
9. **ANALYTICS**: `Business Reports` (`REPORTS`)
10. **ADMINISTRATION**: `Worker Management` (`WORKER_MANAGEMENT`)
11. **SYSTEM**: `Settings` (`SETTINGS`)

*(E-commerce operations remain accessible via the top `WorkspaceSwitcher` → `/commerce/dashboard` without mixing datasets with walk-in ERP orders.)*
