# Giriraj City Garments — Final MySQL-Only Migration & MongoDB Decommissioning Report

**Completed:** 2026-12-03  
**Target Database:** Hostinger MariaDB 11.8.9 (`u728224207_City_garments` on `srv1189.hstgr.io:3306`)  
**ORM:** Prisma 7.10.1 (`provider = "mysql"`, `@prisma/adapter-mariadb`)  
**Media Storage:** Hostinger Persistent Filesystem (`MEDIA_STORAGE_ROOT` outside deployment build paths)

---

## 1. Live MongoDB Atlas Schema Inventory (`giriraj_garments`)

Inspected live on 2026-12-03 (`scripts/migration/reports/source_inventory_report.json`):
- **Total Collections:** 27 (11 populated, 16 empty)
- **Total Documents:** 4,395
  - `customers`: 4,227 (4,227 active, 0 archived; 3,717 unique 10-digit phones; 1,133 shared-household duplicate phone groups; 1,823 history entries)
  - `media_assets`: 69 (69 binaries exported)
  - `catalogproducts`: 45
  - `operationalalerts`: 18
  - `orderchecklisttasks`: 14
  - `orders`: 13
  - `tailors`: 4
  - `payments`: 2
  - `branches`: 1
  - `users`: 1
  - `production_jobs`: 1
  - Empty collections (0 docs): `checklisttemplates`, `enquiries`, `inventory_items`, `kurthi_conversions`, `media_gridfs.chunks`, `media_gridfs.files`, `notificationlogs`, `productreviews`, `saree_conversions`, `saveddesigns`, `stock_movements`, `tailoringdesigns`, `tailoringfabrics`, `tailoringgarments`, `tailoringsettings`, `tailoringworks`.

---

## 2. Final Prisma MySQL Schema (`prisma/schema.prisma`)

- **Provider:** `mysql`
- **Total Models:** 52 relational models (verified via `npx prisma validate` and `npx prisma generate`)
- **Customer Tables:** `Customer` (`customers`), `CustomerPhone` (`customer_phones` with `@@unique([customerId, normalized10])` preserving shared household numbers), `CustomerAddress` (`customer_addresses`), `CustomerMeasurement` (`customer_measurements`), `CustomerHistory` (`customer_history`).
- **Collation Fix Applied:** Updated `server/repositories/customerRepository.ts` `listCustomers()` search query to use parameterized `$queryRaw` with `COLLATE utf8mb4_unicode_ci LIKE` to eliminate MariaDB `1267 Illegal mix of collations` errors.
- **Connection Pool Tuning:** Updated `server/prisma.ts` default `PRISMA_POOL_LIMIT` from `10` to `3` to stay well within Hostinger's `max_connections_per_hour = 500` limit.

---

## 3. Customer Migration Report

