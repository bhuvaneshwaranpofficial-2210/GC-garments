# GCG Worker Auth Production Configuration

**Source of Truth Inspected:** `server/services/emailOtpService.ts`, `server/services/workerAuthService.ts`, `server/middleware/auth.ts`, `server/index.ts`, `.env` (presence checked without printing secret values).

---

## 1. Hostinger SMTP Environment Variables (Exact Code References)

`getHostingerSmtpConfig()` (`server/services/emailOtpService.ts:68-80`) and `dispatchTransactionalEmail()` (`server/services/emailOtpService.ts:194-224`) read:

| Variable Name | Code Usage & Default | Local `.env` Status | Production Requirement |
|---|---|---|---|
| `SMTP_HOST` | Hostinger SMTP server hostname (fallback display `smtp.hostinger.com`) | `CONFIGURED` | Required (`smtp.hostinger.com`) |
| `SMTP_PORT` | Port number (`465` default; `secure: cfg.port === 465`) | `CONFIGURED` | Required (`465` SSL/TLS or `587` STARTTLS) |
| `SMTP_USER` | SMTP authentication username | `CONFIGURED` | Required |
| `SMTP_PASSWORD` / `SMTP_PASS` | `process.env.SMTP_PASSWORD \|\| process.env.SMTP_PASS` | `SMTP_PASS = CONFIGURED`, `SMTP_PASSWORD = EMPTY` | Set `SMTP_PASSWORD` (or `SMTP_PASS`) in production |
| `SMTP_FROM_EMAIL` | Sender address (falls back to `SMTP_USER`) | `EMPTY` (falls back to `SMTP_USER`) | Recommended to set explicitly |
| `SMTP_FROM_NAME` | Sender display name (default `'Giriraj City Garments'`) | `CONFIGURED` | Recommended |
| `SMTP_FROM` | Optional full `From` header override (`"Name" <email>`) | `CONFIGURED` | Optional override |
| `EMAIL_OTP_ENABLED` | `'true'` enables SMTP (if omitted, auto-enabled when host/user/pass present) | `CONFIGURED` | Must be `true` in production |

- **Connection Timeout**: `6000 ms` in `getHostingerSmtpHealth(true)`, `10000 ms` in `dispatchTransactionalEmail`.
- **Delivery Failure Handling**: Captures error into `status = "FAILED: ..."` and audits to `SiteContent` (`COMMERCE_EMAIL_LOG`) without throwing or logging credentials/OTPs.
- **Required Email Workflows Using `sendSmtpMail` (Hostinger SMTP)**:
  1. Worker registration verification (`WORKER_VERIFY_EMAIL`)
  2. Super Admin activation (`ADMIN_ACTIVATION`)
  3. Worker approval notification (`WORKER_APPROVED`)
  4. Worker rejection notification (`WORKER_REJECTED`)
  5. Password recovery (`WORKER_PASSWORD_RESET_REQUEST`)
  6. Password-change confirmation (`WORKER_PASSWORD_CHANGED`)

## 2. Core Auth, Database & App URL Variables

| Variable Name | Purpose | Local `.env` Status | Production Requirement |
|---|---|---|---|
| `DATABASE_URL` | Primary MySQL/MariaDB connection string | `CONFIGURED` | Required (production DB) |
| `JWT_SECRET` | ERP staff & customer JWT signing secret | `CONFIGURED` | Required (min 32 chars, non-default) |
| `COMMERCE_JWT_SECRET` | Commerce admin JWT signing secret | `CONFIGURED` | Required (min 32 chars, distinct from `JWT_SECRET`) |
| `ALLOWED_ORIGINS` | CORS allowed origins (`server/index.ts`) | `CONFIGURED` | Required (production HTTPS domain) |
| `APP_BASE_URL` | Base URL for verification/reset/activation links (`https://girirajcitygarments.com` default) | Not set in `.env` (uses default) | Set to production origin (`https://girirajcitygarments.com`) |
| `NODE_ENV` | Enables `secure` cookies & fail-closed auth checks (`production`) | `CONFIGURED` | Must be `production` |
| `ALLOW_DEV_AUTH_BYPASS` | Local dev bypass (blocked in production by `assertProductionAuthSafety`) | Not set | Must NOT be `true` |

## 3. Bootstrap Super Admin Mailboxes
- `boganbhuvanesh2213@gmail.com` — Mailbox delivery `CONFIGURATION_PENDING` (not live-sent in this audit).
- `girirajcitygatments@gmail.com` *(exact spelling)* — Mailbox delivery `CONFIGURATION_PENDING` (not live-sent in this audit).
