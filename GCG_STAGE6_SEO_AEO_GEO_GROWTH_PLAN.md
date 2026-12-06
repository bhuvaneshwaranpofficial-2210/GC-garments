# GIRIRAJ CITY GARMENTS — STAGE 6 SEO, AEO, GEO & ORGANIC GROWTH PLAN

> **Evidence Guardrail:** Grounded strictly in verified repository routes, `seoService.ts`, `seoConfig.ts`, `index.html`, `public/robots.txt`, and live HTTP baseline responses (`task-21217`). Zero invented search volumes or guaranteed ranking claims.

---

## 1. Current SEO / AEO / GEO Baseline Assessment

### Strong Existing Foundations (Preserve & Build Upon)
- **Server-Side Dynamic Hydration (`seoService.ts:965-1035`):** Express injects route-specific `<title>`, meta description, `<link rel="canonical">`, OpenGraph, `robots`, JSON-LD, and semantic SSR HTML inside `<div id="root">`, while sending `X-Robots-Tag: noindex, nofollow` on `/erp`, `/staff`, `/admin`, `/cart`, `/checkout`, `/account`, `/track-order`.
- **AEO & Agentic Discovery Ready:** Serves `/llms.txt`, `Vary: Accept` Markdown negotiation (`text/markdown`), `/.well-known/mcp/server-card.json`, and WebMCP browser tools (`navigator.modelContext.registerTool` in `PublicWebsite.tsx` & `PublicHeader.tsx`).
- **Dynamic Sitemap & Merchant Feeds:** `/sitemap.xml` dynamically emits published products and collections; `/api/public/merchant-feed.json` & `.xml` publish priced items in INR; `/api/public/search` uses 9 Tamil/Indian garment synonym groups (`kurti`/`kurthi`, `gagra`/`ghagra`/`lehenga`, etc.).

### Verified Technical & Content Gaps Holding Back Growth

| Severity | Finding & Verified Source | Growth / Indexing Impact |
|---|---|---|
| **P0** | **`/policies/*` Returns HTTP `404` + `noindex` SSR** (`seoService.ts:334-364, 781-794` vs `PublicFooter.tsx:133-155` & `seoConfig.ts:382-400`) | All 6 policy footer links (`/policies/privacy-policy`, `terms-and-conditions`, `shipping-policy`, `return-and-refund-policy`, `cancellation-policy`, `custom-tailoring-policy`) receive HTTP `404` and `noindex` from Express; meanwhile `/terms` in `/sitemap.xml` fails React routing (`NOT_FOUND`). Hurts Google Merchant Center policy compliance & trust! |
| **P1** | **`SeoIntelligencePanel` Metadata Edits Disconnected** (`seoGrowthRoutes.ts:452` vs `seoService.ts` & `seoConfig.ts`) | Saving page titles/descriptions in Admin writes `SEO_PAGE_METADATA` in `SiteContent`, but neither SSR nor client SEO reads it; metrics hardcode `100%` completeness (`seoGrowthRoutes.ts:380,402`). |
| **P1** | **Conflicting Placeholder Local NAP Data** (`index.html:38-48` & `PublicHeader.tsx:191-196` vs `InfoPages.tsx:172-187`) | `LocalBusiness` JSON-LD emits placeholder phone `+91-98400-00000` and `"Giriraj City Garments Atelier"`, while `/contact` prints `"Update verified store address in settings"`. Risks local map pack suppression and trust drop. |
| **P1** | **Duplicate `Product`/`FAQPage` JSON-LD & Missing Rich Attributes** (`index.html:28-84`, `seoService.ts:431,675`, `ProductDetailPage.tsx:187`) | Client script appends `#gcg-route-jsonld` / `#gcg-product-jsonld` alongside static `<head>` + SSR `<script>` blocks, emitting duplicate schema entities. `Product` schema lacks `aggregateRating`, `review`, `shippingDetails`, and `hasMerchantReturnPolicy`; Collections lack `CollectionPage`/`ItemList` schema. |
| **P1** | **Hero LCP Blocked Behind `cache: 'no-store'` API Calls & Pulse Skeleton** (`HomePage.tsx:150-198, 282-298`, `index.html:21`) | Mobile/desktop hero renders a blank pulse skeleton until `/api/public/homepage` & `/api/public/storefront-config` finish (`no-store`), missing `fetchpriority="high"`; external Google Fonts (`EB Garamond` + Material Symbols) slow FCP/LCP on 4G mobile; category images lack `width`/`height` attributes (`HomePage.tsx:405`). |
| **P2** | **Sitemap & URL Structure Gaps** (`seoService.ts:797-852`, `prisma/schema.prisma`) | `/sitemap.xml` omits `/design-studio`, dynamic CMS `Collection` slugs, `/policies/*`, and `<image:image>` tags; product URLs use raw IDs (`/products/EC-001`) instead of keyword-rich slugs (`CatalogProduct.slug` missing); `public/robots.txt` drifts from `seoService.ts` (`llms.txt`/`.well-known` omitted; `/api/` blocks `/api/public/merchant-feed.*`). |
| **P2** | **No Dedicated Local Service Pages, Care Guides or Working Newsletter** (`scripts/seo/generateSeoLibrary.ts`, `PublicFooter.tsx:26-31`) | Existing keyword bank (`1,000` synthetic combos) has zero validated search volumes and points only to 4 broad URLs. No Tamil Nadu city/stitching landing pages (Chennai/Erode/Coimbatore/Madurai custom blouse & bridal fitting) or fabric/sizing guides exist; footer newsletter has no backend API. |

