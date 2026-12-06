# GIRIRAJ CITY GARMENTS — STAGE 6 OPERATIONAL IMPROVEMENT PLAN

> **Objective:** Eliminate duplicate entry, stale caches, silent data loss, competing queues, and financial mismatches across daily operations while preserving all verified layouts, conversions, and mandatory human approvals.

---

## 1. Front Desk & Customer Intake Improvements

1. **Live Server-Backed `CustomerSearchModal` & Server Authoritative ID Generation:**
   - **Problem:** `OrderContext.refreshCustomers` caches only `50` of `4,236` customers; `CustomerSearchModal` only searches memory; `registerCustomer` computes next ID from the 50-row slice causing `409 Conflict` (`OrderContext.tsx:2527-2534, 2654-2667`, `server/index.ts:950`).
   - **Improvement:** Wire `CustomerSearchModal` directly to paginated/debounced `GET /api/customers?search=...` (`customerRepository`), enforce 10-digit Indian mobile validation (`>= 10` digits instead of `>= 6`) plus cross-customer phone uniqueness check in `POST /api/customers` & `validateUniqueCustomerPhones`, and let `customerRepository.generateNextCustomerId()` assign IDs inside a DB transaction when omitted.
2. **Fix Slash-Fraction Measurement Loss & Ad-Hoc `T1–T7` / `S1–S5` Drop:**
   - **Problem:** `toOrderDTO` (`orderRepository.ts:60-76`) overwrites `rawMeasurementsJson` slash values (`"5/13"`) with `''` from `null` decimal columns; `selectRegisteredCustomerForOrder` truncates slash strings via `parseFloat` and ignores `T1–T7/S1–S5`; unregistered orders drop `T1–T7/S1–S5` on tab change.
   - **Improvement:** Preserve non-empty raw string values from `rawMeasurementsJson` when decimal column is `null`; persist `T1–T7`/`S1–S5` directly in `order.measurements` as canonical source of truth; fix `TOP_TYPE_REFERENCES` hint text (`Page2Measurements.tsx:364-388`) and stop coercing `'S/O'`/`'None'` relationships to `'D/O'`.
3. **One-Click Repeat Order From Customer Profile & Fix `CustomerDetailPage` DTO Mapping:**
   - Align `CustomerDetailPage.tsx` keys (`customerName`, `primaryPhone`, `longDressMeasurements`) and add a single-click **"Repeat Order with Last Measurements"** CTA pre-populating `Page1Customer` + `Page2Measurements`.
   - Replace direct `(order as any).bottomWearRecords` mutation (`Page1Customer.tsx:984`) with immutable state action, add `isSubmitting` guard to `BottomNav.tsx:133`, and deprecate dead `Page3Conversion.tsx`/`Page4Printing.tsx`.
4. **Fix Billing Overwrite & Atomic Advance Payment:**
   - Stop `syncGarmentSpecsFromQuantities` (`OrderContext.tsx:1355`) from wiping user-edited billing rows or pre-filling non-zero rates that break `Page3BillingPayment` preset chips (`rate === 0`). Submit initial advance atomically inside the order-create payload (or block order confirmation if advance payment API call fails).

---

## 2. Cutting Operations (`BLOUSE` & `KURTHI`) Improvements

1. **Fix Printout 3 Measurement Code Mapping (`18–23` vs `16–21`):**
   - **Problem:** `GarmentConversionPrint.ts:130-213`, `CustomerMeasurementPrint.tsx:388`, `CuttingOrderDetailPage.tsx:2471`, and `dressConversionRules.ts` still reference pre-renumber indices (`16-21`), omitting **`22` Front Neck** & **`23` Back Neck** and misprinting Body/Bottom Height & Armhole.
   - **Improvement:** Unify all print templates and garment summary cards on canonical `longDressMeasurements.ts` codes (`18` Body Height, `19` Bottom Height, `20` Armhole, `22` Front Neck, `23` Back Neck, `SL1-SL5` Sleeve Categories) with golden snapshot tests verifying Blouse & Kurthi Printout 3 PDFs/HTML.
2. **Eliminate Competing Cutting Queues & Unlabeled Worksheet Boxes:**
   - Collapse or hide duplicate category-level `ProductionJobsPanel` above the authoritative piece-level queue in `CuttingDashboard.tsx` (syncing `ProductionJob` silently in the background via `productionJobService`), and archive dead `CuttingOrderDetailModal.tsx`.
   - Add concise micro-labels/tooltips on Kurthi `mid_box1..5` (sleeve fraction denominator), `fc_box1..3`, and `fh_box1..3` inputs so operators do not rely on guesswork.
   - Respect the `includeRefInPrint` toggle consistently across Printout 1 **and** Printout 3 (`CuttingOrderDetailPage.tsx:1325, 2751`), and replace blocking `window.alert()` with toast feedback + optional soft confirmation when material items remain `Pending`.

