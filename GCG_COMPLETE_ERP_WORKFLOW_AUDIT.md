# Giriraj City Garments — Complete ERP Workflow Audit

## 1. Frontend Sidebar & Module Audit (`src/components/SidebarNav.tsx`, `src/App.tsx`)

| Sidebar Item / Module | Business Operation | Department / Roles | Backend APIs / DB Tables | Classification |
|---|---|---|---|---|
| `+ New Order` (`FRONT_DESK`) | Order intake (Blouse & Kurthi), quantities, measurements, billing | Front Desk, Branch Manager, Owner, Super Admin | `POST /api/orders`, `orders`, `measurement_snapshots`, `measurement_custom_fields` | **Approved & Active** (now role-gated in `SidebarNav.tsx`) |
| `Dashboard` (`OVERVIEW`) | Executive KPIs, order pipeline summary | Management, Cutting, Owner, Super Admin | `GET /api/orders`, `GET /api/erp/analytics/finance` | **Approved & Active** |
| `Customer Management` (`CUSTOMERS`) | Customer registration, directory, search, measurement profiles | Front Desk, Manager, Owner, Super Admin | `/api/customers` (`customers`, `customer_phones`, `customer_addresses`) | **Approved & Active** |
| `Existing Order Book` (`ORDERS`) | Master order ledger, inspection, measurement edit, **QC Workspace toggle** | Front Desk, Cutting, QC, Accounts, Super Admin | `/api/orders`, `/api/orders/:id/workflow`, `orders` | **Approved & Active (QC consolidated here)** |
| `ONLINE_ORDERS` (in ERP sidebar) | E-commerce online orders | E-commerce / Commerce Workspace | `commerce_orders` | **Duplicate / Relocated** (removed from walk-in ERP sidebar; route kept in `App.tsx` + Commerce Workspace) |
| `INCOMING_COMMERCE` (in ERP sidebar) | Incoming confirmed e-commerce tailoring handoffs | Stitching / Commerce | `erp_commerce_handoffs`, `erp_commerce_work_items` | **Consolidated** (removed from walk-in ERP sidebar; embedded as tab inside `StitchingDashboard`) |
| `Cutting Admin Panel` (`CUTTING_DEPT`) | Cutting queue, Section 6 Blouse/Kurthi conversion, checklists | Cutting, Manager, Owner, Super Admin | `/api/orders`, `/api/production/orders/:id` | **Approved & Active** |
| `Stitching Workspace` (`STITCHING_DEPT`) | Piece allocation, tailors, wages, **Incoming E-commerce Work tab** | Stitching, Manager, Owner, Super Admin | `/api/tailors`, `/api/production-jobs` | **Restored & Consolidated** |
| `Front Desk (Dispatch)` (`DISPATCH_DEPT`) | Payment clearance, final receipt, dispatch confirmation | Front Desk, Dispatch, Manager, Owner, Super Admin | `/api/orders`, `/api/payments` | **Approved & Active** |
| `Customer Communication` (`CUSTOMER_COMMUNICATION`) | WhatsApp messaging & templates | Front Desk, Manager, Owner, Super Admin | `/api/whatsapp/*`, `notification_logs` | **Approved & Active** |
| `Employee Management` (`TAILORS`) | Staff & tailor profiles | Manager, Owner, Super Admin | `/api/tailors`, `tailors` | **Approved & Active** |
| `Accounts & Finance` (`ACCOUNTS`) | Ledger, GST, reconciliation, payments | Accounts, Manager, Owner, Super Admin | `/api/payments`, `/api/erp/analytics/finance` | **Approved & Active** |
| `Business Reports` (`REPORTS`) | Period KPIs, real Expenses & Net Profit, 8-sheet XLSX export | Accounts, Manager, Owner, Super Admin | `/api/erp/analytics/finance`, `/api/erp/reports/excel` | **Approved & Repaired** |
| `Worker Management` (`WORKER_MANAGEMENT`) | Role & tab permission management, worker approval | Super Admin | `/api/staff/*`, `staff_users`, `role_permissions` | **Approved & Active** |
| `Settings` (`SETTINGS`) | System settings & backup | Owner, Super Admin | `/api/admin/*` | **Approved & Active** |
