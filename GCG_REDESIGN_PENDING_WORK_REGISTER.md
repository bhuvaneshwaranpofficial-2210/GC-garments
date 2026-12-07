# GIRIRAJ CITY GARMENTS — REDESIGN PENDING WORK REGISTER

**Date:** 2026-12-07 | **Branch:** `feat/wati-whatsapp-automation` | **Preserved Tag:** `v5.0.0-rc1-20261206`

| # | Item | Status | Evidence & Notes |
|---|---|---|---|
| 1 | **Cacao × Ember × Saffron Morphism Design System (`tokens.css`, `erp-theme.css`, `index.css`, `luxuryTheme.css`)** | `COMPLETED` | Implemented & built cleanly (`tsc` + `npm run build` exit `0`). |
| 2 | **Public Website, Ecommerce, Customer Portal & ERP UI Migration** | `COMPLETED` | Migrated `122 / 125` active TSX/TS UI files; print layouts (`*Print.tsx`/`*Print.ts`) untouched. |
| 3 | **6-Viewport Playwright Browser QA (15 Routes × 6 Viewports)** | `COMPLETED` | `90/90` checks passed (`0` overflow, `0` broken images, `Cormorant Garamond` + `Manrope` verified). |
| 4 | **Authenticated Role-Based ERP Live Walkthrough (Super Admin / Cutting / Stitching / QC / Dispatch / Accounts)** | `DEFERRED` | `/staff/login` and `/commerce/login` UI verified in Playwright; authenticated multi-role ERP live click-through not executed without staff test credentials in browser. |
| 5 | **Legacy Stage 4 Token Test Alignment (`tests/assetManagementConsistency.test.ts`)** | `OWNER ACTION REQUIRED` | 2 assertions still expect legacy `#0F172A` / `#0D0D0D` / `EB Garamond` strings; left unmodified per no-weakening rule. |
| 6 | **Dependency Vulnerability Patches (`mysql2`, `esbuild`, `uuid`, `glob`)** | `COMPLETED` | Patched all 8 scanned advisories via `package.json` `overrides` + `vite.config.ts` `build.target: 'es2022'`; verified `ExcelJS` smoke test, `npm run build`, and `22/22` security tests (`637fdca`). |
| 7 | **Public Website Visual Scale & Density Optimisation (18 Routes × 6 Viewports)** | `COMPLETED` | Refined `.luxury-root` scale tokens, header/footer/hero heights, `aspect-[4/5]` product cards, and page containers (`108/108` Playwright checks passed, `0` overflow, `0` broken images; `32/32` public-site Vitest tests passed). See `GCG_PUBLIC_WEBSITE_VISUAL_SCALE_AUDIT.md`. |
| 8 | **GitHub Push & Hostinger Deployment** | `OWNER ACTION REQUIRED` | Owner-controlled (`git push` requires interactive terminal credentials). |
