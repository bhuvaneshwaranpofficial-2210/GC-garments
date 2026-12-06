# GIRIRAJ CITY GARMENTS — STAGE 6 DATABASE & MIGRATION REPORT

**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation`  
**Stage 5 Frozen Release Tag:** `v5.0.0-rc1-20261206`  
**Isolated Verification Database:** `u728224207_City_test`  
**Production Database (Untouched):** `u728224207_City_garments`  

---

## 1. Stage 6 Schema Additions (`prisma/schema.prisma`)

Migration folder: `prisma/migrations/20261207000003_stage6_ecommerce_automation_seo/migration.sql`

All Stage 6 DDL statements are **strictly additive** (`ADD COLUMN IF NOT EXISTS`, `CREATE UNIQUE INDEX IF NOT EXISTS`, `CREATE TABLE IF NOT EXISTS`) with zero destructive drops or column rewrites:

1. **`products` (`CatalogProduct`):**
   - `slug VARCHAR(180) NULL`
   - Unique index `products_slug_key` on `products(slug)` for canonical storefront URL resolution and dynamic sitemap entries.
2. **`commerce_orders` (`CommerceOrder`):**
   - `attribution_source VARCHAR(64) NULL`
   - `attribution_medium VARCHAR(64) NULL`
   - `attribution_campaign VARCHAR(120) NULL`
   - `landing_page VARCHAR(255) NULL`
3. **`commerce_carts` (`CommerceCart`):**
   - Stores server-authoritative customer bags (`cart_id` PK, `customer_id` unique, `customer_phone`, `items_json`, `subtotal DECIMAL(12,2)`, `status` default `'ACTIVE'`, `abandoned_reminder_sent_at`, `reminder_count`, `attribution_json`, timestamps, index on `(status, updated_at)`).
4. **`newsletter_subscribers` (`NewsletterSubscriber`):**
   - Stores footer/newsletter signups (`subscriber_id` PK, `email` unique, `status` default `'SUBSCRIBED'`, `source`, `consent_timestamp`, `unsubscribed_at`, `unsubscribe_token` unique, timestamps, index on `(status, created_at)`).
5. **`post_delivery_review_invites` (`PostDeliveryReviewInvite`):**
   - Enforces one-invite-per-order (`invite_id` PK, `order_id` unique, `customer_id`, `recipient_phone`, `channel` default `'WHATSAPP'`, `status` default `'SENT'`, `sent_at`, `created_at`, index on `(status, sent_at)`).

---

## 2. Database Safety & Prisma Client Alignment

During verification against `u728224207_City_test`, several pre-existing runtime/route field mismatches against `prisma/schema.prisma` were identified and repaired:

- `server/routes/customer/shared.ts` (`applyOrderInventoryAndLedgerTx`):
  - `CommerceInventoryItem` updates aligned to schema columns `onHandQty` and `reservedQty`.
  - `CommerceOrderAddress` inserts aligned to schema columns `recipient` and `fullAddress`.
  - `CommerceOrderStatusHistory` inserts aligned to schema columns `fromState`, `toState`, `actor`, and `note`.
  - `CommerceRevenueLedger` inserts aligned to schema columns `entryId`, `orderId`, `entryType`, and `amount`.
- `server/routes/customer/paymentRoutes.ts` (retry payment settlement branch):
  - Aligned `CommerceOrderStatusHistory` (`fromState`, `toState`, `actor`) and `CommerceRevenueLedger` (`entryType`, `amount`).
- `server/routes/erpRoutes.ts` (`GET /api/public/track` commerce branch):
  - Aligned `CommerceOrderStatusHistory` select (`fromState`, `toState`, `actor`, `note`, `createdAt`) and `CommerceShipment` select (`fulfillmentStatus`, `carrier`, `trackingNumber`, `updatedAt`).

---

## 3. Environment Isolation Compliance

- Applied `20261207000003_stage6_ecommerce_automation_seo` strictly to `u728224207_City_test` and regenerated Prisma Client (`npx prisma generate`).
- `u728224207_City_garments` was **never migrated or mutated** during Stage 6 implementation and testing.
- Production rollout must run `npx prisma migrate deploy` (or apply the idempotent DDL in `prisma/migrations/20261207000003_stage6_ecommerce_automation_seo/migration.sql` after a verified backup) upon owner release sign-off.
