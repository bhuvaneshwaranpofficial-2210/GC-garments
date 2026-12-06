# Giriraj City Garments — Automated & Browser Test Results

**Updated:** 2026-12-06

## 1. Automated Vitest Suite (`npx vitest run --no-file-parallelism`)
- **Total Suites:** **35 test files**
- **Status:** **35/35 passed (190/190 tests passed, 0 failed, 0 skipped)**
- **Covered Workflows:**
  - Customer Registration, Strong Password Validation, 6-Digit Email OTP, Resend Cooldown, Attempt Limits, Login OTP, Remember Me, Forgot/Reset Password, Mobile Email-OTP Fallback, Change Password, Address Book (`BigInt` serialized), Customer Orders (`tests/customerAuthCheckout.test.ts`)
  - PIN Code Serviceability, Razorpay HMAC-SHA256 Verification, Idempotent Duplicate Callback Protection, Admin-Gated COD (`tests/customerAuthCheckout.test.ts`, `tests/publicCheckout.test.ts`)
  - ERP vs E-Commerce Session & Data Separation (`tests/phase9SeparationAuth.test.ts`, `tests/erpCommerceSeparation.test.ts`)
  - 15-Stage Smart Production Workflow, QC Rework, Priority P1–P3 Engine (`tests/smartProductionWorkflow.test.ts`)
  - Cross-Device MariaDB Synchronisation (`tests/mysqlCrossDeviceSync.test.ts`)
  - SEO, AEO, GEO & Synonym Search (`tests/seoGrowthEngine.test.ts`, `tests/stage03SeoAndHeaders.test.ts`)
  - Security & RBAC (`tests/security.test.ts`, `tests/stage02Security.test.ts`, `tests/api.test.ts`)
  - Sprint 1 + Sprint 2 (`tests/sprint1And2.test.ts`, 5/5 tests): `calculateOrderBilling`, `/api/commerce/admin/catalog/bulk-pricing`, `/api/cart/merge`, and automated `CUSTOMER_EMAIL_SENT` deduplication
  - Sprint 3 Business Intelligence & Automation (`tests/sprint3BusinessIntelligence.test.ts`, 8/8 tests):
    1. `resolveReportingPeriod` across `Asia/Kolkata` presets (`TODAY`, `THIS_MONTH`, `CUSTOM`) & equal-span comparison windows
    2. `computeDelta` zero-baseline protection & negative polarity inversion
    3. `getCustomerIntelligence` net LTV (cancelled order exclusion), verified `Payment` summation, and `SPRINT3_CLV_SETTINGS` updates
    4. `generateMultiSheetExcelReport` (`ExcelJS.Workbook.xlsx.load`) validating all 8 formatted worksheets & `₹#,##0.00` totals
    5. `runScheduledPriorityEscalation` DB lock (`SPRINT3_PRIORITY_SCHEDULER_LOCK`) + GST preservation in `Order.prioritySnapshotJson`
    6. Branch-scoped RBAC enforcement across `BR-001` vs `BR-002` and non-admin `403 Forbidden` on `/api/erp/activity-logs/export`
    7. Transactional & idempotent `POST /api/erp/orders/:id/collect-payment` updating `Payment`, `Order.amountPaid`, and `ActivityLog`
    8. `getFinanceAndGstAnalytics` mismatch detection without record mutation

## 2. Typecheck & Production Build
- `npx tsc --noEmit`: Passed (exit code `0`)
- `npm run build` (`prisma generate && tsc && vite build`): Passed in `7.88s` (`2217 modules transformed`, exit code `0`)
  - `dist/assets/PublicWebsite-1YmTVC8K.js`: **`174.43 kB`** (`gzip: 31.91 kB`, reduced from `526.43 kB` / `gzip: 83.80 kB`)
  - `dist/assets/index-CK98x5xA.js`: `546.02 kB` (`gzip: 103.06 kB`)
  - `dist/assets/vendor-react-B82HNx98.js`: `286.03 kB` (`gzip: 87.56 kB`)
  - `dist/assets/vendor-icons-BncxVwKe.js`: `87.88 kB` (`gzip: 22.32 kB`)

## 3. Live Browser Verification (`http://localhost:3000`)
- **Homepage `/` (`1280x800` & `375x812`):**
  - Layout widths `1274.4px <= 1280px` and `369.6px <= 375px`, `wideElements: 0` (no horizontal overflow).
  - Modern Luxury palette (`#F7F5EF`, `#171717`, `#C8B88A`, zero burgundy/forest green) and Google Fonts `EB Garamond` (`woff2` HTTP `200`) active.
  - `41` visible `<img>` elements rendered cleanly across `48` image HTTP `200` requests; `0` console errors; `0` failed asset/font/chunk requests (only expected unauthenticated `401` checks on `/api/auth/me` and `/api/commerce/auth/me`).
- **Lazy-Loaded Routes & `<Suspense>` (`1280x800` & `375x812`):**
  - `/custom-tailoring`: Suspense resolved cleanly (`36` script/chunk requests, `0` failures, `0` console errors, `wideElements: 0` at desktop & mobile `375px`).
  - `/track-order`: Suspense resolved cleanly (`40` script/chunk requests, `0` failures, `0` console errors, `1274.4px <= 1280px`, `wideElements: 0`). *(Minor visual observation: placeholder text slightly overlaps the left search icon inside the input.)*
- **Staff ERP Portal Login `/staff/login` (`1280x800` & `375x812`):**
  - ERP Slate/Charcoal shell and `EB Garamond` serif typography rendered with `0` console errors and `wideElements: 0` (`1280px` desktop, `375.2px` subpixel DPI on `375px` mobile). *(Minor visual observation: left input icons slightly overlap placeholder text in username/password fields.)*
- **Sprint 1–2 Baseline Preserved:** `MED-1796294562022-E17F165C` HTTP `200 OK`, Product Detail (`320px`/`375px`) Custom Quote guard, vertical thumbnail gallery + zoom lightbox, and Step 1–3 checkout stepper verified previously.
