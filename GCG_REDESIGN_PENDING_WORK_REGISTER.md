# GIRIRAJ CITY GARMENTS — REDESIGN PENDING WORK REGISTER

**Date:** 7 December 2026 | **Branch:** `feat/wati-whatsapp-automation` | **Preserved Tag:** `v5.0.0-rc1-20261206`

| # | Item | Status | Evidence & Notes |
|---|---|---|---|
| 1 | **Cacao × Ember × Saffron Morphism Design System (`tokens.css`, `erp-theme.css`, `index.css`, `luxuryTheme.css`, `src/design-system/*`, `seoService.ts`, `index.html`)** | `COMPLETED` | Implemented & verified (`tsc`, `npm run build`, and `src/design-system/*` migration complete). |
| 2 | **Public Website, Ecommerce, Customer Portal & ERP UI Migration (`138` UI Files Audited)** | `COMPLETED` | `122` files in `75219b1` + `7` active `src/design-system/*` files migrated; `4` already compliant; `2` inactive retained; `3+2` print-only excluded by design (`GCG_UI_FILE_MIGRATION_AUDIT.md`). |
| 3 | **Design-System Test Repair (`tests/assetManagementConsistency.test.ts`)** | `COMPLETED` | Updated obsolete `#0F172A`/`#0D0D0D`/`EB Garamond` assertions to validate Cacao × Ember × Saffron tokens without weakening coverage (`4/4` passed). |
| 4 | **Expanded 6-Viewport Playwright Browser QA (`28` Routes × `6` Viewports = `168` Checks)** | `COMPLETED` | `168/168` checks passed (`0` overflow, `0` broken images) + interactive search, filter, cart drawer, checkout PIN, account tabs (`GCG_COMPLETE_BROWSER_QA_REPORT.md`). |
| 5 | **Dependency Vulnerability Patches (`mysql2`, `esbuild`, `uuid`, `glob`)** | `COMPLETED` | Patched all 8 scanned advisories via `package.json` `overrides` + `vite.config.ts` `build.target: 'es2022'` (`637fdca`). |
| 6 | **Public Website Visual Scale & Density Optimisation (`18` Routes × `6` Viewports)** | `COMPLETED` | Reduced header (`164px -> 130px`), footer (`492px -> 415px`), hero (`520px -> 430px`), and H1 scale (`60px -> 46px` / `48px -> 38px`) (`6c6106f`, `GCG_PUBLIC_WEBSITE_VISUAL_SCALE_AUDIT.md`). |
| 7 | **Authenticated Role-Based ERP Live Walkthrough** | `BLOCKED` | `/staff/login` & `/commerce/login` UI verified; interactive login blocked because `.env` has no authorised plaintext staff credentials (`GCG_ERP_ROLE_VERIFICATION_REPORT.md`). |
| 8 | **Full Regression Test Suite (`npm test`)** | `COMPLETED WITH LIMITATIONS` | `38/44` files (`260/267` tests passed); `7` remote-DB tests hit default `5000ms` timeout (`GCG_FINAL_REGRESSION_REPORT.md`). |
| 9 | **GitHub Push & Hostinger Production Deployment** | `OWNER ACTION REQUIRED` | Owner-controlled (`git push` and Hostinger deployment intentionally not executed). |
