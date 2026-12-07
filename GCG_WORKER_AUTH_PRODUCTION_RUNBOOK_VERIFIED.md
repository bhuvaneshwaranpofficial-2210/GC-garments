# GCG Worker Auth Production Runbook (Verified)

**Release Classification:** **`READY_WITH_LIMITATIONS`**
**Authorization Status:** Production deployment has **NOT** been authorized or executed.

---

## 1. Verified Configuration Requirements

All variable names below are verified directly against `server/services/emailOtpService.ts`, `server/middleware/auth.ts`, `server/services/workerAuthService.ts`, and `server/index.ts`. Zero secret values are printed.

| Variable | Verified Usage | Required Production Value / Rule |
|---|---|---|
| `DATABASE_URL` | Prisma MySQL/MariaDB datasource (`prisma.config.ts`) | Verified production DB connection string |
| `NODE_ENV` | Controls `secure` cookies, HSTS, and fail-closed `requireAuth` | `production` |
| `JWT_SECRET` | ERP staff & customer JWT signing (`assertProductionAuthSafety`) | >= 32 chars, >= 12 distinct chars, non-default |
| `COMMERCE_JWT_SECRET` | Commerce admin JWT signing (`assertProductionAuthSafety`) | >= 32 chars, >= 12 distinct chars, distinct from `JWT_SECRET` |
| `ALLOWED_ORIGINS` | CORS origin whitelist (`server/index.ts:126-144`) | Comma-separated production HTTPS origins (`https://girirajcitygarments.com,https://www.girirajcitygarments.com`) |
| `APP_BASE_URL` | Base URL for verification, reset, and admin activation links | `https://girirajcitygarments.com` |
| `ALLOW_DEV_AUTH_BYPASS` | Dev auth bypass flag (`assertProductionAuthSafety`) | Unset or `false` (startup throws fatal error if `'true'` in production) |
| `SMTP_HOST` | Hostinger SMTP host (`emailOtpService.ts:69`) | `smtp.hostinger.com` |
| `SMTP_PORT` | Hostinger SMTP port (`emailOtpService.ts:70`) | `465` (implicit TLS `secure: true`) or `587` (`secure: false, requireTLS: true` STARTTLS), `TLSv1.2+` |
| `SMTP_USER` | Hostinger SMTP username | Production sender account |
| `SMTP_PASSWORD` or `SMTP_PASS` | Hostinger SMTP password (`SMTP_PASSWORD \|\| SMTP_PASS`) | Production SMTP password |
| `SMTP_FROM_EMAIL` | Sender email (falls back to `SMTP_USER`) | Verified Hostinger sender email |
| `SMTP_FROM_NAME` | Sender display name (default `'Giriraj City Garments'`) | `Giriraj City Garments` |
| `EMAIL_OTP_ENABLED` | Enables SMTP delivery (`emailOtpService.ts:75-78`) | `true` |
| `WHATSAPP_PROVIDER` | Active WhatsApp provider | `WAAPI` (do NOT configure `MSG91_WHATSAPP_*`) |

## 2. Proxy, Cookie & Security Headers (`server/index.ts` & `authSessionService.ts`)

- `app.set('trust proxy', 1)` (`server/index.ts:93`): Configured for single-hop reverse proxy (Hostinger/Nginx) so `req.secure` and `req.ip` resolve accurately for HSTS and rate limiting.
- **Cookies (`authSessionService.ts:218-244`)**: `httpOnly: true`, `sameSite: 'lax'`, `secure: process.env.NODE_ENV === 'production'`, `path: '/'` (no `Domain` attribute so cookies remain host-scoped).
- **Security Headers (`server/index.ts:97-124`)**: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, HSTS on HTTPS in production.
- **URL Token Scrubbing (`src/components/StaffLoginPage.tsx:48-65`)**: `workerAction` (`verify`, `reset`, `activate`) and `token` query parameters are immediately removed from browser history via `window.history.replaceState` on mount.

## 3. Database Release & Rollback Procedure

1. **Take & verify a full MySQL backup** (and verify restoration access) before running any migration.
2. **Check migration status & apply reviewed additive migrations** (never `prisma db push`):
   ```bash
   npx prisma generate
   npx prisma migrate status
   npx prisma migrate deploy
   ```
3. **Run idempotent Super Admin bootstrap seed**:
   ```bash
   npx tsx scripts/seedSuperAdmins.ts
   ```
   Designated bootstrap emails (exact):
   - `boganbhuvanesh2213@gmail.com`
   - `girirajcitygatments@gmail.com`
4. **Activation URL & API match**:
   - Email link: `${APP_BASE_URL}/admin?workerAction=activate&token=...`
   - Frontend: `StaffLoginPage.tsx` (`ACTIVATE_ADMIN` mode) -> `api.activateAdminAccount` -> `POST /api/worker-auth/activate-admin`.
5. **Rollback**:
   - Application rollback is safe after these 3 migrations because all 3 are additive (`CREATE TABLE IF NOT EXISTS` / `CREATE INDEX`).
   - Database rollback (if a migration itself fails mid-apply) requires restoring from the pre-migration MySQL backup snapshot.

## 4. Post-Deployment Verification Checklist (Pending Authorization)
- [ ] Verify Hostinger SMTP health & test delivery to a controlled mailbox.
- [ ] Complete Super Admin activation (if newly created) and verify login via `POST /api/worker-auth/login`.
- [ ] Verify username/Employee ID login rejection (`400`).
- [ ] Verify worker registration -> email verification -> Super Admin approval -> role & tab permissions -> direct API enforcement -> immediate revocation -> password reset.
- [ ] Verify customer storefront `POST /api/auth/login` continues working.
