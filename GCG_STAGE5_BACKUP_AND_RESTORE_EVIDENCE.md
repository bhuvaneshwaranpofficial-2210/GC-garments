# GIRIRAJ CITY GARMENTS — STAGE 5 BACKUP & RESTORE EVIDENCE

*(Formal Phase 8 delivery consolidating Phase 3 [GCG_STAGE5_VERIFIED_BACKUP_EVIDENCE.md](file:///e:/Garments/GCG_STAGE5_VERIFIED_BACKUP_EVIDENCE.md) and Phase 4 Prisma reconciliation evidence.)*

---

## 1. Native Production SQL Backup (`u728224207_City_garments`)

- **Backup Timestamp (UTC):** `2026-12-06T18:14:30.049Z` (`2026-12-06 23:44:30 IST`)
- **Database Identity:** `u728224207_City_garments` at `srv1189.hstgr.io:3306`
- **Dump Artifact Location:** `e:\Garments\.private_backups\u728224207_City_garments_backup_2026-12-06T18-14-29-900Z.sql` (outside deploy bundle, excluded via `.gitignore`)
- **File Size:** `2,101,742` bytes
- **SHA-256 Checksum:** `1817d91a84ca971f8bf2df0b27e5b95888246ea086461b1e02d10613e795cffe` (recorded in `.sql.sha256`)
- **Contents:** All `87` InnoDB base tables (`DROP TABLE IF EXISTS` + `SHOW CREATE TABLE` schema, primary keys, unique constraints, foreign keys, secondary indexes + `INSERT INTO` row data wrapped in `SET FOREIGN_KEY_CHECKS`).

---

## 2. Disposable Isolated Restore Test (`u728224207_City_test`)

- **Safety Guardrail Enforced:** Pre-flight hostname/database comparison confirmed `u728224207_City_test !== u728224207_City_garments`; zero restore statements ran against production.
- **Restore Verification Results (`task-21166`, exit `0`):**
  - **Restored Tables:** `87 / 87` (`100%`)
  - **Constraint Parity (`PRIMARY KEY`, `UNIQUE`, `FOREIGN KEY`):** `200 / 200` groups (`exactMatch: true`)
  - **Index Parity (`STATISTICS`):** `87 / 87` table index groups (`exactMatch: true`)
  - **Row-Count Parity (`100%` across all 87 tables):**
    - `customers`: `4,236 / 4,236`
    - `customer_addresses`: `4,232 / 4,232`
    - `customer_phones`: `5,428 / 5,428`
    - `customer_measurements`: `2,409 / 2,409`
    - `customer_history`: `1,865 / 1,865`
    - `orders`: `2 / 2` (`#021226001` overpaid `₹1,300 / ₹650` & `#061226001` partial `₹1,000 / ₹2,360` intact)
    - `payments`: `3 / 3` (`PAY-1796209346800-560`, `PAY-1796209669482-45`, `PAY-1796538589376-508`)
    - `production_jobs`: `1 / 1`
    - `products`: `46 / 46` (`45` published, `1` archived)
    - `categories`: `8 / 8`
    - `product_gallery_images`: `45 / 45`
    - `media_assets`: `77 / 77` (`50` active, `27` soft-deleted)
    - `auth_sessions`: `235 / 235`
    - `activity_logs`: `390 / 390`
    - `notification_logs`: `40 / 40`
    - `staff_users`: `16 / 16`
    - `tailors`: `4 / 4` (`active: 0`)

---

## 3. Media Archive & Hostinger Storage Status

- **Local Workspace Media Archive (`.local_private_media`):**
  - Archived to `e:\Garments\.private_backups\media_archive_2026-12-06T18-14-29-900Z`
  - **Files Archived:** `74` files; `manifest.json` SHA-256: `6905d04817adbf7dd58e734d0af4c4595ab54eb6aeef683d807f09b563705b59`
  - **DB Reference Resolution:** `74 / 77` rows in `media_assets` matched files/checksums in the archived local store.
  - **Unmatched `3 / 77` Rows Identified (`task-21217`):** Verified all `3` are active (`is_deleted = 0`) private `ORDER_REFERENCE` media records tied to orders created/uploaded directly on the live Hostinger server.
- **Required Hostinger Action Before Deploy:** Because Hostinger SSH/hPanel access was unavailable from this workstation, run `tar -czf ~/media_backup_$(date +%F).tar.gz <HOSTINGER_MEDIA_STORAGE_ROOT>` on Hostinger prior to deploying `v5.0.0-rc1-20261206`.

---

## 4. Phase 4 Prisma Migration Reconciliation (`20261206000003_auth_sessions`)

- **Pre-Reconciliation Live Inspection (`inspect_prod_auth_sessions.mjs`, `task-21202`):**
  - `_prisma_migrations` recorded `20261202000001_init` and `20261202000002_fulltext_indexes`, missing `20261206000003_auth_sessions`.
  - `SHOW CREATE TABLE auth_sessions` confirmed the live `auth_sessions` table **already existed** (`235` active/historical rows, `AUTO_INCREMENT=236`) created by runtime `CREATE TABLE IF NOT EXISTS` (`ensureAuthSessionsTable()`), with 100% column, type, nullability, default, primary key, unique index (`auth_sessions_session_id_key`, `auth_sessions_refresh_token_hash_key`), and secondary index (`auth_sessions_actor_type_actor_id_revoked_at_idx`, `auth_sessions_token_family_id_idx`, `auth_sessions_expires_at_idx`) parity against [prisma/migrations/20261206000003_auth_sessions/migration.sql](file:///e:/Garments/prisma/migrations/20261206000003_auth_sessions/migration.sql).
- **Non-Destructive Reconciliation Executed (`task-21206`):**
  - `npx prisma migrate resolve --applied 20261206000003_auth_sessions` -> **`Migration 20261206000003_auth_sessions marked as applied.`**
  - `npx prisma migrate status` -> **`3 migrations found in prisma/migrations — Database schema is up to date!`** (exit `0`)
  - `npx prisma generate` -> **`Generated Prisma Client (v7.10.1)`**
