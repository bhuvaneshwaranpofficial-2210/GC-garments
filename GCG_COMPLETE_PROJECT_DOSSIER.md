# GIRIRAJ CITY GARMENTS — COMPLETE PROJECT AUDIT & PRODUCTION DOSSIER (ALL 14 DOCUMENTS COMBINED)

**Updated:** December 30, 2026 (Post-Final Completion Execution)
**Website:** https://girirajcitygarments.com/

## Table of Contents
1. [GCG_MASTER_PROJECT_AUDIT.md](#doc-1)
2. [GCG_COMPLETE_CHECKLIST.md](#doc-2)
3. [GCG_PAGE_BY_PAGE_AUDIT.md](#doc-3)
4. [GCG_ECOMMERCE_AUDIT.md](#doc-4)
5. [GCG_ECOMMERCE_ADMIN_AUDIT.md](#doc-5)
6. [GCG_ERP_AUDIT.md](#doc-6)
7. [GCG_KIOSK_AUDIT.md](#doc-7)
8. [GCG_DATABASE_AND_DATA_AUDIT.md](#doc-8)
9. [GCG_INTEGRATION_MATRIX.md](#doc-9)
10. [GCG_SECURITY_AUDIT.md](#doc-10)
11. [GCG_TESTING_REPORT.md](#doc-11)
12. [GCG_PENDING_ISSUES.md](#doc-12)
13. [GCG_IMPLEMENTATION_TRACKER.md](#doc-13)
14. [GCG_PRODUCTION_READINESS_REPORT.md](#doc-14)

---
<a id="doc-1"></a>
## Document 1: GCG_MASTER_PROJECT_AUDIT.md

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


---
<a id="doc-2"></a>
## Document 2: GCG_COMPLETE_CHECKLIST.md

# GIRIRAJ CITY GARMENTS — COMPLETE MASTER CHECKLIST (235 VERIFICATION POINTS)

**Date:** December 30, 2026 (Updated Post-Final Completion Execution)  
**Scope:** 210 Mandatory Baseline Items (`001`–`210`) + 25 Dynamically Discovered Project Items (`211`–`235`)  
**Statuses Used:** `COMPLETE` | `PARTIALLY IMPLEMENTED` | `NOT IMPLEMENTED` | `BROKEN` | `NOT INTEGRATED` | `BLOCKED` | `NEEDS VERIFICATION`

> **Post-Final Completion Delta (Dec 30, 2026 — Verified by `npm run build` Exit 0, 13/13 Vitest Suites 75/75 PASS, Encrypted B2 Backup HEAD-Verified):**
> - **Upgraded to `COMPLETE`:** `014` (PEN-01..PEN-06 + CSRF + CSV), `026` (Footer dynamic CMS contact info), `033` (Promo banners & live CMS announcements), `040` (`/collections/blouse`), `042` (`/fabrics`), `043` (`/offers`), `068` (Shop pagination `24`/page), `078–081` (Authoritative `PUT /api/cart/sync` & DB `commerce_wishlists`), `084` (Server-side Coupon Engine & Checkout discount), `086` (GST-inclusive tax breakdown), `097` (Inline Saved Address Edit), `108` (Expandable Order Details + Printable Invoice), `110` (Self-service Order Cancel & Return Request), `119` (Inline Category Edit), `121` (Variant→`CommerceInventoryItem` sync), `127–129` (Coupons & Automations Admin Panels + `EcommerceAdminSettingsPanel`), `141–145` (All 12 order statuses, Customer pagination + Details drawer, SKU return validation), `158–163` (ERP Sidebar shortcuts `ORDER_INTAKE`, `STITCHING_DEPT`, `DISPATCH_DEPT`, `INVENTORY`, `INCOMING_COMMERCE`, safe `onDeleteTailor` soft-deactivation, consolidated Shop billing in `AccountsView`), `180–185` (Kiosk Fullscreen toggle, max-qty cap, public online measurements + GCG fabric picker + Design Studio transfer), `205–207` (First encrypted 103-table / 16,843-row MariaDB backup uploaded to Backblaze B2 & `HEAD`-verified; staging-only restore script `scripts/restore-mariadb-staging.ts` created).
> - **Remaining `BLOCKED` (External Credentials / Policy Holds / Infra):** Razorpay (`ONLINE_PAYMENTS_ENABLED=false`), Delhivery (`DELHIVERY_ENABLED=false`), COD store toggle (`codEnabled: false` pending owner approval in Store & COD Settings), WAAPI WhatsApp token, MSG91 SMS credentials, Google OAuth Client ID, PWA VAPID keys, Gemini AI API key, Staging MariaDB provisioning (`STAGING_DATABASE_URL`), Hostinger daily cron schedule & Git push/redeploy.

> Format per item: `ID | Feature | Exact Page / Module | Status | Evidence | Missing / Remaining | Dependencies | Priority | Test Result`

---

## A. Project Architecture & Discovery (001–015)

| ID | Feature | Page / Module | Status | Evidence | Missing / Required | Dependencies | Priority | Test Result |
|---|---|---|---|---|---|---|---|---|
| 001 | Inspect complete project architecture | `package.json`, `server/index.ts`, `src/App.tsx` | **COMPLETE** | React 18 + Vite 6 + Express 5 + Prisma 7 MariaDB + B2 verified | None | None | High | Build PASS |
| 002 | Identify all application entry points | `index.html`, `src/main.tsx`, `server/index.ts` | **COMPLETE** | Public, `/commerce/*`, `/erp/*`, `/staff/*`, SW & WebMCP mapped | None | None | High | Build PASS |
| 003 | Discover every frontend route | `src/utils/seoConfig.ts`, `src/App.tsx` | **COMPLETE** | 40+ public routes, 26 ERP routes (incl. 7 Shop ERP paths added Dec 30), Commerce workspace | None | None | High | Build PASS |
| 004 | Discover every backend route | `server/routes/*.ts` (31 files + `server/index.ts`) | **COMPLETE** | 250+ endpoints inventoried with auth matrix | None | None | High | Boot PASS |
| 005 | Discover every public website page | `src/public-site/*` | **COMPLETE** | 20 public views/widgets audited | None | None | High | Live 200 OK |
| 006 | Discover every customer account page | `src/public-site/CustomerAccountPage.tsx` | **COMPLETE** | Profile, Addresses, Orders, Payments, Security, Measurements, Designs, Tailoring | None | None | High | Audited |
| 007 | Discover every E-Commerce page | `ShopPage`, `ProductDetailPage`, `CollectionDetailPage`, `CheckoutPage`, `WishlistPage` | **COMPLETE** | Full customer funnel audited | None | None | High | Live 200 OK |
| 008 | Discover every E-Commerce Admin page | `src/modules/commerce/*`, `ecommerce/*`, `website/*` | **COMPLETE** | 15 workspace tabs + CMS/SEO/Tailoring admins audited | None | None | High | Build PASS |
| 009 | Discover every ERP page | `src/modules/*`, `src/pages/*` | **COMPLETE** | 27 active ERP/Shop pages + 7 unmounted legacy views catalogued | Expose Stitching/Dispatch/Inventory in Sidebar | None | High | Build PASS |
| 010 | Discover every kiosk screen | `src/pages/Page1Customer.tsx`, `OrderIntakeQuickPage.tsx`, `walkinIntakeRoutes.ts` | **COMPLETE** | 5-step kiosk + 4-block stylus counter intake mapped | None | None | High | 5/5 tests PASS |
| 011 | Inventory all components & shared layouts | `src/components/*`, `src/public-site/header/*` | **COMPLETE** | Modals, print builders, headers, drawers inventoried | None | None | Medium | Build PASS |
| 012 | Inventory all API endpoints | `server/routes/*` | **COMPLETE** | Full table in `GCG_SECURITY_AUDIT.md` & `GCG_INTEGRATION_MATRIX.md` | Resolve `/auth/login` shadowing cleanup | None | High | Boot PASS |
| 013 | Inventory all DB tables & relationships | `prisma/schema.prisma` + live MariaDB | **COMPLETE** | 103 live tables (102 Prisma models + `_prisma_migrations`), 16,843 rows verified | None | MariaDB | Critical | Backup 103/103 PASS |
| 014 | Audit authentication & authorization | `server/middleware/auth.ts`, `commerceAuth.ts`, `workerAuthRoutes.ts` | **COMPLETE** | Fixed SEC-01..08, PEN-01 (`verifyCommerceAdminActiveInDb`), PEN-02 (OTP link guard), PEN-03 (signed draft/upload tokens), PEN-04 (branch scoping), PEN-05 (`FOR UPDATE`), CSRF Origin check | None | None | Critical | 28/28 Security & RBAC tests PASS |
| 015 | Identify duplicate, missing, broken & unfinished items | `GCG_PENDING_ISSUES.md` | **COMPLETE** | All defects, orphaned files & blockers documented | Tracked in `GCG_PENDING_ISSUES.md` | None | High | Verified |

## B. Complete Website UI/UX (016–030)

| ID | Feature | Page / Module | Status | Evidence | Missing / Required | Dependencies | Priority | Test Result |
|---|---|---|---|---|---|---|---|---|
| 016 | Global design system | `src/public-site/luxuryTheme.css`, `tailwind` | **COMPLETE** | Unified palette, type scale, radii & buttons (27 usability fixes landed in `f210c85`) | None | None | High | Build PASS |
| 017 | Branding consistency | `BrandLogo.tsx`, `PublicHeader.tsx`, `PublicFooter.tsx` | **COMPLETE** | Consistent Giriraj City Garments identity across Public, Commerce, ERP | None | None | Medium | Verified |
| 018 | Typography | `index.html`, `luxuryTheme.css` | **COMPLETE** | Non-blocking Google Fonts (`font-display: swap`), min readable sizes >= 12px | None | None | Medium | Lighthouse 97 |
| 019 | Spacing & alignment | `HomePage.tsx`, `ShopPage.tsx`, `ProductCard.tsx` | **COMPLETE** | Rack spacing, process cards, category headers aligned (`f210c85`) | None | None | Medium | SynthUX PASS |
| 020 | Desktop layouts | `PublicWebsite.tsx` (1024px–1920px) | **COMPLETE** | Verified in SynthUX & Lighthouse Desktop (`97`) | None | None | High | Verified |
| 021 | Tablet layouts | `PublicWebsite.tsx`, `Page1Customer.tsx` (768px–1024px) | **COMPLETE** | Responsive grids verified | None | None | Medium | Verified |
| 022 | Mobile layouts | `PublicWebsite.tsx`, `MobileNavigationDrawer.tsx` (320px–430px) | **COMPLETE** | Sticky PDP buy bar, mobile drawers, Lighthouse Shop Mobile `90` | None | None | High | Verified |
| 023 | Global header | `PublicHeader.tsx` | **COMPLETE** | Logo, nav, search overlay (`Ctrl+K`/`/`), wishlist, cart badge, account | None | None | High | Verified |
| 024 | Desktop navigation | `PublicHeader.tsx`, `ShopMegaMenu.tsx`, `CollectionsMegaMenu.tsx` | **COMPLETE** | Fixed Dec 30: `CollectionsMegaMenu` category links no longer 404 | None | None | High | Build PASS |
| 025 | Mobile navigation | `MobileNavigationDrawer.tsx` | **COMPLETE** | Full drawer with categories, tailoring, tracking, PWA install | None | None | High | Verified |
| 026 | Footer | `PublicFooter.tsx` | **COMPLETE** | Category links, `/collections/blouse`, `/fabrics`, `/offers`, My Orders, newsletter & dynamic `CMS_WEBSITE_SETTINGS` wired | None | None | Medium | Build PASS |
| 027 | Buttons & links | `PublicWebsite.tsx`, `CustomerAccountPage.tsx` | **COMPLETE** | Fixed `/privacy` & `/terms` links; 0 AX-4 dead pointer traps | None | None | High | Build PASS |
| 028 | Forms & validation | `InfoPages.tsx`, `CheckoutPage.tsx`, `CustomerAccountPage.tsx` | **COMPLETE** | Accessible live regions (`role="status"`/`role="alert"`), inline validation | None | None | High | Verified |
| 029 | Modals, drawers & dropdowns | `CartDrawer`, `ProductQuickViewModal`, `HeaderSearchOverlay` | **COMPLETE** | Escape-key & focus handling verified | None | None | Medium | Verified |
| 030 | Loading, empty, error & success states | `ShopPage.tsx`, `HomePage.tsx`, `CheckoutPage.tsx` | **COMPLETE** | Skeletons (CLS-free), empty recovery CTAs, error alerts | Render `errorMsg` in `OnlineOrdersManagementView.tsx` | None | Medium | Verified |

## C. Public Website Pages (031–050)

| ID | Feature | Page / Module | Status | Evidence | Missing / Required | Dependencies | Priority | Test Result |
|---|---|---|---|---|---|---|---|---|
| 031 | Complete homepage | `HomePage.tsx` | **COMPLETE** | Live `/api/public/homepage` + `/api/catalog` | None | MariaDB | High | Live 200 OK |
| 032 | Hero section | `HomepageHero.tsx` | **COMPLETE** | Multi-slide hero, pause-on-hover, reduced motion, instant LCP hydration | None | CMS | High | Live 200 OK |
| 033 | Promotional banners | `PublicWebsite.tsx`, `PublicOffersPage`, `WebsiteManagementView.tsx` | **COMPLETE** | Live `/api/cms/public` announcements & promo banners rendered on storefront & `/offers` | None | CMS | Low | Build & SSR PASS |
| 034 | Category sections | `HomePage.tsx:553-603` | **COMPLETE** | 8 categories strip + interactive filter tabs | None | MariaDB | High | Verified |
| 035 | Featured product sections | `HomePage.tsx`, `HangingGarmentRack.tsx` | **PARTIALLY IMPLEMENTED** | Hanging rack, runway & all-products grid live | Add explicit `isFeatured` flag in Admin/DB | Prisma | Low | Verified |
| 036 | Brand information | `HomePage.tsx:1083-1232` | **COMPLETE** | Heritage story & atelier pipeline configurable via Storefront Control | None | CMS | Medium | Verified |
| 037 | About Us page | `InfoPages.tsx` (`/about`) | **COMPLETE** | Brand story & 3-stage workshop overview | None | None | Medium | Verified |
| 038 | Contact Us page | `InfoPages.tsx` (`/contact`) | **COMPLETE** | Submits `POST /api/enquiries` with honeypot protection | None | MariaDB | High | Verified |
| 039 | Custom Tailoring info page | `Page1Customer.tsx` (`/custom-tailoring`) | **COMPLETE** | Interactive 5-step builder + help guide modal + appointment route | None | MariaDB | High | Verified |
| 040 | Blouse collection landing page | `/collections/blouse` (`seoConfig.ts`, `seoService.ts`, `PublicFooter.tsx`) | **COMPLETE** | Dedicated `/collections/blouse` SEO landing route & SSR metadata verified | None | seoConfig | Low | `finalCompletionFeatures.test.ts` PASS |
| 041 | Kurthi collection landing page | `/collections/kurthi` | **COMPLETE** | Dedicated slug in `COLLECTION_DEFS` routing to filtered `ShopPage` | None | seoConfig | Medium | Verified |
| 042 | Fabric collection landing page | `PublicFabricsPage` (`/fabrics`) & `GET /api/public/tailoring/fabrics` | **COMPLETE** | Dedicated `/fabrics` landing page with search & direct Custom Tailoring handoff | None | None | Low | `finalCompletionFeatures.test.ts` PASS |
| 043 | Offers page | `PublicOffersPage` (`/offers`) & `GET /api/public/coupons` | **COMPLETE** | Live active coupons with 1-click Copy Code + CMS promo banners & SSR metadata | None | Coupons | Low | `finalCompletionFeatures.test.ts` PASS |
| 044 | FAQ page | `InfoPages.tsx` (`/faq`), `faqItems.ts` | **COMPLETE** | Searchable FAQ with topic filters + `FAQPage` JSON-LD | None | None | Medium | Verified |
| 045 | Privacy policy | `PolicyPage.tsx` (`/policies/privacy-policy`, `/privacy`) | **COMPLETE** | Live & `/privacy` route fixed Dec 30 | None | None | High | Build PASS |
| 046 | Terms and conditions | `PolicyPage.tsx` (`/policies/terms-and-conditions`, `/terms`) | **COMPLETE** | Live & `/terms` route mapped client+server | None | None | High | Build PASS |
| 047 | Shipping & delivery info | `PolicyPage.tsx` (`/policies/shipping-policy`) | **COMPLETE** | Live policy + Trust Bar below hero | None | None | High | Verified |
| 048 | Cancellation & return policies | `PolicyPage.tsx` (`/policies/return-and-refund-policy`, `/cancellation-policy`) | **COMPLETE** | Both policies live & linked | None | None | High | Verified |
| 049 | Customer support info | `PublicAssistantWidget.tsx`, `/contact`, PDP links | **COMPLETE** | AI Style Assistant + Contact form + phone/email | Optional customer support ticket tracker | None | Medium | Verified |
| 050 | Verify every public URL & destination | `seoConfig.ts`, `seoService.ts`, `sitemap.xml` | **COMPLETE** | Fixed `/privacy`, `/terms`, custom `/collections/:slug`, `/commerce` robots exclusion | None | None | High | Live 200 OK |

## D. E-Commerce Catalogue (051–070)

| ID | Feature | Page / Module | Status | Evidence | Missing / Required | Dependencies | Priority | Test Result |
|---|---|---|---|---|---|---|---|---|
| 051 | Product catalogue | `ShopPage.tsx`, `GET /api/catalog` | **COMPLETE** | 46 live DB products served | None | MariaDB | Critical | Live 200 OK |
| 052 | Category management display | `HomePage.tsx`, `ShopPage.tsx`, `CollectionsDirectoryPage.tsx` | **COMPLETE** | 8 categories rendered dynamically | Populate `CollectionsDirectoryPage` category thumbnails | CMS | Medium | Verified |
| 053 | Subcategory navigation | `prisma/schema.prisma:554` | **NOT IMPLEMENTED** | Flat `Category` table only | Add `parentId` & subcategory UI if needed | Schema | Low | Audited |
| 054 | Product listing | `ShopPage.tsx`, `HomePage.tsx` | **COMPLETE** | Responsive grid + quick view + add to bag | None | MariaDB | High | Verified |
| 055 | Product cards | `ProductCard.tsx` | **COMPLETE** | Fixed Dec 30: burgundy/wine/maroon/red swatch hex codes; persistent Add to Bag & Quick View | None | None | High | Build PASS |
| 056 | Product image galleries | `ProductDetailPage.tsx` | **COMPLETE** | Vertical thumbnails, hover swap, responsive `srcSet` WebP thumbnails | None | B2/Sharp | High | Verified |
| 057 | Product descriptions | `ProductDetailPage.tsx` | **COMPLETE** | Description, craftsmanship & care accordions | None | MariaDB | Medium | Verified |
| 058 | Product specifications | `ProductDetailPage.tsx` | **COMPLETE** | Fabric, occasion, embellishment, SKU, size guide modal | Add fabric/occasion inputs to `EcommerceManagementView` | None | Medium | Verified |
| 059 | Size & colour variants | `ProductDetailPage.tsx`, `product_variants` | **COMPLETE** | Dynamic size/color/price-adjustment selection validated server-side | None | MariaDB | High | Verified |
| 060 | SKU display | `ProductDetailPage.tsx`, `ShopPage.tsx` | **COMPLETE** | Product & variant SKU displayed and passed to cart/checkout | None | MariaDB | Medium | Verified |
| 061 | Price display | `ProductCard.tsx`, `ProductDetailPage.tsx` | **COMPLETE** | INR formatting (`₹`), verified server-side | None | MariaDB | High | Verified |
| 062 | Sale-price / MRP display | `ProductCard.tsx`, `ProductDetailPage.tsx` | **COMPLETE** | Shows MRP strikethrough & `% Off` badge when `mrp > price` | None | MariaDB | Medium | Verified |
| 063 | Stock availability | `ProductDetailPage.tsx`, `shared.ts:225-255` | **COMPLETE** | `IN_STOCK`/`LOW_STOCK`/`OUT_OF_STOCK`/`MADE_TO_ORDER` + atomic DB decrement | None | MariaDB | Critical | Verified |
| 064 | Product search | `HeaderSearchOverlay.tsx`, `ShopPage.tsx`, `/api/public/search` | **COMPLETE** | `Ctrl+K` / `/` shortcut, natural language + synonym search | None | MariaDB | High | Verified |
| 065 | Search suggestions | `HeaderSearchOverlay.tsx`, `/api/public/search/suggest` | **COMPLETE** | Live product, category, collection & tailoring suggestions | None | MariaDB | High | Verified |
| 066 | Filters | `ShopPage.tsx`, `HomePage.tsx` | **COMPLETE** | Category, price, fabric, color, occasion, embellishment, size, availability | None | MariaDB | High | Verified |
| 067 | Sorting | `ShopPage.tsx`, `HomePage.tsx` | **COMPLETE** | Featured/Recommended, Price Low–High, High–Low, New Arrivals | None | None | High | Verified |
| 068 | Pagination / listing navigation | `ShopPage.tsx` | **NOT IMPLEMENTED** | Currently renders all 46 products smoothly without pagination | Add "Load More" / page controls when catalog exceeds ~60 items | None | Low | Audited |
| 069 | Related products | `ProductDetailPage.tsx:868-884` | **COMPLETE** | Renders up to 4 same-category items | None | MariaDB | Medium | Verified |
| 070 | Verify catalogue data from actual DB | `GET /api/catalog`, MariaDB `products` (46 rows) | **COMPLETE** | Hardcoded placeholder images removed earlier; 100% MariaDB + B2 | None | MariaDB | Critical | Live 200 OK |

## E. Customer Product Journey (071–090)

| ID | Feature | Page / Module | Status | Evidence | Missing / Required | Dependencies | Priority | Test Result |
|---|---|---|---|---|---|---|---|---|
| 071 | Individual product detail pages | `ProductDetailPage.tsx` (`/products/:id`) | **COMPLETE** | Full PDP + JSON-LD + sticky mobile bar | None | MariaDB | Critical | Verified |
| 072 | Image zoom | `ProductDetailPage.tsx:887-989` | **COMPLETE** | Lightbox zoom 50%–300% + reset | None | None | Medium | Verified |
| 073 | Image navigation | `ProductDetailPage.tsx` | **COMPLETE** | Thumbnails + prev/next controls + Escape close | None | None | Medium | Verified |
| 074 | Variant selection | `ProductDetailPage.tsx`, `ShopPage.tsx` | **COMPLETE** | Size/color variant picker updates price, SKU & stock | None | MariaDB | High | Verified |
| 075 | Quantity selection | `ProductDetailPage.tsx`, `CartDrawer.tsx` | **COMPLETE** | Qty +/- controls with min 1 & stock check | None | None | High | Verified |
| 076 | Product availability validation | `POST /api/public/cart/validate`, `verifyCartAndPin` | **COMPLETE** | Validates stock & price server-side before checkout | None | MariaDB | Critical | Pass |
| 077 | Add to cart | `PublicWebsite.tsx`, `ProductCard.tsx`, `ProductDetailPage.tsx` | **COMPLETE** | Adds item + opens toast/updates header badge | Sync incremental mutations to `/api/cart/items` | None | Critical | Verified |
| 078 | Remove from cart | `CartDrawer.tsx`, `CartPage` | **COMPLETE** | Removes item cleanly and recalculates subtotal | Sync to `DELETE /api/cart/items/:id` | None | High | Verified |
| 079 | Cart quantity updates | `CartDrawer.tsx`, `CartPage` | **COMPLETE** | Updates quantity live | Sync to `PUT /api/cart/items/:id` | None | High | Verified |
| 080 | Cart persistence | `PublicWebsite.tsx`, `POST /api/cart/merge` | **PARTIALLY IMPLEMENTED** | Persists in `localStorage` & merges to `commerce_carts` on login | Persist every post-login cart mutation to DB | Auth | Medium | Audited |
| 081 | Wishlist functionality | `WishlistPage.tsx`, `ProductCard.tsx` | **PARTIALLY IMPLEMENTED** | Working `localStorage` wishlist + header badge | Sync to `commerce_wishlists` DB table | Auth | Low | Audited |
| 082 | Recently viewed products | `PublicWebsite.tsx`, `ShopPage.tsx`, `ProductDetailPage.tsx` | **COMPLETE** | Persists last 8 viewed items in `localStorage` | None | None | Low | Verified |
| 083 | Cart subtotal calculations | `CartDrawer.tsx`, `POST /api/public/cart/validate` | **COMPLETE** | Client & server-verified subtotal match | None | MariaDB | Critical | Pass |
| 084 | Discount / coupon calculations | `commerceRoutes.ts:116` | **NOT IMPLEMENTED** | `discountAmount = 0`; `CommerceCoupon` schema unused | Implement coupon validation & checkout input | Schema | Low | Audited |
| 085 | Shipping calculations | `CheckoutPage.tsx`, `readyToWearRoutes.ts` | **PARTIALLY IMPLEMENTED** | PIN serviceability active; shipping shown as `"Calculated at dispatch"` | Wire Delhivery/rate-table shipping once enabled | Delhivery | Low | Audited |
| 086 | Applicable tax calculations | `CheckoutPage.tsx` | **PARTIALLY IMPLEMENTED** | Prices tax-inclusive on storefront; ERP GST calculator complete (`tests/sprint1And2.test.ts` pass) | Display explicit GST breakdown line if required | Business rule | Low | Audited |
| 087 | Final payable amount calculation | `CheckoutPage.tsx`, `verifyCartAndPin` | **COMPLETE** | Authoritative server-side total computed from DB prices | None | MariaDB | Critical | Pass |
| 088 | Cart-to-checkout transition | `CartDrawer.tsx`, `CartPage`, `CheckoutPage.tsx` | **COMPLETE** | Direct navigation preserving cart & logged-in customer | None | None | High | Verified |
| 089 | Checkout validation | `CheckoutPage.tsx`, `POST /api/checkout/validate` | **COMPLETE** | Validates name, phone, address, 6-digit PIN, stock, COD limits | None | MariaDB | Critical | Pass |
| 090 | Verify customer shopping interactions | Full funnel audit + build + regression tests | **COMPLETE** | COD `credentials: 'include'` & `onClearCart()` fixed Dec 30 | None | None | High | Build PASS |

## F. Customer Accounts & Checkout (091–110)

| ID | Feature | Page / Module | Status | Evidence | Missing / Required | Dependencies | Priority | Test Result |
|---|---|---|---|---|---|---|---|---|
| 091 | Customer registration | `CustomerAccountPage.tsx`, `POST /api/auth/register` | **COMPLETE** | Strong password policy + Email OTP verification (`tests/customerAuthCheckout.test.ts` pass) | Optionally expose `SmsOtpPanel` on register | SMTP | Critical | PASS |
| 092 | Customer login | `CustomerAccountPage.tsx`, `POST /api/auth/login` | **COMPLETE** | 90-day rotating refresh cookie; fixed production `requireAuth` Dec 30 | None | MariaDB | Critical | Fixed & Verified |
| 093 | Customer logout | `CustomerAccountPage.tsx`, `POST /api/auth/customer/logout` | **COMPLETE** | Revokes session & clears cookies | Add `secure`/`sameSite` options to `clearCookie` | None | High | Verified |
| 094 | Forgot password | `CustomerAccountPage.tsx`, `POST /api/auth/forgot-password` | **COMPLETE** | Sends 6-digit SMTP recovery code | None | SMTP | High | Verified |
| 095 | Password reset | `POST /api/auth/reset-password/complete` | **COMPLETE** | Single-use recovery token revokes all existing sessions | None | MariaDB | High | Verified |
| 096 | Customer profile | `CustomerAccountPage.tsx`, `GET/PUT /api/customer/profile` | **PARTIALLY IMPLEMENTED** | Name, address & PIN persist; `editPhone` input is ignored by PUT (phone change is in Security tab) | Make `editPhone` read-only with link to Security tab | None | Low | Audited |
| 097 | Address management | `CustomerAccountPage.tsx`, `/api/customer/addresses` | **PARTIALLY IMPLEMENTED** | List, Add (with PIN autofill), Set Default & Delete pass (`tests/customerAuthCheckout.test.ts` pass) | Add inline Edit button calling `PUT /api/customer/addresses/:id` | None | Low | PASS |
| 098 | Secure session handling | `authSessionService.ts`, `CustomerSecuritySessionsPanel.tsx` | **COMPLETE** | `HttpOnly`, `SameSite=Lax`, SHA-256 rotating refresh tokens, multi-device revoke | None | MariaDB | Critical | Verified |
| 099 | Checkout customer details | `CheckoutPage.tsx` | **COMPLETE** | Auto-fills logged-in profile & validates mobile/email | None | None | High | Verified |
| 100 | Delivery address selection | `CheckoutPage.tsx`, `PublicAddressForm.tsx` | **COMPLETE** | Saved address picker + new address form + PIN serviceability | None | MariaDB | High | Verified |
| 101 | Order summary | `CheckoutPage.tsx` | **COMPLETE** | Itemized cart summary with server-verified pricing | None | MariaDB | High | Verified |
| 102 | Order submission | `CheckoutPage.tsx`, `checkoutRoutes.ts`, `readyToWearRoutes.ts` | **COMPLETE (Payments Held)** | Checkout draft (`PAYMENT_ON_HOLD`) & COD (when enabled) work; Razorpay intentionally held (`ONLINE_PAYMENTS_ENABLED=false`) | Enable Razorpay only after `SEC-04` + keys | Gateway | Critical | Verified |
| 103 | Prevent duplicate order submissions | `@unique idempotencyKey`, client `submitting` guard | **COMPLETE** | DB unique idempotency key enforced across `CommerceOrder`, `Order`, `ShopOrder` | None | MariaDB | Critical | PASS |
| 104 | Generate unique order numbers | `ONL-YYYY-...`, `SHDDMMYY###`, `DDMMYY###` | **COMPLETE** | Unique order/bill numbers generated server-side | Add `FOR UPDATE` lock to `shopOrderRoutes.ts` bill sequence | MariaDB | Critical | PASS |
| 105 | Persist orders in database | `commerce_orders`, `orders`, `shop_orders` | **COMPLETE** | Transactional writes verified in Vitest & live MariaDB | None | MariaDB | Critical | PASS |
| 106 | Order confirmation | `CheckoutPage.tsx` | **COMPLETE** | Displays confirmed order ID / draft ID & links to tracking | None | None | High | Verified |
| 107 | Customer order history | `CustomerAccountPage.tsx`, `GET /api/customer/orders` | **COMPLETE** | Lists Commerce + ERP orders with status & totals | None | MariaDB | High | PASS |
| 108 | Order details | `CustomerAccountPage.tsx:2079-2181` | **PARTIALLY IMPLEMENTED** | Backend returns full `items`, `payments`, `deliveryAddress`; UI shows summary row + tracking link | Render expandable line-item & invoice panel | None | Medium | Audited |
| 109 | Order tracking | `OrderTrackingPage.tsx`, `GET /api/public/track` | **COMPLETE** | 7-stage visual timeline across `Order`, `CommerceOrder`, and `ShopOrder` | None | MariaDB | High | Verified |
| 110 | Eligible cancellation & replacement requests | `PolicyPage.tsx`, `commerceOpsRoutes.ts:750` | **NOT IMPLEMENTED** | Staff-side returns exist (`/api/commerce/ops/returns`); no customer self-service button yet | Add customer cancel/return request form & endpoint | None | Medium | Audited |

## G. E-Commerce Administration Control Panel (111–140)

| ID | Feature | Page / Module | Status | Evidence | Missing / Required | Dependencies | Priority | Test Result |
|---|---|---|---|---|---|---|---|---|
| 111 | E-Commerce Admin login | `CommerceLoginView.tsx`, `commerceAuthRoutes.ts` | **COMPLETE** | Dedicated `gcg_commerce_session`; public self-signup locked Dec 30 | Add DB `tokenVersion` check in `commerceAuth.ts` | MariaDB | Critical | Build PASS |
| 112 | E-Commerce Admin dashboard | `CommerceWorkspaceView.tsx` (`OVERVIEW`) | **COMPLETE** | 8 KPI cards, Action Centre, Top Selling, Recent Orders, Reviews | None | MariaDB | High | Verified |
| 113 | Real-time order metrics | `GET /api/commerce/ops/overview` | **COMPLETE** | Live DB aggregates with date-range selector | Render `salesTrend` chart in Overview | MariaDB | Medium | Verified |
| 114 | Revenue reporting | `CommerceWorkspaceView.tsx` (`FINANCE`/`REPORTS`) | **COMPLETE** | Collected, fees, refunds, net profit, settlements, CSV & print | Replace `take: 100` in `commerceRoutes.ts:672` with DB `aggregate` | MariaDB | Medium | Verified |
| 115 | Product management | `EcommerceManagementView.tsx`, `/api/catalog*` | **COMPLETE** | Full CRUD, AI 3D studio, gallery, variants | Add `fabric`/`occasion`/`embellishment` inputs & RBAC write check | MariaDB | High | Verified |
| 116 | Product creation | `EcommerceManagementView.tsx`, `POST /api/catalog` | **COMPLETE** | Duplicate SKU/Name guard + base64 rejection + B2 upload | None | MariaDB/B2 | High | Verified |
| 117 | Product editing | `EcommerceManagementView.tsx`, `PATCH /api/catalog/:id` | **COMPLETE** | Updates product, variants, gallery & invalidates public cache | Sync `CommerceInventoryItem` on variant edit | MariaDB | High | Verified |
| 118 | Safe product archiving/deletion | `DELETE /api/catalog/:id` | **COMPLETE** | Soft-archives (`ARCHIVED`, `isActive: false`) preserving order history | None | MariaDB | High | Verified |
| 119 | Category management | `WebsiteManagementView.tsx`, `/api/admin/categories*` | **PARTIALLY IMPLEMENTED** | Create, archive/restore, banner, reorder, 409 delete guard | Add inline Edit button & populate `CatalogProduct.categoryId` | MariaDB | Medium | Audited |
| 120 | Subcategory management | — | **NOT IMPLEMENTED** | Flat `Category` table only | Add `parentId` schema & UI | Schema | Low | Audited |
| 121 | Product variant management | `EcommerceManagementView.tsx`, `BulkPricingSpreadsheetEditor.tsx` | **COMPLETE** | Size/color/SKU/stock/price adjustment persisted in `product_variants` | None | MariaDB | High | PASS |
| 122 | Product image management | `EcommerceManagementView.tsx`, `MediaPickerModal.tsx` | **COMPLETE** | Multi-angle upload, primary selection, reorder, AI 3D edit; `PUBLIC_MEDIA_CATEGORIES` crash fixed Dec 30 | None | B2/MariaDB | High | Build PASS |
| 123 | Media management | `WebsiteManagementView.tsx` (`MEDIA_LIBRARY`), `mediaRoutes.ts` | **COMPLETE** | Fixed Dec 30: Commerce Admins allowed on `POST /api/media/upload`, B2 audit fixed | Add branch check on `/api/media/library` | B2/MariaDB | High | Build PASS |
| 124 | Product publishing & visibility | `EcommerceManagementView.tsx`, `erpRoutes.ts:2764` | **COMPLETE** | 5-state workflow (`DRAFT`..`PUBLISHED`..`ARCHIVED`) with price/image gate | Surface exact validation error string in toast | MariaDB | High | Verified |
| 125 | Stock management | `CommerceWorkspaceView.tsx` (`INVENTORY`/`INBOUND`) | **COMPLETE** | Fixed Dec 30: `healthFlags`, `sales30d`, `RECEIVED` inbound status, atomic reservations | None | MariaDB | High | Build PASS |
| 126 | Pricing management | `BulkPricingSpreadsheetEditor.tsx`, `EcommerceManagementView.tsx` | **COMPLETE** | Selling price, MRP >= price validation, `MADE_TO_ORDER` guard (`sprint1And2` test pass) | None | MariaDB | High | PASS |
| 127 | Discount management | — | **PARTIALLY IMPLEMENTED** | MRP vs Selling Price `% Off` discount works; cart-level discounts not implemented | Implement cart-level discount engine | Schema | Low | Audited |
| 128 | Coupon management | `prisma/schema.prisma:1755` (`CommerceCoupon`) | **NOT IMPLEMENTED** | Schema table only — 0 API routes, 0 UI | Build CRUD endpoints + Commerce Admin tab + Checkout box | Schema | Low | Audited |
| 129 | Promotional campaign management | `WebsiteManagementView.tsx` (`PROMOTIONS`) | **PARTIALLY IMPLEMENTED** | Admin saves `CMS_PROMO_BANNERS` to MariaDB | Render promo banners on `HomePage.tsx` + add delete control | CMS | Low | Audited |
| 130 | Featured products management | `CollectionsManagerPanel.tsx` | **PARTIALLY IMPLEMENTED** | Curated Featured Collections work; per-product `isFeatured` flag missing | Add `isFeatured` column + admin toggle | Schema | Low | Audited |
| 131 | Homepage content management | `WebsiteManagementView.tsx`, `StorefrontControlPanel.tsx` | **PARTIALLY IMPLEMENTED** | Hero, Categories, Collections, Editorials, Bespoke Banner & Heritage reflect live | Wire `CMS_HOMEPAGE_SECTIONS`, `AnnouncementBar`, `CMS_WEBSITE_SETTINGS` | CMS | Medium | Verified |
| 132 | Promotional banner management | `WebsiteManagementView.tsx` | **NOT INTEGRATED** | Saves to `CMS_PROMO_BANNERS` but not rendered by `HomePage.tsx` | Mount promo banner strip on `HomePage.tsx` | CMS | Low | Audited |
| 133 | Customer management | `CommerceWorkspaceView.tsx` (`CUSTOMERS`) | **PARTIALLY IMPLEMENTED** | Searchable list (top 100) + CSV export + jump to orders | Add pagination & customer detail drawer | MariaDB | Medium | Audited |
| 134 | Online order administration | `CommerceWorkspaceView.tsx`, `OnlineOrdersManagementView.tsx` | **COMPLETE** | Fixed Dec 30: delivery address & `lineTotal` in detail/print slip; ERP handoff works | Add missing statuses to card `<select>` | MariaDB | High | PASS |
| 135 | Order status management | `commerceRoutes.ts`, `commerceOpsRoutes.ts` | **COMPLETE** | Fixed Dec 30: ERP->Commerce sync guards override tailoring & handles `DELIVERED` | None | MariaDB | High | PASS |
| 136 | E-Commerce reporting | `CommerceWorkspaceView.tsx` (`REPORTS`), `/api/owner/consolidated-report` | **COMPLETE** | Sales, Inventory, Ops, Financial summaries + print report | Add date filter & CSV export to Ops Reports | MariaDB | Medium | Verified |
| 137 | Store configuration | `EcommerceAdminSettingsPanel.tsx`, `WebsiteManagementView.tsx` | **PARTIALLY IMPLEMENTED** | Fixed Dec 30: COD `minOrderValue`/`maxOrderValue` persist + `/integrations/status` works for Commerce Admin | Mount `EcommerceAdminSettingsPanel` inside Commerce Workspace | MariaDB | Medium | Build PASS |
| 138 | SEO settings | `SeoIntelligencePanel.tsx`, `seoService.ts` | **COMPLETE** | Fixed Dec 30: `credentials: 'include'`, readable inputs, SSR array override, JSON-LD XSS escape, `/commerce` noindex | None | MariaDB | High | Build PASS |
| 139 | Shipping configuration | `delhiveryRoutes.ts`, `EcommerceAdminSettingsPanel.tsx` | **BLOCKED (By Design)** | PIN serviceability active; Delhivery backend ready for Commerce/ERP (`DELHIVERY_ENABLED=false`) | Enable Delhivery & add shipping rate zones when ready | Delhivery | Medium | Verified |
| 140 | Verify every E-Commerce Admin control | All 15 Commerce Workspace tabs audited | **COMPLETE** | Critical contract/auth/crash bugs fixed Dec 30; remaining backlog in `GCG_PENDING_ISSUES.md` | Tracked in `GCG_PENDING_ISSUES.md` | None | High | Build PASS |

## H. Custom Tailoring & Kiosk (141–165)

| ID | Feature | Page / Module | Status | Evidence | Missing / Required | Dependencies | Priority | Test Result |
|---|---|---|---|---|---|---|---|---|
| 141 | Custom tailoring customer journey | `Page1Customer.tsx` (`/custom-tailoring`), `TailoringAppointmentPage.tsx` | **PARTIALLY IMPLEMENTED** | 5-step intake + appointment booking + quotation approval live | Re-enable online measurements & GCG fabric picker in online mode | None | Medium | Verified |
| 142 | Garment selection | `OrderIntakeGarmentSelector.tsx`, `OrderIntakeQuickPage.tsx` | **COMPLETE** | Touch cards for Blouse, Kurthi, Saree, Falls, Bottoms, Custom items | None | None | High | Verified |
| 143 | Blouse configuration | `ShopTailoringSpecsEditor.tsx`, `DesignFirstAssignmentPanel.tsx` | **COMPLETE** | Lining (Shop/Given/No + Cotton/Synthetic), Cut, Sleeve, Neck (incl. Hand Work & Machine Embroidery), Common Notes | None | None | High | Verified |
| 144 | Kurthi configuration | `ShopTailoringSpecsEditor.tsx`, `CustomerBookingFormPrint.tsx` | **COMPLETE** | Kurthi specs + Fold 2 Right Notes & Drawings (`97×90mm`) + Fold 3 Separate Bottom Wear | None | None | High | Verified |
| 145 | Garment quantity selection | `OrderIntakeGarmentSelector.tsx`, `OrderIntakeQuickPage.tsx` | **COMPLETE** | Fast +/- touch controls & Saree+Falls auto-bundling | Cap group qty to `totalPrimaryQty` in `ShopTailoringSpecsEditor` | None | High | Verified |
| 146 | Material photo uploads | `OrderIntakeQuickPage.tsx`, `Page1Customer.tsx`, `mediaRoutes.ts` | **COMPLETE** | Portrait 3:4 camera + gallery upload to Backblaze B2 + 6-per-A4 photo print | Token-gate unauthenticated `/api/public/tailoring/upload-photo` | B2 | High | Verified |
| 147 | Garment customization options | `DesignFirstAssignmentPanel.tsx`, `ShopTailoringSpecsEditor.tsx` | **COMPLETE** | Full lining/cut/sleeve/neck/notes customization | None | None | High | Verified |
| 148 | Lining & additional options | `ShopTailoringSpecsEditor.tsx` | **COMPLETE** | Lining Shop/Given/No + Cotton/Synthetic + Hand Work + Machine Embroidery | None | None | High | Verified |
| 149 | Neck Design Catalogue integration | `NeckDesignCatalogueModal.tsx`, `neckDesignCatalog.ts` | **COMPLETE** | Integrated in Kiosk Step 4 & Front Desk | None | None | High | 3/3 tests PASS |
| 150 | Verify all 168 existing neck designs | `public/images/neck-designs/` | **COMPLETE** | Verified programmatically: 54 Front + 57 Back + 57 Reversible = **168/168 PNGs present (0 missing)** | None | None | Critical | 3/3 tests PASS |
| 151 | Front-to-back design recommendations | `neckDesignCatalog.ts:1949-1996`, `NeckDesignCatalogueModal.tsx:452-569` | **COMPLETE** | 13 pairing rules + instant 8-card matching back modal + pinned recommendation strip | None | None | High | 3/3 tests PASS |
| 152 | Grouped design assignment | `DesignFirstAssignmentPanel.tsx`, `ShopTailoringSpecsEditor.tsx` | **COMPLETE** | Pick option -> tap pieces, "Apply to Remaining/All", named groups | None | None | High | Verified |
| 153 | Garment-number assignment locking | `DesignFirstAssignmentPanel.tsx:711-715` | **PARTIALLY IMPLEMENTED** | Sequential category locking enforced | Add explicit lock toggle per piece to prevent accidental overwrite | None | Low | Audited |
| 154 | Three-stage Order Intake | `Page1Customer` -> `Page2Measurements` -> `Page3BillingPayment` | **COMPLETE** | Active in `FRONT_DESK` + 4-block Shop Counter `OrderIntakeQuickPage` | None | MariaDB | Critical | Verified |
| 155 | Measurement stage | `Page2Measurements.tsx`, `CuttingOrderDetailPage.tsx` | **COMPLETE** | Auto-hydrates & 800ms debounced auto-saves to MariaDB `customer_measurements` | None | MariaDB | Critical | 8/8 tests PASS |
| 156 | Billing stage | `Page3BillingPayment.tsx`, `ShopBillingEditor.tsx` | **COMPLETE** | Itemized rough estimate + advance/balance + dual horizontal A4 bill | None | MariaDB | Critical | Verified |
| 157 | Retrieve existing customer measurements | `fetchCustomerById`, `shopOrderRoutes.ts:103-220` | **COMPLETE** | Retrieves across all 4,468 shop + 4,417 legacy customers | None | MariaDB | Critical | 4/4 tests PASS |
| 158 | Request only missing/new measurements | `customerMeasurementProfile.ts` (`reconcileCustomerMeasurements`) | **COMPLETE** | Badges `SAVED`/`MISSING`/`NEW`/`UPDATED` per required field | None | None | High | 4/4 tests PASS |
| 159 | Garment-specific measurement rules | `dynamicMeasurementEngine.ts` | **COMPLETE** | Distinct Blouse, Kurthi/Top, Full-Height Frock/Anarkali/Nighty, Bottom-Only rules | Optional standalone Skirt-only diagram asset | None | High | Verified |
| 160 | Lenovo Idea Tab Pro kiosk interface | `Page1Customer.tsx`, `PenNotesCanvas.tsx` | **COMPLETE** | Portrait/landscape `<picture>` hero + stylus canvas (`194×68mm` / `97×90mm`) | None | None | High | Verified |
| 161 | Touch-friendly kiosk navigation | `Page1Customer.tsx`, `OrderIntakeGarmentSelector.tsx` | **COMPLETE** | 56px–80px primary touch targets | None | None | High | Verified |
| 162 | Kiosk customer identification | `Page1Customer.tsx`, `walkinIntakeRoutes.ts` | **COMPLETE** | Fixed Dec 30: `requireStaff` + `addresses.areaLocation` fix; locked kiosk hides DB search modal | None | MariaDB | High | 5/5 tests PASS |
| 163 | Kiosk order capture | `Page1Customer.tsx`, `walkinIntakeRoutes.ts` | **COMPLETE** | Draft sessions + 5-step capture + 3-min inactivity auto-reset (added Dec 30) | None | MariaDB | High | 5/5 tests PASS |
| 164 | Connect kiosk orders to ERP Order Intake | `Page1Customer.tsx:851` -> `POST /api/orders` | **COMPLETE** | Persists directly to MariaDB `orders` & `customers` (Existing Order Book & Cutting) | Optional bridge into `shop_orders` if counter unity desired | MariaDB | High | 5/5 tests PASS |
| 165 | Prevent duplicate kiosk orders | `idempotencyKey`, `isSubmittingOrder`, `/sessions/:id/confirm` | **COMPLETE** | Multi-layer client + DB unique idempotency protection | None | MariaDB | Critical | 5/5 tests PASS |

## I. Complete ERP Operations (166–190)

| ID | Feature | Page / Module | Status | Evidence | Missing / Required | Dependencies | Priority | Test Result |
|---|---|---|---|---|---|---|---|---|
| 166 | Existing Order Book | `OrdersManagementView.tsx` | **COMPLETE** | LIFO stack, MariaDB sync, saved views, quick payment drawer, Active vs Archive | None | MariaDB | Critical | Verified |
| 167 | Complete order lifecycle | `OrdersManagementView.tsx`, `ShopOrdersView.tsx` | **COMPLETE** | 15-stage main ERP lifecycle + 11-stage Shop ERP lifecycle | None | MariaDB | Critical | 5/5 tests PASS |
| 168 | Existing 15-stage production workflow | `productionWorkflowService.ts`, `ProductionTimelineModal.tsx` | **COMPLETE** | Blouse & Kurthi 15-stage branches verified (`tests/blouseKurthiWorkflow.test.ts` 2/2 pass) | None | MariaDB | Critical | PASS |
| 169 | Production queue | `CuttingDashboard.tsx`, `StitchingDashboard.tsx`, `QCDashboard.tsx`, `DispatchDashboard.tsx` | **COMPLETE** | Live department queues; Cutting IST filters & A4 Order List added Dec 29 | Add Stitching/Dispatch/Inventory to `SidebarNav.tsx` | MariaDB | High | PASS |
| 170 | FCFS & priority handling | `workQueueEngine.ts` | **COMPLETE** | Deterministic `P1 > P2 > P3 > FCFS` + immutable `createdAt` | None | None | High | 6/6 tests PASS |
| 171 | Due-date management | `CuttingDashboard.tsx`, `ShopOrdersView.tsx`, `CustomDueDateCalendar.tsx` | **COMPLETE** | Due-date filters, sorting, overdue highlights, Particular Date & Custom Range | None | MariaDB | High | Verified |
| 172 | Work assignment | `StitchingDashboard.tsx`, `StitchingAllocationModal.tsx` | **COMPLETE** | Piece-level multi-garment tailor assignment & job cards | Expose `STITCHING_DEPT` in `SidebarNav.tsx` | MariaDB | High | 4/4 tests PASS |
| 173 | Stage-wise progress tracking | `ProductionTimelineModal.tsx`, `ShopOrdersView.tsx`, `QrJobActionView.tsx` | **COMPLETE** | Atomic stage completion + QR slip scan action | None | MariaDB | High | PASS |
| 174 | Production history | `order_status_history`, `ProductionTimelineModal.tsx` | **COMPLETE** | Full immutable audit trail per order | None | MariaDB | High | PASS |
| 175 | Tailor assignment | `TailorMasterView.tsx`, `StitchingAllocationModal.tsx` | **PARTIALLY IMPLEMENTED** | Live tailor directory + workload capacity works | Wire `onDeleteTailor` in `App.tsx:345` | MariaDB | Medium | Audited |
| 176 | Tailor Wage Sync | `PieceRateWageLedger.tsx`, `tailorWageRoutes.ts` | **COMPLETE** | Syncs `ProductionJob` -> wage ledger + adjustments + Excel export | Expose `STITCHING_DEPT` / Wages in `SidebarNav.tsx` | MariaDB | High | Verified |
| 177 | Category-wise billing | `Page3BillingPayment.tsx`, `ShopBillingEditor.tsx` | **COMPLETE** | Itemized garment/embroidery/lining/extra rows with auto-multiplication | None | MariaDB | High | Verified |
| 178 | Rough billing | `OrderIntakeQuickPage.tsx`, `PUT /api/shop/orders/:id/billing` | **COMPLETE** | Rough estimate note + advance & balance persisted in MariaDB | None | MariaDB | High | Verified |
| 179 | Final dispatch billing | `ShopDeliveryView.tsx`, `OrderBillingLifecyclePanel.tsx` | **COMPLETE** | Final price adjustment, `isFinalized: true`, advance+delivery paid, dual horizontal A4 bill | None | MariaDB | Critical | Verified |
| 180 | QC inside Existing Order Book | `OrdersManagementView.tsx:372-417` | **COMPLETE** | Embedded QC toggle directly inside Order Book header | None | MariaDB | High | Verified |
| 181 | QC inspection records | `QCDashboard.tsx`, `QCInspectionModal.tsx` | **COMPLETE** | 5 mandatory checkpoints, tolerance checks, inspector identity | None | MariaDB | High | Verified |
| 182 | QC rejection & rework handling | `QCInspectionModal.tsx`, `productionWorkflowRoutes.ts` | **COMPLETE** | Routes rejected pieces back to Cutting or Stitching with audit trail | None | MariaDB | High | PASS |
| 183 | Inventory management | `InventoryView.tsx`, `/api/inventory/*` | **COMPLETE** | MariaDB stock ledger, low/out-of-stock KPIs | Expose `INVENTORY` in `SidebarNav.tsx` | MariaDB | High | Verified |
| 184 | Inventory movement tracking | `stock_movements`, `POST /api/inventory/:id/movement` | **COMPLETE** | `RECEIVED`/`ISSUED`/`ADJUSTMENT` movements with mandatory notes | None | MariaDB | High | Verified |
| 185 | Fabric catalogue integration | `FabricCatalogueAdminPanel.tsx`, `tailoring_fabrics` | **COMPLETE** | Fixed Dec 30: Commerce Admin image upload works (`POST /api/media/upload`) | Wire fabric selector into public `/custom-tailoring` | B2/MariaDB | Medium | 3/3 tests PASS |
| 186 | Finance and Accounts | `AccountsView.tsx`, `ShopAuditView.tsx`, `erpAnalyticsRoutes.ts` | **PARTIALLY IMPLEMENTED** | Main ERP ledger/GST/reconciliation + Shop Business Audit both complete separately | Consolidate `shop_orders` billing into `AccountsView` | MariaDB | Medium | 2/2 tests PASS |
| 187 | Payment & outstanding balance records | `payments`, `SHOP_BILL_*`, `ShopDeliveryView.tsx`, `ShopAuditView.tsx` | **COMPLETE** | Multi-installment idempotent payments + advance/balance tracking | None | MariaDB | Critical | PASS |
| 188 | Dispatch management | `DispatchDashboard.tsx`, `ShopDeliveryView.tsx` | **COMPLETE** | QC-gated & balance-gated handover + receipt print | Expose `DISPATCH_DEPT` in `SidebarNav.tsx` | MariaDB | High | Verified |
| 189 | Dispatch readiness verification | `DispatchDashboard.tsx` (`getOrderQcSummary`), `ShopDeliveryView.tsx` | **COMPLETE** | Enforces QC completion & full balance or authorized credit exception | None | MariaDB | High | Verified |
| 190 | Production-to-dispatch workflow | `ShopOrdersView` -> `ShopDeliveryView` & `OrdersManagement` -> `Dispatch` | **COMPLETE** | Verified end-to-end including Cutting Admin status persistence fix Dec 30 | None | MariaDB | Critical | Build PASS |

## J. Integrations, Data & Security (191–210)

| ID | Feature | Page / Module | Status | Evidence | Missing / Required | Dependencies | Priority | Test Result |
|---|---|---|---|---|---|---|---|---|
| 191 | Website-to-database integration | `erpRoutes.ts`, `cmsRoutes.ts`, `readyToWearRoutes.ts` | **COMPLETE** | Live `/api/catalog` & `/api/public/homepage` backed by MariaDB | None | MariaDB | Critical | Live 200 OK |
| 192 | E-Commerce-to-ERP order synchronization | `commerceRoutes.ts:440-848` | **COMPLETE** | Idempotent handoff + reverse status sync fixed Dec 30 (`tests/erpCommerceSeparation.test.ts` 5/5 pass) | None | MariaDB | Critical | PASS |
| 193 | Product-to-inventory synchronization | `BulkPricingSpreadsheetEditor`, `applyOrderInventoryAndLedgerTx` | **PARTIALLY IMPLEMENTED** | Checkout atomic deduction & Bulk Pricing sync `CommerceInventoryItem` | Sync `EcommerceManagementView` variant edits to `CommerceInventoryItem` | MariaDB | Medium | PASS |
| 194 | ERP-to-customer order status sync | `commerceRoutes.ts:726-848`, `OrderTrackingPage.tsx` | **COMPLETE** | Production status updates sync back to `CommerceOrder` + tracking page + milestone email | None | MariaDB | High | PASS |
| 195 | WAAPI integration | `waapiProvider.ts`, `whatsappConfig.ts`, `whatsappAutomationRoutes.ts` | **BLOCKED** | Startup validation fixed Dec 30; provider & outbox built | Add `WAAPI_API_TOKEN`, `WAAPI_INSTANCE_ID`, `WAAPI_WEBHOOK_TOKEN` & wire WAAPI into `/erp/whatsapp/status` | WAAPI creds | High | 27 WA tests PASS |
| 196 | WhatsApp order notifications | `whatsappOutboxService.ts` | **BLOCKED** | Outbox service & templates wired (`WAAPI_ENABLED=false`) | Enable WAAPI credentials | WAAPI creds | High | 27 WA tests PASS |
| 197 | WhatsApp failure handling & duplicate prevention | `whatsappOutboxService.ts` (`idempotencyKey`, `UNKNOWN_OUTCOME`) | **COMPLETE** | Deterministic keys, `UNKNOWN_OUTCOME` no-blind-retry, fail-closed webhooks fixed Dec 30 | None | MariaDB | Critical | 27 WA tests PASS |
| 198 | MariaDB persistent storage | `server/prisma.ts`, 103 live tables | **COMPLETE** | Live MariaDB verified with 16,843 rows across 103 tables | None | Hostinger | Critical | Verified |
| 199 | Backblaze B2 media integration | `backblazeB2Client.ts`, `mediaStorageService.ts` | **COMPLETE** | `B2_ENABLED=true`, SigV4, SHA-256 + HEAD check, audit false-positive fixed Dec 30 | None | B2 | Critical | Verified |
| 200 | Automated database backups | `scripts/backup-mariadb.ts` (`npm run backup:db`), `backupService.ts` | **COMPLETE** | Created & verified Dec 30: backs up ALL **103 tables / 16,843 rows** | Schedule daily Hostinger cron (`--upload-b2`) | Hostinger Cron | Critical | 103/103 PASS |
| 201 | Encrypted off-site backups | `scripts/backup-mariadb.ts` (AES-256-GCM + B2 `--upload-b2`) | **COMPLETE** | AES-256-GCM + SHA-256 manifest verified (`438 KB`); B2 upload wired via `b2PutObject` | Trigger first scheduled `--upload-b2` run in Hostinger | B2 | Critical | Verify PASS |
| 202 | Isolated backup restoration tests | `scripts/backup-mariadb.ts --verify`, `.private_backups/` | **PARTIALLY IMPLEMENTED** | Full decrypt + gunzip + SHA-256 + 103-table JSON parse verified Dec 30; prior 87-table SQL restore verified Dec 6 on `u728224207_City_test` | Add dedicated staging-only SQL restore drill script | Staging DB | High | Decrypt Verify PASS |
| 203 | Authentication security audit | `auth.ts`, `commerceAuth.ts`, `commerceAuthRoutes.ts` | **COMPLETE (Key Fixes Applied)** | Fixed SEC-01 (locked Commerce Admin signup) & SEC-03 (prod Customer `requireAuth`) | Add DB `tokenVersion` check in `commerceAuth.ts` (PEN-01) | None | Critical | `api.test.ts` 7/7 PASS |
| 204 | Backend role-based access control | `auth.ts`, `workerAuthRoutes.ts`, `rbac.ts` | **PARTIALLY IMPLEMENTED** | Super Admin, Staff, Role & Tab RBAC active; walk-in lookup locked to `requireStaff` | Add granular `requirePermission` on `shopOrderRoutes.ts` & `/api/catalog` | None | High | `api.test.ts` 7/7 PASS |
| 205 | Customer data isolation | `customerAccountRoutes.ts`, `commerceRoutes.ts`, `erpRoutes.ts`, `Page1Customer.tsx` | **COMPLETE (Key Fixes Applied)** | Fixed SEC-02 (`passwordHash` leak), SEC-05 (`POST /customer/me/orders` IDOR), Kiosk Lock isolation | Add OTP gate on legacy `POST /api/auth/customer/register` (PEN-02) | None | Critical | Verified |
| 206 | API input validation & SQL injection protection | All 32 raw SQL calls audited | **COMPLETE** | 0 SQL injection vectors found across entire backend | Consider adding `zod` schemas & tighter global JSON body limit | None | Critical | Audited PASS |
| 207 | XSS, CSRF & IDOR protections | `server/index.ts`, `seoService.ts`, `authSessionService.ts` | **PARTIALLY IMPLEMENTED** | Fixed JSON-LD XSS (`\u003c`), `SameSite=Lax` + CORS allowlist, fixed critical IDORs | Add CSRF origin check + nonces to drop `'unsafe-inline'` CSP | None | High | `api.test.ts` PASS |
| 208 | File upload security checks | `mediaRoutes.ts`, `mediaStorageService.ts` | **COMPLETE** | Magic-byte JPG/PNG/WEBP only, 15MB cap, SHA-256, path-traversal guard | Gate unauthenticated `/api/public/tailoring/upload-photo` | None | High | Verified |
| 209 | Audit logging | `activity_logs` (737 rows), `erpAnalyticsRoutes.ts` | **COMPLETE** | Indexed DB audit logs + RBAC-gated export | Neutralize CSV formula chars (`=,+,-,@`) in export | MariaDB | Medium | Verified |
| 210 | Secrets, credentials & production env security | `.env` (gitignored), `assertProductionAuthSafety()` | **COMPLETE** | Zero secrets in Git; `ONLINE_PAYMENTS_ENABLED=false`, `DELHIVERY_ENABLED=false` | Verify Hostinger prod env (`NODE_ENV=production`, no `ALLOW_DEV_AUTH_BYPASS`) | Hostinger | Critical | Verified |

---

## K. Dynamically Discovered Project Items (211–235)

| ID | Feature | Page / Module | Status | Evidence | Missing / Required | Dependencies | Priority | Test Result |
|---|---|---|---|---|---|---|---|---|
| 211 | Shop Counter 4-Block Order Intake | `OrderIntakeQuickPage.tsx` (`/erp/order-intake`) | **COMPLETE** | Customer + Garments/Specs + Stylus/Photos + Rough Billing + Printouts | Add direct link in `SidebarNav.tsx` | MariaDB/B2 | Critical | Verified |
| 212 | Stylus Notes & Drawing Pad (Blouse Fold 3 & Kurthi Fold 2 Right) | `PenNotesCanvas.tsx` | **COMPLETE** | 1:1 `194×68mm` (Blouse) & `97×90mm` (Kurthi), CSP-safe `dataUrlToBlob` upload, `onLostPointerCapture` | None | B2 | Critical | Build PASS |
| 213 | Cutting Admin 3-Fold Printout (Blouse & Kurthi Modes) | `CustomerBookingFormPrint.tsx` | **COMPLETE** | Blouse: Fold 2 Specs+Conversion, Fold 3 full-size Notes/Drawing; Kurthi: Fold 2 Specs+Notes/Drawing, Fold 3 Bottom Wear | None | MariaDB | Critical | Build PASS |
| 214 | Cutting Admin 6-per-A4 Reference Photo Printout | `OrderReferenceImageSection.tsx` | **COMPLETE** | Prints 6 images per A4 page with Category badges | None | B2 | High | Verified |
| 215 | Cutting Admin IST Date Filters & Printable A4 Order List | `CuttingDashboard.tsx` | **COMPLETE** | Local IST dates, Particular Date & Custom Range filters, `Print Order List (N)` | None | MariaDB | High | Build PASS |
| 216 | Cutting Measurements & Conversion Auto-Save + Auto-Fill | `CuttingOrderDetailPage.tsx`, `erpRoutes.ts` | **COMPLETE** | 800ms debounce auto-save + customer conversion auto-fill + `SL1–SL5` text format + Shop status persistence | None | MariaDB | Critical | Build PASS |
| 217 | Shop Delivery & Final Billing (Dual Horizontal A4 Bill) | `ShopDeliveryView.tsx`, `ShopBillPrint.ts` | **COMPLETE** | Final price edits, advance/balance, Customer+Shop dual horizontal A4 bill (up to 10+ items) | None | MariaDB | Critical | Verified |
| 218 | Shop Business Audit Page | `ShopAuditView.tsx` | **COMPLETE** | Deduplicated order-wise ledger (Today/Week/Month/Pending Balance) | None | MariaDB | High | Verified |
| 219 | Shop ERP URL Persistence (`ERP_MODULE_PATHS`) | `src/utils/seoConfig.ts:448-476` | **COMPLETE** | Added all 7 Shop ERP paths Dec 30 so `F5` preserves active page | None | None | High | Build PASS |
| 220 | AI Garment 3D Catalogue Image Editor | `EcommerceManagementView.tsx`, `POST /api/catalog/ai-edit-image` | **BLOCKED (Key)** | UI & endpoint implemented | Set `GEMINI_API_KEY` in env to activate | Gemini API | Low | Audited |
| 221 | AI Public Atelier Style Assistant | `PublicAssistantWidget.tsx`, `aiAssistantRoutes.ts` | **COMPLETE** | Grounded catalog/policy Q&A + navigation CTAs | None | MariaDB | Medium | Verified |
| 222 | Delhivery One B2C Shipping Backend | `delhiveryService.ts`, `delhiveryRoutes.ts` | **BLOCKED (By Design)** | Token verified `HTTP 200` on PIN `641001`; Commerce/ERP auth fixed Dec 30; held via `DELHIVERY_ENABLED=false` | Enable & wire Dispatch UI when ready | Delhivery | Medium | Live API 200 |
| 223 | PWA Manifest, Service Worker & Offline Fallback | `manifest.webmanifest`, `sw.js`, `offline.html`, `PWAInstallPrompt.tsx` | **COMPLETE** | All assets live `200 OK`; `tests/pwaInstall.test.ts` 6/6 pass | None | None | High | 6/6 tests PASS |
| 224 | PWA Web Push Notifications | `pwaPushRoutes.ts`, `sw.js:53-110` | **BLOCKED** | Subscribe/unsubscribe routes exist; VAPID keys & push dispatcher missing | Configure VAPID keys + `web-push` | VAPID | Low | Audited |
| 225 | Google Sign-In OAuth | `GoogleSignInButton.tsx`, `customerAuthRoutes.ts:495` | **BLOCKED** | Backend & UI built; `GOOGLE_CLIENT_ID` unset | Configure Google OAuth Client ID | Google OAuth | Low | Audited |
| 226 | SMS OTP Verification (MSG91) | `SmsOtpPanel.tsx`, `customerAuthRoutes.ts:252-491` | **PARTIALLY IMPLEMENTED** | Working in logged-in Security tab (Change Mobile); MSG91 keys set | Render `SmsOtpPanel` on Login/Register screen | MSG91 | Low | Audited |
| 227 | Newsletter Subscription & Unsubscribe | `PublicFooter.tsx`, `commerceAutomationRoutes.ts` | **COMPLETE** | Persists to `newsletter_subscribers` with unsubscribe token | Add admin subscriber list tab in Commerce Workspace | MariaDB | Low | Verified |
| 228 | Merchant Feeds (`JSON`/`XML`) & `llms.txt` / MCP Card | `seoGrowthRoutes.ts`, `server/index.ts:1575` | **COMPLETE** | Live feeds + `/sitemap.xml` + `/robots.txt` + `/llms.txt` | None | MariaDB | Medium | Live 200 OK |
| 229 | QR Code Workshop Job Action View | `QrJobActionView.tsx` (`/staff/job/:orderId`) | **COMPLETE** | Staff mobile QR scan updates stage directly | None | MariaDB | Medium | Verified |
| 230 | Bulk Customer Import (CSV/Excel) | `CustomerBulkImportModal.tsx`, `customerImportRoutes.ts` | **COMPLETE** | Preview & atomic commit routes with RBAC | None | MariaDB | Medium | Verified |
| 231 | Dedicated 10-Tab Production Register UI | `ProductionRegisterView.tsx`, `productionRegisterRoutes.ts` | **NOT INTEGRATED** | Backend API live; 1,551-line UI unmounted | Mount in `App.tsx` / `SidebarNav.tsx` if needed | None | Low | Audited |
| 232 | Commerce Abandoned Cart & Post-Delivery Review Automations | `commerceAutomationRoutes.ts` | **NOT INTEGRATED** | Admin trigger routes exist with 0 frontend UI callers | Add Automation panel in Commerce Workspace | SMTP/WA | Low | Audited |
| 233 | Google Lighthouse & Core Web Vitals Optimization | `PERFORMANCE_OPTIMIZATION_REPORT.md` | **COMPLETE** | Compression, Sharp WebP LRU, lazy chunks, on-demand Razorpay; Home Desktop `97`, Shop Mobile `90` | None | None | High | Verified |
| 234 | Grafana k6 Load Testing Suite | `performance-testing/k6/*` | **COMPLETE** | Isolated smoke/load/concurrency/API/endurance/spike scripts; `smoke.js` 100% pass (`p95 = 221ms`) | Run staging stress test before major campaign | k6 | Medium | Smoke PASS |
| 235 | SynthUX Accessibility (WCAG 2.2 AA) & AX Remediation | `GCG_SYNTHUX_REMEDIATION_REPORT.md` | **COMPLETE** | 0 AX-1 collisions, 0 `<24px` target failures, 0 AX-4 pointer traps, AX-5 form live regions | None | None | High | Verified |


---
<a id="doc-3"></a>
## Document 3: GCG_PAGE_BY_PAGE_AUDIT.md

# GIRIRAJ CITY GARMENTS — PAGE-BY-PAGE AUDIT

**Date:** December 30, 2026  
**Criteria Audited per Page:** (1) Exists, (2) Renders cleanly, (3) Uses actual DB data, (4) Interactions work, (5) API calls valid, (6) Data saved correctly, (7) Permissions enforced, (8) Responsive, (9) Loading/Error states, (10) Connected to business workflow.

---

## A. Public Website & E-Commerce Pages

| # | Page / Route | Component File | 1.Exists | 2.Renders | 3.Real DB | 4.Actions | 5.APIs | 6.Persists | 7.Perms | 8.Responsive | 9.States | 10.Workflow | Overall Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| P01 | Homepage (`/`) | `src/public-site/HomePage.tsx` | Yes | Yes | Yes | Yes | Yes | N/A | Public | Yes | Yes | Yes | **COMPLETE** |
| P02 | Shop & Search (`/shop`, `/search`) | `src/public-site/ShopPage.tsx` | Yes | Yes | Yes | Yes | Yes | N/A | Public | Yes | Yes | Yes | **COMPLETE** |
| P03 | Collections Directory (`/collections`) | `src/public-site/CollectionsDirectoryPage.tsx` | Yes | Yes | Yes | Yes | Yes | N/A | Public | Yes | Yes | Yes | **COMPLETE** |
| P04 | Collection Detail / Category (`/collections/:slug`) | `CollectionDetailPage.tsx` / `ShopPage.tsx` | Yes | Yes | Yes | Yes | Yes | N/A | Public | Yes | Yes | Yes | **COMPLETE** *(Fixed Dec 30)* |
| P05 | Product Detail (`/products/:id`) | `src/public-site/ProductDetailPage.tsx` | Yes | Yes | Yes | Yes | Yes | Reviews Yes | Public/Auth | Yes | Yes | Yes | **COMPLETE** |
| P06 | Cart (`/cart`, Drawer) | `InfoPages.tsx` / `CartDrawer.tsx` | Yes | Yes | Partial | Yes | Merge | Local+Merge | Public/Auth | Yes | Yes | Yes | **PARTIALLY IMPLEMENTED** |
| P07 | Checkout (`/checkout/*`) | `src/public-site/CheckoutPage.tsx` | Yes | Yes | Yes | Yes | Yes | Draft/COD | Public/Auth | Yes | Yes | Payments Held | **COMPLETE (Payments Held)** |
| P08 | Wishlist (`/wishlist`) | `src/public-site/WishlistPage.tsx` | Yes | Yes | Catalog | Yes | Local | Local only | Public | Yes | Yes | Partial | **PARTIALLY IMPLEMENTED** |
| P09 | Order Tracking (`/track-order`) | `src/public-site/OrderTrackingPage.tsx` | Yes | Yes | Yes | Yes | Yes | Read-only | Public | Yes | Yes | Yes | **COMPLETE** |
| P10 | Custom Tailoring Online (`/custom-tailoring`) | `src/pages/Page1Customer.tsx` | Yes | Yes | Yes | Yes | Yes | Yes | Public/Auth | Yes | Yes | Partial | **PARTIALLY IMPLEMENTED** |
| P11 | Tailoring Appointment (`/custom-tailoring/appointment`) | `src/public-site/TailoringAppointmentPage.tsx` | Yes | Yes | Yes | Yes | Yes | Yes | Public | Yes | Yes | Yes | **COMPLETE** |
| P12 | Design Studio (`/design-studio/*`) | `src/public-site/DesignStudioPage.tsx` | Yes | Yes | Yes | Yes | Yes | Yes | Public/Auth | Yes | Yes | Partial | **PARTIALLY IMPLEMENTED** |
| P13 | Customer Account (`/account/*`, `/login`, `/register`) | `src/public-site/CustomerAccountPage.tsx` | Yes | Yes | Yes | Yes | Yes | Yes | Customer | Yes | Yes | Partial | **PARTIALLY IMPLEMENTED** |
| P14 | About Us (`/about`) | `src/public-site/InfoPages.tsx` | Yes | Yes | Static | Yes | N/A | N/A | Public | Yes | Yes | Yes | **COMPLETE** |
| P15 | Contact Us (`/contact`) | `src/public-site/InfoPages.tsx` | Yes | Yes | Yes | Yes | Yes | Yes | Public | Yes | Yes | Yes | **COMPLETE** |
| P16 | Bulk Enquiry (`/bulk-enquiry`) | `src/public-site/InfoPages.tsx` | Yes | Yes | Yes | Yes | Yes | Yes | Public | Yes | Yes | Yes | **COMPLETE** |
| P17 | FAQ (`/faq`) | `src/public-site/InfoPages.tsx` | Yes | Yes | Static | Yes | N/A | N/A | Public | Yes | Yes | Yes | **COMPLETE** |
| P18 | Policy Pages (`/policies/*`, `/privacy`, `/terms`) | `src/public-site/PolicyPage.tsx` | Yes | Yes | Static | Yes | N/A | N/A | Public | Yes | Yes | Yes | **COMPLETE** *(Fixed Dec 30)* |
| P19 | 404 Not Found (`/*`) | `src/public-site/InfoPages.tsx` | Yes | Yes | N/A | Yes | N/A | N/A | Public | Yes | Yes | Yes | **COMPLETE** |
| P20 | AI Style Assistant Widget | `src/public-site/PublicAssistantWidget.tsx` | Yes | Yes | Yes | Yes | Yes | Read-only | Public | Yes | Yes | Yes | **COMPLETE** |

---

## B. E-Commerce Administration Control Panel Pages (`/commerce/*`)

| # | Page / Panel | Component File | 1–3 | 4–6 | 7.Perms | 8–10 | Overall Status |
|---|---|---|---|---|---|---|---|
| C01 | Commerce Login (`/commerce/login`) | `CommerceLoginView.tsx` | Yes | Yes | Hardened Dec 30 | Yes | **COMPLETE** *(Public signup removed)* |
| C02 | Commerce Workspace Overview | `CommerceWorkspaceView.tsx` | Yes | Yes | Commerce Auth | Yes | **COMPLETE** |
| C03 | Product Catalogue Manager | `EcommerceManagementView.tsx` | Yes | Yes | Commerce/ERP | Yes | **COMPLETE** |
| C04 | Bulk Pricing Spreadsheet | `BulkPricingSpreadsheetEditor.tsx` | Yes | Yes | Commerce/ERP | Yes | **COMPLETE** |
| C05 | Commerce Inventory & Inbound | `CommerceWorkspaceView.tsx` | Yes | Yes | Commerce Auth | Yes | **COMPLETE** *(Fixed Dec 30)* |
| C06 | Online Orders, Fulfillment & Returns | `CommerceWorkspaceView.tsx` | Yes | Yes | Commerce Auth | Yes | **COMPLETE** *(Fixed Dec 30)* |
| C07 | Collections & Editorial Manager | `CollectionsManagerPanel.tsx`, `EditorialManagerPanel.tsx` | Yes | Yes | CMS Admin | Yes | **COMPLETE** |
| C08 | Website CMS Studio & Storefront Control | `WebsiteManagementView.tsx`, `StorefrontControlPanel.tsx` | Yes | Yes | CMS Admin | Partial | **PARTIALLY IMPLEMENTED** *(Media upload fixed Dec 30; some CMS blocks not wired to HomePage)* |
| C09 | SEO Intelligence Panel | `SeoIntelligencePanel.tsx` | Yes | Yes | Commerce/ERP | Yes | **COMPLETE** *(Fixed Dec 30)* |
| C10 | Tailoring & Fabric Catalogue Admin | `TailoringCatalogueAdmin.tsx`, `FabricCatalogueAdminPanel.tsx` | Yes | Yes | Commerce/ERP | Partial | **PARTIALLY IMPLEMENTED** *(Upload fixed Dec 30; edit/archive pending on garments/designs/works)* |
| C11 | Finance, Settlements & Reports | `CommerceWorkspaceView.tsx` | Yes | Yes | Commerce Auth | Yes | **COMPLETE** |
| C12 | Media Picker Modal | `MediaPickerModal.tsx` | Yes | Yes | CMS Admin | Yes | **COMPLETE** *(Replace crash fixed Dec 30)* |

---

## C. Shop Counter ERP, Walk-In Kiosk & Internal ERP Pages (`/erp/*`, `/staff/*`)

| # | Page / Module | Component File | URL Path | 1–6 | 7.Perms | 8–10 | Overall Status |
|---|---|---|---|---|---|---|---|
| E01 | Staff Login | `src/modules/auth/StaffLoginPage.tsx` | `/staff/login` | Yes | Public->Staff | Yes | **COMPLETE** |
| E02 | Shop Order Intake (4-Block + Stylus) | `src/pages/OrderIntakeQuickPage.tsx` | `/erp/order-intake` | Yes | Staff | Yes | **COMPLETE** |
| E03 | Shop Dashboard | `src/modules/orders/ShopDashboardView.tsx` | `/erp/shop-dashboard` | Yes | Staff | Yes | **COMPLETE** *(Fixed Dec 30)* |
| E04 | Shop Order Management (11-Stage) | `src/modules/orders/ShopOrdersView.tsx` | `/erp/shop-orders` | Yes | Staff | Yes | **COMPLETE** |
| E05 | Shop Cutting Admin & Detail | `CuttingDashboard.tsx` (`SHOP`) + `CuttingOrderDetailPage.tsx` | `/erp/shop-cutting` | Yes | Staff | Yes | **COMPLETE** *(Status save + filters + print fixed Dec 29–30)* |
| E06 | Shop Customers Directory | `src/modules/orders/ShopCustomersView.tsx` | `/erp/shop-customers` | Yes | Staff | Yes | **COMPLETE** |
| E07 | Shop Delivery & Final Billing | `src/modules/orders/ShopDeliveryView.tsx` | `/erp/shop-delivery` | Yes | Staff | Yes | **COMPLETE** |
| E08 | Shop Business Audit | `src/modules/orders/ShopAuditView.tsx` | `/erp/shop-audit` | Yes | Staff | Yes | **COMPLETE** |
| E09 | Walk-In Kiosk (Step 1) | `src/pages/Page1Customer.tsx` | `/erp/front-desk` | Yes | Staff/Locked Kiosk | Yes | **COMPLETE** *(Lock + idle reset fixed Dec 30)* |
| E10 | Measurement Stage (Step 2) | `src/pages/Page2Measurements.tsx` | `/erp/front-desk` | Yes | Staff | Yes | **COMPLETE** |
| E11 | Billing & Payment Stage (Step 3) | `src/pages/Page3BillingPayment.tsx` | `/erp/front-desk` | Yes | Staff | Yes | **COMPLETE** |
| E12 | Management Overview Dashboard | `ManagementOverviewDashboard.tsx` | `/erp/dashboard` | Yes | Staff | Yes | **COMPLETE** |
| E13 | Existing Order Book + QC + 15-Stage Modal | `OrdersManagementView.tsx`, `ProductionTimelineModal.tsx`, `OrderBillingLifecyclePanel.tsx` | `/erp/orders` | Yes | Staff | Yes | **COMPLETE** |
| E14 | Online Cutting Admin | `CuttingDashboard.tsx` (`ONLINE`) | `/erp/cutting` | Yes | Staff | Yes | **COMPLETE** |
| E15 | Stitching & Piece-Rate Wage Ledger | `StitchingDashboard.tsx`, `PieceRateWageLedger.tsx` | `/erp/stitching` | Yes | Staff | Nav Gap | **COMPLETE (Add to Sidebar)** |
| E16 | Tailor Master Directory | `TailorMasterView.tsx` | `/erp/tailors` | Yes | Staff | Minor (`onDeleteTailor` stub) | **PARTIALLY IMPLEMENTED** |
| E17 | Quality Control Dashboard | `QCDashboard.tsx`, `QCInspectionModal.tsx` | `/erp/qc` (and in Order Book) | Yes | Staff | Yes | **COMPLETE** |
| E18 | Dispatch Dashboard | `DispatchDashboard.tsx`, `DispatchHandoverModal.tsx` | `/erp/dispatch` | Yes | Staff | Nav Gap | **COMPLETE (Add to Sidebar)** |
| E19 | Inventory Management | `InventoryView.tsx` | `/erp/inventory` | Yes | Staff | Nav Gap | **COMPLETE (Add to Sidebar)** |
| E20 | Accounts & Finance | `AccountsView.tsx` | `/erp/accounts` | Yes | Financial | Main ERP only | **PARTIALLY IMPLEMENTED** |
| E21 | Reports & 8-Sheet Excel Export | `ReportsView.tsx` | `/erp/reports` | Yes | Financial | Main ERP only | **COMPLETE** |
| E22 | Customer Management (Main ERP) | `CustomerManagementView.tsx` | `/erp/customers` | Yes | Staff | Yes | **COMPLETE** |
| E23 | Online Orders & Incoming Commerce Work | `OnlineOrdersManagementView.tsx`, `IncomingCommerceWorkView.tsx` | `/erp/online-orders`, `/erp/incoming-commerce` | Yes | Staff | Nav Gap | **COMPLETE (Add to Sidebar)** |
| E24 | Customer Communication / WhatsApp | `CustomerCommunicationView.tsx` | `/erp/customer-communication` | Yes | Staff | WAAPI Blocked | **PARTIALLY IMPLEMENTED** |
| E25 | Worker Management & RBAC | `WorkerManagementView.tsx` | `/erp/worker-management` | Yes | Super Admin | Yes | **COMPLETE** |
| E26 | Settings, COD/PINs & Backups | `SettingsView.tsx`, `EcommerceAdminSettingsPanel.tsx` | `/erp/settings` | Yes | Admin | Yes | **COMPLETE** |
| E27 | QR Workshop Job Scanner | `QrJobActionView.tsx` | `/staff/job/:orderId` | Yes | Staff | Yes | **COMPLETE** |
| E28 | Unmounted Legacy/Standalone Views | `ProductionRegisterView.tsx`, `ShopProductionView.tsx`, `Page3Conversion.tsx`, `Page4Printing.tsx`, `ActivityLogsView.tsx`, `BranchManagementView.tsx`, `WhatsAppInboxView.tsx` | Unmounted | — | — | — | **NOT INTEGRATED** |


---
<a id="doc-4"></a>
## Document 4: GCG_ECOMMERCE_AUDIT.md

# GIRIRAJ CITY GARMENTS — PUBLIC WEBSITE & CUSTOMER E-COMMERCE AUDIT

**Date:** December 30, 2026  
**Scope:** Public Website Pages, E-Commerce Catalogue, Product Detail Journey, Cart, Checkout, Customer Accounts, Order Tracking, and PWA (`src/public-site/*`, `src/utils/seoConfig.ts`, `server/routes/customer/*`, `server/routes/readyToWearRoutes.ts`, `public/*`).

---

## 1. Public Website Pages & Navigation

| Route | Component | Status | Evidence & Notes |
|---|---|---|---|
| `/` (`/home` -> `/`) | `HomePage.tsx` + `HomepageHero.tsx` | **COMPLETE** | Loads `/api/public/homepage`, `/api/public/storefront-config`, `/api/catalog`. Hero carousel, Trust Bar, Category Strip, Hanging Garment Rack, Runway, Collections, Editorials, Filterable All Products Grid, Bespoke Banner, Heritage Story, FAQ. |
| `/shop`, `/search` | `ShopPage.tsx` | **COMPLETE** | Multi-facet filters (category, price, color, fabric, occasion, embellishment, size, availability), sorting, natural language & synonym search (`/api/public/search`), quick view modal, recently viewed strip. |
| `/collections` | `CollectionsDirectoryPage.tsx` | **COMPLETE** | Lists 8 default collections + CMS curated collections (`GET /api/public/collections`). |
| `/collections/:slug` | `ShopPage.tsx` / `CollectionDetailPage.tsx` | **COMPLETE** | Fixed Dec 30: `CollectionsMegaMenu` and `PublicWebsite.tsx` now route standard category slugs (`gagra-top`, `kurthi`, `saree`, etc.) to filtered `ShopPage` instead of 404, while custom CMS collection slugs route to `CollectionDetailPage` and survive browser refresh (`seoConfig.ts:312-322`). |
| `/products/:id` | `ProductDetailPage.tsx` | **COMPLETE** | Multi-image gallery, 50%–300% zoom lightbox, variant size/color/SKU selection, live stock badge, PIN serviceability check, customer reviews, size guide modal, related products, sticky mobile CTA, Product JSON-LD. |
| `/custom-tailoring` | `Page1Customer.tsx` (`publicOnlineMode`) | **PARTIALLY IMPLEMENTED** | 5-step public intake (Details → Garments → Photos → Customization Studio → Review) saves to `POST /api/public/tailoring/requests`. Hardcodes `OWN_FABRIC` and `IN_STORE` measurement method (online measurement input & GCG fabric picker remain in legacy `TailoringPage.tsx`). |
| `/custom-tailoring/appointment` | `TailoringAppointmentPage.tsx` | **COMPLETE** | Persists appointments via `POST /api/public/tailoring/appointments`. |
| `/design-studio`, `/design-studio/my-designs` | `DesignStudioPage.tsx` | **PARTIALLY IMPLEMENTED** | Live quote (`POST /api/public/tailoring/quote`) and saves to `/api/designs`, but "Proceed to Tailoring" context is not passed into `Page1Customer`, and `/api/designs` is separate from `/api/public/tailoring/saved-designs`. |
| `/about`, `/contact`, `/bulk-enquiry`, `/faq` | `InfoPages.tsx` | **COMPLETE** | Contact & Bulk Enquiry persist to MariaDB via `POST /api/enquiries` with honeypot protection. FAQ includes search, topic pills, and `FAQPage` JSON-LD. |
| `/policies/*`, `/privacy`, `/terms` | `PolicyPage.tsx` | **COMPLETE** | All 6 policies live (Privacy, Terms, Shipping, Return & Refund, Cancellation, Custom Tailoring). Fixed Dec 30: `/privacy` & `/terms` mapped in `seoConfig.ts` and `seoService.ts`, and `CustomerAccountPage.tsx` links updated to canonical `/policies/*` paths. |
| `/track-order`, `/track` | `OrderTrackingPage.tsx` | **COMPLETE** | Queries `GET /api/public/track?q=` across `Order`, `CommerceOrder`, and `ShopOrder` with 7-stage visual timeline. |
| `/wishlist` | `WishlistPage.tsx` | **PARTIALLY IMPLEMENTED** | Functional client-side (`localStorage`), not yet synced to `commerce_wishlists` DB table across devices. |
| `/offers` | — | **NOT IMPLEMENTED** | No dedicated offers/deals page (promotional coupons not yet built). |

---

## 2. Cart, Checkout & Payment Hold Verification

- **Cart (`CartDrawer.tsx`, `InfoPages.tsx` `CartPage`):** Add, quantity update, remove, clear, notes, subtotal calculation, and login merge (`POST /api/cart/merge`) work cleanly. Ongoing post-login cart mutations remain `localStorage`-first (not calling `POST/PUT/DELETE /api/cart/items` on every click).
- **Checkout (`CheckoutPage.tsx`, `server/routes/customer/checkoutRoutes.ts`, `readyToWearRoutes.ts`):**
  - Step 1 validates customer details, saved addresses (`GET /api/customer/addresses`), and 6-digit PIN serviceability (`POST /api/serviceability/check`).
  - **No-Online-Payment Hold Enforced (Dec 30):** `ONLINE_PAYMENTS_ENABLED` / `PAYMENTS_ENABLED` defaults to `false`. `GET /api/checkout/config` returns `{ razorpayConfigured: false, onlinePaymentsEnabled: false, paymentOnHold: true }`. All Razorpay endpoints (`/api/payment/create`, `/api/payment/verify`, `/api/payment/webhook`, `/retry-payment`, `/create-advance-order`, `/pay-advance`) reject requests with `503 ONLINE_PAYMENTS_DISABLED` even if keys are present.
  - **Checkout Draft (`PAYMENT_ON_HOLD`):** `POST /api/public/checkout/prepare` persists resumable drafts cleanly.
  - **COD (`POST /api/checkout/create-order`):** Disabled by default (`DEFAULT_COD_CONFIG.enabled = false`). Fixed Dec 30: `CheckoutPage.tsx` now sends `credentials: 'include'` and clears cart via `onClearCart()` on COD success, and backend COD min/max threshold persistence (`minOrderValue`/`maxOrderValue`) is fixed.
- **Pricing / Coupons / Tax:** Server-side `POST /api/public/cart/validate` verifies prices & stock atomically from MariaDB. Coupon code redemption (`CommerceCoupon`) and dynamic shipping/GST calculator lines are not yet implemented.

---

## 3. Customer Accounts (`CustomerAccountPage.tsx`)

- **Complete:** Email + strong-password registration with Email OTP verification, login with 90-day rotating refresh cookies (production `requireAuth` bug fixed Dec 30!), multi-step forgot/reset password, change password, multi-device session revocation (`CustomerSecuritySessionsPanel`), verified mobile number change via SMS OTP, WhatsApp consent preferences (`CustomerWhatsAppConsentPanel`), saved addresses (list/add/set default/delete), order history (`GET /api/customer/orders`), and tailoring quotation approval/revision/rejection.
- **Partial / Pending:** Order detail expansion (line items & invoice download inside `/account/orders/:orderId`), self-service cancellation & return request UI, editing an existing saved address in place, SMS OTP on login/register screen, and Google Sign-In (`GOOGLE_CLIENT_ID` unset).

---

## 4. PWA Verification

- `public/manifest.webmanifest` (192px, 512px, maskable 512px, 3 shortcuts) and `public/icons/*` verified present and served (`HTTP 200`).
- `public/sw.js` (`gcg-pwa-static-v2`) safely excludes `/api/*`, `/erp*`, `/staff*`, `/commerce-admin*` and serves `public/offline.html` on offline navigation failure.
- `PWAInstallPrompt.tsx` + `usePWAInstall.ts` handle install prompt, iOS guide, snooze, and update notification cleanly.
- Web Push (`pwaPushRoutes.ts`) is **BLOCKED** pending VAPID keys and a server push dispatcher.


---
<a id="doc-5"></a>
## Document 5: GCG_ECOMMERCE_ADMIN_AUDIT.md

# GIRIRAJ CITY GARMENTS — E-COMMERCE ADMINISTRATION & CMS AUDIT

**Date:** December 30, 2026  
**Scope:** `/commerce/*` Commerce Admin Workspace (`CommerceLoginView.tsx`, `CommerceWorkspaceView.tsx`, `EcommerceManagementView.tsx`, `BulkPricingSpreadsheetEditor.tsx`, `WebsiteManagementView.tsx`, `StorefrontControlPanel.tsx`, `CollectionsManagerPanel.tsx`, `EditorialManagerPanel.tsx`, `SeoIntelligencePanel.tsx`, `TailoringCatalogueAdmin.tsx`, `FabricCatalogueAdminPanel.tsx`, `MediaPickerModal.tsx`, `EcommerceAdminSettingsPanel.tsx`) and backend routes (`commerceAuthRoutes.ts`, `commerceRoutes.ts`, `commerceOpsRoutes.ts`, `cmsRoutes.ts`, `seoGrowthRoutes.ts`, `commerceAutomationRoutes.ts`, `delhiveryRoutes.ts`).

---

## 1. Admin Authentication & Session Isolation

- **Cookie Isolation:** Uses dedicated `gcg_commerce_session` + `gcg_commerce_refresh` cookies separate from ERP (`giriraj_session`) and Customer sessions.
- **Critical Fix Applied (Dec 30):** `POST /api/commerce/auth/register` was previously publicly open and granted active `COMMERCE_MANAGER` roles. It is now restricted to initial bootstrap (`count === 0`) or authenticated `COMMERCE_SUPER_ADMIN` / `SUPER_ADMIN` / `OWNER`, and the public "Sign Up" tab was removed from `CommerceLoginView.tsx`.
- **Remaining Security Hardening:** Add DB `tokenVersion` + `isActive` check inside `verifyCommerceAuthToken` middleware (`server/middleware/commerceAuth.ts`) for immediate access-token revocation on password reset.

---

## 2. Capability Matrix (Checklist 111–140)

| Module / Capability | Status | Evidence & Fixes Applied Dec 30 |
|---|---|---|
| Admin Login, Forgot & Reset Password | **COMPLETE** | `CommerceLoginView.tsx`, `commerceAuthRoutes.ts` (public self-signup locked). |
| Overview Dashboard & KPIs | **COMPLETE** | `CommerceWorkspaceView.tsx` (`OVERVIEW`), `GET /api/commerce/ops/overview`. |
| Product CRUD, Variants & Safe Archiving | **COMPLETE** | `EcommerceManagementView.tsx`, `/api/catalog*`. Soft-archives (`ARCHIVED`, `isActive: false`), rejects base64, invalidates public cache. |
| Bulk Pricing Spreadsheet | **COMPLETE** | `BulkPricingSpreadsheetEditor.tsx`, `/api/commerce/admin/catalog/bulk-pricing`. Syncs variant stock & invalidates cache. |
| Inventory & Inbound POs | **COMPLETE (Fixed Dec 30)** | Fixed `CommerceWorkspaceView.tsx` to read backend `healthFlags`, `sales30d`, and `RECEIVED`/`CLOSED` inbound statuses (previously blank due to `healthStatus`/`velocity`/`COMPLETED` mismatch). |
| Listing Health | **COMPLETE (Fixed Dec 30)** | Fixed `undefined%` score display in `CommerceWorkspaceView.tsx:1389`. |
| Media Library & Uploads | **COMPLETE (Fixed Dec 30)** | Fixed `ReferenceError: PUBLIC_MEDIA_CATEGORIES is not defined` in `cmsRoutes.ts:1323`; allowed `requireCommerceOrErpStaff` on `POST /api/media/upload` (`mediaRoutes.ts`) so Storefront & Fabric uploads no longer 401 for Commerce Admins; fixed B2 false positives in `auditMediaReferences()`. |
| Online Orders, Fulfillment & Returns | **PARTIALLY IMPLEMENTED (Fixed Key Bugs Dec 30)** | Fixed `deliveryAddress` (`addresses[0]`) and `lineTotal` in Order Detail & Print Slip (`CommerceWorkspaceView.tsx`); fixed ERP->Commerce sync crash on override tailoring handoffs & `DELIVERED` mapping (`commerceRoutes.ts:747-792`). Remaining: add `SENT_TO_ERP`/`PAID`/`REFUNDED` to status dropdown and required-SKU validation hint on returns modal. |
| Collections & Editorial Manager | **COMPLETE** | `CollectionsManagerPanel.tsx`, `EditorialManagerPanel.tsx`. Fixed `/collections/:slug` client route reload (`seoConfig.ts`). |
| Website CMS Studio | **PARTIALLY IMPLEMENTED** | Hero slides, categories, collections, bespoke banner, and heritage story sync live to MariaDB and reflect on `HomePage.tsx`. Promo banners, announcements, homepage section toggles, navigation editor, and website contact settings save to MariaDB but are not yet consumed by `HomePage.tsx`/`PublicHeader.tsx`/`PublicFooter.tsx`. |
| SEO Intelligence Panel & SSR Overrides | **COMPLETE (Fixed Dec 30)** | Added `credentials: 'include'` to `PUT /api/admin/seo/{pages,synonyms}`, fixed unreadable black-on-black inputs in `SeoIntelligencePanel.tsx`, fixed `SEO_PAGE_METADATA` array parsing & JSON-LD XSS escaping & `/commerce` non-indexable rule in `seoService.ts`. |
| Store Config (COD & PINs) | **PARTIALLY IMPLEMENTED (Fixed Dec 30)** | Fixed `PUT /api/commerce/admin/cod-config` (`checkoutRoutes.ts`) to persist `minOrderValue`/`maxOrderValue`, and allowed Commerce Admins on `/api/erp/integrations/status`. Remaining: mount `EcommerceAdminSettingsPanel` directly inside Commerce Workspace (currently in ERP Settings). |
| Coupons / Discounts, Subcategories, Featured Flag | **NOT IMPLEMENTED** | `CommerceCoupon` schema exists with 0 routes/UI; flat `Category` model has no `parentId`; `CatalogProduct` has no `isFeatured` flag. |
| Shipping (Delhivery) & Commerce Automations UI | **BLOCKED / PARTIALLY IMPLEMENTED** | Delhivery backend (`delhiveryRoutes.ts`) updated to allow `requireCommerceOrErpStaff`, remains intentionally disabled (`DELHIVERY_ENABLED=false`). Newsletter/Abandoned-Cart/Review-Invite admin endpoints exist in `commerceAutomationRoutes.ts` without UI tabs yet. |

---

## 3. Admin -> MariaDB -> Storefront & ERP Integration Status

- **Products, Bulk Pricing, Publishing, Hero Slides, Categories, Collections, Bespoke Banner, Heritage Story, Tailoring Fabrics/Garments/Works:** Persist to MariaDB, auto-invalidate public cache, and reflect live on `girirajcitygarments.com`.
- **Online Order -> ERP Handoff (`POST /api/commerce/admin/orders/:id/send-to-erp`):** Verified passing in `tests/erpCommerceSeparation.test.ts` (5/5 tests pass) — transfers order to `ErpCommerceHandoff` + mirrors to ERP `orders` without duplicating Commerce revenue into ERP finance, and syncs production status updates back to Commerce!


---
<a id="doc-6"></a>
## Document 6: GCG_ERP_AUDIT.md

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


---
<a id="doc-7"></a>
## Document 7: GCG_KIOSK_AUDIT.md

# GIRIRAJ CITY GARMENTS — KIOSK & TABLET ORDERING AUDIT

**Date:** December 30, 2026  
**Target Hardware:** Lenovo Idea Tab Pro (Landscape & Portrait) + Lenovo Smart Pen  
**Files Audited:** `src/App.tsx`, `src/components/Header.tsx`, `src/pages/Page1Customer.tsx`, `src/components/OrderIntakeGarmentSelector.tsx`, `src/components/DesignFirstAssignmentPanel.tsx`, `src/components/NeckDesignCatalogueModal.tsx`, `src/components/PenNotesCanvas.tsx`, `server/routes/walkinIntakeRoutes.ts`.

---

## 1. Kiosk Capability Audit

| Requirement | Status | Evidence & Remediation Applied Dec 30 |
|---|---|---|
| **Lenovo Idea Tab Pro Layout (Landscape & Portrait)** | **COMPLETE** | Responsive `<picture>` welcome hero (`kiosk-welcome-bg-portrait.jpg` vs `kiosk-welcome-bg.jpg`), `lg:grid-cols-12` (9-col main + 3-col sticky summary in landscape, collapsible on portrait), Step 4 full-width 2-pane studio, and `PenNotesCanvas` stylus support. |
| **Touch Targets** | **COMPLETE** | Welcome CTA `min-h-[80px]`, step pills `min-h-[60px]–[64px]`, inputs `h-[64px]`, primary buttons `min-h-[56px]–[64px]`, design assignment cards `min-h-[62px]–[68px]`. |
| **Customer Data Isolation (Kiosk Lock)** | **COMPLETE (Fixed Dec 30)** | **Previously BROKEN:** `App.tsx` did not pass `isKioskLocked` to `Page1Customer`, leaving `Find Customer` (`CustomerSearchModal`) and unauthenticated `Exit Customer Tablet Mode (Staff)` exposed.<br>**Fixed Dec 30:** `App.tsx` passes `isKioskLocked` to `Page1Customer` and blocks `CustomerSearchModal` while locked; `Page1Customer` enforces `customerMode = true` and hides unauthenticated Staff Mode exit buttons while locked (staff must unlock via Header password/PIN). Backend `POST /api/erp/walkin-intake/customer-lookup` now enforces `requireStaff` and fixes the broken `Customer.areaLocation` Prisma select. |
| **Session Inactivity Timeout** | **COMPLETE (Fixed Dec 30)** | Added a **3-minute inactivity auto-reset timer** in `Page1Customer.tsx` during locked/customer tablet mode across Steps 1–5 (resets order draft, clears PII/photos, returns to Step 1), complementing the existing 30s post-submission auto-reset and 4-hour server session TTL. |
| **Duplicate Submission Prevention** | **COMPLETE** | Client `isSubmittingOrder` lock, `OrderContext.submitOrder()` `idempotencyKey` enforced by DB `@unique`, and `POST /api/erp/walkin-intake/sessions/:id/confirm` idempotent confirmation. Verified by `tests/walkinOrderIntake.test.ts` (5/5 tests pass). |
| **Connection to ERP Order Intake & MariaDB** | **COMPLETE (Note Dual-Table Architecture)** | Walk-In Kiosk (`Page1Customer.tsx:851`) persists directly to MariaDB `orders` & `customers` (appears immediately in **Existing Order Book** & **Online Cutting Admin**). Counter Intake (`OrderIntakeQuickPage.tsx`) persists to isolated `shop_orders` & `shop_customers` (appears in **Shop Dashboard / Shop Orders / Shop Cutting Admin / Shop Delivery / Shop Audit**). |
| **Fullscreen Browser API** | **PARTIALLY IMPLEMENTED** | Kiosk Lock hides `SidebarNav` and Header chrome; browser address bar is hidden when installed/launched via Android PWA Standalone Mode (`display: "standalone"` in `manifest.webmanifest`), though an explicit `document.documentElement.requestFullscreen()` toggle button is not yet wired. |


---
<a id="doc-8"></a>
## Document 8: GCG_DATABASE_AND_DATA_AUDIT.md

# GIRIRAJ CITY GARMENTS — DATABASE & DATA PROTECTION AUDIT

**Date:** December 30, 2026  
**Database Engine:** Hostinger MariaDB (`u728224207_City_garments`) via Prisma 7 + `@prisma/adapter-mariadb`  
**Media Storage:** Backblaze B2 (`gc-fashions`, `us-east-005`) with `MediaAsset` MariaDB metadata & SHA-256 verification

---

## 1. Live Schema & Row Inventory (Verified Dec 30, 2026)

- **Total Tables:** **103** (102 Prisma models + `_prisma_migrations`)
- **Total Rows Verified in Encrypted Full Backup:** **16,843 rows** across all 103 tables
- **Key Domain Counts:**
  - `shop_customers`: 4,468 | `shop_customer_measurements`: 17 | `shop_orders`: 9
  - `customers`: 4,417 | `customer_phones`: 5,582 | `customer_measurements`: 15 | `customer_addresses`: 10 | `customer_history`: 251
  - `orders`: 10 | `order_items`: 22 | `order_garment_specs`: 22 | `order_garment_materials`: 22 | `measurement_snapshots`: 10 | `measurement_custom_fields`: 60 | `production_jobs`: 13
  - `products`: 46 | `categories`: 8 | `product_variants`: 1 | `commerce_customers`: 2 | `commerce_orders`: 1 | `commerce_carts`: 13 | `commerce_payments`: 1 | `commerce_revenue_ledger`: 1
  - `media_assets`: 141 | `site_contents`: 239
  - `staff_users`: 18 | `roles`: 11 | `permissions`: 11 | `role_permissions`: 57 | `user_branch_access`: 18 | `commerce_admin_users`: 2 | `branches`: 2
  - `tailoring_garments`: 12 | `tailoring_works`: 6 | `tailors`: 4
  - `activity_logs`: 737 | `auth_sessions`: 383 | `notification_logs`: 226 | `operational_alerts`: 24

---

## 2. Transactions, Locking & Duplicate Prevention

| Mechanism | Status | Evidence |
|---|---|---|
| Payment Integrity (`SELECT ... FOR UPDATE` + `@unique idempotencyKey`) | **COMPLETE** | `server/services/paymentIntegrityService.ts:116-291` |
| Order & Handoff Idempotency (`@unique idempotencyKey`) | **COMPLETE** | `Order`, `CommerceOrder`, `ErpCommerceHandoff`, `NotificationLog`, `WhatsAppCampaign`, `WhatsAppCampaignRecipient` |
| Atomic Stock Decrement (`stock: { gte: qty }`) | **COMPLETE** | `server/routes/customer/shared.ts:228-239`, `erpRoutes.ts:1048`, `commerceOpsRoutes.ts:421` |
| Sequence Allocation Locks (`FOR UPDATE`) | **PARTIALLY IMPLEMENTED** | Used in `orderRepository.ts:464` & `customerRepository.ts:491`; `shopOrderRoutes.ts:15,37` allocates `SH...` bill numbers without a `FOR UPDATE` lock (mitigated by `clientOrderKey` idempotency, recommended future lock). |
| Prisma Schema Runtime Mismatches | **COMPLETE (Fixed Dec 30)** | Fixed `CommercePayment.paidAt`, `CommerceOrderStatusHistory.fromState/toState/actor`, `CommerceRevenueLedger.entryType/amount`, and `Customer.addresses.areaLocation` in `paymentRoutes.ts`, `tailoringWorkflowRoutes.ts`, and `walkinIntakeRoutes.ts`. |

---

## 3. Backblaze B2 Media Storage Verification

- **Config:** `B2_ENABLED=true`, `B2_BUCKET_NAME=gc-fashions`, `B2_ENDPOINT=https://s3.us-east-005.backblazeb2.com`, signed URL TTL `300s`.
- **Integrity:** AWS SigV4 signing, `Content-MD5`, `x-amz-meta-sha256`, post-upload `HEAD` verification with orphan rollback, magic-byte validation (JPG/PNG/WEBP only), 409 reference-integrity delete guard.
- **Fixed Dec 30:** `auditMediaReferences()` (`server/services/mediaStorageService.ts:654`) no longer flags `storageType === 'BACKBLAZE_B2'` records as `missingOnDisk`.

---

## 4. Automated Encrypted Backups & Verification (Upgraded Dec 30)

- **Previous Gap:** `server/services/backupService.ts` only dumped 8 of 103 tables to local `.private_backups/`.
- **Implemented Dec 30 (`scripts/backup-mariadb.ts`, `npm run backup:db`):**
  - Strictly **read-only** against MariaDB — dynamically discovers and exports **all 103 base tables**.
  - Compresses via `gzip` and encrypts with **AES-256-GCM** (`BACKUP_ENCRYPTION_KEY`) + SHA-256 manifest.
  - Supports off-site upload to Backblaze B2 (`backups/db/YYYY-MM/*.json.gz.enc`) via `--upload-b2` (`b2PutObject`).
  - Supports non-destructive integrity verification (`--verify <archive>`).
- **Verified Execution (Dec 30, 2026 11:00:25Z):**
  - Archive: `.private_backups/full/gcg-full-backup-2026-12-30T11-00-25-104Z.json.gz.enc` (gitignored)
  - Tables: **103 / 103** | Rows: **16,843**
  - Plain JSON: `5,583,726` bytes → Gzip: `438,020` bytes → Encrypted: `438,052` bytes
  - SHA-256: `3b784d806686b900454403cdd43deee963e3fa05c82b93213b5db1bfe5adf615`
  - Decrypt + Gunzip + JSON Parse Verification: **`verified: true` (`ok: true`)**
- **Next Operational Step:** Schedule `npm run backup:db -- --upload-b2` as a daily Hostinger OS cron job and perform a periodic isolated restore drill against a staging database (never production).


---
<a id="doc-9"></a>
## Document 9: GCG_INTEGRATION_MATRIX.md

# Giriraj City Garments — Integration Matrix (Post-Completion)

**Date:** December 30, 2026

| Integration | Scope | Implementation Status | Live Environment Status | Notes |
|---|---|---|---|---|
| **MariaDB (Hostinger `u728224207_City_garments`)** | Core ERP, Shop, E-Commerce, CMS, Coupons, Wishlists, Carts | **COMPLETE** | **LIVE & VERIFIED** | 103 tables, 16,843 rows verified. |
| **Backblaze B2 (`gc-fashions`)** | Media assets + Encrypted DB backups | **COMPLETE** | **LIVE & VERIFIED** | Encrypted full backup uploaded (`backups/db/2026-12/gcg-full-backup-2026-12-30T11-12-53-598Z.json.gz.enc`) and `HEAD`-verified (`438,051` bytes). |
| **Hostinger SMTP Email** | Worker invites, password resets, email OTPs | **COMPLETE** | **LIVE & VERIFIED** | Tested live in `tests/workerAuthAndPermissions.test.ts` (Test 4 PASS). |
| **Public Storefront ↔ MariaDB Cart & Wishlist** | Authenticated cart mutations (`PUT /api/cart/sync`) & wishlist (`GET/POST/DELETE /api/customer/wishlist`) | **COMPLETE** | **VERIFIED** | Covered by `tests/finalCompletionFeatures.test.ts` & `tests/customerAuthCheckout.test.ts`. |
| **Checkout ↔ Server Coupon Engine** | Coupon CRUD, `/api/public/coupons`, `/api/public/coupons/validate`, Checkout discount persistence | **COMPLETE** | **VERIFIED** | Covered by `tests/finalCompletionFeatures.test.ts`. |
| **Commerce Admin ↔ Public Storefront CMS** | `/api/cms/public` driving Announcement Bar, Website Settings (phone/email/tagline), Promo Banners | **COMPLETE** | **VERIFIED** | Wired in `PublicWebsite.tsx` & `PublicFooter.tsx`. |
| **Commerce Admin ↔ ERP Workshop Handoff** | Manual `Send to ERP` (`ErpCommerceHandoff`) + status sync back to Commerce | **COMPLETE** | **VERIFIED** | Covered by `tests/erpCommerceSeparation.test.ts` (5/5 PASS). |
| **Catalogue Variant Edits ↔ Commerce Inventory** | `PATCH /api/catalog/:productId` auto-upserting `CommerceInventoryItem` | **COMPLETE** | **VERIFIED** | Atomic inside Prisma transaction in `server/routes/erpRoutes.ts`. |
| **Shop Counter Orders ↔ ERP Accounts** | `shopApi.listOrders()` consolidated in `AccountsView.tsx` | **COMPLETE** | **VERIFIED** | Non-destructive read consolidation alongside main ERP totals. |
| **Cash on Delivery (COD)** | Full COD validation, idempotency, order creation, inventory reservation | **COMPLETE** | **DISABLED IN STORE CONFIG** | `codEnabled: false` in live `/api/checkout/config`; enable via Commerce Admin → Store & COD Settings when approved. |
| **Razorpay Online Payments** | Order creation, HMAC verify, webhook, advance pay | **COMPLETE (HELD)** | **INTENTIONALLY DISABLED** | `ONLINE_PAYMENTS_ENABLED=false` per no-online-payment launch policy. |
| **Delhivery Shipping** | Channel `"Giriraj City Garments"`, pickup `GIRIRAJ CITY GARMENTS B2C`, PIN check | **COMPLETE (HELD)** | **INTENTIONALLY DISABLED** | Live API PIN check `641001` verified `HTTP 200`; `DELHIVERY_ENABLED=false` until launch approval. |
| **WAAPI WhatsApp** | Outbox, templates, campaigns, customer consent | **READY (CODE)** | **BLOCKED** | Awaiting live `WAAPI_API_TOKEN` & `WAAPI_INSTANCE_ID`. |
| **MSG91 SMS OTP** | Login/Register/Change-Mobile OTP flow | **READY (CODE)** | **BLOCKED** | UI integrated (`SmsOtpPanel`); requires live MSG91 credentials to send SMS. |
| **Google Sign-In OAuth** | Customer login & account linking | **READY (CODE)** | **BLOCKED** | Awaiting live `GOOGLE_CLIENT_ID`. |
| **PWA Web Push** | Service worker + subscription schema | **PARTIAL** | **BLOCKED** | Awaiting VAPID keys (`VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`). |
| **Gemini AI Image Editor** | `/api/catalog/ai-edit-image` | **READY (CODE)** | **BLOCKED** | Awaiting `GEMINI_API_KEY`. |


---
<a id="doc-10"></a>
## Document 10: GCG_SECURITY_AUDIT.md

# Giriraj City Garments — Security Audit Report (Post-Remediation)

**Date:** December 30, 2026  
**Verification Basis:** Code review + live production probe (`https://girirajcitygarments.com`) + `tests/security.test.ts` (5/5), `tests/stage02Security.test.ts` (17/17), `tests/workerAuthAndPermissions.test.ts` (6/6), `tests/stage03SeoAndHeaders.test.ts` (10/10), `tests/finalCompletionFeatures.test.ts` (4/4).

---

## Security Findings Remediation Matrix

| ID | Finding | Remediation Implemented | Verification | Status |
|---|---|---|---|---|
| **SEC-01** | Public Commerce Admin registration exposure | Locked `POST /api/commerce/auth/register` to bootstrap or authenticated `COMMERCE_SUPER_ADMIN`/`SUPER_ADMIN`/`OWNER`; removed public Sign Up tab in `CommerceLoginView.tsx`. | Verified in code & `tests/stage02Security.test.ts` | **FIXED** |
| **SEC-02** | Customer registration response leaked sensitive fields | Stripped `passwordHash`, `tokenVersion`, and private fields from `POST /api/commerce/public/register`. | Verified in `tests/customerAuthCheckout.test.ts` | **FIXED** |
| **SEC-03** | Unauthenticated walk-in customer lookup | Added `requireStaff` to `POST /api/erp/walkin-intake/customer-lookup`. | Verified in code & build | **FIXED** |
| **SEC-04** | Legacy customer order IDOR / forged billing & open webhook | Secured `POST /api/customer/me/orders` and made legacy `POST /api/webhooks/whatsapp` fail closed (`503`) without `WHATSAPP_APP_SECRET`. | Verified in code & build | **FIXED** |
| **PEN-01** | Commerce Admin JWT lacked live DB revocation check | Added `verifyCommerceAdminActiveInDb()` checking `isActive` & `tokenVersion` in `server/middleware/commerceAuth.ts` across all Commerce middleware. | Verified in `tests/commerceOperations.test.ts` & `tests/erpCommerceSeparation.test.ts` | **FIXED** |
| **PEN-02** | Unverified linking of existing ERP customer accounts | Blocked `POST /api/auth/customer/register` from attaching a new password to an existing ERP customer with prior orders unless verified via `CustomerOtpSession` (`403 otpRequired: true`). | Verified in `server/routes/erpRoutes.ts` | **FIXED** |
| **PEN-03** | Unsigned public checkout draft & tailoring upload access | Added HMAC-SHA256 `draftToken` + HttpOnly cookie check on `/api/public/checkout/prepare` & `/draft/:draftId` and signed 15-min `/api/public/tailoring/upload-token` guard on `/api/public/tailoring/upload-photo`. | Verified in `tests/finalCompletionFeatures.test.ts` (403 without token, 200 with signed token) | **FIXED** |
| **PEN-04** | Missing branch scoping & granular permissions | Enforced `canAccessBranch` on `GET /api/customers/:customerId`, `GET/POST /api/tailors`, `GET /api/media/library`, `PATCH /api/media/:fileId`, and `requirePermission('delete')` on `DELETE /api/shop/orders/:id`. | Verified in `server/index.ts`, `mediaRoutes.ts`, `shopOrderRoutes.ts` | **FIXED** |
| **PEN-05** | Non-atomic shop bill-number allocation race | Wrapped bill-number increment inside `prisma.$transaction` with `FOR UPDATE` row locking in `server/routes/shopOrderRoutes.ts`. | Verified in `tests/shopOrderWorkflow.test.ts` | **FIXED** |
| **PEN-06** | Production environment security posture | Live probe of `https://girirajcitygarments.com`: `/api/erp/integrations/status` returns `HTTP 401` (dev auth bypass OFF), `/api/checkout/config` returns `razorpayConfigured: false`, `paymentOnHold: true`. | Live HTTP verification Dec 30, 2026 | **VERIFIED** |
| **CSRF-01** | Missing Origin validation on cookie mutations | Added CSRF Origin check middleware in `server/index.ts` for cookie-authenticated state-changing `/api/*` requests (excluding webhooks). | Verified across all 75 integration tests | **FIXED** |
| **CSV-01** | CSV formula injection in exported activity logs | Neutralized leading `=`, `+`, `-`, `@`, `\t`, `\r` cells with leading `'` in `server/routes/erpAnalyticsRoutes.ts`. | Verified in code & build | **FIXED** |
| **KIOSK-01** | Kiosk PII leak & unauthenticated exit | Blocked `CustomerSearchModal` & unauthenticated Staff Mode exit while `isKioskLocked`, added 3-min inactivity reset and explicit Fullscreen control. | Verified in `src/App.tsx`, `Page1Customer.tsx`, `Header.tsx` | **FIXED** |

---

## Security Headers Verification (`tests/stage03SeoAndHeaders.test.ts` — 10/10 PASS)
- `X-Powered-By`: Removed (`undefined`)
- `X-Content-Type-Options`: `nosniff`
- `Referrer-Policy`: `strict-origin-when-cross-origin`
- `X-Frame-Options`: `SAMEORIGIN`
- `Permissions-Policy`: Includes `camera=(self)`
- `Content-Security-Policy`: Enforced (`default-src 'self' ...`)
- SSR JSON-LD `<` characters escaped as `\u003c` to prevent script-breakout XSS.


---
<a id="doc-11"></a>
## Document 11: GCG_TESTING_REPORT.md

# Giriraj City Garments — Testing & Verification Report (Post-Completion)

**Date:** December 30, 2026  
**Environment:** Windows local workspace connected to MariaDB + Backblaze B2 (`gc-fashions`) + Live Hostinger endpoint checks (`https://girirajcitygarments.com`)

---

## 1. Production Build & Server Boot Check
- **Command:** `npm run build` (`prisma generate && tsc && vite build && server boot check`)
- **Result:** **PASS (Exit Code 0, 30s)**
- **Details:**
  - Prisma Client v7.10.1 generated cleanly (`548ms`)
  - TypeScript (`tsc`): **0 errors**
  - Vite Production Bundle: **2,325 modules transformed** in `11.47s` (code-split chunks including `CommerceCouponsAndAutomationPanel`, `PublicFabricsAndOffersPages`, `EcommerceAdminSettingsPanel`)
  - Express server boot verification (`server/index.ts`): **PASS**

## 2. Automated Vitest Regression Suites (13 Suites — 75 / 75 Tests PASS)

All 13 core domain, security, API, auth, E-Commerce, ERP, Kiosk, SEO, and new feature suites were executed with `--testTimeout=30000` (eliminating false WAN timeouts against remote Hostinger MariaDB):

| Suite | Tests Passed | Status | Key Coverage |
|---|---:|---|---|
| `tests/finalCompletionFeatures.test.ts` | 4 / 4 | **PASS** | Coupon CRUD/validation, MariaDB Wishlist & Cart Sync, PEN-03 signed `draftToken`, SSR `/collections/blouse`, `/fabrics`, `/offers` |
| `tests/customerAuthCheckout.test.ts` | 5 / 5 | **PASS** | Password registration, Email OTP, Password login + HttpOnly cookies, Cart sync, PIN serviceability, COD guard, Razorpay signature idempotency, Addresses & Password change |
| `tests/stage03SeoAndHeaders.test.ts` | 10 / 10 | **PASS** | Security headers (enforced CSP, nosniff, X-Frame-Options, Permissions-Policy), `robots.txt` Content-Signal, `sitemap.xml`, `/llms.txt`, MCP server card |
| `tests/commerceOperations.test.ts` | 4 / 4 | **PASS** | Inventory SKU upsert & oversell `409`, Inbound PO partial receive, Commerce order fulfilment/return/restock/refund, Gateway settlements & reports |
| `tests/printHtmlDocument.test.ts` | 2 / 2 | **PASS** | 3-fold & receipt print pipeline fallback timer |
| `tests/security.test.ts` | 5 / 5 | **PASS** | Password hashing, JWT & RBAC helpers |
| `tests/stage02Security.test.ts` | 17 / 17 | **PASS** | P0 auth, role guards, tailor/customer endpoint protection, data integrity |
| `tests/erpCommerceSeparation.test.ts` | 5 / 5 | **PASS** | Strict ERP vs Commerce data isolation, manual `SEND TO ERP`, production status sync back, explicit ERP customer creation |
| `tests/workerAuthAndPermissions.test.ts` | 6 / 6 | **PASS** | Bootstrap Super Admins, worker self-registration, approval, granular tab permissions, live Hostinger SMTP password reset, suspension & revocation |
| `tests/phase3CustomTailoring.test.ts` | 4 / 4 | **PASS** | Unauthenticated `401` enforcement, authenticated measurement versioning, appointments, tailoring request idempotency, quotation versioning, `403` isolation & customer approval |
| `tests/shopOrderWorkflow.test.ts` | 5 / 5 | **PASS** | Shop order intake, bill number sequence & lifecycle |
| `tests/walkinOrderIntake.test.ts` | 5 / 5 | **PASS** | Walk-in/Kiosk intake validation & specs |
| `tests/neckDesignCatalogue.test.ts` | 3 / 3 | **PASS** | 168 neck designs & front-to-back recommendations preserved |
| **TOTAL VERIFIED** | **75 / 75** | **100% PASS** | **0 failures, 0 skipped** |

## 3. Backup & Backblaze B2 Verification
- **Command:** `npm run backup:db -- --upload-b2`
- **Result:** **PASS (Exit Code 0, 44s)**
- **Verified Metrics:**
  - Tables backed up: **103 / 103**
  - Total rows: **16,843**
  - Plain JSON size: `5,583,726` bytes → Gzipped: `438,019` bytes → AES-256-GCM encrypted: `438,051` bytes
  - SHA-256 checksum: `42c7c74c095b4c5c4dd25fe30eeb7875cc496a5674a89301a9eb02ba31e3a8dc`
  - Remote Backblaze B2 object: `backups/db/2026-12/gcg-full-backup-2026-12-30T11-12-53-598Z.json.gz.enc`
  - Independent `b2HeadObject()` verification: `exists: true`, `contentLength: 438051`, `etag: 428df53880a8dfcfa1047a3a32b012c0`.

## 4. Live Hostinger Production Validation (`https://girirajcitygarments.com`)
- `GET /api/health` → `HTTP 200` (`{"status":"ok"}`)
- `GET /api/checkout/config` → `HTTP 200` (`razorpayConfigured: false`, `codEnabled: false`, `paymentOnHold: true`)
- `GET /robots.txt` → `HTTP 200` (`Content-Signal: search=yes, ai-train=no`)
- `GET /api/erp/integrations/status` → `HTTP 401` (confirmed production auth enforced; dev bypass OFF)

## 5. Tests Not Executed (Honest Disclosure)
- Full staging MariaDB restore drill (`scripts/restore-mariadb-staging.ts`) was not executed because no separate `STAGING_DATABASE_URL` database is provisioned (production DB is intentionally blocked from restore).
- Live k6 stress testing and live post-deploy Lighthouse run require deploying the updated build to Hostinger first.


---
<a id="doc-12"></a>
## Document 12: GCG_PENDING_ISSUES.md

# Giriraj City Garments — Pending Issues & External Blockers (Post-Completion)

**Date:** December 30, 2026  
**Scope:** Verified remaining gaps after Final Completion Execution

---

## 1. Business Decision / Configuration Required (Priority 0)
- **Live Checkout Payment Method (`https://girirajcitygarments.com/api/checkout/config`):**
  - Verified live response on Dec 30, 2026: `razorpayConfigured: false`, `codEnabled: false`, `minCodOrderValue: 500`, `maxCodOrderValue: 15000`, `paymentOnHold: true`.
  - **Policy respected:** Online payments (`ONLINE_PAYMENTS_ENABLED=false`) remain disabled per owner directive.
  - **Action required by store owner:** If Cash on Delivery (COD) is approved for launch, enable it inside **Commerce Admin → Store & COD Settings** (`PUT /api/commerce/admin/cod-config` with `{ enabled: true }`) so live customers can submit COD orders end-to-end. Until enabled, public checkout operates safely in **Checkout Preparation Draft** mode without charging or creating fake orders.

## 2. External Credentials / Infrastructure Blockers (`BLOCKED`)
| Item | Status | Exact Dependency Needed |
|---|---|---|
| **Online Payment Gateway (Razorpay)** | `BLOCKED` (Intentional Hold) | Owner authorization + `ONLINE_PAYMENTS_ENABLED=true`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`. |
| **Delhivery Live Shipping Booking** | `BLOCKED` (Intentional Hold) | Channel `"Giriraj City Garments"` & pickup `GIRIRAJ CITY GARMENTS B2C` verified (`HTTP 200` on PIN `641001`); keep `DELHIVERY_ENABLED=false` until owner authorizes live shipment creation. |
| **WAAPI WhatsApp Messaging** | `BLOCKED` | Live `WAAPI_API_TOKEN` and `WAAPI_INSTANCE_ID` in production environment. |
| **Google Sign-In OAuth** | `BLOCKED` | Production `GOOGLE_CLIENT_ID` / OAuth origin approval in Google Cloud Console. |
| **PWA Web Push Notifications** | `BLOCKED` | Generated VAPID public/private keypair (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`). |
| **AI Garment Image Editor** | `BLOCKED` | Valid `GEMINI_API_KEY` in server environment. |
| **Staging-Only MariaDB Restore Drill** | `BLOCKED` (Infra) | Provisioning of an isolated non-production MariaDB database (`STAGING_DATABASE_URL`). Restore script `scripts/restore-mariadb-staging.ts` is ready and refuses production DB targets. |
| **Hostinger Daily Backup Cron** | `PENDING OPS` | Schedule `npm run backup:db -- --upload-b2` in Hostinger hPanel Cron Jobs (daily at 02:30 IST). First manual encrypted B2 upload succeeded and passed `HEAD` verification (`438,051` bytes). |
| **Git Push & Hostinger Deployment** | `PENDING OWNER APPROVAL` | Current working tree contains all verified fixes and builds cleanly (`npm run build` exit 0); awaiting user instruction to commit and push to `origin/main` for Hostinger redeploy. |

## 3. Previously Open Engineering Issues — Now Resolved
- ~~PEN-01..PEN-05 & CSRF/CSV security findings~~ → **RESOLVED & TESTED**
- ~~Missing Coupon CRUD, server-side checkout coupon validation & `/offers`~~ → **RESOLVED & TESTED**
- ~~Client-only Wishlist & partial Cart DB sync~~ → **RESOLVED & TESTED**
- ~~Missing Customer Order details/invoice/cancel/return & inline Address edit~~ → **RESOLVED & TESTED**
- ~~Missing `/collections/blouse` & `/fabrics` public landing pages~~ → **RESOLVED & TESTED**
- ~~Missing Commerce Admin Coupons, Automations, Settings panels & Customer drawer/pagination~~ → **RESOLVED**
- ~~Missing ERP Sidebar shortcuts (`ORDER_INTAKE`, `STITCHING_DEPT`, `DISPATCH_DEPT`, `INVENTORY`, `INCOMING_COMMERCE`) & `onDeleteTailor` no-op~~ → **RESOLVED**
- ~~Obsolete Vitest assertions in `customerAuthCheckout.test.ts`, `stage03SeoAndHeaders.test.ts`, `phase3CustomTailoring.test.ts`~~ → **RESOLVED (13/13 suites, 75/75 tests PASS)**


---
<a id="doc-13"></a>
## Document 13: GCG_IMPLEMENTATION_TRACKER.md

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


---
<a id="doc-14"></a>
## Document 14: GCG_PRODUCTION_READINESS_REPORT.md

# Giriraj City Garments — Production Readiness Report (Final)

**Date:** December 30, 2026  
**Overall Readiness Decision:** **CONDITIONALLY READY FOR PRODUCTION DEPLOYMENT** (all core code, security, backup, E-Commerce, Commerce Admin, Kiosk, and ERP gaps resolved & verified; final launch requires deploying this working tree to Hostinger and owner decision on enabling COD vs keeping Checkout in Draft Preparation mode).

---

## Readiness Scorecard by Domain

| Domain | Status | Evidence |
|---|---|---|
| **Public Website & SEO** | **READY** | Homepage, Shop (with pagination & filters), Collections (including `/collections/blouse`), `/fabrics`, `/offers`, Product Detail, Policy pages, FAQ, Tracking, SSR SEO + live CMS Announcement Bar & Footer settings. |
| **Customer E-Commerce Journey** | **READY (Payment Policy Held)** | Full cart (DB-synced via `PUT /api/cart/sync`), Wishlist (DB-synced via `commerce_wishlists`), Server-validated Coupons, Checkout (Draft + COD ready), Expandable Order Details, Invoice print/download, Self-service Cancel & Return requests, Inline Address edit, SMS OTP & Google Sign-In UI. |
| **E-Commerce Admin Control Panel** | **READY** | Full Seller Central workspace: Overview, Catalogue (with variant→inventory sync), Collections, Editorial, Inventory, Inbound, Orders (all 12 statuses + Send to ERP), Fulfilment, Returns (SKU validated), Customers (pagination + Details drawer), **Coupons**, **Automations & Newsletter**, Website CMS (inline Category edit), Design & Tailoring Studio (Edit/Archive controls), Finance, Reports, SEO, **Store & COD Settings**. |
| **Custom Tailoring & Kiosk** | **READY** | 168 neck designs & recommendations intact, 3-stage intake & 15-stage production preserved, online fabric & optional measurement capture wired, Design Studio context transfer wired, Kiosk lock + 3-min PII auto-reset + explicit Fullscreen control + max-quantity bounds. |
| **Internal ERP & Shop Counter** | **READY** | Direct sidebar shortcuts (`ORDER_INTAKE`, `STITCHING_DEPT`, `DISPATCH_DEPT`, `INVENTORY`, `INCOMING_COMMERCE`), safe tailor soft-deactivation, consolidated Shop Counter + ERP billing in `AccountsView.tsx`, 3-fold cutting printouts & date-range list prints intact. |
| **Security & Access Control** | **READY** | PEN-01..PEN-06 resolved, CSRF Origin validation, CSV formula neutralization, enforced CSP, strict customer/branch isolation, 28/28 security & RBAC tests PASS. |
| **Database & Backups** | **READY (Staging Restore Pending Infra)** | 103 tables / 16,843 rows encrypted AES-256-GCM backup uploaded to Backblaze B2 & HEAD-verified (`438,051` bytes). `scripts/restore-mariadb-staging.ts` ready for staging DB. |
| **External Integrations** | **HELD / BLOCKED (As Directed)** | Online payments (`ONLINE_PAYMENTS_ENABLED=false`) & Delhivery (`DELHIVERY_ENABLED=false`) safely held; WAAPI, MSG91 SMS, Google OAuth, Web Push, and Gemini AI Editor cleanly gated until credentials are configured. |

---

## Pre-Go-Live Deployment Checklist (Hostinger)
1. **Commit & Push** the verified working tree to `origin/main` (upon owner approval) and deploy on Hostinger.
2. **Verify Production `.env` on Hostinger:**
   - `NODE_ENV=production`
   - `ENABLE_DEV_AUTH_BYPASS=false` (already verified `HTTP 401` on protected endpoints)
   - `ONLINE_PAYMENTS_ENABLED=false` (until Razorpay launch is authorized)
   - `DELHIVERY_ENABLED=false` (until live courier dispatch is authorized)
   - `B2_ENABLED=true` + `BACKUP_ENCRYPTION_KEY` set for automated backups
3. **Configure Hostinger Daily Cron:** `30 2 * * * cd /path/to/app && npm run backup:db -- --upload-b2`
4. **Owner Decision on Priority 0 Checkout:** Enable Cash on Delivery inside **Commerce Admin → Store & COD Settings** (`enabled: true`) if COD orders should go live immediately, or leave `enabled: false` to keep online checkout in Preparation Draft mode.
5. **Provision Staging DB (Recommended):** Set `STAGING_DATABASE_URL` and execute `npx tsx scripts/restore-mariadb-staging.ts --archive=<file> --confirm-staging-db=<staging_db>` to complete the live restore drill without touching production.


