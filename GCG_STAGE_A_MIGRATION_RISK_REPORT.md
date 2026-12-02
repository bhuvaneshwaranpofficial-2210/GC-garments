# GIRIRAJ CITY GARMENTS — STAGE A: MIGRATION RISK & CROSS-DEVICE SYNC REPORT

**Audit Date:** 2026-12-02  
**Risk Scope:** MongoDB Atlas -> Hostinger MariaDB migration + Hostinger persistent image storage + Cross-Device Order Synchronisation

---

## 1. Cross-Device Synchronisation Root Cause Verdict (Must Not Wait on SQL Migration)

Our root-cause audit (`GCG_CROSS_DEVICE_SYNC_ROOT_CAUSE_REPORT.md`) and 12-scenario multi-device test suite (`tests/crossDeviceOrderSync.test.ts`) proved conclusively:

- **MongoDB vs. SQL was NOT the cause of the cross-device order visibility failure.** Orders created on Device A *were* already persisting in `giriraj_garments` (e.g., `021226001`, `011226001`).
- The failure originated from:
  1. **Frontend dead `localStorage` flag (`giriraj_staff_logged_in`):** Device B never called `GET /api/orders`.
  2. **Silent API failure & optimistic fake-success state:** Failed writes stayed trapped in Device A `localStorage`.
  3. **Production RBAC `403` mismatch:** `CUTTING`/`STITCHING`/`QC`/`DISPATCH` roles called `POST /api/orders` (`create: false`) instead of `PUT /api/orders/:id` (`update: true`).
  4. **Missing CDN `Cache-Control: no-store, private` headers behind Hostinger `hcdn`**.
  5. **Client-only bill number collision & missing order branch scoping**.
  6. **Broken public tailoring / checkout handlers**.
- **Critical Principle:** Migrating to MariaDB/Prisma does **not** fix cross-device sync automatically unless **every one of those API, RBAC, branch-filtering, caching, and React state guarantees is carried into the Prisma/Express backend**. All 12 automated cross-device sync scenarios must be ported to run against MariaDB and pass 100% before cutover.

---

## 2. Migration & Infrastructure Risk Register

| Risk ID | Category | Severity | Verified Evidence / Cause | Mitigation / Control Gate |
|---|---|---|---|---|
| **RSK-01** | Hostinger Shared Web App Storage Volatility | **CRITICAL** | `.htaccess` uses `hbuilds/current`; build logs run `"Syncing public_html"`; `lsnode` exits every 300s idle; official Hostinger Web App docs mark local runtime disk as non-guaranteed across container recycles/deploys. | Execute mandatory 7-step canary validation via SFTP (`195.35.44.131:65002`) + deploy + rollback before moving any image. If any check fails, migrate runtime to **Hostinger KVM VPS** (or temporary MariaDB `media_blobs` within 3GB quota). Never store uploads in `hbuilds/current` or `public_html`. |
| **RSK-02** | Hostinger MariaDB `3,072 MB` Database Size Quota | **HIGH** | `hosting_databases_list` verifies `u728224207_City_garments` has `max_size_mb: 3072`. | Store binaries on persistent Hostinger filesystem, NOT in SQL `LONGBLOB` permanently. Enforce 15 MB upload ceiling, magic-byte validation, and media quota telemetry in Admin diagnostics. |
| **RSK-03** | Unmasked Connection / Credential Exposure & Open `%` Remote IP | **HIGH** | Live setup screenshots showed raw password and `Any IP address (%)` remote access enabled on `srv1189.hstgr.io:3306`. | Wait for user rotation of MariaDB password after cutover; switch Remote MySQL IP rule from `%` to `localhost` / specific deployment IP once ETL completes; store credentials only in Hostinger encrypted env vars, never in Git. |
| **RSK-04** | Orphaned Legacy IDs Blocking Strict SQL Foreign Keys | **HIGH** | `orders` may link to `WEB-...` guest IDs absent from `customers` (4,227 rows); `operationalalerts` (18) and `orderchecklisttasks` (14) must match existing `orders.id` (12). | Pre-ETL dry-run validator script inspects every `order.customer.customerId`, `payment.orderId`, `alert.orderId`, and `task.orderId`; resolves/quarantines orphans before enabling strict `FOREIGN KEY` constraints. |
| **RSK-05** | `payments` Unique Index with Empty `transactionReference` | **MEDIUM** | MongoDB uses `partialFilterExpression: { transactionReference: { $gt: '' } }`; MariaDB lacks partial indexes. | Normalize `""` -> SQL `NULL` across `transaction_reference` and `idempotency_key` before import and inside all Prisma write services. |
| **RSK-06** | Lossy Measurement Type Casting (`""` vs `number` vs `rawMeasurements`) | **MEDIUM** | Live Atlas `orders` contain both `number` and `string` values in measurement keys plus `measurements.rawMeasurements` (`strict: false`). | Convert numeric values into `DECIMAL(6,2)` (and empty strings to `NULL`), AND preserve original unparsed strings in `raw_measurements_json` and `measurement_custom_fields.value_str`. |
| **RSK-07** | Concurrent `lsnode` Request Cold Starts & Race Conditions | **MEDIUM** | Live logs show `lsnode` restarts after 300s idle; Prisma cold connect + bill-number generation under concurrent devices can race. | Configure single global `PrismaClient` with connection pool limits compatible with Hostinger `unlimited_v6` NPROC; use transactional row-locking / duplicate-retry (`P2002`) for sequential IDs (`DDMMYY###`, `A001`). |
| **RSK-08** | No Permanent Dual-Write Split-Brain | **HIGH** | Dual-writing MongoDB + MariaDB creates silent divergence across devices. | Enforce strict single authoritative DB at every cutover step: MongoDB authoritative pre-cutover -> brief maintenance read-only export/verify -> atomic env/code switch to MariaDB -> MongoDB retained strictly read-only for 14-day emergency rollback window. |

---

## 3. Rollback & Recovery Strategy

1. **Pre-Cutover Immutable Snapshot:** Export compressed `mongodump` / JSON snapshot of all 27 collections + SHA-256 manifest of all 68 media binaries before any write touches MariaDB or Hostinger FS.
2. **Instant Read-Only Emergency Rollback (If Cutover Verification Fails):**
   - MongoDB Atlas remains **unmodified and untouched** during cutover testing.
   - Reverting Hostinger Git branch/commit + restoring `MONGODB_URI` & `DB_PASSWORD` env vars and restarting Node returns production to verified Stage 02/03/Sync-hardened MongoDB state in < 2 minutes (noting any brand-new orders created strictly during the brief cutover window must be reconciled via `/api/sync` export before reopening).