---

## 2. Prioritised Organic Growth Roadmap (SEO, AEO & GEO)

### Track A — Technical Indexing & Merchant Readiness (Immediate)
1. **Unify Route Registry (`seoService.ts` <-> `seoConfig.ts`):** Add all 6 `/policies/*` routes cleanly as `200 OK` indexable SSR routes + `/design-studio` + redirect `/terms` -> `/policies/terms-and-conditions`. Include dynamic `prisma.collection` slugs & `<image:image>` entries in `/sitemap.xml`, and sync `public/robots.txt` with `Allow: /api/public/merchant-feed.*`, `/llms.txt`, and `/.well-known/`.
2. **Replace SSR vs Client Duplicate JSON-LD:** Move static `<head>` schema out of `index.html` into route-scoped SSR injection, or replace/hydrate the `#gcg-route-jsonld` / `#gcg-product-jsonld` tag cleanly on navigation; enrich `Product` JSON-LD with `aggregateRating`/`review` (when reviews exist), `hasMerchantReturnPolicy`, and `shippingDetails`.
3. **Wire `SEO_PAGE_METADATA`:** Read `SiteContent` `SEO_PAGE_METADATA` in `resolveServerRouteSeo()` and `applyClientSeo()` with fallback to hardcoded defaults, and compute true meta/schema audit percentages dynamically.
4. **Add Friendly Product & Collection Slugs:** Add `slug` column (`@unique`, indexed) to `CatalogProduct` with 301 redirects from `/products/:productId` -> `/products/:slug` to preserve bookmarks.

### Track B — Verified Local GEO & Core Web Vitals
1. **Owner-Verified NAP Consistency:** Once owner supplies official shop address, landmark, verified phone/WhatsApp number, opening hours, and Google Maps link, synchronize them identically across `LocalBusiness` JSON-LD (`index.html`/`seoService.ts`), `PublicHeader`, `PublicFooter`, `InfoPages.tsx`, and Google Business Profile.
2. **Core Web Vitals Hero LCP Fix:** Embed default preloaded hero image immediately in initial HTML/SSR fallback (with `fetchpriority="high"` and explicit dimensions `width`/`height`) so hero paints instantly before CMS overrides arrive; self-host `EB Garamond` WOFF2 subsets and convert category tiles to explicit aspect/dimensions.

### Track C — High-Intent Garment Content & AEO/GEO Authority
Create structured, genuinely helpful content centered on **actual Giriraj City Garments categories and Tamil Nadu tailoring services**:
1. **8 Enriched Category Pillar Pages** (`Gagra Top`, `Skirt Top`, `Jean Top`, `Kurthi`, `Short Top`, `Long Top`, `Anarkali / Frock`, `Saree`): Complete with owner-verified category banner imagery, fabric/craftsmanship guidance, fit notes, and `CollectionPage` + `FAQPage` schema.
2. **Local Tailoring & Service Landing Pages** (anchored strictly on confirmed serviceable regions: Chennai — Parrys & T. Nagar, Coimbatore, Madurai, Erode, Salem, and doorstep/atelier studio fitting): Detail bridal blouse work (Aari, Maggam, Zardosi, Princess Cut), custom Kurthi/Anarkali fitting, 13-point measurement methodology, and transparent turnaround workflows.
3. **Working Newsletter & Styling Enquiry Capture:** Connect `PublicFooter.tsx` newsletter form (`Subscribe`) to a validated public lead endpoint (`enquiries` / subscriber list with double opt-in or unsubscribe link) rather than a no-op React state toggle.
4. **Search Console Feedback Loop:** Use `/api/public/search` zero-result telemetry in `SeoIntelligencePanel` + Google Search Console query data post-launch to refine synonyms and collection copy iteratively (no synthetic metrics or ranking promises).
