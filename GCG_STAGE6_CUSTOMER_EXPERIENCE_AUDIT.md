# Giriraj City Garments — Stage 6 Phase 0 Customer Experience, SEO, AEO & GEO Audit

**Audit Mode:** Strictly Read-Only Phase 0 (zero code edits, zero DB writes, zero deployments).  
**Live Website Probed:** `https://girirajcitygarments.com/` (`2026-12-07`)  
**Repository Inspected:** `E:\Garments` (`src/public-site/*`, `server/services/seoService.ts`, `src/utils/seoConfig.ts`, `index.html`, `public/robots.txt`)

---

## 1. Customer Experience Strengths to Preserve

- Luxury boutique layout (`luxuryTheme.css`, `EB Garamond` / slate palette), zoomable PDP galleries, interactive 9-group Tamil/Indian garment search synonyms, clean CartDrawer & Guest Checkout draft flow, and AEO endpoints (`/llms.txt`, `Vary: Accept` Markdown negotiation, `/.well-known/mcp/server-card.json`, WebMCP storefront tools in local codebase).
- Dedicated ERP WhatsApp Inbox (`/erp/whatsapp-inbox`) & Customer Portal WhatsApp Consent controls already built safely in opt-out-safe mode.

---

## 2. Customer Experience & SEO/AEO/GEO Findings

