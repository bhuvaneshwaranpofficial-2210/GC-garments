# GCG — Complete Order Workflow Audit & Implementation Report

**Date:** January 2, 2027  
**Build Status:** `npm run build` **PASS** (exit code `0`)  
**End-to-End Test Suite (`tests/orderWorkflowEndToEnd.test.ts`):** **4/4 PASSED** (0 failed)

---

## 1. Problems Discovered During Audit
1. **Incomplete E-Commerce Admin Review States:** `VALID_COMMERCE_ORDER_STATUSES` lacked `PENDING_REVIEW`, `UNDER_REVIEW`, `AWAITING_CUSTOMER_INFO`, `AWAITING_PAYMENT`, `READY_FOR_ERP`, and `REJECTED`, and `send-to-erp` only accepted `CONFIRMED` without pre-send readiness validation for missing customer/item fields.
2. **Online Orders Missing Inside Cutting Admin:** Online orders sent via `POST /api/commerce/admin/orders/:orderId/send-to-erp` landed in `ErpCommerceHandoff` with `MATERIAL_RECEIVED`, visible only in `IncomingCommerceWorkView` and **not** surfaced inside **Cutting Admin (`CuttingDashboard.tsx`)** as an **Online Orders for Cutting** queue matching the Shop Orders UX.
3. **No Pre-Cutting Readiness Gate or Cutting Issue Controls:** Cutting could be started on custom tailoring online orders without validating that required measurements/quantities were present, and there was no dedicated cutting issue/clarification endpoint with mandatory issue notes.
4. **No Item-Level Multi-Garment Progression Guard:** Multi-garment online orders (e.g., 2 Blouses + 1 Kurthi + 1 Nighty) had `ErpCommerceWorkItem` rows in the database, but no dedicated per-item status API and no guard preventing premature parent `CUTTING_COMPLETED` while sibling items were still pending.

---

## 2. Problems Fixed
1. **E-Commerce Admin Control Point Enforced** (`server/routes/commerceRoutes.ts`):
   - Verified online checkout (`POST /api/commerce/public/orders`) creates `CommerceOrder` with `status: 'NEW'`, `transferStatus: 'NOT_SENT'` and **never** auto-creates an `ErpCommerceHandoff`.
   - Added all review states (`PENDING_REVIEW`, `UNDER_REVIEW`, `AWAITING_CUSTOMER_INFO`, `AWAITING_PAYMENT`, `READY_FOR_ERP`, `REJECTED`).
   - Hardened `POST /api/commerce/admin/orders/:orderId/send-to-erp`: requires `CONFIRMED` or `READY_FOR_ERP`, validates required customer & item data, sets initial `productionStatus: 'AWAITING_CUTTING'`, preserves `erpReference` (`CWH-YYYY-###`), `transferredBy`, `transferredAt`, and blocks duplicate transfers with `409 Conflict`.
2. **Dedicated Online Orders for Cutting inside Cutting Admin** (`src/modules/cutting/OnlineOrdersForCuttingView.tsx` & `src/modules/cutting/CuttingDashboard.tsx`):
   - Added a clean two-tab switcher at the top of Cutting Admin (`Shop/ERP Cutting Queue` | `Online Orders for Cutting`, defaulting to `Online Orders for Cutting` in Online Cutting Admin).
   - Reused the exact Shop Orders Black × White × Gold table layout, search, status filter pills, sorting (Newest / FCFS / Due Soon / A–Z), and detail modal UX.
   - Displays E-Commerce Order ID, ERP Reference, Customer Details, Garments & Quantities, Measurements, Customizations, Due Date, and Cutting Status, with one-click **View**, **Assign**, **Start**, **Complete → Stitch**, **Issue**, and **Per-Item Multi-Garment Status** controls.
3. **Controlled Cutting Gates & Item-Level Multi-Garment APIs** (`server/routes/commerceRoutes.ts`):
   - `PATCH /api/erp/commerce-handoffs/:erpReference/cutting-status`: blocks `CUTTING_IN_PROGRESS` (`400`) when critical custom-tailoring measurements/quantities are missing; requires an issue note (`400`) for `CUTTING_ISSUE` / `AWAITING_CLARIFICATION`; prevents premature parent `CUTTING_COMPLETED` (`400`) while multi-garment child items remain incomplete; syncs every transition back to `CommerceOrder` & `ErpCommerceHandoffHistory`.
   - `PATCH /api/erp/commerce-handoffs/:erpReference/items/:itemId/status`: allows independent garment-level progression and returns `allItemsCuttingCompleted` progress counts.

---

## 3. Database & API Changes
- **Database Changes:** Zero destructive migrations — reused existing `CommerceOrder`, `ErpCommerceHandoff`, `ErpCommerceWorkItem`, `ErpCommerceHandoffHistory`, `ShopCustomer`, and `ShopOrder` tables cleanly.
- **API Additions / Enhancements:**
  - `POST /api/commerce/admin/orders/:orderId/send-to-erp` (expanded review states + pre-send validation + `AWAITING_CUTTING` handoff)
  - `PATCH /api/erp/commerce-handoffs/:erpReference/cutting-status` (controlled cutting stages, readiness gate, issue logging, auto-advance to stitching)
  - `PATCH /api/erp/commerce-handoffs/:erpReference/items/:itemId/status` (multi-garment item-level tracking)

---

## 4. End-to-End Test Scenarios Executed (`tests/orderWorkflowEndToEnd.test.ts`)
- **UI Verification:** **PASS** — Verified `CuttingDashboard.tsx` mounts `OnlineOrdersForCuttingView.tsx` wired to `/api/erp/commerce-handoffs`, `/cutting-status`, and `/items/:itemId/status`.
- **TEST A (Shop Order Complete Lifecycle):** **PASS** — Created shop customer → shop order (2 Lining Blouses + measurements) → finalized billing (₹1,300, ₹0 balance) → progressed `CONFIRMED → CUTTING → STITCHING → QC → READY → DELIVERED`.
- **TEST B (Online Order Control Point → Cutting → Delivery):** **PASS** — Placed online order (`NEW`, `NOT_SENT`, verified NOT in ERP) → blocked premature Send to ERP (`400`) → marked `READY_FOR_ERP` → explicit Send to ERP (`201`, `AWAITING_CUTTING`) → blocked duplicate Send to ERP (`409`) → started & completed cutting → auto-advanced to `STITCHING_STARTED` → completed `READY_FOR_QC → QC_PASSED → READY_FOR_DISPATCH → DISPATCHED → DELIVERED` → verified synced `DELIVERED` on `CommerceOrder`.
- **TEST C & D (Multi-Garment Item Tracking + Error Gates):** **PASS** — Created 3-item order (2 Blouses + 1 Kurthi + 1 Nighty) → completed item #1 only → verified parent `CUTTING_COMPLETED` blocked (`400`) → verified empty Cutting Issue note blocked (`400`) and valid Cutting Issue logged (`200`) → verified custom tailoring order missing measurements blocked from `CUTTING_IN_PROGRESS` (`400` with `missingFields`).
- **Failed Tests:** `0`
- **Remaining Blockers:** None for order workflows. (Online Razorpay payments & Delhivery courier remain intentionally held via `ONLINE_PAYMENTS_ENABLED=false` and `DELHIVERY_ENABLED=false` per owner instruction.)
