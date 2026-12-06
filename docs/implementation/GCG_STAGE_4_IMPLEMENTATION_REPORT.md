# Giriraj City Garments — Stage 4 Implementation Report

**Completion Date:** 2026-12-06  
**Scope:** Stages 4A, 4B, 4C, 4D, 4E, and 4F implemented across existing ERP, Storefront, Customer Portal, Commerce Workspace, and Workshop modules.

---

## Stage 4A — Unified Persistent Login, Trusted Device & Session Management
- **Database Schema & Migration:** Added `model AuthSession` (`@@map("auth_sessions")`) in `prisma/schema.prisma` and migration `prisma/migrations/20261206000003_auth_sessions/migration.sql` with table self-heal `ensureAuthSessionsTable()` in `server/services/authSessionService.ts`.
- **Token Lifecycle & Domain Isolation:** Short-lived access JWTs (`ACCESS_TOKEN_TTL || '20m'`), SHA-256 hashed refresh cookies with rotation, 15s concurrent refresh grace window, reuse family revocation, 90d Customer/Trusted-Counter vs 30d Remote-Staff/Commerce lifetime, and 14d inactivity timeout (`server/middleware/auth.ts`, `server/middleware/commerceAuth.ts`).
- **Session Endpoints & Security Panels:** Added `server/routes/sessionRoutes.ts`, updated login/logout/password-change/reset flows (`erpRoutes.ts`, `commerceAuthRoutes.ts`, `customerAuthRoutes.ts`, `customerAccountRoutes.ts`), added auto-restore hint handling (`PublicWebsite.tsx`), `<CustomerSecuritySessionsPanel />` (`CustomerAccountPage.tsx`), and `<ErpSecuritySessionsPanel />` (`SettingsView.tsx`).

## Stage 4B — Database Optimization, Public Cache & Paginated Customer Search
- **MariaDB & Collation Fixes:** Tuned `server/prisma.ts` pool (`idleTimeout: 30000`, `minimumIdle: 1`), fixed `GET /api/customers/search` collation 1267 error in `server/index.ts`, and fixed `listCustomers` paginated `total` count in `server/repositories/customerRepository.ts`.
- **Public TTL Cache:** Added `server/services/publicCacheService.ts` wired into `cmsRoutes.ts` (`/api/public/categories`, `/api/public/homepage`) and `erpRoutes.ts` (`/api/catalog`) with automatic write invalidation middleware in `server/index.ts`.
- **Paginated Search & UI Context Split:** Added `api.getCustomersPaginated` (`src/services/api.ts`), debounced (`250ms`) server-side paginated search (`limit=30`) in `src/modules/customer/CustomerManagementView.tsx`, debounced server lookup (`limit=25`) in `src/pages/Page1Customer.tsx`, bounded `OrderContext.tsx` startup fetch (`limit=50`), and extracted `src/context/ErpUiContext.tsx`.

## Stage 4C — Customer Sync & Bulk Customer Excel/CSV Importer
- **Confirmed MariaDB Sync:** Verified `M314`–`M318` → `CM079`–`CM083` (`UPDATED_OLD_RNO`) synced directly in live MariaDB (`11.8.9-MariaDB-log`).
- **Bulk Importer Backend:** Created `server/routes/customerImportRoutes.ts` (`/api/customers/import/preview`, `/api/customers/import/commit`, `/api/customers/import/history`) using `ExcelJS` and CSV parsing, column mapping (`customerName`, `primaryPhone`, `secondaryPhone`, `oldRNo`, `customerId`, `areaLocation`, `city`, `pinCode`, `fullAddress`), duplicate phone/`customerId`/`oldRNo` detection, downloadable issues CSV, non-overwriting `$transaction` insert, and `SiteContent` history persistence (`STAGE4_CUSTOMER_IMPORT_HISTORY`).
- **Importer Modal UI:** Created `src/modules/customer/CustomerBulkImportModal.tsx` and mounted **Import Excel / CSV** in `src/modules/customer/CustomerManagementView.tsx`.

