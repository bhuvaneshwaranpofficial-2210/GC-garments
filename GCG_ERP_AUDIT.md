# GIRIRAJ CITY GARMENTS — COMPLETE ERP & CUSTOM TAILORING AUDIT

**Date:** December 30, 2026  
**Scope:** Shop Counter ERP (`shop_customers`, `shop_orders`), Main Tailoring ERP (`customers`, `orders`, 15-Stage Production Workflow), Neck Design Catalogue, Measurements, Cutting, Stitching, Tailor Wage Sync, QC, Billing, Finance, Inventory, Dispatch, Reports, and Worker RBAC.

---

## 1. Custom Tailoring & Neck Design Catalogue Verification

- **Neck Design Catalogue (`src/data/neckDesignCatalog.ts`, `src/components/NeckDesignCatalogueModal.tsx`):**
  - **168 / 168 unique designs verified programmatically on disk (`public/images/neck-designs/` — 0 missing):**
    - `FRONT`: **54** (`F001`–`F054`)
    - `BACK`: **57** (`B001`–`B057`)
    - `FRONT & BACK` (reversible): **57** (`FULL_F001`–`FULL_F057`)
  - **Front-to-Back Recommendations:** Complete (`getRecommendedBackDesigns()` with 13 curated pairing rules + 8-card instant matching modal).
  - **Grouped Assignment:** Complete in `DesignFirstAssignmentPanel.tsx` and `ShopTailoringSpecsEditor.tsx`.
  - **Garment-Number Locking:** Sequential category locking implemented; individual piece overwrite lock and max-quantity cap on `ShopTailoringSpecsEditor` noted as minor enhancements.
- **3-Stage Order Intake (`Page1Customer` → `Page2Measurements` → `Page3BillingPayment`):** Complete and active under `FRONT_DESK`. Hydrates permanent measurements from MariaDB `customer_measurements` across all 4,400+ customers via `fetchCustomerById`, enforces garment-specific rules (`dynamicMeasurementEngine.ts` for Blouse, Top/Kurthi, Full-Height Frock/Anarkali/Nighty, Bottom-Only), and reconciles `SAVED`/`MISSING`/`NEW`/`UPDATED` fields (`customerMeasurementProfile.ts`).

---

## 2. Shop Counter ERP (Daily Walk-In Operations — Isolated `shop_*` Tables)

| Module | File | Status | Evidence & Recent Fixes |
|---|---|---|---|
| Shop Order Intake (4-Block) | `src/pages/OrderIntakeQuickPage.tsx` | **COMPLETE** | Up to 5 phone numbers (searches 4,468 `shop_customers` + 4,417 legacy `customers`), Blouse & Kurthi category specs (`Hand Work`, `Machine Embroidery`, Common Notes), Portrait 3:4 camera, `PenNotesCanvas` 1:1 stylus pad (`194×68mm` Blouse Fold 3 / `97×90mm` Kurthi Fold 2 Right), CSP-safe `dataUrlToBlob` B2 upload, Rough Estimate Billing, 3-Fold / 6-per-A4 Photo Sheet / Dual A4 Shop Bill printouts, `clientOrderKey` duplicate prevention. |
| Shop Dashboard | `src/modules/orders/ShopDashboardView.tsx` | **COMPLETE (Fixed Dec 30)** | Fixed `readyOrDelivered` KPI to include `READY_FOR_DELIVERY` & `DISPATCHED`; URL route `/erp/shop-dashboard` added to `ERP_MODULE_PATHS`. |
| Shop Order Management | `src/modules/orders/ShopOrdersView.tsx` | **COMPLETE** | 11-stage pipeline (`NEW` → `DELIVERED`), inline measurement modal, priority toggle, date filters, safe delete for `NEW` only, printouts. URL route `/erp/shop-orders` added. |
| Shop Cutting Admin | `src/modules/cutting/CuttingDashboard.tsx` & `CuttingOrderDetailPage.tsx` | **COMPLETE (Fixed Dec 29–30)** | Local IST date filters, Particular Date & Custom Range filters, Printable A4 Order List, Shop Refresh, 6-per-A4 photo print, `SL1–SL5` text format (`6/14`), debounced measurement & conversion auto-save + customer auto-fill, Kurthi Fold 2 Right Notes & Drawings (`97×90mm`), Blouse Fold 3 full-size notes/drawing (`78mm`), clean decoded specs table (no raw `---SPECS_JSON---`), **and Dec 30 fix:** Cutting status updates now persist directly to `shop_orders` via `shopApi.updateOrder()`. |
| Shop Customers | `src/modules/orders/ShopCustomersView.tsx` | **COMPLETE** | Unified 4,468+ customer search, 5 phone slots, permanent measurement editor. URL route `/erp/shop-customers` added. |
| Shop Delivery & Final Billing | `src/modules/orders/ShopDeliveryView.tsx` | **COMPLETE** | Auto-loads `READY_FOR_DELIVERY` orders, final price adjustment, advance/delivery payment split, dual horizontal A4 customer+shop bill. URL route `/erp/shop-delivery` added. |
| Shop Business Audit | `src/modules/orders/ShopAuditView.tsx` | **COMPLETE** | Order-wise deduplicated ledger (Today / Week / Month / Pending Balance), Rough vs Final vs Advance vs Balance totals. URL route `/erp/shop-audit` added. |

