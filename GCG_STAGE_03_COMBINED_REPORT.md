# GIRIRAJ CITY GARMENTS — STAGE 03 COMBINED TECHNICAL SEO, CRAWLABILITY & DB-BACKED MEDIA REPORT
**Mode:** Controlled Technical SEO, Server-Side Route Rendering, Security Headers & DB-Backed Media/Content Foundation (Local Verified — **Not Yet Deployed to Production**)  
**Date:** December 2, 2026  
**Official Domain:** `https://girirajcitygarments.com/` (Hostinger)  
**Database:** MongoDB Atlas — `giriraj_garments`  
**Stage 02 Security Preservation:** All Stage 02 P0 security fixes (`TEMPORARY_BYPASS_AUTH = false`, zero frontend PII, Tailor `PUT`/`DELETE` RBAC, MongoDB-only catalog uploads, sanitised `/api/health`) remain 100% intact.

---

## 1. Technical SEO & Legacy Render Cleanup Summary
- **Pre-Implementation Production Status Note:** Stage 02 has been verified locally and legacy Render (`https://garments-u131.onrender.com/`) is confirmed **suspended (`HTTP 503`)**, while Stage 02 + Stage 03 await your final approval to push to `GC-garments/main` and deploy on Hostinger.
- **Canonical Consistency:** Preferred domain remains `https://girirajcitygarments.com/` (`www` → apex `301` redirect intact).
- **Render Decommissioning:** Removed `https://garments-u131.onrender.com` from default `ALLOWED_ORIGINS` in `server/index.ts`. Zero internal links, sitemaps, or metadata reference Render. *(If Render URLs appear in Google Search Console, use GSC → Removals → Temporarily Remove URL for `garments-u131.onrender.com` while keeping the service suspended.)*
- **Robots.txt (`server/services/seoService.ts` + `public/robots.txt`):** Allows `/`, `/assets/`, `/api/media/`; disallows `/admin`, `/erp/`, `/staff/`, `/api/`, `/cart`, `/checkout`, `/account`, `/track-order`; declares `Sitemap: https://girirajcitygarments.com/sitemap.xml`.

---

## 2. F-04 — Sitemap & Crawlability Report
- **Original Problem & Root Cause:** `public/sitemap.xml` was copied to `dist/sitemap.xml` by Vite, causing Hostinger/LiteSpeed to serve the stale 6-URL static XML (including `/tailoring`) before Express's dynamic `GET /sitemap.xml` route could run. Additionally, `generateDynamicSitemapXml` queried `'id slug updatedAt'` instead of `'productId slug updatedAt'`.
- **Implemented Fix:**
  - Deleted `public/sitemap.xml` (verified `DIST_SITEMAP_EXISTS=False` after `npm run build`).
  - Updated `generateDynamicSitemapXml()` in `server/services/seoService.ts` to select `productId slug updatedAt` on `{ publicationStatus: 'PUBLISHED', isActive: { $ne: false } }` and deduplicate `<loc>` URLs with a `Set`.
  - Includes: `/`, `/shop`, `/collections`, `/custom-tailoring`, `/design-studio`, `/about`, `/contact`, `/bulk-enquiry`, `/faq`, all 8 `/collections/:slug` pages, and all published products (`/products/:slugOrId`).
  - Excludes: `/erp/*`, `/staff/*`, `/cart`, `/checkout`, `/account`, `/track-order`, `/tailoring`, unpublished/archived products, and query-param variants.
- **Verification:** `GET /sitemap.xml` returns `200 OK`, `Content-Type: application/xml; charset=utf-8`, zero duplicate `<loc>`s, zero private routes, and zero `/tailoring` entries.

---

## 3. F-05 & F-06 — Route-Specific Initial HTML & Legacy Admin Redirect Report
- **Original Problem & Root Cause:**
  - `serveSpaWithSeo()` injected `<title>`, `<meta description>`, and `<link rel="canonical">` but left the static homepage `<h1>` and body inside `<div id="root">` for every route.
  - `/?portal=admin` returned `200 OK` homepage HTML with `index, follow` before opening ERP client-side.
  - `resolveServerRouteSeo()` queried `CatalogProductModel` by `id`/`basePrice` instead of `productId`/`price`.
- **Implemented Fix:**
  - **F-06 (`/?portal=admin`):** Added `301` permanent redirect `/?portal=admin` → `/staff/login` in `getPermanentRedirectTarget(req)` (`server/services/seoService.ts`).
  - **F-05 (Route-Specific Semantic HTML):** `serveSpaWithSeo()` now replaces `<div id="root">...</div>` with route-specific semantic HTML (`<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<footer>`) containing:
    - Unique `<h1>` per route (never the homepage `<h1>` on subpages).
    - Visible `<nav aria-label="Breadcrumb">` matching server-side `BreadcrumbList`.
    - Live MongoDB `CatalogProductModel` product cards on `/shop` & `/collections/:slug` (up to 12 published active items, excluding `costPrice`).
    - Complete product details (name, category, INR price, availability, fabric note, variants, primary image) on `/products/:slugOrId`, returning real `HTTP 404` (`noindex, nofollow`) if unpublished or missing when DB is connected.
    - All 9 genuine FAQ items from shared `src/data/faqItems.ts` on `/faq`.
    - `noindex, nofollow` + `X-Robots-Tag: noindex, nofollow` + `Cache-Control: no-store` on `/erp/*`, `/staff/*`, `/cart`, `/checkout`, `/account`, `/track-order`; `Cache-Control: public, max-age=300` on public indexable pages.

