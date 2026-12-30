# Giriraj City Garments — Implementation Tracker (Final Completion Execution)

**Date:** December 30, 2026  
**Branch / Baseline:** `main` (HEAD `9dba373` + Final Completion Execution uncommitted working tree)  
**Build Status:** `npm run build` PASS (`prisma generate`, `tsc` 0 errors, `vite build` 2,325 modules, Express boot check PASS)

---

## Completed Implementation Waves

### Wave 1 — Priority Security & Backup Infrastructure
- **PEN-01 (`server/middleware/commerceAuth.ts`)**: Enforced live DB `isActive` + `tokenVersion` check (`verifyCommerceAdminActiveInDb`) across `requireCommerceAuth`, `requireCommerceWorkspaceAuth`, and `requireCommerceOrErpStaff`.
- **PEN-02 (`server/routes/erpRoutes.ts`)**: Blocked unverified account takeover of existing ERP customers with prior orders on `POST /api/auth/customer/register` unless a verified `CustomerOtpSession` exists.
- **PEN-03 (`server/routes/readyToWearRoutes.ts`, `server/routes/tailoringWorkflowRoutes.ts`, `src/pages/Page1Customer.tsx`)**: Added HMAC-SHA256 signed short-lived `draftToken` + HttpOnly cookie protection on `/api/public/checkout/prepare` & `/api/public/checkout/draft/:draftId`, and signed 15-min upload token (`/api/public/tailoring/upload-token`) on `/api/public/tailoring/upload-photo`.
- **PEN-04 (`server/index.ts`, `server/routes/mediaRoutes.ts`, `server/routes/shopOrderRoutes.ts`)**: Added branch scoping (`canAccessBranch`) on `GET /api/customers/:customerId`, `GET/POST /api/tailors`, `GET /api/media/library`, `PATCH /api/media/:fileId`, and `requirePermission('delete')` on `DELETE /api/shop/orders/:id`.
- **PEN-05 (`server/routes/shopOrderRoutes.ts`)**: Wrapped shop bill-number allocation in `prisma.$transaction` with `FOR UPDATE` row locks.
- **CSRF & CSV Hardening (`server/index.ts`, `server/routes/erpAnalyticsRoutes.ts`)**: Added Origin validation for cookie-authenticated state-changing `/api/*` endpoints (excluding webhooks) and CSV formula injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Encrypted MariaDB Backup + Backblaze B2 Upload + Staging Restore (`scripts/backup-mariadb.ts`, `scripts/restore-mariadb-staging.ts`)**: Executed live `npm run backup:db -- --upload-b2` covering all **103 tables / 16,843 rows** (`438,051` encrypted bytes, SHA-256 `42c7c74c095b4c5c4dd25fe30eeb7875cc496a5674a89301a9eb02ba31e3a8dc`) uploaded to Backblaze B2 (`backups/db/2026-12/gcg-full-backup-2026-12-30T11-12-53-598Z.json.gz.enc`) and independently HEAD-verified (`exists: true`, `contentLength: 438051`). Created production-safe staging-only restore script `scripts/restore-mariadb-staging.ts`.

### Wave 2 — Coupons, Persistent Cart Sync & Persistent Wishlist Sync
- **Server-Side Coupons Engine (`server/routes/customer/couponRoutes.ts`, `server/routes/customer/checkoutRoutes.ts`, `src/public-site/CheckoutPage.tsx`)**: Full CRUD (`GET/POST/PUT/DELETE /api/commerce/admin/coupons`), public active offers (`GET /api/public/coupons`), server-side validation (`POST /api/public/coupons/validate`), min order value, usage limits, per-customer duplicate redemption prevention, checkout discount persistence (`CommerceOrder.discountAmount`), and Checkout UI promo code box + GST-inclusive summary.
- **Authoritative MariaDB Cart Sync (`server/routes/customer/cartRoutes.ts`, `src/public-site/PublicWebsite.tsx`)**: Added `PUT /api/cart/sync` and wired every authenticated add/qty/remove/clear cart mutation to MariaDB `commerce_carts`.
- **DB-Backed Wishlist (`server/routes/customer/customerAccountRoutes.ts`, `src/public-site/PublicWebsite.tsx`)**: Added `GET/POST/DELETE /api/customer/wishlist` using `prisma.commerceWishlist` and synchronized client wishlist state on sign-in and toggle.

### Wave 3 — Customer Account, Public Landing Pages & Tailoring Context
- **Customer Account Self-Service (`server/routes/customer/customerAccountRoutes.ts`, `src/public-site/CustomerAccountPage.tsx`)**:
  - Expandable Order Details + Printable/Downloadable GST Invoice (`printHtmlDocument`).
  - Self-service Order Cancellation (`POST /api/customer/orders/:orderNumber/cancel`) for pre-dispatch orders.
  - Self-service Return / Replacement Request (`POST /api/customer/orders/:orderNumber/return-request`) for delivered orders.
  - Inline Saved Address Editing (`PUT /api/customer/addresses/:id`).
  - Read-only Profile mobile input linked directly to Security → Change Mobile via SMS OTP.
  - Integrated `SmsOtpPanel` tab on Sign In / Create Account.
  - Unified Saved Designs merging `/api/public/tailoring/saved-designs` and `/api/designs`.
