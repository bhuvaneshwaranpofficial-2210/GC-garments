# GIRIRAJ CITY GARMENTS — MASTER PROJECT AUDIT

**Audit Date:** December 30, 2026  
**Production URL:** https://girirajcitygarments.com/  
**Repository:** `E:\Garments` (`giriraj-garments-erp`)  
**Architecture:** React 18 + Vite 6 + TypeScript Frontend | Express 5 + TypeScript Backend | Hostinger MariaDB (`Prisma 7` + `@prisma/adapter-mariadb`, 103 live tables) | Backblaze B2 Media Storage | PWA (`manifest.webmanifest` + `sw.js`)

---

## 1. Executive Summary

Giriraj City Garments operates as a **unified three-domain ecosystem** served from a single Express + Vite application backed by a 103-table MariaDB database:

1. **Public Website & Customer E-Commerce Storefront (`src/public-site/*`):** Homepage, Hero Carousel, Category Strip, Hanging Garment Rack, Runway Showcase, Shop Catalogue (`/shop`, `/search`), Product Detail Pages (`/products/:id`), Collections (`/collections`, `/collections/:slug`), Design Studio (`/design-studio`), Custom Tailoring Online Builder (`/custom-tailoring`), Cart & Checkout (`/cart`, `/checkout`), Order Tracking (`/track-order`), Customer Accounts (`/account/*`), FAQ, About, Contact, Bulk Enquiry, Policy Pages (`/policies/*`), AI Style Assistant, and installable PWA.
2. **E-Commerce Administration Control Panel (`/commerce/*` — `src/modules/commerce/*`, `src/modules/ecommerce/*`, `src/modules/website/*`):** Isolated Commerce Admin workspace (`gcg_commerce_session`) with Overview KPIs, Catalogue & Bulk Pricing Spreadsheet, Inventory & Stock Adjustments, Inbound POs, Online Order Management, Fulfillment, Returns/Refunds, Settlements/Finance, Collections Manager, Editorial Stories, Website CMS Studio, SEO Intelligence (1,000 keywords + Merchant Feeds), Tailoring/Fabric Catalogue Admin, and Reviews Moderation.
3. **Internal ERP & Walk-In Kiosk (`/erp/*`, `/staff/*` — `src/modules/*`, `src/pages/*`):**
   - **Shop Counter ERP (`shop_customers` 4,468 rows, `shop_orders` 9 live rows):** Single-page 4-block Counter Order Intake (`OrderIntakeQuickPage.tsx`), Lenovo Smart Pen Fold 3 / Fold 2 Drawing Pad (`PenNotesCanvas.tsx`), Category-wise Tailoring Specs (`ShopTailoringSpecsEditor.tsx`), 11-stage Shop Order Management (`ShopOrdersView.tsx`), Shop Cutting Admin (`CuttingDashboard.tsx` + `CuttingOrderDetailPage.tsx`), Shop Customers (`ShopCustomersView.tsx`), Shop Delivery & Final Billing (`ShopDeliveryView.tsx`), Shop Business Audit (`ShopAuditView.tsx`).
   - **Main Tailoring ERP & Kiosk (`customers` 4,417 rows, `orders` 10 rows, `products` 46 rows):** Walk-In Kiosk (`Page1Customer.tsx`), 3-Stage Order Intake (`Page1Customer` → `Page2Measurements` → `Page3BillingPayment`), 168-design Neck Design Catalogue (`168/168` PNGs verified), Existing Order Book + embedded QC (`OrdersManagementView.tsx`, `QCDashboard.tsx`), 15-Stage Production Workflow (`ProductionTimelineModal.tsx`), Cutting/Stitching/Tailor Wage Sync/Dispatch/Inventory/Accounts/Reports/Worker RBAC/WhatsApp Campaigns.

---

## 2. Live Production & Database Snapshot (Verified Dec 30, 2026)

| Probe | Result |
|---|---|
| `GET https://girirajcitygarments.com/api/health` | **200 OK** (54 bytes) |
| `GET https://girirajcitygarments.com/api/checkout/config` | **200 OK** (`paymentOnHold: true`, `razorpayConfigured: false`) |
| `GET https://girirajcitygarments.com/api/public/homepage` | **200 OK** (5,598 bytes) |
| `GET https://girirajcitygarments.com/api/catalog` | **200 OK** (28,194 bytes — 46 live products) |
| `GET https://girirajcitygarments.com/sitemap.xml` | **200 OK** (11,099 bytes) |
| `GET https://girirajcitygarments.com/robots.txt` | **200 OK** (431 bytes) |
| `GET https://girirajcitygarments.com/manifest.webmanifest` | **200 OK** (1,564 bytes) |
| MariaDB Schema | **103 live tables** (102 Prisma models + `_prisma_migrations`) |
| Customer Master Data | **4,468 `shop_customers`**, **4,417 `customers`**, **5,582 `customer_phones`** |
| Media & Content | **141 `media_assets`** (Backblaze B2 enabled), **239 `site_contents`**, **8 `categories`** |
| Staff & RBAC | **18 `staff_users`**, **11 `roles`**, **57 `role_permissions`**, **2 `commerce_admin_users`** |

---

## 3. Critical Defects Found & Remediated Today (Dec 30, 2026)