See [customer_migration_report.md](file:///e:/Garments/scripts/migration/reports/customer_migration_report.md):
- **Actual MongoDB Customers:** 4,227
- **Reconciled MySQL Customers:** 4,227 (100% parity; 0 failed; 0 duplicate `customerId`s)
- **Shared Phone Groups:** 1,133 preserved separately without merging.

---

## 4. Full Business-Data Migration & Financial Parity

Per [reconciliation_report.json](file:///e:/Garments/scripts/migration/reports/reconciliation_report.json):
- **All 11 populated entities match 100%:** `branches` (1), `users` (1), `customers` (4,227), `orders` (13), `payments` (2), `catalogproducts` (45), `media_assets` (69), `tailors` (4), `production_jobs` (1), `orderchecklisttasks` (14), `operationalalerts` (18).
- **Financial Parity:** `grandTotal` = ₹46,400 (MongoDB) / ₹46,400 (MySQL); `amountPaid` = ₹30,150 (MongoDB) / ₹30,150 (MySQL).

---

## 5. Foreign-Key & Orphan Reconciliation

- Orders without matching master `customers` row (`rawCustomerId` preserved, `customerId` nullable): 11 (verified in `orphan_relationships_report.json`).
- Orphaned payments: 0. Orphaned media assets: 0.

---

## 6. MySQL Application Dependency Audit (Phase 5 & 7)

- **Removed Runtime Packages:** `npm uninstall mongodb mongoose` completed (`package.json` and `package-lock.json` updated).
- **Removed Obsolete Mongoose Code:** Deleted `server/models/` (19 files), `server/importCustomersFromExcel.ts`, `server/migrateLegacyOrders.ts`, `server/seedDatabase.ts`, `scripts/importInitialCustomersToMongo.ts`, `scripts/migratePublicImagesToMongo.ts`, `tests/crossDeviceOrderSync.test.ts`, and `tests/migration.test.ts`.
- **Decoupled `customerRepository.ts`:** Removed transitive import of `scripts/migration/validateSource.ts` by defining `normalizePhone10` locally in `server/repositories/customerRepository.ts`.
- **Converted Legacy Tests to MySQL:** `tests/e2eBusinessWorkflow.test.ts`, `tests/ecommerceCatalog.test.ts`, `tests/erpWorkflowCompletion.test.ts`, `tests/phase1Stabilization.test.ts`, `tests/phase3DesignStudio.test.ts`, `tests/phase5AdvancedFeatures.test.ts`, and `tests/security.test.ts`. Added `tests/customerManagementMySQL.test.ts`.
- **UI & Service Cleanup:** Updated `OrderContext.tsx` (`syncToMongoDB` → `syncToDatabase`), `SidebarNav.tsx`, `SettingsView.tsx`, `OrdersManagementView.tsx`, `BranchManagementView.tsx`, `InventoryView.tsx`, `EcommerceManagementView.tsx`, `OrderDetailModal.tsx`, `OrderReferenceImageSection.tsx`, `OrderSummaryBillingPanel.tsx`, `Page1Customer.tsx`, `CuttingDashboard.tsx`, `src/services/api.ts`, and `server/services/orderMutationService.ts`.
- **Zero Production References:** PowerShell scan across `server/`, `src/`, `tests/`, and `package.json` returned **0 matches** for `mongoose`, `MongoClient`, `MONGODB_URI`, `mongodb`, `ObjectId`, `GridFSBucket`, or `findOneAndUpdate`.

---

## 7. Verification & Test Results

Executed against isolated Hostinger MariaDB `11.8.9-MariaDB-log` test database (`u728224207_City_test`):
- `npx prisma validate` — **PASS**
- `npx prisma generate` — **PASS**
- `npx tsc --noEmit` — **PASS**
- `npm test` (`vitest run --no-file-parallelism`) — **21/21 test files PASSED, 126/126 tests PASSED**:
  - `tests/mysqlCrossDeviceSync.test.ts`: **13/13 PASS** (including all 12 cross-device scenarios + safety guard)
  - `tests/stage02Security.test.ts`: **16/16 PASS**
  - `tests/stage03SeoAndHeaders.test.ts`: **7/7 PASS**
  - `tests/media.test.ts`: **4/4 PASS**
  - `tests/mysqlMigration.test.ts`: **11/11 PASS**
  - `tests/websiteManagement.test.ts`: **6/6 PASS**
  - `tests/customerManagementMySQL.test.ts`: **1/1 PASS** (all 15 customer management workflows + historical order snapshot isolation)
  - `tests/e2eBusinessWorkflow.test.ts`: **1/1 PASS**
  - `tests/ecommerceCatalog.test.ts`: **3/3 PASS**
  - Remaining 12 unit/architecture/security suites: **64/64 PASS**
- `npm run build` — **PASS** (2,186 modules transformed, built in 6.91s)

---

## 8. Encrypted Archival Backup & MongoDB Atlas Decommissioning Status (Phase 9)

- **Fresh Snapshot Export:** `scripts/migration/snapshots/latest/` (27 collections, 4,395 documents, 69 media binaries).
- **Encrypted Archive:** `scripts/migration/backups/giriraj_garments_mongo_final_backup.enc` (12,972,912 bytes, `aes-256-gcm + gzip`)
- **Archive SHA-256:** `6b5c8d1c7aa515259116b2b8807353156c97743250a65900136bbc3c9a82dcb9`
- **Restore Round-Trip Verification:** `restoreVerified: true` (`restoredFileCount: 97`) in `scripts/migration/backups/giriraj_garments_mongo_final_manifest.json`.
- **Operational Status & Next Action:** The production application has **zero MongoDB runtime dependencies**. Note that during this session, `u728224207_City_garments` returned `ER_USER_LIMIT_REACHED` (`max_connections_per_hour = 500`) from prior runs; therefore, live `giriraj_garments` on MongoDB Atlas was **not** dropped yet so it remains safe until a final post-reset check on `u728224207_City_garments` and removal of `MONGODB_URI` from Hostinger production `.env`.

---

## 9. Final MySQL-Only Architecture

- **Express.js (`server/index.ts`, `server/routes/*`)** → **Prisma 7 (`server/prisma.ts`, `@prisma/adapter-mariadb`)** → **Hostinger MariaDB 11.8.9 (`u728224207_City_garments`)**
- **Media Vault (`server/routes/mediaRoutes.ts`, `server/services/mediaStorageService.ts`)** → **Hostinger Persistent Filesystem (`MEDIA_STORAGE_ROOT`)** + MariaDB `media_assets` metadata.
