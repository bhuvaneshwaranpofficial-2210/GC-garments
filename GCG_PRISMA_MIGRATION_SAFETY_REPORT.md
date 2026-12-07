# GCG Prisma Migration Safety Report

**Datasource Inspected:** MySQL (`u728224207_City_garments` at `srv1189.hstgr.io:3306`) via `prisma/schema.prisma`.
**Execution Status:** Read-only `npx prisma migrate status` only. **No production migration executed.**

---

## 1. Detailed Inspection of the Three Pending Migrations

| Migration | Exact SQL Objects Created | Preserves Existing Data? | Unique Constraint / FK Risk | Additive & Backward-Compatible? |
|---|---|---|---|---|
| `20261207000004_msg91_whatsapp_campaigns` | Tables `whatsapp_templates`, `whatsapp_campaigns`, `whatsapp_campaign_recipients`, `whatsapp_message_events` (`CREATE TABLE IF NOT EXISTS`); unique indexes on `(provider, template_name, language)`, `idempotency_key`, `(campaign_id, normalized_phone)`, `webhook_event_id`; FK `whatsapp_campaign_recipients.campaign_id -> whatsapp_campaigns.campaign_id` | Yes — creates new tables only | None — new empty tables; FK is internal to newly created tables | Yes — additive; previous release ignores these tables |
| `20261207000005_complete_customer_auth` | Tables `external_auth_accounts` (`id`, `customer_id`, `provider`, `provider_user_id`, `email`, `email_verified`, `linked_at`) and `password_reset_sessions` (`id`, `token_hash`, `customer_id`, `channel`, `identifier`, `expires_at`, `consumed_at`, `created_at`); FKs to `commerce_customers(customer_id)` (`VARCHAR(64)`) | Yes — creates new tables only | Compatible — `commerce_customers.customer_id` verified as `VARCHAR(64)` (`prisma/schema.prisma:1436`), matching FK column type | Yes — additive; previous release ignores these tables |
| `20261207000006_staff_user_email_index` | Non-unique index `CREATE INDEX staff_users_email_idx ON staff_users(email)` | Yes — index creation only | None — non-unique index; safely accommodates legacy `staff_users` rows with empty `email` | Yes — additive; previous release queries work unchanged |

## 2. Rollback & Restoration Assessment
- **Application Code Rollback**: Safe after deploying these 3 migrations because zero existing tables, columns, or constraints are dropped, renamed, or altered.
- **Database Rollback**: Do not rely on ad-hoc `DROP TABLE` / `DROP INDEX` in production if a migration fails partway; restore from the verified pre-migration MySQL backup snapshot.
