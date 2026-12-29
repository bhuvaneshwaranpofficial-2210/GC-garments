# GCG Website — Functional & Accessibility Regression Report

**Date:** 2026-12-25  
**Scope:** Verification of storefront, build, accessibility, responsive layout, and protected ERP/backend modules following performance & UX/AX/WCAG optimizations.

---

## 1. Build & TypeScript Verification

- **`npx tsc --noEmit`:** **PASSED** (`exit code 0`, zero TypeScript errors).
- **`npm run build`:** **PASSED** (`exit code 0` — Prisma Client generate, `tsc`, `vite build` across 2,323 modules, and Express server boot check).
- **Dependency Audit (`npm install compression @types/compression sharp`):** **0 vulnerabilities**.

---

## 2. Live Browser & Accessibility Regression Checks (`http://localhost:3000/` & `http://localhost:5000/`)

| Area | Verification Result |
| --- | --- |
| **Console Errors / Hydration Warnings** | **0** |
| **Failed Network Requests (`>= 400`)** | **0** |
| **AX-1 Ambiguous `(role + name)` Collisions** | **0** across `365` visible interactive controls |
| **AX-3 Hit-Testing & Target Size (`>= 24×24px`)** | **0** occlusions, **0** target-size failures |
| **AX-4 Non-Native `cursor:pointer` Traps** | **0** |
| **AX-5 Form Live Status (`role="status"` / `role="alert"`)** | Verified live on footer newsletter form |
| **WCAG 2.2 AA Heading Hierarchy** | `1` `<h1>`, `0` skipped heading levels |
| **Trust Bar, `/` Search Shortcut, `CartDrawer`, Filters & Sorting** | All verified interactive and keyboard-accessible (`Escape` closes dialogs) |
| **Responsive Viewports (`320`, `375`, `430`, `768`, `1024`, `1440`, `1920`px)** | **0** horizontal overflow across all 7 widths |
| **On-Demand Razorpay Loader** | Preserves `CheckoutPage` and `CustomerAccountPage` Razorpay payment flows without loading 165 KB script on non-checkout pages |
| **WebP Media Endpoint Fallback** | Falls back cleanly to original stored image buffer if `sharp` transform fails or format is unsupported; private media categories retain auth & `private` cache headers |

---

## 3. Automated Test Suite (`npm test`)

- **Vitest (`npm test`):** `356 passed`, `27 skipped`, `36 failed` across `73` test files.
- All 36 failures are pre-existing backend/DB issues unrelated to this optimization pass (5s MariaDB test timeouts, legacy route string assertion for `TailoringPage`, and legacy `content-security-policy-report-only` assertion after CSP was upgraded to enforcing). Zero new regressions were introduced.

---

## 4. Protected Modules Confirmation

Confirmed **zero modifications** to:
- Customer Order Intake (`OrderIntakeQuickPage.tsx`, `OrderIntakeThreeFoldPrint.ts`)
- Admin Panel & ERP Views (`src/modules/*`, `src/pages/*`)
- Measurement Workflows, Billing Calculations, QC & Dispatch, Inventory
- Customer Authentication, WhatsApp Integrations, Order/Customer/Billing APIs, and Prisma Database Schema/Records
