# GCG Worker Auth Database Migration Review

**Audit Scope:** `prisma/schema.prisma` and `prisma/migrations/` (9 migration directories).
**Production DB Mutation Status:** **NOT EXECUTED** (read-only `npx prisma migrate status` only).

---

## 1. Observed Migration Status (`npx prisma migrate status`)

Target datasource observed in `prisma/schema.prisma`: `mysql` (`u728224207_City_garments` at `srv1189.hstgr.io:3306`).
Total migrations found: **9**.

| Migration | Status on Target DB | Safety Assessment |
|---|---|---|
| `20261202000001_init` through `20261207000003_stage6_ecommerce_automation_seo` (6 migrations) | Applied | Existing baseline |
| `20261207000004_msg91_whatsapp_campaigns` | Pending (`not yet applied`) | Additive `CREATE TABLE IF NOT EXISTS` (`whatsapp_templates`, `whatsapp_campaigns`, `whatsapp_campaign_recipients`, `whatsapp_message_events`) — non-destructive |
| `20261207000005_complete_customer_auth` | Pending (`not yet applied`) | Additive `CREATE TABLE IF NOT EXISTS` (`external_auth_accounts`, `password_reset_sessions`) with FK to `commerce_customers` — non-destructive |
| `20261207000006_staff_user_email_index` *(added in audit)* | Pending (`not yet applied`) | Additive `CREATE INDEX staff_users_email_idx ON staff_users(email)` — non-destructive |

## 2. Schema & Data Preservation Review (`StaffUser` & Related Tables)

- **Existing Worker Accounts & Employee Records (`staff_users`)**: Preserved intact. No columns dropped, renamed, or narrowed.
- **No Destructive `@unique` on `staff_users.email`**: `StaffUser.email` has `@@index([email])` rather than `@unique`, avoiding migration failure on legacy non-worker/customer rows that may contain `email = ''`. Worker email uniqueness is enforced case-insensitively in `workerAuthService.ts` (`registerWorkerAccount`).
- **Customer Accounts (`customers`, `commerce_customers`)**: Untouched by worker auth changes.
- **Worker Profiles, Role Templates & Audit Logs**: Stored in `site_content` (`WORKER_AUTH_PROFILE`, `WORKER_ROLE_TEMPLATE`) and `activity_logs` (`WORKER_AUTH`, `SECURITY`), requiring no destructive schema alteration.
- **Persistent Sessions (`auth_sessions`)**: Already managed via `20261206000003_auth_sessions` and `ensureAuthSessionsTable()`.

## 3. Required Production Release Procedure

1. Take and verify a full MySQL backup of the target production database before running any command.
2. Confirm `DATABASE_URL` points to the intended production database (never print credentials).
3. Execute in order:
   ```bash
   npx prisma generate
   npx prisma migrate status
   npx prisma migrate deploy
   ```
4. Never use `npx prisma db push` as the production release mechanism.