---

## 3. Main ERP Operations (15-Stage Production, QC, Wages, Inventory, Finance, Dispatch)

| Module | File(s) | Status | Notes |
|---|---|---|---|
| Existing Order Book + Embedded QC | `OrdersManagementView.tsx`, `QCDashboard.tsx`, `QCInspectionModal.tsx` | **COMPLETE** | MariaDB-synced LIFO stack, saved views, quick payment drawer, Active vs Archive split, embedded QC workspace with 5 manual checkpoints, tolerance checks, and rework routing. |
| 15-Stage Production Workflow | `ProductionTimelineModal.tsx`, `productionWorkflowRoutes.ts`, `productionWorkflowService.ts` | **COMPLETE** | Verified passing in `tests/blouseKurthiWorkflow.test.ts` (Blouse 15-stage + Kurthi 15-stage branches, atomic completion, QC reject/rework, blockers, priority override). |
| FCFS & Priority Engine | `src/utils/workQueueEngine.ts` | **COMPLETE** | Verified passing in `tests/workQueueAndArchiving.test.ts` (6/6 tests pass). |
| Stitching & Piece-Rate Tailor Wage Sync | `StitchingDashboard.tsx`, `TailorMasterView.tsx`, `PieceRateWageLedger.tsx`, `tailorWageRoutes.ts` | **COMPLETE (Nav Gap)** | Fully functional at `/erp/stitching` (piece allocation, job cards, wage sync & Excel export); omitted from `SidebarNav.tsx` for quick navigation. |
| Billing Lifecycle (Provisional → Final → Dispatch) | `OrderBillingLifecyclePanel.tsx`, `orderBillingLifecycleRoutes.ts` | **COMPLETE** | Immutable provisional estimate, additional work approvals, idempotent Stage 13 lock, revision history, credit exception, atomic Stage 15 dispatch payment. |
| Dispatch Management | `DispatchDashboard.tsx`, `DispatchHandoverModal.tsx` | **COMPLETE (Nav Gap)** | Strictly QC-gated & balance-gated at `/erp/dispatch`; omitted from `SidebarNav.tsx`. |
| Inventory Management | `InventoryView.tsx`, `/api/inventory/*` | **COMPLETE (Nav Gap)** | MariaDB stock ledger & movement tracking at `/erp/inventory`; omitted from `SidebarNav.tsx`. |
| Finance, Accounts & Reports | `AccountsView.tsx`, `ReportsView.tsx`, `erpAnalyticsRoutes.ts` | **PARTIALLY IMPLEMENTED** | Full ledger, GST, reconciliation, branch monthly, CSV & 8-sheet Excel export for main `orders` table; `shop_orders` billing is tracked separately in `ShopAuditView.tsx` (cross-ledger consolidation is a Phase 2 enhancement). |
| Worker Auth, RBAC & QR Job View | `WorkerManagementView.tsx`, `QrJobActionView.tsx`, `workerAuthRoutes.ts` | **COMPLETE** | Email-only worker login, Super Admin approval, granular tab permissions, `/staff/job/:orderId` QR scanner view. |
| Orphaned / Unmounted ERP Views | `ProductionRegisterView.tsx`, `ShopProductionView.tsx`, `Page3Conversion.tsx`, `Page4Printing.tsx`, `ActivityLogsView.tsx`, `BranchManagementView.tsx`, `WhatsAppInboxView.tsx` | **NOT INTEGRATED** | Code exists (and `productionRegisterRoutes.ts` API is live) but these standalone views are not mounted in `SidebarNav.tsx`. |