- **New SEO Landing Pages (`src/public-site/PublicFabricsAndOffersPages.tsx`, `src/utils/seoConfig.ts`, `server/services/seoService.ts`, `src/public-site/PublicFooter.tsx`, `src/public-site/PublicWebsite.tsx`)**: Added `/collections/blouse`, `/fabrics` (GCG Fabric Catalogue), and `/offers` (Active Coupons & Promo Banners) with full client + SSR SEO metadata.
- **Public Online Tailoring Enhancements (`src/pages/Page1Customer.tsx`)**: Propagated `studioDesignConfig` and `initialFabricName` from `PublicWebsite.tsx`; added optional GCG Fabric Catalogue selector and optional Online Measurements entry in Step 5 (`publicOnlineMode`).

### Wave 4 — E-Commerce Admin Panel & Live Storefront CMS Sync
- **Commerce Admin Panels (`src/modules/commerce/CommerceCouponsAndAutomationPanel.tsx`, `src/modules/commerce/CommerceWorkspaceView.tsx`)**:
  - Mounted **Coupons & Discounts** (`COUPONS`), **Automations & Newsletter** (`AUTOMATION`), and **Store & COD Settings** (`SETTINGS` → `EcommerceAdminSettingsPanel`).
  - Added full order-status workflow options (`PAYMENT_PENDING`, `PARTIALLY_PAID`, `PAID`, `SENT_TO_ERP`, `REFUNDED`).
  - Enforced required SKU validation on Returns form.
  - Added Customer pagination (`20`/page) + Customer Details drawer.
- **Catalogue, CMS & Storefront Sync (`server/routes/erpRoutes.ts`, `src/modules/ecommerce/EcommerceManagementView.tsx`, `src/modules/website/WebsiteManagementView.tsx`, `src/modules/ecommerce/TailoringCatalogueAdmin.tsx`, `src/public-site/PublicWebsite.tsx`, `src/public-site/PublicFooter.tsx`, `src/public-site/ShopPage.tsx`)**:
  - Synchronized `PATCH /api/catalog/:productId` variant edits with `CommerceInventoryItem` and resolved relational `categoryId`.
  - Removed duplicate `<TailoringCatalogueAdmin />` mount from `EcommerceManagementView.tsx`.
  - Added inline Category Edit in `WebsiteManagementView.tsx` and Edit/Archive/Restore controls for Garments, Designs & Works in `TailoringCatalogueAdmin.tsx`.
  - Wired `/api/cms/public` live announcements and `websiteSettings` into `PublicWebsite.tsx` and `PublicFooter.tsx`.
  - Added clean pagination (`24`/page) to `ShopPage.tsx`.

### Wave 5 — Kiosk & Internal ERP Remaining Work
- **ERP Sidebar Shortcuts (`src/components/SidebarNav.tsx`)**: Added direct links for `ORDER_INTAKE`, `STITCHING_DEPT`, `DISPATCH_DEPT`, `INVENTORY`, and `INCOMING_COMMERCE`.
- **Kiosk Fullscreen & Quantity Cap (`src/components/Header.tsx`, `src/components/ShopTailoringSpecsEditor.tsx`)**: Added explicit Fullscreen toggle button for Kiosk mode and enforced max garment quantity bounds.
- **Safe Tailor Soft-Deactivation (`src/App.tsx`)**: Wired `onDeleteTailor` to `updateTailor(tailorId, { active: false, availability: 'On Leave' })` instead of a no-op.
- **Shop Billing Consolidation (`src/modules/accounts/AccountsView.tsx`)**: Consolidated `shopApi.listOrders()` sales, collections, and outstanding balances alongside main ERP totals.

### Disposition of Unmounted Legacy / Specialized Views
| View File | Status | Disposition |
|---|---|---|
| `src/modules/production/ProductionRegisterView.tsx` | Superseded | Replaced by `CuttingDashboard` + `StitchingDashboard` + `OrdersManagementView` pipeline tabs. |
| `src/modules/production/ShopProductionView.tsx` | Mounted via Shop Workflow | Used inside Shop Cutting/Production route when selected; superseded on main nav by `ShopCuttingDept`. |
| `src/pages/Page3Conversion.tsx` | Superseded | Integrated directly into `CuttingOrderDetailPage.tsx` conversion panel. |
| `src/pages/Page4Printing.tsx` | Superseded | Integrated directly into `OrderIntakeQuickPage.tsx` and `CuttingOrderDetailPage.tsx` 3-fold printouts. |
| `src/modules/settings/ActivityLogsView.tsx` | Embedded | Accessible via Settings / Audit log API (`/api/erp/analytics/activity-logs`). |
| `src/modules/settings/BranchManagementView.tsx` | Embedded | Accessible inside `SettingsView.tsx` multi-branch section. |
| `src/modules/communication/WhatsAppInboxView.tsx` | Superseded / Held | Superseded by `CustomerCommunicationView.tsx` (WAAPI outbox/campaigns; currently `BLOCKED` awaiting live WAAPI token). |