---

## 3. Stitching, Tailors & Production Visibility Improvements

1. **Unify Piece-Level Tailor Ledger in MariaDB (Retire `localStorage` Ledger):**
   - **Problem:** `OrderContext` saves wages/payouts only to browser `localStorage` and marks *all* unpaid rows for a tailor paid on partial payout (`L2340`) while blocking rework re-allocation wages (`L2313`). Server `tailorWageRoutes.ts` requires manual `"Sync Completed Jobs"` clicks and hardcodes `piecesCompleted: 1` (`L158`).
   - **Improvement:** Replace `localStorage` wages with normalized Prisma `TailorWageEntry` / `TailorPayout` rows created automatically when `garmentSpecs[].stitchingDetails` transitions to `READY_FOR_QC`, keyed by `(orderId, garmentIndex, allocationSeq)` (supporting rework re-allocation, actual piece quantity, and per-assignment piece rate), and synced cleanly into `ErpExpense` on payout.
2. **Capacity-Aware Tailor Assignment & Smart Trial/QC Buffer Date:**
   - Show each active tailor's live open-piece count & SLA load inside `StitchingAllocationModal.tsx`'s dropdown directly (eliminating tab-hopping to `TailorMasterView`), default `expectedDate` to `dueDate - 2 days` (configurable QC/trial buffer), move `if (!isOpen) return null` below hooks (`L41`), and surface SLA aging badges on `StitchingDashboard`.
   - Add a **Tailor Workload Board** filter on HQ Stitching/Overview showing at a glance *which pieces of which order sit with which tailor and when they are due back*.

---

## 4. Quality Control, Trial & Dispatch Improvements

1. **Close Dispatch Financial Ledger Gap & Customer Sign-Off Bypass:**
   - **Problem:** `OrderContext.recordDispatch` (`L2451-2487`) mutates `amountPaid` locally without inserting a `Payment` row (`TX_SUM_MISMATCH`), and `DispatchHandoverModal.tsx:37` pre-checks `signatureAcknowledged = true`!
   - **Improvement:** Route Dispatch handover balance collection strictly through transactional `POST /api/erp/orders/:id/collect-payment` (`paymentIntegrityService.ts`) inside a verified handover sequence; default `signatureAcknowledged` to `false` (mandatory counter staff / customer confirmation); enforce `balanceCollected >= remainingBalance` unless an explicit Manager Credit Override reason is logged.
2. **Enforce True `Stitching Complete -> QC -> Trial Ready -> Dispatch -> Delivered` Sequence:**
   - Change `OrderContext.updateGarmentStitchingStatus` (`L2273`) so stitching completion moves an order to `READY_FOR_QC` (**never** `READY_FOR_TRIAL` before QC!). Only unlock `Trial Ready` after all pieces pass `QCInspectionModal`.
   - Add server-side `isOrderReadyForDispatch` enforcement inside `orderMutationService.ts` (`PUT /api/orders/:id`) when transitioning to `READY_FOR_DISPATCH` or `DELIVERED`.
   - Bridge `QCInspectionModal` Pass/Reject directly to `productionWorkflowService`, capture optional defect photo attachment + rework cycle count, and clear the `'Master QC Auditor'` fallback so real inspector names are always recorded.

---

## 5. Accounts, Reconciliation & Reporting Accuracy Improvements

1. **Align Accounts Header KPIs & Surface Existing Backend Financial Controls:**
   - Make `AccountsView` header KPIs respect the selected `period` and exclude `CANCELLED` orders (`L60-62`).
   - Expose **Refund Issuance** (`paymentType: 'REFUND'`), **Authorized Overpayment Override** (SUPER_ADMIN/ACCOUNTS_ADMIN reason capture), and **Single-Transaction Receipt Print** directly in `AccountsView` (backend already supports them in `paymentIntegrityService.ts`!).
2. **Fix `THIS_QUARTER` Filter, Collection Date Attribution & Profitability UI:**
   - Implement `'THIS_QUARTER'` inside `ReportsView.tsx` `filterByPeriod` (`L26-45`).
   - Source collections reports directly from verified `Payment.paymentDate` totals via `erpAnalyticsService` rather than `Order.orderDate` + client-side `savedOrders` (avoiding the 500-order cap truncation).
   - Add an **Expenses & Unit Margin** view in `ReportsView` synced with verified Tailor Wage payouts — while explicitly flagging products with `cost_price = 0` (`46/46` today) as `Cost Missing — Margin Excluded` instead of showing misleading `100%` profit.
