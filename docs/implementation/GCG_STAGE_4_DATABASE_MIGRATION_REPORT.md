# Giriraj City Garments — Stage 4 Database & Migration Report

**Verification Date:** 2026-12-06  
**Target Engine:** Hostinger MariaDB `11.8.9-MariaDB-log` via Prisma ORM (`@prisma/client` v7.10.1)

---

## 1. Schema & Migration Changes Applied

All Stage 4 database changes are strictly additive, non-destructive, and preserve existing customer, order, payment, catalog, and media rows.

| Item | Path / Identifier | Purpose | Status |
|---|---|---|---|
| **Prisma Model** | `model AuthSession` (`@@map("auth_sessions")`) in `prisma/schema.prisma` | Stores multi-domain persistent session metadata, SHA-256 `refreshTokenHash`, `tokenFamilyId`, device/browser label, first/last IPs, trusted device/counter flags, sliding/absolute expiries, and revocation reasons | Applied (`npx prisma generate` passed) |
| **Additive SQL Migration** | `prisma/migrations/20261206000003_auth_sessions/migration.sql` | Creates `auth_sessions` table and indexes (`session_id`, `refresh_token_hash`, `(actor_type, actor_id, revoked_at)`, `token_family_id`, `expires_at`) | Created & backed by runtime `ensureAuthSessionsTable()` (`CREATE TABLE IF NOT EXISTS`) |
| **SiteContent Operational Keys** | `SiteContent` (`key` PK, `section`, `dataJson`) | Additive JSON stores using existing `SiteContent` model without schema churn: `STAGE4_CUSTOMER_IMPORT_HISTORY` (`STAGE4_IMPORT`), `STAGE4_TAILOR_WAGE_LEDGER` (`STAGE4_WAGES`), `STAGE4_BACKUP_STATUS` (`STAGE4_BACKUP`), `TRUSTED_SHOP_IPS` (`SECURITY`) | Verified in tests & schema |
| **Notification Deduplication** | `NotificationLog.idempotencyKey` (`@unique`) | Reused for Stage 4D abandoned cart (`ABANDONED_CART:<customerId>:<dateBucket>`) and Stage 4E production notifications (`PROD_NOTIF:<orderId>:<eventType>:<dateBucket>`) | Verified against MariaDB |

---

## 2. Live Customer Sync Execution (`M314`–`M318`)

Executed single-connection sync verification against MariaDB from `src/data/initialCustomers.json`:
- **Database Health Check:** Connected (`version: '11.8.9-MariaDB-log'`).
- **Updated Records (`UPDATED_OLD_RNO`):**
  - `M314` — `Malarvizhi P` → `oldRNo: 'CM079'`
  - `M315` — `Monisha. d` → `oldRNo: 'CM080'`
  - `M316` — `Manvizhi` → `oldRNo: 'CM081'`
  - `M317` — `Meena` → `oldRNo: 'CM082'`
  - `M318` — `Madhumathi. S` → `oldRNo: 'CM083'`

---

## 3. Query & Collation Hardening

- **Collation Mix Fix (`SQLSTATE 1267`):** Standardized raw `LIKE` predicates in `server/repositories/customerRepository.ts` (`listCustomers`) and `server/index.ts` (`/api/customers/search`) using explicit `COLLATE utf8mb4_unicode_ci`.
- **Phone Match Safety:** Eliminated Prisma `endsWith` (`LIKE`) collation error on `CommerceCustomer.primaryPhone` in `server/services/productionNotificationService.ts` by querying exact candidates `{ in: [phoneDigits, '+91' + phoneDigits, '91' + phoneDigits] }`.
- **BigInt Serialization Fix:** Added `(_, v) => (typeof v === 'bigint' ? v.toString() : v)` replacer to `server/services/backupService.ts` snapshot serialization so tables with `BigInt` columns serialize cleanly without runtime errors.