---

## 4. F-09 — Server-Rendered Structured Data (JSON-LD) Report
- **Implemented Fix:**
  - `Organization` & `WebSite` JSON-LD retained in `index.html` (no `SearchAction` or `LocalBusiness` invented).
  - Server-rendered `BreadcrumbList` JSON-LD injected into initial HTML for `/shop`, `/collections`, `/collections/:slug`, `/products/:slugOrId`, `/custom-tailoring`, `/design-studio`, `/about`, `/contact`, `/bulk-enquiry`, and `/faq`.
  - Server-rendered `FAQPage` JSON-LD injected on `/faq` directly from shared `src/data/faqItems.ts` (100% matching visible FAQ `<article>` text).
  - Server-rendered `Product` + `Offer` JSON-LD on `/products/:slugOrId` using actual `price`, `INR`, `sku`, `InStock`/`OutOfStock`, and `mainImage`/`images[0]` (zero invented ratings or reviews).

---

## 5. F-10 — Security Headers Report
- **Implemented Fix (`server/index.ts`):**
  - `X-Powered-By` disabled.
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `X-Frame-Options: SAMEORIGIN`
  - `Permissions-Policy: camera=(self), microphone=(), geolocation=()` *(preserves ERP webcam photo capture)*
  - `Strict-Transport-Security: max-age=31536000` *(HTTPS production only, without `includeSubDomains`)*
  - `Content-Security-Policy-Report-Only`: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://girirajcitygarments.com; connect-src 'self' https://girirajcitygarments.com; frame-ancestors 'self'; object-src 'none'; base-uri 'self'`
- **Rationale:** `Content-Security-Policy-Report-Only` avoids breaking inline styles, Google Fonts, Design Studio previews, and printing while enabling violation monitoring before strict enforcement.

---

## 6. MongoDB Atlas Media Library & Database-Backed Content Foundation
- **`server/models/MediaAsset.ts` & `server/services/mediaStorageService.ts`:**
  - Expanded `MediaCategory` enum to cover all website & ERP imagery (`CATALOG_PRODUCT`, `HERO_BANNER`, `CATEGORY_BANNER`, `COLLECTION_COVER`, `PROMO_BANNER`, `EDITORIAL`, `BRAND_ASSET`, `ORDER_REFERENCE`, `DESIGN_STUDIO`, `ATTACHMENT`, `INVENTORY_REFERENCE`).
  - Added SEO & CMS fields: `altText`, `tags`, `usageRefs`.
- **`server/routes/mediaRoutes.ts`:**
  - `GET /api/media/:fileId`: Publicly serves all `PUBLIC_MEDIA_CATEGORIES` with `ETag`, `Cache-Control`, and `Content-Type`; private categories (`ORDER_REFERENCE`, `DESIGN_STUDIO`, `ATTACHMENT`, `INVENTORY_REFERENCE`) strictly enforce `requireAuth`, RBAC, and branch/customer ownership.
  - Added `GET /api/media/library` (authenticated staff listing with category & search filters) and `PATCH /api/media/:fileId` (edit `title`, `altText`, `tags`, `notes`).
- **`server/models/SiteContent.ts`:** Created MongoDB model (`site_contents` collection) for database-backed Hero, Announcements, Categories, Collections, Banners, Editorial, FAQs, Contact Info, and SEO Overrides (ready for Stage 04 ERP CMS & Media Library UI).

---

## 7. Build & Regression Test Results
- `npx tsc --noEmit`: **PASS (`exit code 0`)**
- `npx vitest run tests/stage03SeoAndHeaders.test.ts tests/stage02Security.test.ts tests/security.test.ts tests/api.test.ts tests/media.test.ts tests/seoAndRouting.test.ts`:
  - **6 / 6 test files passed, 45 / 45 tests passed (`3.29s`)**
- `npm run build`: **PASS (`✓ built in 6.90s`)**, `DIST_SITEMAP_EXISTS=False`, `index-BT4dpZ6p.js` = `454.16 kB` (`87.74 kB` gzip).

### Remaining Limitations (Pending Production Deployment & Stage 04)
- Live `https://girirajcitygarments.com/` still runs the pre-Stage 02/03 build until you approve pushing to `GC-garments/main` and deploying on Hostinger.
- Visual UI redesign, full ERP Media Library / CMS UI, and browser Lighthouse / Schema Rich Results live checks belong to Stage 04 after production deployment.
