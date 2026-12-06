# GIRIRAJ CITY GARMENTS — STAGE 5 PRODUCTION SECURITY AUDIT (AUDIT 4)

> **Audit Basis:** Read-only code inspection of [server/middleware/auth.ts](file:///e:/Garments/server/middleware/auth.ts), [server/middleware/commerceAuth.ts](file:///e:/Garments/server/middleware/commerceAuth.ts), [server/services/authSessionService.ts](file:///e:/Garments/server/services/authSessionService.ts), [server/index.ts](file:///e:/Garments/server/index.ts), [server/routes/sessionRoutes.ts](file:///e:/Garments/server/routes/sessionRoutes.ts), [src/App.tsx](file:///e:/Garments/src/App.tsx), `.env` key-presence audit (`task-20975`), and passing security Vitest suites (`api.test.ts`, `stage02Security.test.ts`, `phase9SeparationAuth.test.ts`, `stage4MasterSuite.test.ts`, `stage5Phase1Integrity.test.ts`). **Zero secret values inspected or printed.**

---

## 1. Three-Domain Authentication & Cookie Isolation

| Auth Domain | Access Cookie | Refresh Cookie | Middleware & Verification Guard | Isolation Evidence |
|---|---|---|---|---|
| **ERP Staff** (`ERP_STAFF`) | `giriraj_session` | `gcg_erp_refresh` | `requireAuth`, `requireStaff`, `requirePermission(...)`, `canAccessBranch(...)` ([server/middleware/auth.ts](file:///e:/Garments/server/middleware/auth.ts#L112-L208)) | `verifyAuthToken()` explicitly rejects `decoded.scope === 'COMMERCE_ADMIN'` (`line 115`). Verified by [phase9SeparationAuth.test.ts](file:///e:/Garments/tests/phase9SeparationAuth.test.ts). |
| **Customer Portal** (`CUSTOMER`) | `giriraj_session` (`role: 'CUSTOMER'`) | `gcg_customer_refresh` | Customer route handlers + `resolveRefreshDomainForRequest()` ([server/middleware/auth.ts](file:///e:/Garments/server/middleware/auth.ts#L189-L200)) | `requireStaff` blocks `CUSTOMER` role from all `/api/erp/*`, `/api/orders`, and `/api/customers` staff endpoints. |
| **Commerce Admin** (`COMMERCE_ADMIN`) | `gcg_commerce_session` | `gcg_commerce_refresh` | [server/middleware/commerceAuth.ts](file:///e:/Garments/server/middleware/commerceAuth.ts#L6-L85) | Separate JWT secret (`COMMERCE_JWT_SECRET`), `scope: 'COMMERCE_ADMIN'`, and isolated cookie name verified in `App.tsx` (`isCommercePathname()`). |

---

## 2. Cookie Security Flags, Session Rotation & Reuse Detection

Verified directly in [server/services/authSessionService.ts](file:///e:/Garments/server/services/authSessionService.ts):
- **Cookie Flags (`setAuthCookiesForDomain`, lines `218–244`):**
  - `httpOnly: true` (blocks `document.cookie` JS access)
  - `sameSite: 'lax'` (mitigates cross-site CSRF on POST/PUT/PATCH mutations while preserving top-level navigation)
  - `secure: isProd` (`true` when `NODE_ENV === 'production'`; `app.set('trust proxy', 1)` enabled at [server/index.ts:77](file:///e:/Garments/server/index.ts#L77) for Hostinger reverse proxy HTTPS termination)
  - Scoped `maxAge`: Access JWT (`ACCESS_TOKEN_TTL` / `20m`); Refresh cookie (`CUSTOMER` 90d default / 30d without rememberMe, `ERP_STAFF` 90d trusted counter vs 30d remote IP, `COMMERCE_ADMIN` 30d; `inactivityMs` 14d).
- **Refresh Token Rotation & Reuse Revocation (`rotateRefreshSession`, lines `386–470+`):**
  - Raw tokens formatted as `${sessionId}.${rawSecret}`, hashed via SHA-256 (`hashRefreshToken`, line `88`) before storage in `auth_sessions.refresh_token_hash`.
  - Concurrency grace cache (`concurrentRefreshGrace`, line `206`, `15s`) prevents parallel browser tab requests from falsely tripping reuse detection.
  - **Reuse Detection (`line 443`):** Any mismatch against `session.refreshTokenHash` revokes **all active sessions sharing `tokenFamilyId`** (`REFRESH_TOKEN_REUSE_DETECTED`) and logs `SECURITY_TOKEN_REUSE_REVOKED` to `activity_logs`.
  - **Inactive/Disabled Accounts & Timeout (`lines 417–468`):** Enforces `expiresAt`, `absoluteExpiresAt`, `inactivityMs`, and active user flag (`isActive`).

---

## 3. RBAC Permissions & Security Headers

- **RBAC Enforcement:** Verified `ROLE_PERMISSIONS` (11 roles: `SUPER_ADMIN`..`CUSTOMER`, [auth.ts:40–96](file:///e:/Garments/server/middleware/auth.ts#L40-L96)) and `COMMERCE_ROLE_PERMISSIONS` (5 commerce roles, [commerceAuth.ts:27–85](file:///e:/Garments/server/middleware/commerceAuth.ts#L27-L85)), plus branch access restrictions (`canAccessBranch`). `TEMPORARY_BYPASS_AUTH` is hardcoded `false` (`line 134`), and `isDevAuthBypassEnabled()` rejects `NODE_ENV === 'production'` (`lines 136–144`).
- **HTTP Security Headers ([server/index.ts:80–128](file:///e:/Garments/server/index.ts#L80-L128)):**
  - `app.disable('x-powered-by')`
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`, conditional HSTS (`Strict-Transport-Security: max-age=31536000` in production HTTPS), `Content-Security-Policy-Report-Only`, and private `Cache-Control: no-store` on non-media `/api/*`.
  - **Strict CORS Allowlist (`ALLOWED_ORIGINS`):** Rejects unlisted origins (`verified in api.test.ts`).
- **Security Events API (`GET /api/erp/security/events`):**
  - Fixed `BigInt` (`ActivityLog.id`) serialization crash in [sessionRoutes.ts](file:///e:/Garments/server/routes/sessionRoutes.ts); validated returning `200 OK` on `/erp/settings` and in [stage5Phase1Integrity.test.ts](file:///e:/Garments/tests/stage5Phase1Integrity.test.ts).

---

## 4. Production Environment Variable Readiness (Values Redacted)

Checked presence cleanly in local `.env` (`task-20975`):

| Environment Variable | Required in Production? | Local `.env` Presence | Release Risk & Action |
|---|---|---|---|
| `DATABASE_URL` | **Mandatory** | `SET` | Points to `u728224207_City_garments`; verify Hostinger prod credentials match. |
| `JWT_SECRET` | **Mandatory (`>= 24` chars, non-default)** | `SET` | `assertProductionAuthSafety()` validates length `>= 24` and rejects dev default. |
| **`COMMERCE_JWT_SECRET`** | **Mandatory (`>= 24` chars, distinct from `JWT_SECRET`)** | **NOT SET (MISSING)** | **CRITICAL DEPLOYMENT BLOCKER:** If absent or equal to `JWT_SECRET` in Hostinger production `.env`, `assertProductionAuthSafety()` throws `FATAL SECURITY ERROR` and crashes startup! |
| `NODE_ENV` | **Mandatory (`production`)** | `SET` | Enables `secure: true` cookies, HSTS, and disables dev auth bypass. |
| `ALLOWED_ORIGINS` | **Mandatory** | `SET` | Must include `https://girirajcitygarments.com` and `https://www.girirajcitygarments.com`. |
| `MEDIA_STORAGE_ROOT` | **Mandatory (Persistent, Non-Deploy Dir)** | `SET` | Must point to persistent Hostinger path outside `hbuilds` and `public_html`. |
| `PRISMA_POOL_LIMIT` | Recommended | `SET` | Helps stay safely below MariaDB `500/hr` connection cap. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `IMAP_HOST`, `IMAP_PORT` | For Email OTP | `SET` | Required for customer email OTP sign-in/verification. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Optional (If Live Payment Active) | **NOT SET** | When absent, `/api/checkout/config` cleanly reports `razorpayConfigured: false` (`paymentOnHold: true`). Confirm live keys on Hostinger if enabling online capture. |
| `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET` / WATI v3 Key | Optional (If Server WhatsApp Active) | **NOT SET** | Needed only if enabling server-side WhatsApp dispatch; fallback WhatsApp Web templates remain functional. |

---

## 5. Security Severity Summary

| Severity | Finding | Prod vs Staging Status | Action |
|---|---|---|---|
| **Critical (Deploy Blocker)** | Ensure `COMMERCE_JWT_SECRET` (`>= 24` chars, independent from `JWT_SECRET`) and strong `JWT_SECRET` exist in Hostinger production `.env` before restart. | Missing locally; production `.env` unverified from local workspace | Provision/verify on Hostinger before `pm2`/Node restart. |
| **Low / Informational** | `Content-Security-Policy-Report-Only` is active (report-only, not enforcing); CSRF relies on `sameSite: 'lax'` + strict CORS + `httpOnly` rather than double-submit CSRF tokens (effective for modern browsers unless untrusted subdomains exist). | Staging & Prod | Monitor CSP violations post-deploy; consider moving to enforcing `Content-Security-Policy` in future hardening pass. |
