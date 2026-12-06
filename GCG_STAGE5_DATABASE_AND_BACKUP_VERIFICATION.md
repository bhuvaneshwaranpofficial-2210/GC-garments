# GIRIRAJ CITY GARMENTS — STAGE 5 DATABASE & BACKUP VERIFICATION (AUDITS 2 & 5)

> **Audit Scope:** Strictly read-only inspection of [prisma/schema.prisma](file:///e:/Garments/prisma/schema.prisma), [prisma/migrations](file:///e:/Garments/prisma/migrations), [server/services/backupService.ts](file:///e:/Garments/server/services/backupService.ts), [server/services/mediaStorageService.ts](file:///e:/Garments/server/services/mediaStorageService.ts), and live `npx prisma migrate status` against `u728224207_City_garments`. **Zero database writes, migrations, or production media/order mutations performed.**

---

## 1. Production Database Identity & Prisma Migration Status

- **Observed Datasource (`npx prisma migrate status`, `task-20977`):**
  - Provider: `MySQL / MariaDB` (`11.8.9-MariaDB-log` observed via dev server log)
  - Database Name: `u728224207_City_garments` at host `srv1189.hstgr.io:3306` (credentials redacted)
- **Migrations Present in `prisma/migrations`:**
  1. `20261202000001_init` (Applied)
  2. `20261202000002_fulltext_indexes` (Applied)
  3. **`20261206000003_auth_sessions` — NOT YET APPLIED** (`npx prisma migrate status` exited with code `1`)

| Severity | Finding | Evidence | Prod vs Staging Status | Action Required |
|---|---|---|---|---|
| **High (Pre-Deploy Blocker)** | Migration `20261206000003_auth_sessions` has not been applied in `_prisma_migrations` on `u728224207_City_garments`. | `task-20977`: *"Following migration have not yet been applied: 20261206000003_auth_sessions"* (`exit 1`). Runtime fallback `ensureAuthSessionsTable()` uses `CREATE TABLE IF NOT EXISTS auth_sessions`, so sessions can function, but Prisma migration tracking is out of sync. | Pending on `u728224207_City_garments`. | Back up DB first, verify whether `auth_sessions` table exists via `SHOW TABLES`, run `npx prisma migrate deploy` (non-destructive), and confirm `prisma migrate status` exits `0`. |

---

## 2. Schema Parity, Integrity Constraints & Payment/Job Relationships

Verified across [prisma/schema.prisma](file:///e:/Garments/prisma/schema.prisma) and service usage:
- **Order & Payment Referential & Concurrency Guarantees:**
  - `Payment` includes unique `paymentId`, unique nullable `idempotencyKey` (`P2002` duplicate protection verified), and foreign key to `Order` (`orderId`).
  - [paymentIntegrityService.ts](file:///e:/Garments/server/services/paymentIntegrityService.ts) acquires `SELECT ... FOR UPDATE` inside `prisma.$transaction` on `orders` rows before inserting `Payment` rows.
  - Historical order `#021226001` (`₹650` bill, two `₹650 FINAL/UPI` payment rows totaling `₹1,300`) remains untouched and is flagged by [erpAnalyticsService.ts](file:///e:/Garments/server/services/erpAnalyticsService.ts) (`OVERPAYMENT_EXCEEDS_TOTAL`).
- **`ProductionJob` Relationships:**
  - `ProductionJob` keys deterministically by unique `jobId` (`B-<orderId>`, `L-<orderId>`, etc.) with `orderId` indexing.
  - `syncProductionJobProgressFromOrder()` ([productionJobService.ts](file:///e:/Garments/server/services/productionJobService.ts)) updates `assignedDepartment`, `productionStatus`, `fulfillmentStatus`, and transitions upon `PUT /api/orders/:id`. Verified in [stage5WorkflowAndPipeline.test.ts](file:///e:/Garments/tests/stage5WorkflowAndPipeline.test.ts) on isolated test DB (`TEST_DATABASE_URL`).
- **Connection Pool Discipline:**
  - Hostinger MariaDB enforces a `500/hr` `max_connections_per_hour` limit. `PRISMA_POOL_LIMIT` is set in `.env`, and automated integration suites (`npx vitest run --no-file-parallelism`) pass completely without hitting pool exhaustion (`40/40` files in `193.36s`).

---

## 3. Backup Integrity & Restore-Test Evidence

- **Implemented Application Backup ([backupService.ts](file:///e:/Garments/server/services/backupService.ts)):**
  - Exports tables (`orders`, `payments`, `productionJobs`, `customers`, etc.) to `database-snapshot.json` plus copies media files and computes SHA-256 checksums (`manifest.json`), with automated verification (`verifyBackupIntegrity()` — dry-run JSON parse + SHA-256 verification).
  - Verified against isolated test data in [stage4MasterSuite.test.ts](file:///e:/Garments/tests/stage4MasterSuite.test.ts) (`Stage 4F — detects tampering`).
- **Critical Gap Identified:**
  - **Severity:** `High (Pre-Deploy Blocker)`
  - **Evidence:** Local workspace check (`task-20974` & `task-20975`) confirmed **`STAGE4_BACKUP_DIR` is not set in `.env`** and no `.private_backups/` snapshot exists locally (`Only .local_private_media` & `dist` exist). Furthermore, `verifyBackupIntegrity()` validates JSON snapshot checksums — it does **not** perform a full SQL restore into a disposable database.
  - **Recommended Action:** Immediately prior to any approved Hostinger production rollout:
    1. Execute a full native `mysqldump` SQL export of `u728224207_City_garments` (via Hostinger hPanel / SSH) + archive production `MEDIA_STORAGE_ROOT`.
    2. Test-restore that `.sql` dump into a **separate disposable test database** (never production!) and verify row counts (`orders`, `payments`, `customers`, `media_assets`, `catalog_products`) before touching production files or running `prisma migrate deploy`.

---

## 4. Media Storage & Hostinger Audit (Audit 5)

| Check | Evidence Verified | Status | Notes / Production Action |
|---|---|---|---|
| **Non-Deploy Persistent Path Enforcement** | [mediaStorageService.ts:51–68](file:///e:/Garments/server/services/mediaStorageService.ts#L51-L68): `resolveMediaStorageRoot()` throws an explicit error if `MEDIA_STORAGE_ROOT` contains `/hbuilds/` or `/public_html/`. | **PASS (Code Guard Active)** | Prevents Hostinger deploy cleanups from wiping uploaded media binaries. |
| **Local vs Production Path** | Local `.env` sets `MEDIA_STORAGE_ROOT`; local directory `.local_private_media` holds test/dev assets (`task-20974`). | **Requires Prod Verification** | Confirm live Hostinger `MEDIA_STORAGE_ROOT` points to persistent storage outside `hbuilds` and `public_html` with RW permissions for Node user. |
| **Asset Retrieval, ETag Replacement & Access Control** | [server/index.ts:206](file:///e:/Garments/server/index.ts#L206) mounts `/api/media`; verified in [assetManagementConsistency.test.ts](file:///e:/Garments/tests/assetManagementConsistency.test.ts) (`?v=2` replacement + ETag `304` + audit). `PUBLIC_MEDIA_CATEGORIES` restricts unauthenticated public streaming to public categories only (`mediaStorageService.ts:23-31`). | **PASS (Verified Staging)** | Private `ORDER_REFERENCE` / `DESIGN_STUDIO` images remain auth-gated. |
| **Build Cleanup Safety (`npm run build`)** | [package.json:13](file:///e:/Garments/package.json#L13) build script only writes `dist/` and deletes `dist/sitemap.xml` — never touches `MEDIA_STORAGE_ROOT` or `.local_private_media`. | **PASS** | Safe against deploy cleanups when `MEDIA_STORAGE_ROOT` is outside deploy tree. |
| **Storefront Broken-Image Fallbacks** | [ProductDetailPage.tsx](file:///e:/Garments/src/public-site/ProductDetailPage.tsx) & [ProductCard.tsx](file:///e:/Garments/src/public-site/ProductCard.tsx) implement `onError` handlers avoiding broken image boxes. | **PASS (Staging)** | Live production still runs older bundle until approved deploy. |
