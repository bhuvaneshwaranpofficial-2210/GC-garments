# GIRIRAJ CITY GARMENTS — STAGE 01 COMBINED DISCOVERY REPORT
**Mode:** Read-Only Discovery Audit (Zero source code, DB, DNS, or hosting changes made)  
**Date:** December 2, 2026  
**Official Website:** `https://girirajcitygarments.com/`  
**Legacy Reference:** `https://garments-u131.onrender.com/`  
**Repository:** `e:\Garments` (`bhuvaneshwaranpofficial-2210/GC-garments`, `main` at `75e78b7`)

---

## 1. Live Deployment & Infrastructure Verification
- **Production Domain:** `https://girirajcitygarments.com/` is **LIVE (`HTTP/1.1 200 OK`)** on **Hostinger** (`platform: hostinger`, `panel: hpanel`, `Server: hcdn`), running Express (`75e78b7`).
- **DNS & Canonical Domain:** Apex `girirajcitygarments.com` resolves via Hostinger DNS (`pixel.dns-parking.com` / `dns.hostinger.com`). `https://www.girirajcitygarments.com/` returns **`301 Moved Permanently`** → `https://girirajcitygarments.com/`.
- **Database Status:** Live `/api/health` confirms MongoDB Atlas connected (`giriraj_garments`, `readyState: 1`).
- **Legacy Render Deployment (P1 Defect):** `https://garments-u131.onrender.com/api/health` is **still live (`200 OK`)** on Render/Cloudflare connected to the **same production MongoDB Atlas database** — creating duplicate-site/SEO indexation risk.

---

## 2. Complete Route Inventory & Navigation / Reload Audit
### Public Routes (Custom History API in `src/utils/seoConfig.ts` & `PublicWebsite.tsx`)
- **Indexable (`200 OK`, `index, follow`):** `/`, `/shop`, `/collections`, `/collections/:collectionSlug` (8 garment categories), `/products/:productSlug`, `/custom-tailoring`, `/design-studio`, `/about`, `/contact`, `/bulk-enquiry`, `/faq`.
- **Non-Indexable (`200 OK`, `noindex, nofollow`):** `/cart`, `/checkout`, `/track-order`, `/account`, `/account/orders`, `/account/orders/:orderId`.
- **301 Permanent Redirects (Live Verified):** `/tailoring` → `/custom-tailoring`, `/track` → `/track-order`, `/product/:id` → `/products/:id`, `www` → apex.
- **404 Handling (Live Verified):** Unknown paths (`/non-existent-stage01-test`) return real **`HTTP/1.1 404 Not Found`** + `X-Robots-Tag: noindex, nofollow`.
- **ERP Routes (`noindex, nofollow`):** `/staff/login` (legacy `/admin`), `/erp/dashboard`, `/erp/front-desk`, `/erp/customers`, `/erp/orders`, `/erp/online-orders`, `/erp/products`, `/erp/inventory`, `/erp/cutting`, `/erp/stitching`, `/erp/tailors`, `/erp/qc`, `/erp/dispatch`, `/erp/accounts`, `/erp/reports`, `/erp/branches`, `/erp/activity-logs`, `/erp/settings`.
- **Browser Visual / Interactive Reload Tests (`1440px`, `1280px`, `768px`, `390px`):** `NOT EXECUTED` (automated browser run not executed in Stage 01).

---

