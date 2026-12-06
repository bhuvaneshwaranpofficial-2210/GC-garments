# Giriraj City Garments — Stage 4 Security Report

**Audit Date:** 2026-12-06  
**Status:** Core Controls Verified; Production Env Separation Checklist Flagged in Pending Requirements

---

## 1. Persistent Session & Token Security Controls

1. **Three-Domain Session Boundary Enforcement (`server/middleware/auth.ts`, `server/middleware/commerceAuth.ts`, `server/routes/sessionRoutes.ts`):**
   - `CUSTOMER` tokens/refresh cookies are rejected on `/api/erp/*`, `/api/commerce/*`, and backup/wage endpoints (`401`/`403`).
   - `ERP_STAFF` tokens/refresh cookies cannot authenticate Customer session controls (`/api/customer/sessions`) or Commerce workspace bulk pricing (`/api/commerce/admin/catalog/bulk-pricing`).
   - `COMMERCE_ADMIN` sessions use dedicated secret `COMMERCE_JWT_SECRET` and cookie `gcg_commerce_session` + `gcg_commerce_refresh`.
2. **Short-Lived Access + Hashed Refresh Rotation:**
   - Access JWT TTL shortened to `20m` (configurable via `ACCESS_TOKEN_TTL`).
   - Refresh tokens are cryptographically random (`crypto.randomBytes(32)`) and stored exclusively as SHA-256 hashes in `auth_sessions.refresh_token_hash`.
   - Every rotation issues a fresh token secret; reuse outside the 15-second concurrent grace window revokes the entire `tokenFamilyId` and logs a `SECURITY_TOKEN_REUSE_DETECTED` audit event.
3. **Password & Account Revocation Hooks:**
   - Password resets, password changes, and explicit "Revoke All" actions call `revokeAllActorSessions(...)` to invalidate all active persistent sessions across devices.

---

## 2. Production Startup Guard Verification

`assertProductionAuthSafety()` in `server/middleware/auth.ts` enforces fail-closed startup in `NODE_ENV=production` when:
- `ALLOW_DEV_AUTH_BYPASS === 'true'`
- `JWT_SECRET` is missing, matches known dev defaults, or is shorter than 32 characters
- `COMMERCE_JWT_SECRET` is missing, weak, or identical to `JWT_SECRET`

**Local `.env` Audit Result (verified boolean check without printing secret material):**
- Current development `.env` reports `jwtSeparated: false` (`COMMERCE_JWT_SECRET` is not yet configured distinctly from `JWT_SECRET`). Before deploying with `NODE_ENV=production`, a distinct ≥32-character `COMMERCE_JWT_SECRET` must be set in the production `.env` (documented in `GCG_STAGE_4_PENDING_REQUIREMENTS.md`).

---

## 3. Data, Upload & Operational Hardening

- **Private Backup Storage:** Automated backups write strictly to `e:\Garments\.private_backups/` (outside Vite `public/` and `dist/` static directories, added to `.gitignore`), never logging database URIs or credentials, and never exposing `AuthSession.refreshTokenHash` or `CommerceCustomer.passwordHash`.
- **Integrity Before Pruning:** `runAutomatedBackup()` requires `verifyBackupIntegrity()` (valid JSON snapshot schema + matching SHA-256 checksums across snapshot and every copied media file) to pass before deleting older snapshots beyond retention.
- **QR Job Cards Never Auto-Advance:** Scanning `/staff/job/:orderId` requires authenticated ERP staff and only displays the milestone workflow; state changes require an explicit POST confirmation with `Idempotency-Key`.
- **Payment Retry Safety:** `/api/customer/orders/:orderNumber/retry-payment` enforces authenticated customer ownership (`customerId` match), rejects cancelled or paid orders, avoids duplicate Razorpay orders for recent matching retries, and fails explicitly with `503 RAZORPAY_NOT_CONFIGURED` if keys are missing.