1. **SEC-01 (CRITICAL) — Locked Public E-Commerce Admin Self-Registration:** `POST /api/commerce/auth/register` (`server/routes/commerceAuthRoutes.ts`) previously allowed unauthenticated internet users to create active `COMMERCE_MANAGER` accounts. Now restricted to initial bootstrap (`count === 0`) or authenticated `COMMERCE_SUPER_ADMIN` / `SUPER_ADMIN` / `OWNER`; public "Sign Up" tab removed from `CommerceLoginView.tsx`.
2. **SEC-02 (CRITICAL) — Fixed PII & `passwordHash` Leak:** `POST /api/commerce/public/register` (`server/routes/commerceRoutes.ts`) now strips `passwordHash`, `email`, and `tokenVersion` from responses.
3. **SEC-03 (CRITICAL) — Fixed Production Customer Auth (`requireAuth`):** `server/middleware/auth.ts` previously queried only `staffUser` in `NODE_ENV=production`, rejecting all `CommerceCustomer` (`CC-...`) sessions with `401`. Now validates `CUSTOMER` tokens against `prisma.commerceCustomer` (`isActive` & `tokenVersion`).
4. **SEC-05 & SEC-08 (CRITICAL/HIGH) — Fixed Customer Order IDOR & Fail-Open WhatsApp Webhook:** `POST /api/customer/me/orders` (`server/routes/erpRoutes.ts`) now enforces server-generated IDs and prevents client-forged payment status; `POST /api/webhooks/whatsapp` now fails closed (`503`) when `WHATSAPP_APP_SECRET` is unset.
5. **SEC-07 (HIGH) — Fixed Walk-In Lookup Auth & Prisma Crash:** `POST /api/erp/walkin-intake/customer-lookup` (`server/routes/walkinIntakeRoutes.ts`) now requires `requireStaff` and reads `areaLocation` from `addresses` relation instead of non-existent `Customer.areaLocation`.
6. **SEC-09 (CRITICAL) — Enforced Explicit No-Online-Payment Hold + Fixed Prisma Schema Crashes:** Added explicit `ONLINE_PAYMENTS_ENABLED` / `PAYMENTS_ENABLED` guard (defaulting to `false` outside tests) across `checkoutRoutes.ts`, `paymentRoutes.ts`, and `tailoringWorkflowRoutes.ts`. Fixed all runtime Prisma schema mismatches (`CommercePayment.paidAt`, `CommerceOrderStatusHistory.fromState/toState/actor`, `CommerceRevenueLedger.entryType/amount`).
7. **Media, CMS, SEO & COD Fixes:** Imported missing `PUBLIC_MEDIA_CATEGORIES` in `cmsRoutes.ts`; allowed Commerce Admins on `POST /api/media/upload` (`mediaRoutes.ts`) and `/api/erp/integrations/status` (`paymentRoutes.ts`) and `/api/shipping/delhivery/*` (`delhiveryRoutes.ts`); fixed COD `minOrderValue`/`maxOrderValue` persistence (`checkoutRoutes.ts`); escaped `<` in SSR JSON-LD (`seoService.ts`), added `/commerce` to non-indexable prefixes, fixed `SEO_PAGE_METADATA` array lookup, and fixed B2 false positives in `auditMediaReferences()` (`mediaStorageService.ts`).
8. **Storefront, Commerce Admin & ERP Fixes:** Fixed `CollectionsMegaMenu` category routing, `/privacy` & `/terms` routing, `PublicFooter` category & My Orders links, COD `credentials: 'include'` + `onClearCart()`, `ProductCard` burgundy/red swatch hex codes, `CommerceWorkspaceView` inventory health/velocity/listing score/inbound status/order address/line totals, `SeoIntelligencePanel` auth credentials & readable input colors, `ShopDashboardView` KPI status, `CuttingOrderDetailPage` Shop order status persistence (`shopApi.updateOrder`), all 7 Shop ERP URL paths in `ERP_MODULE_PATHS`, Kiosk lock isolation + 3-minute inactivity auto-reset in `Page1Customer.tsx`, WAAPI startup validation in `whatsappConfig.ts`, and new all-tables encrypted backup script `scripts/backup-mariadb.ts` (`npm run backup:db`).

---

## 4. Remaining External Blockers & Post-Launch Backlog

- **BLOCKED (By Design / External Credentials):**
  - Online Razorpay payment gateway (`PAYMENTS_ENABLED=false` until real gateway keys & webhook secret are provisioned and authorized).
  - Delhivery live courier dispatch (`DELHIVERY_ENABLED=false` until ready to book real AWBs; API token verified `HTTP 200` against production).
  - WAAPI live WhatsApp messaging (`WAAPI_ENABLED=false`; `WAAPI_API_TOKEN`, `WAAPI_INSTANCE_ID`, `WAAPI_WEBHOOK_TOKEN` not yet populated in `.env`).
  - Google Sign-In (`GOOGLE_CLIENT_ID` unset) and Web Push (`VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` unset).
- **Post-Launch Feature Enhancements (Tracked in `GCG_PENDING_ISSUES.md`):**
  - Coupon/Discount CRUD UI (`CommerceCoupon` schema exists), Subcategories (`parentId`), `isFeatured` product flag, Catalogue pagination (currently 46 products render cleanly without lag), Customer self-service order detail expansion & cancellation/return request UI, wiring remaining CMS toggles (`CMS_HOMEPAGE_SECTIONS`, `CMS_PROMO_BANNERS`, `AnnouncementBar`), and exposing `Stitching` / `Dispatch` / `Inventory` directly in `SidebarNav.tsx`.

See the companion 13 audit documents for full line-by-line evidence.
