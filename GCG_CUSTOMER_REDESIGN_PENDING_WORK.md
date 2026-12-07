# GIRIRAJ CITY GARMENTS — CUSTOMER REDESIGN PENDING WORK REGISTER (FINAL)

**Date:** 2026-12-07  
**Branch:** `feat/wati-whatsapp-automation`  
**Preserved Stage 5 Tag:** `v5.0.0-rc1-20261206`

---

## Status Legend
- `COMPLETED` — implemented and verified.
- `VERIFIED` — existing functionality confirmed.
- `DEFERRED` — optional or requires an unavailable paid service.
- `OWNER ACTION REQUIRED` — requires user-provided access, source material, or approval.
- `BLOCKED` — cannot be safely completed in the current environment.

---

## Register

| # | Item | Status | Evidence & Notes |
|---|---|---|---|
| 1 | **Customer Storefront Modern Luxury Redesign (Phases 0–10)** | `COMPLETED` | Implemented in `index.html`, `src/public-site/**`, committed at `e90c132`; verified across 48 Playwright viewport×route checks (`0` overflow, `0` broken images). |
| 1B | **Editorial Couture Three-Level Header Redesign** | `COMPLETED` | Implemented in `src/public-site/PublicHeader.tsx`, `src/public-site/header/**`, and `src/public-site/PublicWebsite.tsx`; verified across 6 viewports (`logoCenterOffsetPx <= 2.8px`, `0` overflow) and 12 Playwright user journeys (`GCG_HEADER_REDESIGN_REPORT.md`). |
| 2 | **Public Session Probe `401` Console Noise (`/api/auth/me`)** | `COMPLETED` | Fixed in `src/App.tsx` (gated `api.getMe()` behind `isAdminMode && !isCommercePathname(currentPathname)`) and `server/routes/erpRoutes.ts` (`Cache-Control: no-store`). Verified with `tests/phase10PublicSessionProbe.test.ts` (`9/9` passed) and Playwright (`0` `/api/auth/me` calls on public routes). |
| 3 | **Legacy CMS Media `404` (`MED-1796590064139-03748677`)** | `VERIFIED` | Audited in `GCG_PHASE10_MEDIA_AUDIT.md`. Not referenced in `/api/public/homepage`, `/api/public/storefront-config`, `/api/catalog`, `/api/public/categories`, `/api/public/collections`, or live Playwright DOM (`non200: []`, `0` broken images). |
| 4 | **Mobile Drawer Search Input Padding (`!pl-10`)** | `COMPLETED` | Fixed in `src/public-site/PublicHeader.tsx:522` after inspecting `390×844` mobile drawer screenshot; verified via `tsc` + `npm run build`. |
| 5 | **Mobbin MCP Design Research** | `DEFERRED` | Re-verified on 2026-12-07 (`mobbin_mobbin` `list_collections` returned *"Mobbin MCP requires a paid plan"*). Google Stitch (`13977689577202610486`) remains authoritative. |
| 6 | **Figma Storefront File Sync** | `OWNER ACTION REQUIRED` | `figma_figma` authenticated (`bhuvi`), but no GCG storefront Figma file URL was supplied. Documented in `GCG_CUSTOMER_FIGMA_SYNC_REPORT.md`. |
| 7 | **GitHub Push & Hostinger Production Deployment** | `OWNER ACTION REQUIRED` | User explicitly controls GitHub push and Hostinger deployment. Checklist ready in `GCG_PHASE10_HOSTINGER_DEPLOYMENT_CHECKLIST.md`. |
| 8 | **Razorpay Live Keys on Hostinger** | `OWNER ACTION REQUIRED` | `.env` check confirmed `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are unset locally (COD & Checkout Draft modes active). Configure live keys in Hostinger environment if online card/UPI capture is desired at launch. |
