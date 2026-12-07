# GCG Worker Auth Production Deployment Runbook

> **Execution Notice:** Do **not** execute these steps against production without explicit release authorization. None of these production commands were run during this audit.

---

## 1. Pre-Deployment Configuration Verification
Confirm the following environment variables in the production runtime (never print secret values):
- **Database**: `DATABASE_URL` pointing to the verified production MySQL/MariaDB database.
- **JWT & Sessions**: `NODE_ENV=production`, `JWT_SECRET` (>=32 chars, non-default), `COMMERCE_JWT_SECRET` (>=32 chars, distinct from `JWT_SECRET`), `ALLOWED_ORIGINS`, `APP_BASE_URL=https://girirajcitygarments.com`.
- **Hostinger SMTP**: `SMTP_HOST=smtp.hostinger.com`, `SMTP_PORT=465` (or `587`), `SMTP_USER`, `SMTP_PASSWORD` (or `SMTP_PASS`), `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME`, `EMAIL_OTP_ENABLED=true`.
- **Safety**: Ensure `ALLOW_DEV_AUTH_BYPASS` is unset or `false`.
- **Cookies & HTTPS**: Production reverse proxy must terminate HTTPS (`app.set('trust proxy', 1)` is configured in `server/index.ts`), enabling `HttpOnly`, `SameSite=Lax`, and `Secure` cookies.

## 2. Database Backup & Migration Release
1. **Create and verify a full database backup** (mysqldump / Hostinger snapshot) and confirm restoration instructions before touching the schema.
2. **Check migration status**:
   ```bash
   npx prisma generate
   npx prisma migrate status
   ```
3. **Apply reviewed additive migrations** (never use `prisma db push`):
   ```bash
   npx prisma migrate deploy
   ```
   Expected pending migrations to apply cleanly:
   - `20261207000004_msg91_whatsapp_campaigns`
   - `20261207000005_complete_customer_auth`
   - `20261207000006_staff_user_email_index`

## 3. Super Admin Bootstrap Seed & Activation
1. Run the idempotent bootstrap seed script:
   ```bash
   npx tsx scripts/seedSuperAdmins.ts
   ```
2. Verify both authorized accounts are provisioned/reconciled with `SUPER_ADMIN`:
   - `boganbhuvanesh2213@gmail.com`
   - `girirajcitygatments@gmail.com` *(exact spelling)*
3. For any newly created Super Admin account without a pre-existing password, confirm delivery of the Hostinger SMTP activation email and complete first-time password setup via `/admin?workerAction=activate&token=...` (`POST /api/worker-auth/activate-admin`).

## 4. Rollback & Restoration Procedure
- If application deployment fails: roll back the Node/Vite release artifact to the previous build; all three pending migrations are additive (`CREATE TABLE IF NOT EXISTS` / `CREATE INDEX`), so the previous code remains backward-compatible.
- If database restoration is required: restore from the pre-migration backup snapshot verified in Step 2.1.

## 5. Post-Deployment Verification Checklist
- [ ] Verify Hostinger SMTP health and actual email delivery to a controlled test mailbox.
- [ ] Verify Super Admin login via `POST /api/worker-auth/login` for both bootstrap emails.
- [ ] Verify username / employee ID login is rejected (`400`).
- [ ] Verify worker self-registration -> email verification -> `PENDING_APPROVAL` -> Super Admin approval -> role & tab permission assignment -> direct API enforcement.
- [ ] Verify immediate permission revocation (`401`/`403`) and password recovery flow.
- [ ] Verify customer storefront `POST /api/auth/login` continues to work without regression.