## 3. Technical SEO, GEO, AEO & Crawlability Audit
- **Static Sitemap Shadowing (P1 Defect):** Live `https://girirajcitygarments.com/sitemap.xml` serves the stale 6-URL static `public/sitemap.xml` (including legacy `/tailoring`) because Vite copies it to `dist/sitemap.xml` and Hostinger LiteSpeed serves it before Express's dynamic `GET /sitemap.xml` runs.
- **Identical Raw HTML Body / `<h1>` Across Routes (P1 Defect):** `serveSpaWithSeo` injects unique `<title>`, `<meta name="description">`, and `<link rel="canonical">` per route, but `<div id="root">` still contains the identical homepage `<h1>` and body HTML across `/shop`, `/faq`, `/collections/*`, and `/products/*` before React hydrates.
- **Legacy `/?portal=admin` (P1 Defect):** Returns `200 OK` + `index, follow` server-side while opening ERP client-side.
- **Robots.txt:** `200 OK`, allows `/`, `/assets/`, `/api/media/`, disallows `/admin`, `/erp/`, `/staff/`, `/api/`, `/cart`, `/checkout`, `/account`, `/track-order`, and declares `Sitemap: https://girirajcitygarments.com/sitemap.xml`.
- **Structured Data:** `Organization` & `WebSite` in `index.html`; live `Product` + `Offer` server-side on `/products/:slug`; `BreadcrumbList` & `FAQPage` currently client-side only; `LocalBusiness` deferred pending verified shop NAP/hours.

---

## 4. Database, Image Storage, Security & UI/UX Findings
- **MongoDB Atlas Binary Storage:** Order Reference Images (`/api/media/order-reference`) and 66 migrated storefront images are stored as binaries in MongoDB Atlas (`media_assets` BSON + `media_gridfs` GridFS). **Gap (P1):** `POST /api/catalog/upload` (`server/routes/erpRoutes.ts:1441`) still writes to local `public/uploads/catalog` via `multer.diskStorage`.
- **Security (P0):**
  - `TEMPORARY_BYPASS_AUTH = true` (`server/middleware/auth.ts:129`) and `TEMPORARY_BYPASS_STAFF_LOGIN = true` (`src/App.tsx:314`) are active in production.
  - `PUT /api/tailors/:id` and `DELETE /api/tailors/:id` (`server/index.ts:702,720`) lack auth middleware.
  - `src/data/initialCustomers.json` (`1.76 MB`, 2,599 internal customer records) is bundled into the public client JS chunk (`dist/assets/index-DfrEWVIE.js`: `1,759.25 kB`).
  - `/api/health` publicly exposes MongoDB username & shard host; `X-Powered-By: Express` is exposed and standard security headers (`X-Frame-Options`, `Referrer-Policy`, `X-Content-Type-Options`) are missing on HTML.
- **UI/UX & Workflows (P2):**
  - Placeholder contact details on `ContactPage` (`InfoPages.tsx:169-185`).
  - Footer policy links (`Privacy Policy`, `Terms & Conditions`, `Refund Policy`) all point to `/about`.
  - Mixed card/button radii (`rounded-3xl` / `rounded-full` in `InfoPages.tsx` vs sharp editorial styling elsewhere); missing visible breadcrumb nav; Shop `?q=`/`?sort=` and `/erp/cutting/:orderId` not synced to URL.
  - Core Web Vitals (LCP/INP/CLS): `NOT EXECUTED` (no live Lighthouse measurement yet).

---

## 5. Prioritised Action Plan (Awaiting Approval for Stage 02)

| Priority | IDs | Scope |
| :--- | :--- | :--- |
| **Stage 02 — P0 Security & Data Integrity** | `F-01`, `F-02`, `F-03`, `F-07`, `F-08` | Remove `initialCustomers.json` from public client JS bundle (-1.5+ MB & PII fix), re-enable strict staff auth + `returnTo` path restoration, protect `/api/tailors`, sanitize `/api/health`, migrate `/api/catalog/upload` to MongoDB binary storage. |
| **Stage 03 — P1 Technical SEO & Crawlability** | `F-04`, `F-05`, `F-06`, `F-09`, `F-10` | Remove static `public/sitemap.xml` so dynamic Express `/sitemap.xml` serves live, inject route-specific semantic `<main>` HTML & server-side `BreadcrumbList`/`FAQPage` JSON-LD, redirect `/?portal=admin` → `/staff/login`, add security headers, retire/redirect Render. |
| **Stage 04 — P2 UI/UX, Local SEO & Live QA** | `F-11`, `F-12` | Unify luxury styling, add visible breadcrumbs & dedicated policy pages, sync Shop/Cutting URL state, add verified business NAP for `LocalBusiness` JSON-LD, and run full 4-viewport (`1440/1280/768/390px`) + Lighthouse verification. |
