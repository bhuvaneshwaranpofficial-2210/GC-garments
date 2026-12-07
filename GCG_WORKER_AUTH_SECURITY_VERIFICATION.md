# GCG Worker Auth Security Verification

**Status:** `TESTED` locally (`51/51` automated tests passed; static bundle scan clean).

---

## 1. Security Controls Verified

| Control | Code Location | Verification Evidence |
|---|---|---|
| **Email-Only Worker Login** | `server/services/workerAuthService.ts` (`authenticateWorkerByEmail`), `server/routes/workerAuthRoutes.ts` (`POST /api/worker-auth/login`) | Non-email strings, usernames, and employee IDs (`GCG-EMP-12345`) rejected with `400 EMAIL_REQUIRED` (`workerAuthAndPermissions.test.ts` Tests 3 & 6) |
| **Strong Password Hashing & Policy** | `server/middleware/auth.ts` (`hashPassword`, `verifyPassword` via `bcryptjs`), `server/services/emailOtpService.ts` (`validateStrongPassword`) | Min 8 chars, 2+ digits, 1+ lowercase, 1+ special char; bcrypt salted hashes only |
| **Token Security (Verify / Reset / Admin Activation)** | `server/services/workerAuthService.ts` (`generateSecureToken`, `sha256`) | `crypto.randomBytes(32)`, SHA-256 hash stored only, single-use invalidation, expiry enforced (24h verify/activation, 30m reset) |
| **Non-Enumerating Password Recovery** | `server/services/workerAuthService.ts` (`requestWorkerPasswordReset`) | Unknown email returns generic success message; `resetTokenForTestOnly` gated to `NODE_ENV === 'test'` |
| **No Hardcoded Admin Passwords** | `scripts/seedSuperAdmins.ts`, `server/services/workerAuthService.ts` (`seedBootstrapSuperAdmins`) | Generates random 32-byte placeholder hash + 24h hashed activation link when no env initial password is provided |
| **Last Super Admin Protection** | `server/services/workerAuthService.ts` (`assertNotLastSuperAdminChange`) | Blocks downgrading or deactivating the last active `SUPER_ADMIN` (`409 LAST_SUPER_ADMIN_PROTECTED`) |
| **HttpOnly, SameSite, Secure Cookies** | `server/services/authSessionService.ts` (`setAuthCookiesForDomain`) | `httpOnly: true`, `sameSite: 'lax'`, `secure: process.env.NODE_ENV === 'production'`, `path: '/'` |
| **Production Fail-Closed Auth** | `server/middleware/auth.ts` (`assertProductionAuthSafety`, `requireAuth`) | Rejects `ALLOW_DEV_AUTH_BYPASS=true` in production; requires >=32-char distinct `JWT_SECRET` & `COMMERCE_JWT_SECRET`; `requireAuth` returns `503` on DB lookup error in production |
| **Immediate Permission & Session Revocation** | `server/middleware/auth.ts` (`requireAuth`, `requirePermission`), `server/services/authSessionService.ts` (`resolveActorForDomain`) | Updating permissions, resetting password, suspending, rejecting, or deactivating increments `tokenVersion` and calls `revokeAllActorSessions`; prior JWTs fail with `401` and revoked tabs return `403` on direct API calls (`/api/inventory`) |
| **Rate Limiting & No-Store Headers** | `server/routes/workerAuthRoutes.ts` (`authRateLimiter`, `noCache`) | `15` requests / `15 min` limiter and `Cache-Control: no-store, no-cache, must-revalidate, private` |
| **Zero Client-Side Secret Leakage** | `src/` and `dist/` bundle scan | `Select-String` scan for `SMTP_PASS`, `SMTP_PASSWORD`, `SMTP_USER`, `SMTP_HOST` across `src/` and `dist/` returned 0 matches |

## 2. Customer Authentication Isolation
- Customer storefront login (`POST /api/auth/login` in `server/routes/customer/customerAuthRoutes.ts`) and worker login (`POST /api/worker-auth/login` in `server/routes/workerAuthRoutes.ts`) are completely separate routes and session domains (`CUSTOMER` vs `ERP_STAFF`).
- Verified 40/40 customer auth tests pass (`completeCustomerAuth.test.ts` + `customerAuthCheckout.test.ts`).
