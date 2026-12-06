# Giriraj City Garments — Management Experience Redesign Audit & Checklist

## 1. Existing Module Inventory

### Walk-in ERP Modules (`src/modules/`)
- **Dashboard:** `overview/ManagementOverviewDashboard.tsx`
- **Customer Management:** `customer/CustomerManagementView.tsx` (needs dedicated `/erp/customers/:customerId` detail page + eye inspect button)
- **Orders:** `orders/OrdersManagementView.tsx` (needs dedicated `/erp/orders/:orderId` detail page instead of oversized modal only + eye inspect button)
- **Incoming E-Commerce Work:** `erp/IncomingCommerceWorkView.tsx`
- **Cutting:** `cutting/CuttingDashboard.tsx`, `CuttingOrderDetailPage.tsx`, `CuttingOrderDetailModal.tsx`, `CuttingWorksheetPrint.tsx`
- **Stitching:** `stitching/StitchingDashboard.tsx`, `StitchingAllocationModal.tsx`, `StitchingStatusUpdateModal.tsx`, `PieceRateWageLedger.tsx`, `TailorMasterView.tsx`, `StitchingWorksheetPrint.tsx`
- **Quality Control:** `qc/QCDashboard.tsx`, `QCInspectionModal.tsx`
- **Dispatch:** `dispatch/DispatchDashboard.tsx`, `DispatchHandoverModal.tsx`
- **Accounts, Inventory, Reports, Branches, Settings, Logs:** `accounts/AccountsView.tsx`, `inventory/InventoryView.tsx`, `reports/ReportsView.tsx`, `branches/BranchManagementView.tsx`, `settings/SettingsView.tsx`, `system/ActivityLogsView.tsx`

### E-Commerce Management Modules (`src/modules/commerce/`, `ecommerce/`, `website/`)
- **Login:** `commerce/CommerceLoginView.tsx` (needs `PasswordVisibilityButton` + safe error normalization)
- **Workspace Shell:** `commerce/CommerceWorkspaceView.tsx` (needs dedicated Online Order Detail view + eye inspect button + unified design system headers/badges/empty/error states)
- **Collections & Editorial:** `commerce/CollectionsManagerPanel.tsx`, `commerce/EditorialManagerPanel.tsx`
- **Catalogue & Website:** `ecommerce/EcommerceManagementView.tsx`, `ecommerce/StorefrontControlPanel.tsx`, `ecommerce/TailoringCatalogueAdmin.tsx`, `website/WebsiteManagementView.tsx`, `website/MediaPickerModal.tsx`

## 2. Identified Gaps & Redesign Checklist
1. Build shared `src/design-system/` library with ERP (`#40233F` / `#70416F`) and Commerce (`#571B2A` / `#B99A67`) theme tokens.
2. Add centralized Express error middleware (`server/middleware/errorHandler.ts`) with `traceId` and safe error messages (never leaking raw `Prisma` / `undefined` internals).
3. Add `ErrorBoundary` and `FullPageError` around the management shell.
4. Add `PasswordVisibilityButton` to both `StaffLoginPage.tsx` and `CommerceLoginView.tsx`.
5. Build dedicated `/erp/customers/:customerId` (`CustomerDetailPage.tsx`) and `/erp/orders/:orderId` (`OrderDetailPage.tsx`) with Back button, Breadcrumbs, tabs, garment-level statuses, and factual timeline.
6. Add dedicated Online Order Detail view inside `CommerceWorkspaceView.tsx` with eye inspect action, items, variants, pricing, payment, fulfilment, and ERP transfer history.