### SEO-01 — All 6 Legal Policy Footer Links (`/policies/*`) & `/terms` Return `404` + `noindex`
- **Finding ID:** `SEO-01`
- **Page/module:** `server/services/seoService.ts` (`L334–364, L781–794`), `src/public-site/PublicFooter.tsx` (`L133–155`), `src/utils/seoConfig.ts` (`L382–400`)
- **Current behaviour:** Every `/policies/*` link in the footer (`/policies/privacy-policy`, `terms-and-conditions`, `shipping-policy`, `return-and-refund-policy`, `cancellation-policy`, `custom-tailoring-policy`) returns `404` on live production **and** matches the `404`/`noindex` SSR path locally in `seoService.ts`; meanwhile `/terms` in `sitemap.xml` fails React routing (`NOT_FOUND`).
- **Expected behaviour:** All 6 policy routes resolve with `200 OK`, indexable canonical SSR tags, and approved GCG legal copy; `/terms` cleanly redirects or aliases to `/policies/terms-and-conditions`.
- **Evidence:** Live HTTPS probe `2026-12-07` (`404` across all 6 `/policies/*` URLs); [GCG_STAGE6_SEO_AEO_GEO_GROWTH_PLAN.md](file:///e:/Garments/GCG_STAGE6_SEO_AEO_GEO_GROWTH_PLAN.md).
- **Business impact:** Fails Google Merchant Center policy requirements, lowers checkout confidence (customers cannot inspect return/tailoring rules before paying), and wastes crawl budget on `404` footer links.
- **Technical impact:** Divergence between client router `seoConfig.ts` and Express SSR route registry `seoService.ts`.
- **Priority:** `P0`
- **Recommended solution:** Add all 6 `/policies/*` slugs + `/design-studio` to `seoService.ts` indexable SSR table, redirect `/terms` cleanly, and supply owner-approved policy copy.
- **Dependencies:** Owner sign-off on bespoke non-returnability & return/refund terms.
- **Estimated complexity:** Low.

### SEO-02 — Conflicting Placeholder Local NAP (`+91-98400-00000`) & Missing Local Service Landing Pages
- **Finding ID:** `SEO-02`
- **Page/module:** `index.html` (`L38–48`), `src/public-site/PublicHeader.tsx` (`L191–196`), `src/public-site/InfoPages.tsx` (`L172–187`)
- **Current behaviour:** `LocalBusiness` JSON-LD embeds placeholder phone `+91-98400-00000` and generic label `"Giriraj City Garments Atelier"`, while `/contact` displays `"Update verified store address in settings"`. No dedicated Tamil Nadu city/bridal tailoring landing pages exist.
- **Expected behaviour:** Identical owner-verified studio address, landmark, WhatsApp/phone number, opening hours, and map coordinates appear across JSON-LD, Header, Footer, `/contact`, and Google Business Profile, supported by dedicated authentic regional tailoring pages.
- **Evidence:** Code audit in [GCG_STAGE6_SEO_AEO_GEO_GROWTH_PLAN.md](file:///e:/Garments/GCG_STAGE6_SEO_AEO_GEO_GROWTH_PLAN.md).
- **Business impact:** Conflicting NAP signals suppress Google Maps / local pack trust and confuse walk-in bridal customers trying to verify boutique location and timings.
- **Technical impact:** Static placeholder schema embedded in `index.html`.
- **Priority:** `P1`
- **Recommended solution:** Inject verified NAP from authoritative store config (`SiteContent`), add authentic Chennai/Erode/Coimbatore/Madurai custom blouse & bridal fitting service pages linked internally from homepage & tailoring landing pages.
- **Dependencies:** Owner-confirmed physical address, verified phone number, and opening hours.
- **Estimated complexity:** Medium.

### SEO-03 — Duplicate JSON-LD Entities, Disconnected `SEO_PAGE_METADATA` & Non-Descriptive Product URLs
- **Finding ID:** `SEO-03`
- **Page/module:** `index.html` (`L28–84`), `server/services/seoService.ts` (`L431, L675, L797–852`), `server/routes/seoGrowthRoutes.ts` (`L380, L402, L452`), `src/public-site/ProductDetailPage.tsx` (`L187`), `public/robots.txt`
- **Current behaviour:** Client mounts `#gcg-route-jsonld`/`#gcg-product-jsonld` on top of static `<head>` + SSR JSON-LD (duplicating `Product`/`FAQPage` blocks); Admin edits saved in `SeoIntelligencePanel` (`SEO_PAGE_METADATA`) are ignored by both SSR and client SEO (hardcoded `100%` completeness metric); `Product` schema omits `aggregateRating`/`review`, `hasMerchantReturnPolicy`, and `shippingDetails`; `/sitemap.xml` omits dynamic collections & `<image:image>`; product URLs use raw IDs (`/products/EC-001`); `public/robots.txt` blocks `/api/public/merchant-feed.*`.
- **Expected behaviour:** Single clean canonical JSON-LD block per route, live `SEO_PAGE_METADATA` hydration, rich Merchant product attributes, clean `/products/:slug` URLs with `301` redirects from `/products/:productId`, and aligned `robots.txt` + `sitemap.xml`.
- **Evidence:** Direct comparison in [GCG_STAGE6_SEO_AEO_GEO_GROWTH_PLAN.md](file:///e:/Garments/GCG_STAGE6_SEO_AEO_GEO_GROWTH_PLAN.md).
- **Business impact:** Reduces rich-snippet eligibility in Google Shopping/Search and renders admin SEO metadata tools ineffective.
- **Technical impact:** Duplicated schema IDs and schema drift in SSR vs client navigation.
- **Priority:** `P1`
- **Recommended solution:** Hydrate existing JSON-LD script tags cleanly in place instead of appending duplicates, wire `SEO_PAGE_METADATA`, enrich Product/Collection structured data, add `CatalogProduct.slug`, and align `robots.txt`.
- **Dependencies:** Additive Prisma migration (`CatalogProduct.slug`) for Phase 6.2.
- **Estimated complexity:** Medium.

### SEO-04 — Hero LCP Delayed Behind `cache: 'no-store'` Fetches & Pulse Skeleton + Missing Image Dimensions
- **Finding ID:** `SEO-04`
- **Page/module:** `src/public-site/HomePage.tsx` (`L150–198, L282–298, L405`), `index.html` (`L21`)
- **Current behaviour:** Homepage hero renders a blank pulse skeleton until uncached (`cache: 'no-store'`) `/api/public/homepage` & `/api/public/storefront-config` finish; lacks `fetchpriority="high"` and explicit `width`/`height` on category images; loads external Google Fonts (`EB Garamond` + Material Symbols) blocking first paint on slower mobile connections.
- **Expected behaviour:** Initial hero shell + preloaded image render immediately with explicit aspect dimensions (`CLS ~ 0`), fonts are self-hosted/preloaded as WOFF2, and homepage public config uses short `stale-while-revalidate` caching.
- **Evidence:** [GCG_STAGE6_SEO_AEO_GEO_GROWTH_PLAN.md](file:///e:/Garments/GCG_STAGE6_SEO_AEO_GEO_GROWTH_PLAN.md).
- **Business impact:** Slow above-the-fold render on Indian 4G mobile devices raises bounce rates and depresses Core Web Vitals (`LCP`/`CLS`).
- **Technical impact:** Waterfall latency before first contentful hero image.
- **Priority:** `P1`
- **Recommended solution:** Inline/preload default hero banner immediately on initial paint, add `width`/`height` + `fetchpriority="high"`, self-host WOFF2 font subsets, and cache non-personalized homepage payloads briefly with ETag.
- **Dependencies:** None.
- **Estimated complexity:** Medium.

### CX-01 — Custom Quote Dominance (`44/45` SKUs at `₹0`) Creates Dead-End PDPs Without Guided Quote Capture
- **Finding ID:** `CX-01`
- **Page/module:** `src/public-site/ProductDetailPage.tsx`, `src/public-site/ProductCard.tsx`, `src/public-site/ShopPage.tsx`
- **Current behaviour:** 97.8% of published garments show `₹0` / `Custom Quote`. PDP hides `Add to Bag`, while cards still expose add-to-bag (bug `ECOM-03`); meanwhile, there is no seamless `"Request Instant Custom Quote for This Design"` button pre-filling garment SKU + customer enquiry on `/tailoring` or WhatsApp Inbox.
- **Expected behaviour:** Clearly distinguish Ready-to-Buy SKUs (real INR price + variant + Add to Bag) from Made-to-Order Couture SKUs ("Starting from / Bespoke Quote" -> 1-click pre-filled Custom Tailoring / Verified Enquiry form).
- **Evidence:** DB audit (`44/45` published SKUs `MADE_TO_ORDER` at `₹0`) + `ShopPage.tsx` / `ProductDetailPage.tsx`.
- **Business impact:** High-intent shoppers inspecting bridal/festival pieces hit dead ends instead of converting into tracked leads or tailoring consultations.
- **Technical impact:** Missing direct handoff param (`?designSku=...`) between PDP and `/tailoring`.
- **Priority:** `P1`
- **Recommended solution:** Enforce `ECOM-03` guard + add `"Request Tailoring Quote"` CTA on zero-price couture items passing SKU context cleanly to `/tailoring`, backed by owner pricing updates for priced items.
- **Dependencies:** Owner classification of direct-buy vs bespoke-quote SKUs.
- **Estimated complexity:** Low.

### CX-02 — Non-Functional Footer Newsletter & Unconnected Lead Capture
- **Finding ID:** `CX-02`
- **Page/module:** `src/public-site/PublicFooter.tsx` (`L26–31`)
- **Current behaviour:** Submitting email in the footer newsletter toggles client React state without persisting any lead or consent record in MariaDB.
- **Expected behaviour:** Newsletter signup submits to a real backend endpoint recording double-opt-in/unsubscribe-capable marketing preferences (`WhatsappConsent` / lead list) cleanly.
- **Evidence:** [GCG_STAGE6_SEO_AEO_GEO_GROWTH_PLAN.md](file:///e:/Garments/GCG_STAGE6_SEO_AEO_GEO_GROWTH_PLAN.md).
- **Business impact:** Wastes homepage footer visitor intent and provides false confirmation to interested buyers.
- **Technical impact:** No persistence endpoint wired in footer.
- **Priority:** `P2`
- **Recommended solution:** Wire footer newsletter form to a persistent lead subscription endpoint with clear consent wording and one-click unsubscribe support.
- **Dependencies:** None.
- **Estimated complexity:** Low.

### CX-03 — Mobile Typography Consistency & Size Guide vs Variant Alignment
- **Finding ID:** `CX-03`
- **Page/module:** `src/public-site/ProductDetailPage.tsx`, `src/public-site/ShopPage.tsx`, `src/public-site/PublicHeader.tsx`
- **Current behaviour:** PDP shows a generic static `S/M/L/XL` size chart modal even though DB has only `1` `ProductVariant` row (`u728224207_City_garments`), creating expectation mismatch on blouse/kurti/anarkali fit; live search/collection filters remain limited to basic attributes until Stage 5 search deploys.
- **Expected behaviour:** Display garment-category-accurate measurement charts verified by master tailors alongside real selectable variant stock (`ProductVariant`), with mobile-friendly pill filters (category, occasion, fabric, availability, price range).
- **Evidence:** Live DB variant inspection (`1` row in `product_variants`) & `ProductDetailPage.tsx` size modal.
- **Business impact:** Reduces fit hesitation, cart drop-off, and post-delivery alteration disputes.
- **Technical impact:** Static modal UI detached from garment category metadata.
- **Priority:** `P2`
- **Recommended solution:** Load category-specific size tables + only render selectable variants matching verified `ProductVariant` records.
- **Dependencies:** Owner-approved measurement tables + variant stock data.
- **Estimated complexity:** Medium.
