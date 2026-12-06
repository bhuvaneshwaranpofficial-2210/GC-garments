# Giriraj City Garments — Master Execution Board

**Updated:** 2026-12-06  
**Database:** Hostinger MariaDB / MySQL via Prisma ORM (`prisma/schema.prisma`)  
**Stack:** React 19 + Vite + TypeScript + Express 5 + Prisma + ExcelJS + Vitest

| Phase / Module | Priority | Status | Evidence / Notes |
|---|---|---|---|
| Phase 00 — Existing System Audit & Test Stabilization | P0 | VERIFIED | Fixed stale `getPrisma()` capture; preserved isolated `TEST_DATABASE_URL` execution |
| Phase 01 — Public Website UI/UX, Shop, Categories, Product Gallery | P2 | VERIFIED | `HomePage.tsx`, `ShopPage.tsx`, `ProductDetailPage.tsx` (vertical thumbnails + floating zoom lightbox), `CollectionDetailPage.tsx` |
| Phase 02 — Customer Sign Up, Strong Password, Email OTP, Sign In, Mobile Fallback, Password Reset | P0 | VERIFIED | `server/services/emailOtpService.ts`, modularized `server/routes/customer/customerAuthRoutes.ts`, `CustomerAccountPage.tsx` |
| Phase 03 — Customer Profile, Addresses, PIN Code Serviceability | P0 | VERIFIED | `/api/customer/profile`, `/api/customer/addresses*`, `/api/serviceability/check`, Admin PIN CRUD |
| Phase 04 — Customer Account Dashboard & History | P2 | VERIFIED | `CustomerAccountPage.tsx` (Profile, Addresses, Orders, Tracking, Security/Change Password) |
| Phase 05 — Database-Backed Shopping Cart & Cross-Device Sync | P0 | VERIFIED | `server/routes/customer/cartRoutes.ts` (`/api/cart*`, `/api/cart/merge`) & `CartDrawer.tsx` |
| Phase 06 — Three-Step Checkout, Razorpay & Configurable COD | P0 | VERIFIED | `CheckoutPage.tsx`, `server/routes/customer/checkoutRoutes.ts` & `paymentRoutes.ts` |
| Phase 07 — Custom Tailoring & Design Studio (Stages 03–03G) | P1 | VERIFIED | Preserved `TailoringPage.tsx`, `DesignStudioPage.tsx`, `tailoringWorkflowRoutes.ts`, `tailoringPricingService.ts` |
| Phase 08–11 — ERP Sidebar, Dashboard, Order Book, 15-Stage Production, Priority P1–P3 | P0 | VERIFIED | Preserved `SidebarNav.tsx`, `OrdersManagementView.tsx`, `CuttingDashboard.tsx`, `QCDashboard.tsx`, `productionWorkflowRoutes.ts` |
| Phase 12–16 — Employees, Branches, Accounts & Finance, Business Reports, Activity Logs, Settings | P1 | VERIFIED | Upgraded with Sprint 3 BI, GST & reconciliation, 8-sheet `.xlsx` export, and server pagination |
| Phase 17 — SEO, AEO, GEO & Synonym Search | P3 | VERIFIED | `seoGrowthRoutes.ts`, `seoService.ts`, `seoConfig.ts` (`seoGrowthEngine.test.ts`, `stage03SeoAndHeaders.test.ts`) |
| Phase 18–21 — APIs, MariaDB Integrity, Cross-Device Sync, Media Storage | P0 | VERIFIED | `mysqlCrossDeviceSync.test.ts`, `media.test.ts`, `erpCommerceSeparation.test.ts` |
| Phase 22–25 — Security Hardening, Performance & Full QA | P0 | VERIFIED | `security.test.ts`, `stage02Security.test.ts`, `phase9SeparationAuth.test.ts`, `npm run build` |
| Phase 26–27 — Notifications, Admin PIN/COD & Integration Status UI | P1 | VERIFIED | Automated ERP milestone customer email (`CUSTOMER_EMAIL_SENT` deduplication) + Admin PIN/COD + `GET /api/erp/integrations/status` |
| Sprint 1 + Sprint 2 — E-Commerce Launch Readiness, ERP Billing Persistence & Customer Experience | P0 | VERIFIED | Bulk pricing & Custom Quote guard, `MED-1796294562022-E17F165C` repaired (`200 OK`), Razorpay SDK, ERP GST & `Payment` sync, checkout saved addresses & cart merge, `320px` sticky bar fix |
| Sprint 3A — BI Period Engine (`Asia/Kolkata`), Executive Dashboard KPIs & 10 Charts | P0 | VERIFIED | `server/services/erpAnalyticsService.ts`, `server/routes/erpAnalyticsRoutes.ts`, `ManagementOverviewDashboard.tsx` |
| Sprint 3B — Customer CLV & Configurable Segmentation + Purchase Timeline | P0 | VERIFIED | `/api/erp/analytics/customers`, `SPRINT3_CLV_SETTINGS`, `CustomerManagementView.tsx` |
| Sprint 3C — Order Saved Views, Slide-Over Drawer & Transactional Payment Collection | P0 | VERIFIED | `/api/erp/order-views*`, `/api/erp/orders/:id/collect-payment`, `OrdersManagementView.tsx` |
| Sprint 3D — Tailor Capacity Utilization, Finance GST & Non-Destructive Reconciliation | P0 | VERIFIED | `/api/erp/analytics/production-capacity`, `/api/erp/analytics/finance`, `TailorMasterView.tsx`, `ProductionJobsPanel.tsx`, `AccountsView.tsx` |
| Sprint 3E — 8-Sheet Excel Export (`ExcelJS`), Automated `08:30 IST` Priority Scheduler & Daily Digest | P0 | VERIFIED | `server/services/excelReportService.ts`, `server/services/prioritySchedulerService.ts`, `ReportsView.tsx` |
| Sprint 3F — Server-Side Activity Logs Pagination, Router Split & Frontend Code Splitting | P0 | VERIFIED | `GET /api/erp/activity-logs*`, `server/routes/customer/*`, `PublicWebsite.tsx` (`526.43 kB` -> `174.43 kB`), `OrderContext.tsx` `useMemo` |
| External Live Gateways (SMTP Live, Razorpay, WhatsApp Cloud API) | P1 / External | PARTIAL | Hostinger SMTP (`smtp.hostinger.com:465`, `auth@girirajcitygarments.com`) verified & live; awaiting `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` (and optional `WHATSAPP_*`) in `.env` |
