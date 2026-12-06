# GIRIRAJ CITY GARMENTS — STAGE 5 ROOT CAUSE ANALYSIS (PHASE 0)

This report documents the technical root causes, affected files, API/database dependencies, reproduction steps, severity, and verified local-staging resolutions (plus remaining production rollout actions) for all issues audited in **Phase 0**.

---

## 1. Duplicate Payment & Overpayment (`#021226001`: ₹1,300 Collected on ₹650 Bill)
- **Severity:** `P0 Critical`
- **Affected Files:** [paymentIntegrityService.ts](file:///e:/Garments/server/services/paymentIntegrityService.ts), [erpRoutes.ts](file:///e:/Garments/server/routes/erpRoutes.ts), [erpAnalyticsRoutes.ts](file:///e:/Garments/server/routes/erpAnalyticsRoutes.ts), [AccountsView.tsx](file:///e:/Garments/src/modules/accounts/AccountsView.tsx), [OrdersManagementView.tsx](file:///e:/Garments/src/modules/orders/OrdersManagementView.tsx), [OrderSummaryBillingPanel.tsx](file:///e:/Garments/src/components/OrderSummaryBillingPanel.tsx), [api.ts](file:///e:/Garments/src/services/api.ts)
- **API / DB Dependencies:** `POST /api/payments`, `POST /api/erp/orders/:id/collect-payment`; `orders`, `payments`, `activity_logs` tables.
- **Technical Root Cause:**
  1. Both payment collection endpoints inserted `Payment` rows without locking the parent `orders` row inside `prisma.$transaction`, allowing two rapid requests (`310 ms` apart on `#021226001`) to both read a non-zero remaining balance and commit.
  2. Neither API nor UI enforced `amount <= remainingBalance` or blocked payment buttons when `balanceAmount <= 0`.
- **Reproduction Steps (Pre-Fix):** Submit two rapid `POST /api/payments` requests (`₹650`, `UPI`, `FINAL`) for a `₹650` order, or open `#021226001` in Accounts/Orders Drawer and submit another payment.
- **Verified Local-Staging Resolution:** `recordVerifiedOrderPayment` uses MariaDB `SELECT ... FOR UPDATE`, `Idempotency-Key` deduplication + `P2002` handling, `(provider, transactionReference)` duplicate rejection, and balance caps (`HTTP 400 AMOUNT_EXCEEDS_BALANCE` / `HTTP 409 ORDER_ALREADY_PAID`); UI buttons lock as `Settled`. Historical `#021226001` rows remain preserved untouched.

## 2. Finance Reconciliation False Negative (`0 Mismatch`)
- **Severity:** `P0 Critical`
- **Affected Files:** [erpAnalyticsService.ts](file:///e:/Garments/server/services/erpAnalyticsService.ts), [AccountsView.tsx](file:///e:/Garments/src/modules/accounts/AccountsView.tsx)
- **API / DB Dependencies:** `GET /api/erp/analytics/finance`; `orders` (`grand_total`, `amount_paid`, `balance_amount`), `payments` (`amount`, `created_at`).
- **Technical Root Cause:** `getFinanceAndGstAnalytics()` checked `txSum !== amountPaid` and `Math.max(0, grandTotal - amountPaid) !== balanceAmount`. Because duplicate rows inflated both `txSum` and `amountPaid` to `1300` while clamping `balanceAmount` to `0`, excess payments over `grandTotal` passed undetected.
- **Reproduction Steps (Pre-Fix):** Inspect `/erp/accounts` -> `Reconciliation` with `#021226001` in DB -> showed `0 Mismatch`.
- **Verified Local-Staging Resolution:** Added `OVERPAYMENT_EXCEEDS_TOTAL` (`txSum > grandTotal` or `amountPaid > grandTotal`), rapid 60-second duplicate checks, and overall variance metrics; `/erp/accounts` accurately surfaces `Reconciliation (1 Mismatch)`.

## 3. `/api/erp/security/events` HTTP 500 Serialization Crash
- **Severity:** `P0 Critical`
- **Affected Files:** [sessionRoutes.ts](file:///e:/Garments/server/routes/sessionRoutes.ts), [prisma/schema.prisma](file:///e:/Garments/prisma/schema.prisma)
- **API / DB Dependencies:** `GET /api/erp/security/events`; `activity_logs.id` (`BigInt @id @default(autoincrement())`).
- **Technical Root Cause:** Express `res.json()` serialized raw Prisma `ActivityLog` rows containing `BigInt` primary keys, throwing `TypeError: Do not know how to serialize a BigInt`.
- **Reproduction Steps (Pre-Fix):** Open `/erp/settings` as authenticated staff -> `GET /api/erp/security/events` returned `500`.
- **Verified Local-Staging Resolution:** Serialized `id: String(e.id)` and `createdAt: e.createdAt.toISOString()` with pagination and `try/catch`, returning `200 OK` (`Recent Security Events (60)`).

## 4. Optimistic Order Concurrency & Spurious `/api/commerce/auth/me` Polling
- **Severity:** `P1 High`
- **Affected Files:** [server/index.ts](file:///e:/Garments/server/index.ts#L693-L707), [OrderContext.tsx](file:///e:/Garments/src/context/OrderContext.tsx), [src/App.tsx](file:///e:/Garments/src/App.tsx#L384-L398)
- **API / DB Dependencies:** `PUT /api/orders/:id` (`orders.updated_at`), `GET /api/commerce/auth/me`.
- **Technical Root Cause:** `PUT /api/orders/:id` accepted updates without timestamp verification, and `App.tsx` queried `/api/commerce/auth/me` on mount even on `/erp/*` URLs.
- **Reproduction Steps:** Concurrent save on two browsers overwrote newer stage changes; visiting `/erp/*` logged an extraneous `401` to `/api/commerce/auth/me`.
- **Verified Local-Staging Resolution:** `expectedUpdatedAt` returns `HTTP 409 ORDER_CONFLICT` with `latestOrder`; `App.tsx` gates commerce auth polling to `isCommercePathname(window.location.pathname)`.

## 5. Production Pipeline Desynchronisation & Missing `ProductionJob` State Sync
- **Severity:** `P1 High`
- **Affected Files:** [pipelineStage.ts](file:///e:/Garments/src/utils/pipelineStage.ts), [productionJobService.ts](file:///e:/Garments/server/services/productionJobService.ts), [server/index.ts](file:///e:/Garments/server/index.ts), [erpAnalyticsService.ts](file:///e:/Garments/server/services/erpAnalyticsService.ts), [StitchingDashboard.tsx](file:///e:/Garments/src/modules/stitching/StitchingDashboard.tsx), [QCDashboard.tsx](file:///e:/Garments/src/modules/qc/QCDashboard.tsx), [DispatchDashboard.tsx](file:///e:/Garments/src/modules/dispatch/DispatchDashboard.tsx), [ReportsView.tsx](file:///e:/Garments/src/modules/reports/ReportsView.tsx), [SidebarNav.tsx](file:///e:/Garments/src/components/SidebarNav.tsx)
- **API / DB Dependencies:** `PUT /api/orders/:id`, `GET /api/production-jobs`, `GET /api/erp/analytics/dashboard`; `orders`, `production_jobs`.
- **Technical Root Cause:**
  1. Each department queue filtered `savedOrders` differently (`DispatchDashboard` showed `ord.status !== 'DELIVERED'` under Ready; `QCDashboard` and `StitchingDashboard` flattened uncut `NEW` orders).
  2. `ReportsView` excluded `NEW` from Cutting and `READY_FOR_DISPATCH` from Completed/Ready, whereas `erpAnalyticsService` used `.includes('CUTTING')` (matching `CUTTING_COMPLETED`).
  3. `PUT /api/orders/:id` did not propagate stage changes back to `production_jobs`.
- **Reproduction Steps (Pre-Fix):** Create a `NEW` order (`#061226001`) -> check Cutting (`1`), Stitching (`#061226001` shown), QC (`#061226001` shown), Dispatch Ready (`#061226001` shown), and Reports (`0`).
- **Verified Local-Staging Resolution:** Unified mutually exclusive stage filters in [pipelineStage.ts](file:///e:/Garments/src/utils/pipelineStage.ts) + backend alignment + `syncProductionJobProgressFromOrder()` on `PUT /api/orders/:id`. Verified `Cutting: 1`, `Stitching: 0`, `QC: 0`, `Dispatch Ready: 1`, `Reports: 1 / 0 / 0 / 1`.

## 6. QC Auto-Pass Risk, Dispatch QC Bypass & Tailor Dual-Badge Defect
- **Severity:** `P1 High`
- **Affected Files:** [QCInspectionModal.tsx](file:///e:/Garments/src/modules/qc/QCInspectionModal.tsx), [DispatchHandoverModal.tsx](file:///e:/Garments/src/modules/dispatch/DispatchHandoverModal.tsx), [TailorMasterView.tsx](file:///e:/Garments/src/modules/stitching/TailorMasterView.tsx)
- **API / DB Dependencies:** `PUT /api/orders/:id`, `GET /api/tailors`; `orders`, `tailors` (`T-001`..`T-004` `active: false`).
- **Technical Root Cause:** `QCInspectionModal` initialized all 5 checkboxes with `?? true` and defaulted `decision` to `'PASSED'`; `DispatchHandoverModal` did not verify QC status; `TailorMasterView` rendered `availability` (`Available`) even when `!tailor.active`.
- **Verified Local-Staging Resolution:** Fresh QC audits default all 5 checks `false` with empty decision; Dispatch blocks uninspected handover (`QC Gate Blocked`); `/erp/tailors` shows `<h1>Master Tailors Directory</h1>` and only `Deactivated` when inactive.

## 7. Media Storage Guardrails, Storefront Route 404s, Checkout Clarity & Global ERP Typography
- **Severity:** `P1 High` / `P2 Medium`
- **Affected Files:** [mediaStorageService.ts](file:///e:/Garments/server/services/mediaStorageService.ts), [ProductDetailPage.tsx](file:///e:/Garments/src/public-site/ProductDetailPage.tsx), [ProductCard.tsx](file:///e:/Garments/src/public-site/ProductCard.tsx), [checkoutRoutes.ts](file:///e:/Garments/server/routes/customer/checkoutRoutes.ts), [CheckoutPage.tsx](file:///e:/Garments/src/public-site/CheckoutPage.tsx), [seoConfig.ts](file:///e:/Garments/src/utils/seoConfig.ts), [HomePage.tsx](file:///e:/Garments/src/public-site/HomePage.tsx), [tailwind.config.js](file:///e:/Garments/tailwind.config.js), [src/styles/index.css](file:///e:/Garments/src/styles/index.css), [OrderSummaryStrip.tsx](file:///e:/Garments/src/components/OrderSummaryStrip.tsx), [ProductionJobsPanel.tsx](file:///e:/Garments/src/components/ProductionJobsPanel.tsx)
- **API / DB Dependencies:** `/api/serviceability/check`, `/api/checkout/config`, `/api/media/:id`; `site_content`, `media_assets`.
- **Technical Root Cause:** Missing `onError` fallbacks on secondary/PDP images; `/login`, `/register`, `/tailoring/appointment` absent from `parsePublicRoute`; `/api/serviceability/check` omitted `codAvailable`/turnaround ETA; `CheckoutPage` hardcoded static hold text; EB Garamond x-height made `10–13px` labels and `.management-shell table td` appear visually small/cramped.
- **Verified Local-Staging Resolution:** Route aliases redirect cleanly without 404s; PDP PIN `600001` returns verified `Chennai` area + COD/Made-to-Order status; global screen-only typography floor (`xs: 15px`..`3xl: 34px`, `[8px–14px]` scaled `14.5px–16.5px`) and zero-specificity table cell styles eliminate table clipping (`tableFitsWrapper: true` at `1440×900`). Live production requires bundle deployment to reflect these fixes.
