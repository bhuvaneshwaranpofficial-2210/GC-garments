# Giriraj City Garments — Stage 4 Master Consolidated Report

**Generated:** 2026-12-06  
**Consolidates:**  
1. [GCG_STAGE_4_ARCHITECTURE_AUDIT.md](./GCG_STAGE_4_ARCHITECTURE_AUDIT.md)  
2. [GCG_STAGE_4_IMPLEMENTATION_REPORT.md](./GCG_STAGE_4_IMPLEMENTATION_REPORT.md)  
3. [GCG_STAGE_4_TEST_RESULTS.md](./GCG_STAGE_4_TEST_RESULTS.md)  
4. [GCG_STAGE_4_DATABASE_MIGRATION_REPORT.md](./GCG_STAGE_4_DATABASE_MIGRATION_REPORT.md)  
5. [GCG_STAGE_4_SECURITY_REPORT.md](./GCG_STAGE_4_SECURITY_REPORT.md)  
6. [GCG_STAGE_4_PRODUCTION_READINESS.md](./GCG_STAGE_4_PRODUCTION_READINESS.md)  
7. [GCG_STAGE_4_PENDING_REQUIREMENTS.md](./GCG_STAGE_4_PENDING_REQUIREMENTS.md)  

---

## Table of Contents

- [Part 1 — Stage 4 Architecture Audit Report](#part-1--stage-4-architecture-audit-report)
- [Part 2 — Stage 4 Implementation Report](#part-2--stage-4-implementation-report)
- [Part 3 — Stage 4 Test & Verification Results](#part-3--stage-4-test--verification-results)
- [Part 4 — Stage 4 Database & Migration Report](#part-4--stage-4-database--migration-report)
- [Part 5 — Stage 4 Security Report](#part-5--stage-4-security-report)
- [Part 6 — Stage 4 Production Readiness Report](#part-6--stage-4-production-readiness-report)
- [Part 7 — Stage 4 Pending Requirements & External Dependencies](#part-7--stage-4-pending-requirements--external-dependencies)

---

## Part 1 — Stage 4 Architecture Audit Report

**Audit Date:** 2026-12-06  
**Scope:** End-to-end audit of Authentication Domains, Database Connection Pooling & Collation, Search/Context Performance, Commerce/Payment Lifecycle, Workshop QR & Wage Sync, and Backup Readiness.

### 1.1 Three-Domain Authentication Architecture Map

Stage 4 preserves **strict three-domain authorization separation** while unifying session persistence under one shared `AuthSession` table (`auth_sessions`) and lifecycle service (`server/services/authSessionService.ts`):

| Authentication Domain | Login Route(s) | Access Cookie | Refresh Cookie | Middleware Guard | Session Policy |
|---|---|---|---|---|---|
| **Storefront Customer** | `/api/auth/login`, `/api/customer/auth/login`, `/api/auth/verify-otp` | `giriraj_session` (20m JWT, `role: 'CUSTOMER'`) | `gcg_customer_refresh` (`HttpOnly`, `SameSite=Lax`) | `requireAuth` + `requireCustomerSession` | Up to **90 days** sliding / absolute lifetime; 14d inactivity timeout |
| **ERP Staff / Worker / Admin** | `/api/auth/login` (staff path), `/api/erp/login` | `giriraj_session` (20m JWT, staff roles) | `gcg_erp_refresh` (`HttpOnly`, `SameSite=Lax`) | `requireAuth` + `requireStaff` + `requirePermission(...)` | Trusted shop counter IP: **90 days**; Remote staff: **30 days**; 14d inactivity |
| **Commerce Workspace Admin** | `/api/commerce/auth/login` | `gcg_commerce_session` (20m JWT, `scope: 'COMMERCE_ADMIN'`) | `gcg_commerce_refresh` (`HttpOnly`, `SameSite=Lax`) | `requireCommerceAuth` / `requireCommerceWorkspaceAuth` | Up to **30 days** sliding / absolute lifetime; 14d inactivity |

#### Key Architecture Principles Verified
- **One Shared Infrastructure, Three Isolated Domains:** Refresh rotation (`/api/auth/refresh`, `/api/customer/auth/refresh`, `/api/commerce/auth/refresh`) validates the exact `actorType` (`CUSTOMER` vs `ERP_STAFF` vs `COMMERCE_ADMIN`). An ERP cookie is rejected on Commerce-only routes and Customer session endpoints, and vice versa.
- **No Raw Refresh Tokens in MariaDB:** Tokens follow `<sessionId>.<secret>` where only the SHA-256 hex digest is persisted in `auth_sessions.refresh_token_hash`.
- **Concurrency & Reuse Protection:** A 15-second concurrent refresh grace window prevents accidental revocation during parallel tab/fetch calls, while stale refresh reuse beyond grace revokes the entire `tokenFamilyId`.

### 1.2 Database & Collation Findings

1. **Hostinger MariaDB Connection Envelope:** `server/prisma.ts` configures MariaDB pooling with `idleTimeout: 30000` and `minimumIdle: 1` alongside graceful `SIGINT`/`SIGTERM` disconnect handling in `server/index.ts`. Test execution against the remote database requires sequential execution (`--no-file-parallelism`) to stay under Hostinger's `500 connections/hour` ceiling.
2. **Collation Mix Errors (`SQLSTATE 1267`):** Case-insensitive searches and phone suffix lookups across mixed collations (`utf8mb4_unicode_ci` vs `utf8mb4_bin`) were eliminated by normalizing raw SQL `LIKE` predicates to `COLLATE utf8mb4_unicode_ci` (`server/index.ts` `/api/customers/search`, `server/repositories/customerRepository.ts`) and switching `CustomerPhone` lookups in `server/services/productionNotificationService.ts` to exact indexed `{ in: [...] }` candidate matching.
3. **Pagination Total Count Accuracy:** Fixed `listCustomers` in `server/repositories/customerRepository.ts` so searched queries compute `total` from the full matched ID set prior to slicing the requested page (`offset`, `limit`).

### 1.3 State Management & Caching Topology

- **Public Storefront TTL Cache:** `server/services/publicCacheService.ts` caches public homepage, category, and catalog reads (`PUBLIC_CACHE_TTL_MS || 90000`) and clears immediately on any mutating admin write (`/cms`, `/site-content`, `/storefront`, `/catalog`, `/catalogue`, `/products`, `/media`, `/categories`, `/collections`, `/editorial`, `/editorials`, `/homepage`, `/banners`, `/faqs`, `/policies`, `/tailoring`) as well as `/api/commerce/admin/catalog/bulk-pricing`.
- **ERP React Context Split:** Extracted UI/navigation/sidebar/toast state (`activeModule`, `currentStep`, `isSidebarCollapsed`, `toastMessage`, `showToast`) into `src/context/ErpUiContext.tsx`, composed inside `OrderProvider` (`src/context/OrderContext.tsx`) with bounded initial customer hydration (`limit: 50`) instead of fetching all records upfront.

---

## Part 2 — Stage 4 Implementation Report

**Completion Date:** 2026-12-06  
**Scope:** Stages 4A, 4B, 4C, 4D, 4E, and 4F implemented across existing ERP, Storefront, Customer Portal, Commerce Workspace, and Workshop modules.

### Stage 4A — Unified Persistent Login, Trusted Device & Session Management
- **Database Schema & Migration:** Added `model AuthSession` (`@@map("auth_sessions")`) in `prisma/schema.prisma` and migration `prisma/migrations/20261206000003_auth_sessions/migration.sql` with table self-heal `ensureAuthSessionsTable()` in `server/services/authSessionService.ts`.
- **Token Lifecycle & Domain Isolation:** Short-lived access JWTs (`ACCESS_TOKEN_TTL || '20m'`), SHA-256 hashed refresh cookies with rotation, 15s concurrent refresh grace window, reuse family revocation, 90d Customer/Trusted-Counter vs 30d Remote-Staff/Commerce lifetime, and 14d inactivity timeout (`server/middleware/auth.ts`, `server/middleware/commerceAuth.ts`).
- **Session Endpoints & Security Panels:** Added `server/routes/sessionRoutes.ts`, updated login/logout/password-change/reset flows (`erpRoutes.ts`, `commerceAuthRoutes.ts`, `customerAuthRoutes.ts`, `customerAccountRoutes.ts`), added auto-restore hint handling (`PublicWebsite.tsx`), `<CustomerSecuritySessionsPanel />` (`CustomerAccountPage.tsx`), and `<ErpSecuritySessionsPanel />` (`SettingsView.tsx`).

### Stage 4B — Database Optimization, Public Cache & Paginated Customer Search
- **MariaDB & Collation Fixes:** Tuned `server/prisma.ts` pool (`idleTimeout: 30000`, `minimumIdle: 1`), fixed `GET /api/customers/search` collation 1267 error in `server/index.ts`, and fixed `listCustomers` paginated `total` count in `server/repositories/customerRepository.ts`.
- **Public TTL Cache:** Added `server/services/publicCacheService.ts` wired into `cmsRoutes.ts` (`/api/public/categories`, `/api/public/homepage`) and `erpRoutes.ts` (`/api/catalog`) with automatic write invalidation middleware in `server/index.ts`.
- **Paginated Search & UI Context Split:** Added `api.getCustomersPaginated` (`src/services/api.ts`), debounced (`250ms`) server-side paginated search (`limit=30`) in `src/modules/customer/CustomerManagementView.tsx`, debounced server lookup (`limit=25`) in `src/pages/Page1Customer.tsx`, bounded `OrderContext.tsx` startup fetch (`limit=50`), and extracted `src/context/ErpUiContext.tsx`.

### Stage 4C — Customer Sync & Bulk Customer Excel/CSV Importer
- **Confirmed MariaDB Sync:** Verified `M314`–`M318` → `CM079`–`CM083` (`UPDATED_OLD_RNO`) synced directly in live MariaDB (`11.8.9-MariaDB-log`).
- **Bulk Importer Backend:** Created `server/routes/customerImportRoutes.ts` (`/api/customers/import/preview`, `/api/customers/import/commit`, `/api/customers/import/history`) using `ExcelJS` and CSV parsing, column mapping (`customerName`, `primaryPhone`, `secondaryPhone`, `oldRNo`, `customerId`, `areaLocation`, `city`, `pinCode`, `fullAddress`), duplicate phone/`customerId`/`oldRNo` detection, downloadable issues CSV, non-overwriting `$transaction` insert, and `SiteContent` history persistence (`STAGE4_CUSTOMER_IMPORT_HISTORY`).
- **Importer Modal UI:** Created `src/modules/customer/CustomerBulkImportModal.tsx` and mounted **Import Excel / CSV** in `src/modules/customer/CustomerManagementView.tsx`.

### Stage 4D — Track Order Fix, Bulk Pricing Editor, Razorpay Retry & Abandoned Carts
- **Track Order Search Input:** Fixed global `@layer base` padding collision in `src/public-site/OrderTrackingPage.tsx` (`!pl-12`).
- **Bulk Pricing Spreadsheet Editor:** Enhanced `server/routes/commerceOpsRoutes.ts` (`GET`/`POST /api/commerce/admin/catalog/bulk-pricing`) with zero-price Custom Quote (`MADE_TO_ORDER`) enforcement and cache invalidation; built inline spreadsheet UI `src/modules/commerce/BulkPricingSpreadsheetEditor.tsx` inside `src/modules/commerce/CommerceWorkspaceView.tsx`.
- **Razorpay Retry Payment:** Added `POST /api/customer/orders/:orderNumber/retry-payment` in `server/routes/customer/paymentRoutes.ts` (customer-owned unpaid order check, idempotent pending-retry reuse within 15m, clean `503 RAZORPAY_NOT_CONFIGURED` response when keys are absent) and added **Retry Payment** action in `src/public-site/CustomerAccountPage.tsx`.
- **Abandoned Cart Recovery:** Created `server/services/abandonedCartService.ts` querying inactive `CUSTOMER_CART` records (`>24h`), skipping customers without valid emails or with newer orders, deduplicating via `NotificationLog` (`ABANDONED_CART:...`), and scheduling daily via `prioritySchedulerService.ts` + manual trigger `/api/erp/automation/abandoned-carts/run` (`erpAnalyticsRoutes.ts`).

### Stage 4E — QR Job Cards, Automated Notifications & Tailor Wage Ledger
- **QR Job Cards:** Added synchronous compact `QRCode.create()` inline SVG generator (`buildJobQrSvgMarkup`) in `src/components/print/StitchingJobCardPrint.tsx` linking to `/staff/job/:orderId` inside the 4×6 in header without pagination breakage.
- **Explicit QR Action View:** Created `src/components/QrJobActionView.tsx` and route `/staff/job/:orderId` (`src/App.tsx`, `src/utils/seoConfig.ts`) backed by `GET /api/production/orders/:orderId` (`productionWorkflowRoutes.ts`). Requires explicit button confirmation—never auto-advances on scan.
- **Automated Notifications:** Created `server/services/productionNotificationService.ts` (`TRIAL_READY`, `READY_FOR_DELIVERY`, `BALANCE_DUE`, `PAYMENT_RECEIPT`, `DISPATCHED`) deduplicated via `NotificationLog.idempotencyKey` and wired into stage completion hooks in `productionWorkflowRoutes.ts`.
- **Tailor Wage Ledger:** Created `server/routes/tailorWageRoutes.ts` (`/api/erp/tailor-wages`, `/sync`, `/adjustment`, `/export` `.xlsx`) deduplicated by `productionJobId` in `SiteContent['STAGE4_TAILOR_WAGE_LEDGER']` and wired into `src/modules/stitching/PieceRateWageLedger.tsx`.

### Stage 4F — Automated Backups & Settings Panel
- **Backup & Verification Engine:** Created `server/services/backupService.ts` generating timestamped MariaDB table JSON snapshots (with `BigInt`-safe serializer) and `.local_private_media` copies into private `.private_backups/` (ignored in `.gitignore`), generating SHA-256 checksum `manifest.json`, running `verifyBackupIntegrity()` dry-run JSON/checksum checks, and pruning stale backups ONLY after verification passes.
- **Scheduler, Admin Endpoints & UI:** Wired daily backup into `prioritySchedulerService.ts`, admin routes (`/api/erp/backups/status`, `/run`, `/:backupId/verify`) in `erpAnalyticsRoutes.ts`, and `<ErpBackupStatusPanel />` in `src/modules/settings/SettingsView.tsx`.

---

## Part 3 — Stage 4 Test & Verification Results

**Verification Date:** 2026-12-06  
**Status:** **ALL CHECKS PASSED (Post-Final Edit)**

### 3.1 Automated Verification Summary

| Check | Command | Outcome | Observed Result |
|---|---|---|---|
| **Production Build & TypeScript** | `npm run build` (`prisma generate && tsc && vite build`) | **PASS (Exit 0)** | 2,273 modules transformed in `8.89s`; entry bundle `index-*.js` 575.58 kB (`114.72 kB` gzip); `QrJobActionView` lazy chunk 12.19 kB (`2.57 kB` gzip); `CustomerManagementView` lazy chunk 108.78 kB (`13.68 kB` gzip) |
| **Full Vitest Regression Suite** | `npx vitest run --no-file-parallelism` | **PASS (Exit 0)** | **`36 passed (36)`** test files, **`203 passed (203)`** test cases, `0` failed, `0` skipped, `0` unhandled errors (`126.08s`) |
| **Stage 4 Dedicated Suite** | `npx vitest run tests/stage4MasterSuite.test.ts --no-file-parallelism` | **PASS (Exit 0)** | **`13 passed (13)`** test cases across Stages 4A–4F (`1.24s` test execution, `3.75s` total) |
| **Live Full-Stack Server Startup** | `npm run dev:all` | **PASS (Running)** | Backend listening on `http://0.0.0.0:5000`, connected to MariaDB `11.8.9-MariaDB-log`; Vite serving `http://localhost:3000/` |

### 3.2 Stage 4 Suite (`tests/stage4MasterSuite.test.ts`) Case Coverage

- **4A (4/4 passed):** Deterministic SHA-256 refresh hashing & UA device parsing; trusted shop IP prefix matching (`isIpMatchingList`); fail-closed `assertProductionAuthSafety()` secret length/separation enforcement; strict 3-domain session/cookie boundary isolation (`CUSTOMER` vs `ERP_STAFF` vs `COMMERCE_ADMIN`).
- **4B (2/2 passed):** `publicCacheService` TTL hit/invalidation cycle; auth enforcement on `/api/customers?page=1&limit=30`.
- **4C (1/1 passed):** CSV & Excel (`.xlsx`) row parsing + `analyzeCustomerImportRows` dry-run duplicate phone, duplicate `Old R.No`, duplicate within-file, missing required phone checks, and issues CSV generation.
- **4D (3/3 passed):** `/track-order` `!pl-12` input padding verification; negative selling price rejection on `/api/commerce/admin/catalog/bulk-pricing`; auth requirement on `/api/customer/orders/:orderNumber/retry-payment`.
- **4E (2/2 passed):** Synchronous compact inline `<svg>` QR rendering via `buildJobQrSvgMarkup('220326001')`; `resolveJobPieceRate` & `buildTailorWageSummary` payout aggregation without double counting.
- **4F (1/1 passed):** `runAutomatedBackup()` MariaDB JSON snapshot (with `BigInt`-safe replacer) + private media copy + SHA-256 `manifest.json` verification (`verifyBackupIntegrity`) + tamper detection (`Checksum mismatch`).

### 3.3 Live Browser & Responsive QA Verification (`http://localhost:3000`)

Verified against the restarted backend (`5000`) and Vite frontend (`3000`):
- **Storefront Desktop (`1440×900` `/`):** HTTP 200 across document and APIs (`/api/health`, `/api/public/homepage`, `/api/public/storefront-config`, `/api/catalog`); expected `401` on unauthenticated `/api/auth/me` & `/api/commerce/auth/me`; zero HTTP 500s or console errors; zero horizontal overflow (`1434.4px` within `1440px`).
- **Track Order (`1440×900` & `390×844` `/track-order`):** HTTP 200; Search icon (`left-4` + `w-5`) clears `!pl-12` (`48px` left padding) with 12px margin before `"e.g. GG-2025-0851"` on both desktop and mobile (`384.8px` width, zero overflow).
- **Customer Account (`1440×900` `/account`):** HTTP 200; Mail & Lock icons cleared via `!pl-11` (`44px` left padding); `"Remember Me (90 days)"` rendered cleanly; zero HTTP 500s or console errors.
- **Staff & Commerce Logins (`1440×900` `/staff/login`, `/commerce/login`):** Both rendered cleanly (`1440×900`, HTTP 200, zero HTTP 500s or console errors).

---

## Part 4 — Stage 4 Database & Migration Report

**Verification Date:** 2026-12-06  
**Target Engine:** Hostinger MariaDB `11.8.9-MariaDB-log` via Prisma ORM (`@prisma/client` v7.10.1)

### 4.1 Schema & Migration Changes Applied

All Stage 4 database changes are strictly additive, non-destructive, and preserve existing customer, order, payment, catalog, and media rows.

| Item | Path / Identifier | Purpose | Status |
|---|---|---|---|
| **Prisma Model** | `model AuthSession` (`@@map("auth_sessions")`) in `prisma/schema.prisma` | Stores multi-domain persistent session metadata, SHA-256 `refreshTokenHash`, `tokenFamilyId`, device/browser label, first/last IPs, trusted device/counter flags, sliding/absolute expiries, and revocation reasons | Applied (`npx prisma generate` passed) |
| **Additive SQL Migration** | `prisma/migrations/20261206000003_auth_sessions/migration.sql` | Creates `auth_sessions` table and indexes (`session_id`, `refresh_token_hash`, `(actor_type, actor_id, revoked_at)`, `token_family_id`, `expires_at`) | Created & backed by runtime `ensureAuthSessionsTable()` (`CREATE TABLE IF NOT EXISTS`) |
| **SiteContent Operational Keys** | `SiteContent` (`key` PK, `section`, `dataJson`) | Additive JSON stores using existing `SiteContent` model without schema churn: `STAGE4_CUSTOMER_IMPORT_HISTORY` (`STAGE4_IMPORT`), `STAGE4_TAILOR_WAGE_LEDGER` (`STAGE4_WAGES`), `STAGE4_BACKUP_STATUS` (`STAGE4_BACKUP`), `TRUSTED_SHOP_IPS` (`SECURITY`) | Verified in tests & schema |
| **Notification Deduplication** | `NotificationLog.idempotencyKey` (`@unique`) | Reused for Stage 4D abandoned cart (`ABANDONED_CART:<customerId>:<dateBucket>`) and Stage 4E production notifications (`PROD_NOTIF:<orderId>:<eventType>:<dateBucket>`) | Verified against MariaDB |

### 4.2 Live Customer Sync Execution (`M314`–`M318`)

Executed single-connection sync verification against MariaDB from `src/data/initialCustomers.json`:
- **Database Health Check:** Connected (`version: '11.8.9-MariaDB-log'`).
- **Updated Records (`UPDATED_OLD_RNO`):**
  - `M314` — `Malarvizhi P` → `oldRNo: 'CM079'`
  - `M315` — `Monisha. d` → `oldRNo: 'CM080'`
  - `M316` — `Manvizhi` → `oldRNo: 'CM081'`
  - `M317` — `Meena` → `oldRNo: 'CM082'`
  - `M318` — `Madhumathi. S` → `oldRNo: 'CM083'`

### 4.3 Query & Collation Hardening

- **Collation Mix Fix (`SQLSTATE 1267`):** Standardized raw `LIKE` predicates in `server/repositories/customerRepository.ts` (`listCustomers`) and `server/index.ts` (`/api/customers/search`) using explicit `COLLATE utf8mb4_unicode_ci`.
- **Phone Match Safety:** Eliminated Prisma `endsWith` (`LIKE`) collation error on `CommerceCustomer.primaryPhone` in `server/services/productionNotificationService.ts` by querying exact candidates `{ in: [phoneDigits, '+91' + phoneDigits, '91' + phoneDigits] }`.
- **BigInt Serialization Fix:** Added `(_, v) => (typeof v === 'bigint' ? v.toString() : v)` replacer to `server/services/backupService.ts` snapshot serialization so tables with `BigInt` columns serialize cleanly without runtime errors.

---

## Part 5 — Stage 4 Security Report

**Audit Date:** 2026-12-06  
**Status:** Core Controls Verified; Production Env Separation Checklist Flagged in Pending Requirements

### 5.1 Persistent Session & Token Security Controls

1. **Three-Domain Session Boundary Enforcement (`server/middleware/auth.ts`, `server/middleware/commerceAuth.ts`, `server/routes/sessionRoutes.ts`):**
   - `CUSTOMER` tokens/refresh cookies are rejected on `/api/erp/*`, `/api/commerce/*`, and backup/wage endpoints (`401`/`403`).
   - `ERP_STAFF` tokens/refresh cookies cannot authenticate Customer session controls (`/api/customer/sessions`) or Commerce workspace bulk pricing (`/api/commerce/admin/catalog/bulk-pricing`).
   - `COMMERCE_ADMIN` sessions use dedicated secret `COMMERCE_JWT_SECRET` and cookie `gcg_commerce_session` + `gcg_commerce_refresh`.
2. **Short-Lived Access + Hashed Refresh Rotation:**
   - Access JWT TTL shortened to `20m` (configurable via `ACCESS_TOKEN_TTL`).
   - Refresh tokens are cryptographically random (`crypto.randomBytes(32)`) and stored exclusively as SHA-256 hashes in `auth_sessions.refresh_token_hash`.
   - Every rotation issues a fresh token secret; reuse outside the 15-second concurrent grace window revokes the entire `tokenFamilyId` and logs a `SECURITY_TOKEN_REUSE_DETECTED` audit event.
3. **Password & Account Revocation Hooks:**
   - Password resets, password changes, and explicit "Revoke All" actions call `revokeAllActorSessions(...)` to invalidate all active persistent sessions across devices.

### 5.2 Production Startup Guard Verification

`assertProductionAuthSafety()` in `server/middleware/auth.ts` enforces fail-closed startup in `NODE_ENV=production` when:
- `ALLOW_DEV_AUTH_BYPASS === 'true'`
- `JWT_SECRET` is missing, matches known dev defaults, or is shorter than 32 characters
- `COMMERCE_JWT_SECRET` is missing, weak, or identical to `JWT_SECRET`

**Local `.env` Audit Result (verified boolean check without printing secret material):**
- Current development `.env` reports `jwtSeparated: false` (`COMMERCE_JWT_SECRET` is not yet configured distinctly from `JWT_SECRET`). Before deploying with `NODE_ENV=production`, a distinct ≥32-character `COMMERCE_JWT_SECRET` must be set in the production `.env` (documented in Part 7).

### 5.3 Data, Upload & Operational Hardening

- **Private Backup Storage:** Automated backups write strictly to `e:\Garments\.private_backups/` (outside Vite `public/` and `dist/` static directories, added to `.gitignore`), never logging database URIs or credentials, and never exposing `AuthSession.refreshTokenHash` or `CommerceCustomer.passwordHash`.
- **Integrity Before Pruning:** `runAutomatedBackup()` requires `verifyBackupIntegrity()` (valid JSON snapshot schema + matching SHA-256 checksums across snapshot and every copied media file) to pass before deleting older snapshots beyond retention.
- **QR Job Cards Never Auto-Advance:** Scanning `/staff/job/:orderId` requires authenticated ERP staff and only displays the milestone workflow; state changes require an explicit POST confirmation with `Idempotency-Key`.
- **Payment Retry Safety:** `/api/customer/orders/:orderNumber/retry-payment` enforces authenticated customer ownership (`customerId` match), rejects cancelled or paid orders, avoids duplicate Razorpay orders for recent matching retries, and fails explicitly with `503 RAZORPAY_NOT_CONFIGURED` if keys are missing.

---

## Part 6 — Stage 4 Production Readiness Report

**Assessment Date:** 2026-12-06  
**Overall Readiness:** **CONDITIONAL READY FOR STAGING / PRODUCTION DEPLOYMENT** (code, build, persistent auth, DB optimizations, backup verification, and full UI checks pass; production environment secrets & optional gateway credentials remain external configuration steps tracked in Part 7).

### 6.1 Stage 4 Production Readiness Checklist

| Category | Readiness Control | Status | Evidence |
|---|---|---|---|
| **Build & Bundle** | Vite production bundle + Prisma client + TypeScript compilation | **PASS** | `npm run build` exited `0` in `8.89s` (`2273 modules transformed`; main entry `index-*.js` 114.72 kB gzip) |
| **Persistent Auth** | 3-domain isolation (`CUSTOMER` / `ERP_STAFF` / `COMMERCE_ADMIN`), 20m JWT access + SHA-256 hashed refresh rotation + reuse revocation | **PASS** | `authSessionService.ts`, `auth.ts`, `commerceAuth.ts`, `sessionRoutes.ts`, verified in `stage4MasterSuite.test.ts` |
| **Database & Pool** | Hostinger MariaDB `11.8.9-MariaDB-log` pool settings (`idleTimeout: 30000`, `minimumIdle: 1`) & `utf8mb4_unicode_ci` collation alignment | **PASS** | Connected cleanly on live backend `:5000` and all MySQL test suites |
| **Customer Search & Master Sync** | Paginated server search (`limit=30`), bounded initial load (`limit=50`), `M314`–`M318` → `CM079`–`CM083` synced, Excel/CSV bulk importer | **PASS** | Verified in MariaDB sync output & CSV/XLSX analyzer tests |
| **Commerce & Checkout** | `/track-order` `!pl-12` & `/account` `!pl-11` clearance, inline bulk pricing spreadsheet, Razorpay retry-payment API, >24h abandoned cart recovery | **PASS** | Verified in live browser screenshots (zero HTTP 500s) & unit tests |
| **Workshop & Payroll** | Synchronous QR SVG on `StitchingJobCardPrint.tsx`, explicit `/staff/job/:orderId` milestone confirmation, deduplicated `NotificationLog` triggers, tailor wage sync & `.xlsx` export | **PASS** | Lazy `QrJobActionView` chunk built (2.57 kB gzip), `tailorWageRoutes.ts` verified |
| **Backups & Security Guards** | Private `.private_backups/` snapshot + media archive + SHA-256 `manifest.json` integrity verification before pruning + fail-closed `assertProductionAuthSafety()` | **PASS** | Integrity + tamper tests pass in `stage4MasterSuite.test.ts` |
| **External Prod Env Keys** | Distinct `COMMERCE_JWT_SECRET`, `RAZORPAY_KEY_ID/SECRET`, `WHATSAPP_API_TOKEN` | **ACTION REQUIRED** | Documented in Part 7 (`GCG_STAGE_4_PENDING_REQUIREMENTS.md`) |

### 6.2 Production Deployment Cutover Sequence

1. Set a distinct ≥32-character `COMMERCE_JWT_SECRET` in production `.env` (different from `JWT_SECRET`) before starting with `NODE_ENV=production`, otherwise `assertProductionAuthSafety()` intentionally refuses startup.
2. Ensure `ALLOW_DEV_AUTH_BYPASS` is unset or `false`.
3. Configure `TRUSTED_SHOP_IPS` (shop counter static IP/prefix) in `.env` or ERP **Settings → Security → Active Sessions & Trusted Shop Counter IPs**.
4. Configure Razorpay (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) and Meta WhatsApp Cloud API (`WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`) credentials when ready to enable online retry checkout and WhatsApp dispatch.
5. Deploy `dist/` + `server/`, run `npx prisma migrate deploy`, start Node server, and click **Run Verified Backup Now** once in **Settings** to initialize the baseline verified snapshot.

---

## Part 7 — Stage 4 Pending Requirements & External Dependencies

**Audit Date:** 2026-12-06  
**Honesty Policy:** No customer records, stock counts, prices, gateway keys, or message deliveries were fabricated during Stage 4. Every unapplied data item or unconfigured integration environment variable is transparently recorded below.

### 7.1 Missing Customer Register Source Data (`BA*` Blouse Letter A Series)

- **Observed Status:** Physical/source spreadsheet or scan data for missing **`BA*`** (Blouse Letter A, including **`Abirami M`**) does **not** exist anywhere in the workspace (`e:\Garments`, `overall_data`, `cust_data_2`, or `src/data/initialCustomers.json`).
- **Completed Prerequisite:**
  - `M314`–`M318` → `CM079`–`CM083` (`Malarvizhi P`, `Monisha. d`, `Manvizhi`, `Meena`, `Madhumathi. S`) **have been synced** to live MariaDB (`UPDATED_OLD_RNO`).
  - Both manual entry (**Register New Customer** with **Old R.No** input) and the new **Bulk Customer Import (Excel / CSV)** workflow (**Customer Details → Import Excel / CSV**, supporting `.xlsx`/`.csv`, dry-run duplicate detection, and issue report CSV download) are ready to ingest the `BA*` records immediately once you upload the spreadsheet or provide the list.

### 7.2 Environment Integration Checks (Observed Boolean Status)

Checked `.env` configuration flags safely via boolean presence checks (no secret values printed):

| Integration / Env Group | Observed Status in `.env` | Runtime Behavior Implemented | Required Owner Action |
|---|---|---|---|
| **SMTP Transactional Email** (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`) | **CONFIGURED (`true`)** | Sends OTPs, order confirmations, abandoned cart emails, and production milestone notifications | Verify sender reputation / deliverability in production |
| **Separate Commerce JWT Secret** (`COMMERCE_JWT_SECRET` distinct from `JWT_SECRET`) | **NOT SEPARATED (`false`)** | Safe in development; in `NODE_ENV=production`, `assertProductionAuthSafety()` **blocks startup** unless `COMMERCE_JWT_SECRET` is ≥32 chars and distinct from `JWT_SECRET` | Add a unique ≥32-char `COMMERCE_JWT_SECRET` to production `.env` |
| **Razorpay Gateway** (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`) | **NOT CONFIGURED (`false`)** | `/api/customer/orders/:orderNumber/retry-payment` and `/api/payment/create` safely return HTTP `503 RAZORPAY_NOT_CONFIGURED` without fabricating captures | Add live/test Razorpay credentials in `.env` |
| **WhatsApp Business Cloud API** (`WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`) | **NOT CONFIGURED (`false`)** | `productionNotificationService.ts` dispatches Email where customer email exists and records `whatsappConfigured: false` in `NotificationLog` without faking WA delivery | Add Meta WhatsApp Cloud API token & phone ID in `.env` when activating automated WhatsApp messaging |

### 7.3 Ready-to-Wear Merchandising Inputs (Admin-Managed)

- Product selling prices, MRPs, custom-quote vs fixed-price toggles, sizes, colours, and per-variant stock quantities for ready-to-wear SKUs remain business inputs entered by Commerce Administrators inside **Commerce Workspace → Catalogue & Listing Health → Bulk Pricing & Stock** (`BulkPricingSpreadsheetEditor`). Zero-price SKUs are enforced to require Custom Quote (`MADE_TO_ORDER`) mode.
