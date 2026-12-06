# GIRIRAJ CITY GARMENTS — STAGE 5 VERIFIED BACKUP & RESTORE EVIDENCE (BLOCKER B-3)

> **Status:** **SQL Backup & Isolated Restore PASSED (Verified)** | **Live Hostinger `MEDIA_STORAGE_ROOT` Filesystem Archive: BLOCKED ON HOSTINGER SSH/HPANEL ACCESS**

---

## 1. Backup Metadata & Cryptographic Integrity

| Field | Verified Evidence |
|---|---|
| **Source Production Database** | `u728224207_City_garments` (`srv1189.hstgr.io:3306`) |
| **Disposable Restore Target** | `u728224207_City_test` (`srv1189.hstgr.io:3306`) |
| **Timestamp (UTC)** | `2026-12-06T18:14:30.049Z` (`2026-12-06 23:44:30 IST`) |
| **Native SQL Dump File** | `e:\Garments\.private_backups\u728224207_City_garments_backup_2026-12-06T18-14-29-900Z.sql` (outside deploy bundle, `.gitignore`-excluded) |
| **SQL Dump Size** | `2,101,742` bytes (`~2.00 MiB`) |
| **SQL Dump SHA-256** | `1817d91a84ca971f8bf2df0b27e5b95888246ea086461b1e02d10613e795cffe` (checksum sidecar `.sql.sha256` saved alongside) |
| **Local Media Archive Dir** | `e:\Garments\.private_backups\media_archive_2026-12-06T18-14-29-900Z` |
| **Local Media Files Archived** | `74` files (`.local_private_media`), `manifest.json` SHA-256: `6905d04817adbf7dd58e734d0af4c4595ab54eb6aeef683d807f09b563705b59` |
| **Git Exclusion Check** | Verified `.private_backups/` and `*.sql` excluded from Git commits (`0` dump files staged or tracked in `v5.0.0-rc1-20261206`) |

---

## 2. Isolated Disposable Restore Verification (`u728224207_City_test`)

Executed via [stage5_sql_backup_and_restore_test.mjs](file:///C:/Users/bogan/.gemini/antigravity/brain/f5068cf7-6ae9-4244-afa2-f053eee2a5bb/scratch/stage5_sql_backup_and_restore_test.mjs) (`task-21166`, exit code `0`) with an explicit abort guard rejecting any run where `TEST_DATABASE_URL` matches `u728224207_City_garments`.

### Schema, Constraints & Index Parity
- **Tables Restored:** `87 / 87` base tables (`100%` match)
- **Constraint Parity (`information_schema.TABLE_CONSTRAINTS`):** `200 / 200` constraint groups (`exactMatch: true` — Primary Keys, Unique Constraints, and Foreign Keys preserved intact)
- **Index Parity (`information_schema.STATISTICS`):** `87 / 87` table index groups (`exactMatch: true` — including `orders` 11 indexes, `payments` 6 indexes, `auth_sessions` 6 indexes, `media_assets` 6 indexes, `products` 6 indexes)

### Critical Business Table Row-Count Parity (`Prod vs Restored Disposable DB`)

| Table | Production Rows (`u728224207_City_garments`) | Restored Rows (`u728224207_City_test`) | Parity |
|---|---|---|---|
| `customers` | `4,236` | `4,236` | EXACT MATCH |
| `customer_addresses` | `4,232` | `4,232` | EXACT MATCH |
| `customer_phones` | `5,428` | `5,428` | EXACT MATCH |
| `customer_measurements` | `2,409` | `2,409` | EXACT MATCH |
| `customer_history` | `1,865` | `1,865` | EXACT MATCH |
| `orders` | `2` | `2` | EXACT MATCH |
| `order_items` | `2` | `2` | EXACT MATCH |
| `order_checklist_tasks` | `14` | `14` | EXACT MATCH |
| `payments` | `3` | `3` | EXACT MATCH |
| `production_jobs` | `1` | `1` | EXACT MATCH |
| `media_assets` | `77` (`50` active, `27` deleted) | `77` | EXACT MATCH |
| `products` | `46` | `46` | EXACT MATCH |
| `product_gallery_images` | `45` | `45` | EXACT MATCH |
| `categories` | `8` | `8` | EXACT MATCH |
| `site_contents` | `123` | `123` | EXACT MATCH |
| `staff_users` | `16` | `16` | EXACT MATCH |
| `tailors` | `4` (`active: 0`) | `4` | EXACT MATCH |
| `auth_sessions` | `235` | `235` | EXACT MATCH |
| `activity_logs` | `390` | `390` | EXACT MATCH |
| `notification_logs` | `40` | `40` | EXACT MATCH |
| `commerce_orders` / `commerce_payments` | `1` / `1` | `1` / `1` | EXACT MATCH |
| `_prisma_migrations` | `3` (pre-reconcile; now `4` rows / `3` migrations after B-2) | `3` | EXACT MATCH |
| **All Other 65 Tables** | All remaining tables | Exact match | **87/87 EXACT MATCH** |

---

## 3. Financial & Media Verification Inside Restored Snapshot

- **Historical Overpaid Order `#021226001` Intact:** `grand_total: 650.00`, `amount_paid: 1300.00`, `balance_amount: 0.00`, `payment_status: PAID`, linked to `2` verified UPI payments (`₹650.00` each).
- **Order `#061226001` Intact:** `grand_total: 2360.00`, `amount_paid: 1000.00`, `balance_amount: 1360.00`, `payment_status: PARTIAL`, linked to `1` verified CASH advance payment (`₹1,000.00`).
- **Media Asset Reference Resolution (Local Archive vs Production Host Gap):**
  - `74 / 77` database `media_assets` rows resolve to files/checksums in the archived `.local_private_media` store (`media_archive_2026-12-06T18-14-29-900Z`).
  - `3 / 77` rows are not present in `.local_private_media` (consistent with `3` private `ORDER_REFERENCE` uploads or live-server uploads stored under Hostinger's server-side `MEDIA_STORAGE_ROOT`).
  - **Access-Gated Action Required Before Live Deploy:** Archive Hostinger's live server `MEDIA_STORAGE_ROOT` directory directly on the Hostinger host via SSH/hPanel File Manager before pushing the new Node.js release bundle.
