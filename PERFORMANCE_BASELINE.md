# GCG Website — Performance Baseline Report

**Website:** https://girirajcitygarments.com/  
**Baseline Audit Environment:** Production build (`dist/`) served by Express on `http://localhost:5000/`  
**Git Checkpoint (Pre-Optimization):** `f05bf17`  
**Audit Tool:** Google Lighthouse `13.9.1` (Headless Chrome, Mobile & Desktop presets)  
**Date:** 2026-12-25

---

## 1. Application Architecture Summary

- **Frontend:** React 18 + TypeScript + Vite 6 + Tailwind CSS (`src/public-site/*` for storefront, `src/modules/*` & `src/pages/*` for ERP/Admin).
- **Backend:** Express 5 (`server/index.ts`) + Prisma 7 (`@prisma/adapter-mariadb`) + MariaDB.
- **Media Storage:** Local/Backblaze B2 hybrid served through `/api/media/:fileId` (`server/routes/mediaRoutes.ts`).
- **Third-Party Integrations:** Google Fonts (`Cormorant Garamond`, `Manrope`, `Material Symbols`), Razorpay Checkout (`checkout.razorpay.com`), WhatsApp Cloud/WATI APIs.

---

## 2. Baseline Lighthouse Scores (Before Any Performance Optimization)

| Page | Device | Performance | FCP | LCP | TBT | CLS | Speed Index | TTFB | Total Size |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Homepage (`/`)** | Mobile | **57** | 2.4 s | 16.2 s | 330 ms | 0.083 | 6.5 s | 170 ms | 4,363 KiB |
| **Homepage (`/`)** | Desktop | **88** | 0.5 s | 2.2 s | 40 ms | 0.012 | 1.4 s | 160 ms | 4,732 KiB |
| **Shop (`/shop`)** | Mobile | **70** | 2.1 s | 10.9 s | 120 ms | 0.000 | 4.1 s | 160 ms | 4,270 KiB |
| **Shop (`/shop`)** | Desktop | **64** | 1.1 s | 3.2 s | 0 ms | 0.258 | 1.9 s | 170 ms | 7,447 KiB |
| **Cart (`/cart`)** | Mobile | **72** | 2.1 s | 10.3 s | 10 ms | 0.007 | 3.4 s | 0 ms | 2,310 KiB |
| **Cart (`/cart`)** | Desktop | **91** | 0.5 s | 2.0 s | 0 ms | 0.000 | 0.7 s | 0 ms | 2,310 KiB |
| **Account (`/account`)** | Mobile | **72** | 2.1 s | 11.4 s | 30 ms | 0.000 | 3.1 s | 0 ms | 2,405 KiB |
| **Account (`/account`)** | Desktop | **91** | 0.5 s | 1.9 s | 0 ms | 0.000 | 0.7 s | 0 ms | 2,405 KiB |
| **Track Order (`/track-order`)** | Mobile | **73** | 2.1 s | 10.2 s | 30 ms | 0.000 | 2.9 s | 0 ms | 2,284 KiB |
| **Track Order (`/track-order`)** | Desktop | **92** | 0.5 s | 1.8 s | 0 ms | 0.000 | 0.5 s | 0 ms | 2,285 KiB |

*(Note: CrUX field INP data is not available on localhost; lab TBT is recorded as the primary responsiveness proxy.)*

---

## 3. Primary Bottlenecks Identified in Baseline

1. **No HTTP Compression in Express:** `vendor-react.js` (`281 KiB`), `PublicWebsite.js` (`253 KiB`), `index.js` (`242 KiB`), and `index.css` (`167 KiB`) were transferred uncompressed.
2. **No Immutable Browser Caching on `/assets/*`:** `express.static` served Vite's content-hashed bundles with `maxAge: 0`.
3. **Render-Blocking Google Fonts & Unconditional Razorpay Script:** Google Fonts blocked initial render by `819 ms`; Razorpay's `165 KiB` bundle loaded on every non-checkout page.
4. **Full-Resolution Product Images (`/api/media/MED-*`):** Product cards fetched `100–160 KiB` full-resolution originals (`1,547 KiB` savings flagged on Home Mobile; `7,447 KiB` total page weight on Shop Desktop).
5. **Eager ERP Code & Static `ShopPage` in Public Bundle:** `App.tsx` eagerly imported ERP navigation/context into `index.js`, and `PublicWebsite.tsx` statically imported `ShopPage.tsx`.
6. **Hero Render Gate & Shop Loading CLS:** `HomePage.tsx` hid the Hero behind `loadingConfig` until API calls completed, delaying LCP; `ShopPage.tsx` collapsed to a 1-line loading div before rendering 45 cards (`CLS: 0.258`).
