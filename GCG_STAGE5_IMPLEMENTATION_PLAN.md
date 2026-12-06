# GIRIRAJ CITY GARMENTS — STAGE 5 IMPLEMENTATION PLAN & PRIORITISED SEQUENCE (PHASE 0 HANDOFF)

> **Phase 0 Strict Boundary Notice:** This document reflects the **Phase 0 read-only audit** state. No production deployment, database schema change, migration, real payment test, or record deletion has been executed. Further actions await explicit owner approval.

---

## Prioritised Implementation & Rollout Sequence

### Tier 1 — Completed & Verified in Local Staging (Pending Production Release)
All engineering fixes for P0–P2 codebase defects have been implemented and verified in local staging (`40/40` Vitest suites, `231/231` tests, `npx tsc --noEmit`, `npm run build`, and multi-viewport Browser QA at `1440×900`, `1280×800`, `390×844`):

1. **Priority 0 — Financial Integrity & Concurrency:**
   - MariaDB `FOR UPDATE` transactional payment locking, idempotency, reference replay rejection, and balance caps in [paymentIntegrityService.ts](file:///e:/Garments/server/services/paymentIntegrityService.ts), [erpRoutes.ts](file:///e:/Garments/server/routes/erpRoutes.ts), [erpAnalyticsRoutes.ts](file:///e:/Garments/server/routes/erpAnalyticsRoutes.ts), [AccountsView.tsx](file:///e:/Garments/src/modules/accounts/AccountsView.tsx), [OrdersManagementView.tsx](file:///e:/Garments/src/modules/orders/OrdersManagementView.tsx).
   - Finance reconciliation `OVERPAYMENT_EXCEEDS_TOTAL` surfacing `#021226001` cleanly in [erpAnalyticsService.ts](file:///e:/Garments/server/services/erpAnalyticsService.ts).
   - `BigInt` serialization fix on `GET /api/erp/security/events` in [sessionRoutes.ts](file:///e:/Garments/server/routes/sessionRoutes.ts).
   - `HTTP 409 ORDER_CONFLICT` optimistic locking on `PUT /api/orders/:id` in [server/index.ts](file:///e:/Garments/server/index.ts) + scoped `/api/commerce/auth/me` in [src/App.tsx](file:///e:/Garments/src/App.tsx).
2. **Priority 1 — Production Workflow, QC Safety & Front Desk:**
   - Shared stage filtering ([pipelineStage.ts](file:///e:/Garments/src/utils/pipelineStage.ts)) + backend `syncProductionJobProgressFromOrder` ([productionJobService.ts](file:///e:/Garments/server/services/productionJobService.ts)) synced across Cutting, Stitching, QC, Dispatch, Sidebar, Dashboard, and Reports.
   - Unchecked-by-default QC checkpoints ([QCInspectionModal.tsx](file:///e:/Garments/src/modules/qc/QCInspectionModal.tsx)) & Dispatch QC Gate ([DispatchHandoverModal.tsx](file:///e:/Garments/src/modules/dispatch/DispatchHandoverModal.tsx)).
   - Tailor Master `<h1>` + single `Deactivated` badge ([TailorMasterView.tsx](file:///e:/Garments/src/modules/stitching/TailorMasterView.tsx)), Front Desk inline `Quick Register Customer` ([Page1Customer.tsx](file:///e:/Garments/src/pages/Page1Customer.tsx)), rate presets ([Page3BillingPayment.tsx](file:///e:/Garments/src/pages/Page3BillingPayment.tsx)), and Cutting type filters / SLA aging / sticky jump bar ([CuttingDashboard.tsx](file:///e:/Garments/src/modules/cutting/CuttingDashboard.tsx), [CuttingOrderDetailPage.tsx](file:///e:/Garments/src/modules/cutting/CuttingOrderDetailPage.tsx)).
3. **Priority 1 — Storefront & Checkout:**
   - `GET /api/checkout/config` + extended `POST /api/serviceability/check` ([checkoutRoutes.ts](file:///e:/Garments/server/routes/customer/checkoutRoutes.ts)), [ProductDetailPage.tsx](file:///e:/Garments/src/public-site/ProductDetailPage.tsx), [CheckoutPage.tsx](file:///e:/Garments/src/public-site/CheckoutPage.tsx), legacy route aliases (`/login`, `/register`, `/tailoring/appointment` in [seoConfig.ts](file:///e:/Garments/src/utils/seoConfig.ts)), and mobile hero layout ([HomePage.tsx](file:///e:/Garments/src/public-site/HomePage.tsx)).
4. **Priority 2 — Global ERP UI/UX & Readability:**
   - Reusable [OrderSummaryStrip.tsx](file:///e:/Garments/src/components/OrderSummaryStrip.tsx), upgraded EB Garamond screen scale ([tailwind.config.js](file:///e:/Garments/tailwind.config.js), [src/styles/index.css](file:///e:/Garments/src/styles/index.css), [ProductionJobsPanel.tsx](file:///e:/Garments/src/components/ProductionJobsPanel.tsx)), zero-clipping QC/Dispatch tables ([QCDashboard.tsx](file:///e:/Garments/src/modules/qc/QCDashboard.tsx), [DispatchDashboard.tsx](file:///e:/Garments/src/modules/dispatch/DispatchDashboard.tsx)), branch sync (`BR-001`/`BR-002`), and stale `251126000` local draft cleanup ([OrderContext.tsx](file:///e:/Garments/src/context/OrderContext.tsx)).

---

### Tier 2 — Pending Owner / Business Decisions (Awaiting Explicit Approval)
1. **Historical `#021226001` Excess Payment (`₹650`):** Issue refund / credit note or annotate accounting adjustment in Accounts (historical DB rows preserved intact).
2. **Catalogue Pricing (`45/45` items at `price: 0`):** Remain `Custom Quote` (`7–10 business days Made to Order`) until prices are curated in `/erp/products` or Commerce Admin.
3. **Tailors `T-001`..`T-004` Reactivation:** Kept `active: false` per existing MariaDB state; reactivate from `/erp/tailors` if they return to floor capacity.
4. **Payment Gateway & WATI WhatsApp Integration:** Confirm live Razorpay credentials, COD policy, and whether WATI API v3 (`live-mt-server.wati.io/api/ext/v3`) should be integrated alongside Meta Cloud API in [whatsappBusinessService.ts](file:///e:/Garments/server/services/whatsappBusinessService.ts) once sandbox opt-in (`+1 479-802-4855`) is completed.
5. **Production Commerce Workspace (`/commerce/*`):** Decide whether live production serves `/commerce/*` directly (currently returns `404` on live origin) alongside `/erp/*`.

---

### Tier 3 — Approved Production Deployment Plan (Hold Until Sign-Off)
1. **Step 1 — Backup First:** Snapshot `u728224207_City_garments` MariaDB database + verify `MEDIA_STORAGE_ROOT` persistent path outside `hbuilds`/`public_html`.
2. **Step 2 — Non-Destructive Code Deployment:** Build & upload `dist/`, `server/`, `prisma/`, `package.json`, run `npx prisma generate` (zero destructive migrations), and restart production Node process.
3. **Step 3 — Production Smoke Verification:** Verify `/api/health`, `/api/checkout/config`, `/products` PIN `600001`, `/login` -> `/account`, `/tailoring/appointment` -> `/custom-tailoring`, `/erp/settings` Security Events (`200`), and `/erp/accounts` Reconciliation.

**Awaiting your approval** before taking any Tier 2 configuration changes or Tier 3 production rollout steps.