## Stage 4D — Track Order Fix, Bulk Pricing Editor, Razorpay Retry & Abandoned Carts
- **Track Order Search Input:** Fixed global `@layer base` padding collision in `src/public-site/OrderTrackingPage.tsx` (`!pl-12`).
- **Bulk Pricing Spreadsheet Editor:** Enhanced `server/routes/commerceOpsRoutes.ts` (`GET`/`POST /api/commerce/admin/catalog/bulk-pricing`) with zero-price Custom Quote (`MADE_TO_ORDER`) enforcement and cache invalidation; built inline spreadsheet UI `src/modules/commerce/BulkPricingSpreadsheetEditor.tsx` inside `src/modules/commerce/CommerceWorkspaceView.tsx`.
- **Razorpay Retry Payment:** Added `POST /api/customer/orders/:orderNumber/retry-payment` in `server/routes/customer/paymentRoutes.ts` (customer-owned unpaid order check, idempotent pending-retry reuse within 15m, clean `503 RAZORPAY_NOT_CONFIGURED` response when keys are absent) and added **Retry Payment** action in `src/public-site/CustomerAccountPage.tsx`.
- **Abandoned Cart Recovery:** Created `server/services/abandonedCartService.ts` querying inactive `CUSTOMER_CART` records (`>24h`), skipping customers without valid emails or with newer orders, deduplicating via `NotificationLog` (`ABANDONED_CART:...`), and scheduling daily via `prioritySchedulerService.ts` + manual trigger `/api/erp/automation/abandoned-carts/run` (`erpAnalyticsRoutes.ts`).

## Stage 4E — QR Job Cards, Automated Notifications & Tailor Wage Ledger
- **QR Job Cards:** Added synchronous compact `QRCode.create()` inline SVG generator (`buildJobQrSvgMarkup`) in `src/components/print/StitchingJobCardPrint.tsx` linking to `/staff/job/:orderId` inside the 4×6 in header without pagination breakage.
- **Explicit QR Action View:** Created `src/components/QrJobActionView.tsx` and route `/staff/job/:orderId` (`src/App.tsx`, `src/utils/seoConfig.ts`) backed by `GET /api/production/orders/:orderId` (`productionWorkflowRoutes.ts`). Requires explicit button confirmation—never auto-advances on scan.
- **Automated Notifications:** Created `server/services/productionNotificationService.ts` (`TRIAL_READY`, `READY_FOR_DELIVERY`, `BALANCE_DUE`, `PAYMENT_RECEIPT`, `DISPATCHED`) deduplicated via `NotificationLog.idempotencyKey` and wired into stage completion hooks in `productionWorkflowRoutes.ts`.
- **Tailor Wage Ledger:** Created `server/routes/tailorWageRoutes.ts` (`/api/erp/tailor-wages`, `/sync`, `/adjustment`, `/export` `.xlsx`) deduplicated by `productionJobId` in `SiteContent['STAGE4_TAILOR_WAGE_LEDGER']` and wired into `src/modules/stitching/PieceRateWageLedger.tsx`.

## Stage 4F — Automated Backups & Settings Panel
- **Backup & Verification Engine:** Created `server/services/backupService.ts` generating timestamped MariaDB table JSON snapshots (with `BigInt`-safe serializer) and `.local_private_media` copies into private `.private_backups/` (ignored in `.gitignore`), generating SHA-256 checksum `manifest.json`, running `verifyBackupIntegrity()` dry-run JSON/checksum checks, and pruning stale backups ONLY after verification passes.
- **Scheduler, Admin Endpoints & UI:** Wired daily backup into `prioritySchedulerService.ts`, admin routes (`/api/erp/backups/status`, `/run`, `/:backupId/verify`) in `erpAnalyticsRoutes.ts`, and `<ErpBackupStatusPanel />` in `src/modules/settings/SettingsView.tsx`.
