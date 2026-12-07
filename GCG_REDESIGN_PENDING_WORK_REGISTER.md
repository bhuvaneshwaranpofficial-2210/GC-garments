# GIRIRAJ CITY GARMENTS — REDESIGN PENDING WORK REGISTER

**Date:** 2026-12-07 | **Branch:** `feat/wati-whatsapp-automation` | **Preserved Tag:** `v5.0.0-rc1-20261206`

| # | Item | Status | Evidence & Notes |
|---|---|---|---|
| 1 | **Cacao × Ember × Saffron Morphism Design System (`tokens.css`, `erp-theme.css`, `index.css`, `luxuryTheme.css`)** | `COMPLETED` | Implemented & built cleanly (`tsc` + `npm run build` exit `0`). |
| 2 | **Public Website, Ecommerce, Customer Portal & ERP UI Migration** | `COMPLETED` | Migrated `122 / 125` active TSX/TS UI files; print layouts (`*Print.tsx`/`*Print.ts`) untouched. |
| 3 | **6-Viewport Playwright Browser QA (15 Routes × 6 Viewports)** | `COMPLETED` | `90/90` checks passed (`0` overflow, `0` broken images, `Cormorant Garamond` + `Manrope` verified). |
| 4 | **Authenticated Role-Based ERP Live Walkthrough (Super Admin / Cutting / Stitching / QC / Dispatch / Accounts)** | `DEFERRED` | `/staff/login` and `/commerce/login` UI verified in Playwright; authenticated multi-role ERP live click-through not executed without staff test credentials in browser. |
| 5 | **Legacy Stage 4 Token Test Alignment (`tests/assetManagementConsistency.test.ts`)** | `OWNER ACTION REQUIRED` | 2 assertions still expect legacy `#0F172A` / `#0D0D0D` / `EB Garamond` strings; left unmodified per no-weakening rule. |
| 6 | **GitHub Push & Hostinger Deployment** | `OWNER ACTION REQUIRED` | Owner-controlled (`git push` requires interactive terminal credentials). |
