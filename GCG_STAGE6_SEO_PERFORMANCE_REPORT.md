# GIRIRAJ CITY GARMENTS — STAGE 6 SEO, AEO & PERFORMANCE REPORT

**Repository:** `E:\Garments`  
**Primary SSR & SEO Service:** `server/services/seoService.ts`  
**Robots Directive File:** `public/robots.txt`  

---

## 1. Policy Routes, Redirects & Canonical SSR Rendering

- Added server-side `200 OK` route metadata, canonical tags, semantic SSR HTML content, and BreadcrumbList JSON-LD for all 6 policy pages (explicitly labeled `[DRAFT PENDING OWNER APPROVAL]` pending final owner legal sign-off):
  - `/policies/privacy-policy`
  - `/policies/terms-and-conditions`
  - `/policies/shipping-policy`
  - `/policies/return-and-refund-policy`
  - `/policies/cancellation-policy`
  - `/policies/custom-tailoring-policy`
- Added `/design-studio` SSR route metadata (`200 OK`).
- Configured permanent HTTP `301` redirect from `/terms` to `/policies/terms-and-conditions` via `getPermanentRedirectTarget()`.
- Updated `resolveServerRouteSeo()` to merge overrides saved in `SiteContent` key `SEO_PAGE_METADATA` when published.

---

## 2. Dynamic Sitemap, Product Slugs & Rich Schema

- **Product Slugs (`prisma/schema.prisma`, `CatalogProduct.slug`):**
  - Added unique indexed `slug VARCHAR(180)` column to `products`.
  - `/sitemap.xml` dynamically emits canonical `/products/<slug>` entries (falling back safely to `/products/<productId>` when `slug` is null), alongside all published collections (`/collections/<slug>`) and all 6 `/policies/*` routes.
- **Product JSON-LD:**
  - Enriched `Product` structured data with `hasMerchantReturnPolicy` (`MerchantReturnPolicy`) referencing the return policy URL cleanly without fabricating unverified star ratings or review counts.

---

## 3. Agent Readiness & Crawler Alignment (`public/robots.txt`)

Verified `public/robots.txt` directives:
- Preserves `Content-Signal: search=yes, ai-train=no`.
- Explicitly allows `/api/media/`, `/api/public/merchant-feed.json`, `/api/public/merchant-feed.xml`, `/llms.txt`, and `/.well-known/`.
- Keeps private/operational paths disallowed (`/admin`, `/erp/`, `/commerce/`, `/staff/`, `/api/`, `/cart`, `/checkout`, `/account`, `/track-order`).
- Declares `Sitemap: https://girirajcitygarments.com/sitemap.xml`.

---

## 4. Hero LCP & Storefront Bundle Optimization

- **`src/public-site/HomePage.tsx`:** Removed artificial loading/pulse-skeleton delay on the hero LCP image container and added `fetchPriority="high"` plus explicit `width`/`height` layout dimensions to prevent CLS and delayed LCP paint.
- **`src/public-site/PublicWebsite.tsx` & `PublicAssistantWidget.tsx`:** Lazy-loaded `PublicAssistantWidget` (`dist/assets/PublicAssistantWidget-*.js`, `6.97 kB` / `1.90 kB` gzip) so the assistant widget never blocks homepage FCP/LCP.
- **Production Vite Build Output:** `vite build` completed in `9.08s` (`2282 modules transformed`).
