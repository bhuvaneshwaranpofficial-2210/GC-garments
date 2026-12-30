# GIRIRAJ CITY GARMENTS — DATABASE & DATA PROTECTION AUDIT

**Date:** December 30, 2026  
**Database Engine:** Hostinger MariaDB (`u728224207_City_garments`) via Prisma 7 + `@prisma/adapter-mariadb`  
**Media Storage:** Backblaze B2 (`gc-fashions`, `us-east-005`) with `MediaAsset` MariaDB metadata & SHA-256 verification

---

## 1. Live Schema & Row Inventory (Verified Dec 30, 2026)

- **Total Tables:** **103** (102 Prisma models + `_prisma_migrations`)
- **Total Rows Verified in Encrypted Full Backup:** **16,843 rows** across all 103 tables
- **Key Domain Counts:**
  - `shop_customers`: 4,468 | `shop_customer_measurements`: 17 | `shop_orders`: 9
  - `customers`: 4,417 | `customer_phones`: 5,582 | `customer_measurements`: 15 | `customer_addresses`: 10 | `customer_history`: 251
  - `orders`: 10 | `order_items`: 22 | `order_garment_specs`: 22 | `order_garment_materials`: 22 | `measurement_snapshots`: 10 | `measurement_custom_fields`: 60 | `production_jobs`: 13
  - `products`: 46 | `categories`: 8 | `product_variants`: 1 | `commerce_customers`: 2 | `commerce_orders`: 1 | `commerce_carts`: 13 | `commerce_payments`: 1 | `commerce_revenue_ledger`: 1
  - `media_assets`: 141 | `site_contents`: 239
  - `staff_users`: 18 | `roles`: 11 | `permissions`: 11 | `role_permissions`: 57 | `user_branch_access`: 18 | `commerce_admin_users`: 2 | `branches`: 2
  - `tailoring_garments`: 12 | `tailoring_works`: 6 | `tailors`: 4
  - `activity_logs`: 737 | `auth_sessions`: 383 | `notification_logs`: 226 | `operational_alerts`: 24

---

## 2. Transactions, Locking & Duplicate Prevention

| Mechanism | Status | Evidence |
|---|---|---|
| Payment Integrity (`SELECT ... FOR UPDATE` + `@unique idempotencyKey`) | **COMPLETE** | `server/services/paymentIntegrityService.ts:116-291` |
| Order & Handoff Idempotency (`@unique idempotencyKey`) | **COMPLETE** | `Order`, `CommerceOrder`, `ErpCommerceHandoff`, `NotificationLog`, `WhatsAppCampaign`, `WhatsAppCampaignRecipient` |
| Atomic Stock Decrement (`stock: { gte: qty }`) | **COMPLETE** | `server/routes/customer/shared.ts:228-239`, `erpRoutes.ts:1048`, `commerceOpsRoutes.ts:421` |
| Sequence Allocation Locks (`FOR UPDATE`) | **PARTIALLY IMPLEMENTED** | Used in `orderRepository.ts:464` & `customerRepository.ts:491`; `shopOrderRoutes.ts:15,37` allocates `SH...` bill numbers without a `FOR UPDATE` lock (mitigated by `clientOrderKey` idempotency, recommended future lock). |
| Prisma Schema Runtime Mismatches | **COMPLETE (Fixed Dec 30)** | Fixed `CommercePayment.paidAt`, `CommerceOrderStatusHistory.fromState/toState/actor`, `CommerceRevenueLedger.entryType/amount`, and `Customer.addresses.areaLocation` in `paymentRoutes.ts`, `tailoringWorkflowRoutes.ts`, and `walkinIntakeRoutes.ts`. |

---

## 3. Backblaze B2 Media Storage Verification

- **Config:** `B2_ENABLED=true`, `B2_BUCKET_NAME=gc-fashions`, `B2_ENDPOINT=https://s3.us-east-005.backblazeb2.com`, signed URL TTL `300s`.
- **Integrity:** AWS SigV4 signing, `Content-MD5`, `x-amz-meta-sha256`, post-upload `HEAD` verification with orphan rollback, magic-byte validation (JPG/PNG/WEBP only), 409 reference-integrity delete guard.
- **Fixed Dec 30:** `auditMediaReferences()` (`server/services/mediaStorageService.ts:654`) no longer flags `storageType === 'BACKBLAZE_B2'` records as `missingOnDisk`.

---

## 4. Automated Encrypted Backups & Verification (Upgraded Dec 30)

- **Previous Gap:** `server/services/backupService.ts` only dumped 8 of 103 tables to local `.private_backups/`.
- **Implemented Dec 30 (`scripts/backup-mariadb.ts`, `npm run backup:db`):**
  - Strictly **read-only** against MariaDB — dynamically discovers and exports **all 103 base tables**.
  - Compresses via `gzip` and encrypts with **AES-256-GCM** (`BACKUP_ENCRYPTION_KEY`) + SHA-256 manifest.
  - Supports off-site upload to Backblaze B2 (`backups/db/YYYY-MM/*.json.gz.enc`) via `--upload-b2` (`b2PutObject`).
  - Supports non-destructive integrity verification (`--verify <archive>`).
- **Verified Execution (Dec 30, 2026 11:00:25Z):**
  - Archive: `.private_backups/full/gcg-full-backup-2026-12-30T11-00-25-104Z.json.gz.enc` (gitignored)
  - Tables: **103 / 103** | Rows: **16,843**
  - Plain JSON: `5,583,726` bytes → Gzip: `438,020` bytes → Encrypted: `438,052` bytes
  - SHA-256: `3b784d806686b900454403cdd43deee963e3fa05c82b93213b5db1bfe5adf615`
  - Decrypt + Gunzip + JSON Parse Verification: **`verified: true` (`ok: true`)**
- **Next Operational Step:** Schedule `npm run backup:db -- --upload-b2` as a daily Hostinger OS cron job and perform a periodic isolated restore drill against a staging database (never production).
