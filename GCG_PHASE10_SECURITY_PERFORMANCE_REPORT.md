# GIRIRAJ CITY GARMENTS — PHASE 10 SECURITY & PERFORMANCE REPORT

**Date:** 2026-12-07  
**Scope:** `src/public-site/**`, `src/App.tsx`, `server/routes/erpRoutes.ts` (`GET /api/auth/me`)

---

## 1. Security Review

- **Hardcoded Secrets / Env Exposure:** Static scan across `src/public-site/**` found **0** exposed secrets, API keys, `sk_live`, `rzp_live`, or `eval(` calls.
- **HTML Rendering:** No raw user input is passed to `dangerouslySetInnerHTML`. The single `dangerouslySetInnerHTML` in `LongDressIllustration.tsx:90` renders a static internal measurement SVG (`buildNeckHeightGuideSVG()`).
- **Insecure URLs:** No `http://` external image URLs exist in `src/public-site/**`.
- **Session & Auth Isolation:**
  - `src/App.tsx` now invokes `api.getMe()` (`GET /api/auth/me`) **only** when `isAdminMode && !isCommercePathname(currentPathname)`.
  - `GET /api/auth/me` remains protected by `requireAuth` (`401` when unauthenticated) and sets `Cache-Control: no-store`.
  - Protected customer endpoints (e.g. `GET /api/customer/me/orders`) remain `401` without a valid customer session.

---

## 2. Performance Review

- **Typography Loading:** `index.html` loads `EB Garamond` and `DM Sans` with `display=swap`.
- **Image Handling:** Hero image uses `width={1480} height={520}` and `decoding="async"`; category/product grids use `loading="lazy"` with explicit aspect-ratio containers (`aspect-[4/5]`, `aspect-[3/4]`) to prevent layout shift (CLS).
- **Build & Bundle:** Production `vite build` succeeds cleanly with lazy-loaded route chunks (`PublicWebsite`, `ShopPage`, `ProductDetailPage`, `CheckoutPage`, `TailoringPage`, `CustomerAccountPage`).
- **Event Listeners & Motion:** `luxuryTheme.css` includes `@media (prefers-reduced-motion: reduce)` disabling transitions/animations for accessibility.
