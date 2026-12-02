# GIRIRAJ CITY GARMENTS — STAGE 01: TECHNICAL SEO AUDIT
**Mode:** Read-Only Discovery Audit  
**Live Domain Audited:** `https://girirajcitygarments.com/`

---

## 1. Live Metadata & Crawlability Comparison (Raw HTML Evidence)

| URL | HTTP Status | Raw `<title>` | Raw `<link rel="canonical">` | Raw `robots` | Raw `<h1>` in HTML Body |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/` | `200 OK` | `Giriraj City Garments \| Indian Ethnic Wear & Custom Tailoring` | `https://girirajcitygarments.com/` | `index, follow` | `Indian Fashion, Thoughtfully Crafted and Tailored to You.` |
| `/shop` | `200 OK` | `Shop Indian Ethnic & Fusion Wear \| Giriraj City Garments` | `https://girirajcitygarments.com/shop` | `index, follow` | **IDENTICAL HOMEPAGE H1 (Defect)** |
| `/faq` | `200 OK` | `Frequently Asked Questions \| Giriraj City Garments` | `https://girirajcitygarments.com/faq` | `index, follow` | **IDENTICAL HOMEPAGE H1 (Defect)** |
| `/?portal=admin` | `200 OK` | `Giriraj City Garments \| Indian Ethnic Wear & Custom Tailoring` | `https://girirajcitygarments.com/` | **`index, follow` (Defect)** | Homepage H1 |
| `/non-existent-stage01-test` | `404 Not Found` | `Page Not Found (404) \| Giriraj City Garments` | `https://girirajcitygarments.com/404` | `noindex, nofollow` | Homepage H1 fallback |

### Confirmed Crawlability Defect (P1)
- While `<title>`, `<meta name="description">`, and `<link rel="canonical">` are uniquely injected server-side by `serveSpaWithSeo`, the `<div id="root">` fallback HTML body in `dist/index.html` is **identical homepage content on every route** until React hydrates in the browser. Crawlers or AI answer engines that do not execute client JS receive duplicate body copy and identical `<h1>` across `/shop`, `/collections/*`, `/products/*`, `/custom-tailoring`, `/design-studio`, and `/faq`.

---

## 2. Live Sitemap Audit (`https://girirajcitygarments.com/sitemap.xml`)
- **HTTP Status:** `200 OK` (`Content-Type: application/xml`, `Last-Modified: Wed, 02 Dec 2026 07:56:54 GMT`).
- **Confirmed Defect (P1 — Static File Shadowing Dynamic Express Sitemap):**
  - Live response contains ONLY the 6 stale static URLs from `public/sitemap.xml` (including legacy `<loc>https://girirajcitygarments.com/tailoring</loc>` which `301`-redirects!).
  - Missing: `/custom-tailoring`, `/design-studio`, `/collections`, all 8 `/collections/:slug` pages, `/faq`, and all 45+ live published `/products/:slug` pages, plus `<lastmod>` dates!
  - **Root Cause:** Vite copies `public/sitemap.xml` into `dist/sitemap.xml`, and Hostinger's LiteSpeed/`hcdn` serves static files in `dist/` before Express's dynamic `app.get('/sitemap.xml')` route executes.

---

## 3. Live Robots.txt Audit (`https://girirajcitygarments.com/robots.txt`)
- **HTTP Status:** `200 OK` (`Content-Type: text/plain`, `Content-Length: 257`).
- **Observed Rules:**
  - `Allow: /`, `Allow: /assets/`, `Allow: /api/media/` (CSS/JS/public media not blocked).
  - `Disallow: /admin`, `/erp/`, `/staff/`, `/api/`, `/cart`, `/checkout`, `/account`, `/track-order`.
  - `Sitemap: https://girirajcitygarments.com/sitemap.xml`.
- **Status:** Structurally valid; note that static `public/robots.txt` is currently served by LiteSpeed before Express's `/robots.txt` handler (both currently match).

---

## 4. Structured Data (JSON-LD) Audit
| Schema Type | Current Implementation | Status / Gap |
| :--- | :--- | :--- |
| `Organization` & `WebSite` | Present in `index.html` | Present; missing verified `logo`, `sameAs` social profiles, and `SearchAction` |
| `Product` & `Offer` | Injected server-side by `seoService.ts` on `/products/:slug` | Present for published MongoDB products; needs live Rich Results Test validation |
| `BreadcrumbList` | Client-side only (`seoConfig.ts`) | Missing from server-side raw HTML |
| `FAQPage` | Client-side only (`PublicWebsite.tsx`) | Missing from server-side raw HTML on `/faq` |
| `LocalBusiness` / `ClothingStore` | Removed placeholder from `index.html` | **Deferred:** Awaiting verified physical shop address, phone, opening hours, and geo coordinates from business owner (never fabricated) |

---

## 5. Domain & Duplicate Deployment Audit
- **Preferred Domain:** `https://girirajcitygarments.com/` (`www` correctly `301`-redirects to apex).
- **Duplicate Deployment Defect (P1):** `https://garments-u131.onrender.com/` is still live (`200 OK`) and connected to the same MongoDB Atlas database. Needs retirement or `301` redirect to `https://girirajcitygarments.com/`.
- **Missing `og:image` / `twitter:image` (P2):** Public pages do not declare a verified social sharing image URL.
