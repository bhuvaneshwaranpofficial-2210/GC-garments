# Giriraj City Garments — Sprint 3 Implementation Report

**Date:** 2026-12-06  
**Scope:** Advanced ERP, Business Intelligence, Automation, 8-Sheet Excel Reporting, Router Modularization & Performance Optimization  
**Preserved Constraints:** Hostinger MariaDB + Prisma schema intact (zero destructive migrations); Phases 00–03 and Sprints 1–2 preserved; Modern Luxury public theme + Slate/Charcoal ERP theme + `EB Garamond` typography intact.

---

## 1. Backend Business Intelligence & Period Engine
- **[erpAnalyticsService.ts](file:///e:/Garments/server/services/erpAnalyticsService.ts):**
  - `resolveReportingPeriod`: Authoritative `Asia/Kolkata` (`+05:30`) resolution supporting 11 presets (`TODAY`, `YESTERDAY`, `THIS_WEEK`, `PREVIOUS_WEEK`, `THIS_MONTH`, `PREVIOUS_MONTH`, `THIS_QUARTER`, `PREVIOUS_QUARTER`, `THIS_YEAR`, `PREVIOUS_YEAR`, `CUSTOM`) with equal-span prior comparison windows.
  - `computeDelta`: Zero-baseline-safe KPI comparisons (`pctChange: null`, `displayChange: 'No prior baseline'` when `previous === 0` and `current !== 0`) plus `invertPolarity` support for overdue/expense/pending-balance metrics.
  - `getExecutiveDashboardAnalytics`: Order, Financial, and Production KPIs; 10 DB-backed visualization datasets (`dailyOrderTrends`, `weeklyRevenueTrends`, `monthlyCollectionTrends`, `ordersByProductionStage`, `branchPerformance`, `departmentWorkload`, `garmentCategoryPerformance`, `paymentMethodDistribution`, `deliveryPerformance`, and advanced BI conversion/retention/efficiency metrics); strict non-super-role branch isolation via `resolveAllowedBranchIds`.
  - `getCustomerIntelligence`, `getClvSettings`, `saveClvSettings`: Net Lifetime Value excluding cancelled/refunded/void orders, verified `Payment` collection aggregation, repeat counts, and configurable `VIP`/`HIGH_VALUE`/`REPEAT`/`NEW`/`INACTIVE`/`REGULAR` segment thresholds persisted in `SiteContent` (`SPRINT3_CLV_SETTINGS`).
  - `getProductionCapacityAnalytics`, `getTailorCapacityConfig`, `saveTailorCapacityConfig`: Deduplicated tailor workload with weighted garment complexity units (`Bridal`/`Lehenga` `2.5`, `Anarkali`/`Gagra` `2.0`, `Saree` `1.5`, `Chudidhar` `1.25`, `Blouse`/`Kurthi` `1.0`) and `AVAILABLE`/`NORMAL`/`HIGH`/`OVERLOADED` status bands.
  - `getFinanceAndGstAnalytics`: GST slab/branch/monthly summaries from `Order.prioritySnapshotJson.gstPercent`/`gstAmount`, payment method breakdown (`CASH`, `UPI`, `CARD`, `OTHER`, `ADVANCE`, refunds), and non-destructive `Order.amountPaid` vs verified `Payment` mismatch detection.

## 2. Automation, Scheduler & 8-Sheet Excel Reports
- **[prioritySchedulerService.ts](file:///e:/Garments/server/services/prioritySchedulerService.ts):**
  - `startSprint3Scheduler()` launched in [server/index.ts](file:///e:/Garments/server/index.ts) (disabled in `NODE_ENV === 'test'`), triggering daily at **`08:30 IST`**.
  - `runScheduledPriorityEscalation`: Uses DB lock `SiteContent['SPRINT3_PRIORITY_SCHEDULER_LOCK']` (10-minute lease + `lastRunDateIso`), recalculates order priorities via `calculateOrderPriority()` while preserving existing `prioritySnapshotJson` GST fields, logs `ActivityLog` entries, and creates deduplicated `OperationalAlert` rows.
  - `runDailyManagementDigest`: Aggregates overdue, P1, due-today, pending QC, rework, and ready-for-delivery totals; sends Luxury-branded HTML emails via `dispatchTransactionalEmail`; deduplicates per recipient & IST date in `NotificationLog` (`MGMT_DIGEST:<date>:<email>`).
- **[excelReportService.ts](file:///e:/Garments/server/services/excelReportService.ts):**
  - Generates multi-sheet `.xlsx` workbooks using `ExcelJS` (`₹#,##0.00` formatting, `#0F172A` Slate header rows, `EB Garamond` styling, `ySplit: 1` frozen headers, auto-filters, and TOTAL rows) across 8 worksheets:
    1. `Order Summary`
    2. `Revenue`
    3. `Collections`
    4. `Expenses`
    5. `Outstanding Payments`
    6. `Branch Performance`
    7. `Customer Analytics`
    8. `Production Performance`

## 3. API Routes & Customer Router Modularization
- **[erpAnalyticsRoutes.ts](file:///e:/Garments/server/routes/erpAnalyticsRoutes.ts):** Mounted all Sprint 3 BI, Excel export (`/api/erp/reports/excel`), saved order views (`/api/erp/order-views*`), transactional idempotent payment collection (`/api/erp/orders/:id/collect-payment` with branch RBAC + `ActivityLog` FK check), server-paginated activity logs + RBAC CSV export (`/api/erp/activity-logs*`), and automation status/manual triggers (`/api/erp/automation/*`).
- **Modularized Customer Auth & Checkout Router (`server/routes/customer/`):** Refactored the monolithic 976-line `customerAuthCheckoutRoutes.ts` into `shared.ts`, `customerAuthRoutes.ts`, `customerAccountRoutes.ts`, `cartRoutes.ts`, `checkoutRoutes.ts`, and `paymentRoutes.ts`, re-exported cleanly from [customerAuthCheckoutRoutes.ts](file:///e:/Garments/server/routes/customerAuthCheckoutRoutes.ts).

## 4. Upgraded ERP Frontend Modules & Performance Optimization
- **[ManagementOverviewDashboard.tsx](file:///e:/Garments/src/modules/overview/ManagementOverviewDashboard.tsx):** 11 IST period presets + Custom dates, branch selector, delta KPI cards, 10 charts, branch comparison table, health indicators, and manual automation controls.
- **[CustomerManagementView.tsx](file:///e:/Garments/src/modules/customer/CustomerManagementView.tsx):** CLV/Collected/AOV summary, segment filter pills, min-orders/min-LTV filters, Admin Segment Thresholds modal, and customer detail intelligence panel.
- **[OrdersManagementView.tsx](file:///e:/Garments/src/modules/orders/OrdersManagementView.tsx):** 11 built-in + custom persisted Saved Filter Views, branch filter, extended search (`billNumber`, customer, mobile, garment category, tailor, branch), and Quick Action Slide-Over Drawer with transactional payment collection.
- **[TailorMasterView.tsx](file:///e:/Garments/src/modules/stitching/TailorMasterView.tsx)** & **[ProductionJobsPanel.tsx](file:///e:/Garments/src/components/ProductionJobsPanel.tsx):** Weighted capacity analytics, utilization status badges, branch/department filters, and branch workload matrix.
- **[AccountsView.tsx](file:///e:/Garments/src/modules/accounts/AccountsView.tsx):** Sub-tabs for `Payment Ledger`, `GST Summary`, `Reconciliation & Mismatches`, and `Branch & Monthly Summary`.
- **[ReportsView.tsx](file:///e:/Garments/src/modules/reports/ReportsView.tsx):** Added `"Export 8-Sheet Excel (.xlsx)"` action + 8-sheet overview alongside existing CSV/Print/comparison views.
- **[ActivityLogsView.tsx](file:///e:/Garments/src/modules/system/ActivityLogsView.tsx):** Server-side pagination (`pageSize`, Prev/Next), Date/Actor/Module/Search filters, detail inspection modal, and RBAC CSV export.
- **Performance Optimization:** Lazy-loaded 17 non-initial public routes in [PublicWebsite.tsx](file:///e:/Garments/src/public-site/PublicWebsite.tsx) (reducing `PublicWebsite` chunk from `526.43 kB` -> `174.43 kB` / `-66.9%`) and memoized `OrderContext.Provider` value in [OrderContext.tsx](file:///e:/Garments/src/context/OrderContext.tsx).
