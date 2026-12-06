# GIRIRAJ CITY GARMENTS — STAGE 5 PHASE 1 MASTER RELEASE READINESS REPORT

> Consolidated single-file release audit uniting all 5 Phase 1 deliverables: **(1) Release Readiness**, **(2) Production Security Audit**, **(3) Database & Backup Verification**, **(4) Deployment & Rollback Plan**, and **(5) Final Release Decision**.

---

# GIRIRAJ CITY GARMENTS — STAGE 5 PHASE 1 PRODUCTION RELEASE READINESS AUDIT

> **Audit Scope:** Independent read-only release-readiness verification across Audits 1–8 against `e:\Garments` repository, Prisma schema & migration history, Express backend services, React frontend build, and Hostinger MariaDB staging/production checks.  
> **Non-Modification Compliance:** Zero source code files modified, zero database writes or migrations run, zero real payments or customer notifications sent, zero secrets exposed, and zero production services restarted or deployed.

---

## Executive Summary Across Audits 1–8

| Audit Area | Verification Verdict | Key Independently Verified Evidence | Primary Risk / Blocker Found |
|---|---|---|---|
| **Audit 1: Code & Build** | **PASS (with Uncommitted Tree Risk)** | Node `v24.4.0`, npm `11.4.2`, `package-lock.json` present (`True`); `npx tsc --noEmit` `0` errors; `npx vitest run --no-file-parallelism` reproduced **`40/40` files, `231/231` tests (`193.36s`)**. | Working tree holds extensive uncommitted changes ahead of `77707be` (must be cleanly committed/tagged before Hostinger release). |
| **Audit 2: Production DB Safety** | **ACTION REQUIRED BEFORE DEPLOY** | Target datasource: `u728224207_City_garments` at `srv1189.hstgr.io:3306`. Verified `npx prisma migrate status` exited `1`: migration **`20261206000003_auth_sessions` is NOT yet applied** to production DB. Local `.private_backups` directory absent (`STAGE4_BACKUP_DIR` unset). | Running Stage 5 without applying `20261206000003_auth_sessions` relies on runtime `CREATE TABLE IF NOT EXISTS` fallback; native `mysqldump` SQL backup + disposable DB restore test is still required before deploy. |
| **Audit 3: Payment & Financial Integrity** | **PASS (Verified Code & Isolated Tests)** | Manual payment collection routes (`POST /api/payments`, `POST /api/erp/orders/:id/collect-payment`) both call `recordVerifiedOrderPayment()` (`FOR UPDATE` row lock, `Idempotency-Key` + `P2002`, ref replay block, balance cap). Other `prisma.payment.create` calls are initial checkout/advance creation inside [erpRoutes.ts](file:///e:/Garments/server/routes/erpRoutes.ts). Reconciliation (`OVERPAYMENT_EXCEEDS_TOTAL`) flags `#021226001` cleanly. | Historical duplicate `₹650` payment on `#021226001` (`₹1,300` collected) remains untouched per rule; requires owner accounting decision (credit note / refund / ledger note). |
| **Audit 4: Auth & Security** | **PASS IN CODE · ENV CHECK REQUIRED ON PROD** | 3 isolated cookie domains (`giriraj_session`, `gcg_commerce_session`, + `*_refresh`), `httpOnly: true`, `sameSite: 'lax'`, `secure: isProd`, refresh token rotation & family reuse revocation (`authSessionService.ts`), RBAC permissions, `assertProductionAuthSafety()`, `GET /api/erp/security/events` `BigInt` fix. | **Blocker:** `COMMERCE_JWT_SECRET` is NOT present in local `.env` — in `NODE_ENV=production`, `assertProductionAuthSafety()` intentionally throws `FATAL SECURITY ERROR` on boot if Hostinger production `.env` lacks independent `JWT_SECRET` and `COMMERCE_JWT_SECRET` (`>= 24` chars). |
| **Audit 5: Media Storage & Hostinger** | **PASS IN CODE · PROD PATH CHECK REQUIRED** | `resolveMediaStorageRoot()` (`server/services/mediaStorageService.ts`) refuses `hbuilds`/`public_html` paths; streams assets via `/api/media/:id` (`server/index.ts:206`); PDP & card image fallbacks active. Local `MEDIA_STORAGE_ROOT` is `SET` (`.local_private_media`). | Production Hostinger `MEDIA_STORAGE_ROOT` path outside `hbuilds`/`public_html` must be verified on the live host before deployment cleanup/redeploy. |
| **Audit 6: End-to-End ERP Workflow** | **PASS (Verified Staging & Unit/Integration)** | `BLOUSE`/`KURTHI` intake, `pipelineStage.ts` mutually exclusive stage queues, `syncProductionJobProgressFromOrder` on `PUT /api/orders/:id`, unchecked QC defaults (`QCInspectionModal.tsx`), Dispatch QC gate (`DispatchHandoverModal.tsx`), `HTTP 409 ORDER_CONFLICT`, Dashboard/Reports parity (`1/0/0/1`), and `15px–34px` Garamond scale + `0px` QC/Dispatch overflow verified. | Unclassified historical orders require controlled one-time classification in Cutting Detail (intentional safeguard). |
| **Audit 7: Storefront & Checkout** | **PASS (Verified Staging) · PENDING PROD DEPLOY** | `/login` & `/register` -> `/account`, `/tailoring/appointment` -> `/custom-tailoring`, `POST /api/serviceability/check` + `GET /api/checkout/config`, PDP `Custom Quote` + Made-to-Order ETA (`7–10 business days`), mobile `390×844` hero `0px` overflow. | Live production currently serves pre-Stage 5 build (`/login`, `/register`, `/tailoring/appointment`, `/commerce/*` return `404` on live site); `45/45` catalogue items at `price: 0` (`Custom Quote`) & Razorpay keys require owner business decision. |
| **Audit 8: Deployment & Rollback** | **CONDITIONALLY READY** | Build command `npm run build` (`prisma generate && tsc && vite build`) verified (`exit 0`). Persistent DB & media separation designed. | Documented deployment sequence requires: clean Git commit, Hostinger SQL backup + restore dry-run, verifying Hostinger env (`COMMERCE_JWT_SECRET`, `JWT_SECRET`, `MEDIA_STORAGE_ROOT`), applying `npx prisma migrate deploy`, restarting Hostinger Node process, and keeping previous `dist/` + DB snapshot for rollback. |

---

## Detailed Findings & Evidence Matrix

### F-01: Unapplied Production Migration `20261206000003_auth_sessions`
- **Severity:** `High (Pre-Deploy Blocker)`
- **Actual Evidence:** `npx prisma migrate status` against `u728224207_City_garments` at `srv1189.hstgr.io:3306` returned exit code `1` with output: `Following migration have not yet been applied: 20261206000003_auth_sessions`.
- **Affected Files / Services:** [prisma/migrations/20261206000003_auth_sessions](file:///e:/Garments/prisma/migrations), [authSessionService.ts](file:///e:/Garments/server/services/authSessionService.ts#L49-L86).
- **Prod vs Staging Status:** Present in repo; not yet applied on `u728224207_City_garments`. (`ensureAuthSessionsTable()` creates `auth_sessions` lazily via `CREATE TABLE IF NOT EXISTS` as a resilience safeguard, but `prisma migrate deploy` must reconcile migration history cleanly.)
- **Business Decision Required:** Approve running `npx prisma migrate deploy` immediately after SQL backup during deployment window.
- **Recommended Action:** Take verified SQL snapshot first, inspect whether `auth_sessions` table already exists on production via `SHOW TABLES`, run `npx prisma migrate deploy` (non-destructive), and verify `npx prisma migrate status` exits `0`.

### F-02: Missing `COMMERCE_JWT_SECRET` in Local `.env` (Production Fail-Closed Guard)
- **Severity:** `Critical Blocker if Missing in Production .env`
- **Actual Evidence:** Presence scan of local `.env` (`task-20975`) listed 15 keys (`DATABASE_URL`, `TEST_DATABASE_URL`, `MEDIA_STORAGE_ROOT`, `PORT`, `NODE_ENV`, `JWT_SECRET`, `ALLOWED_ORIGINS`, `PRISMA_POOL_LIMIT`, `SMTP_*`, `IMAP_*`) — **`COMMERCE_JWT_SECRET` was NOT present**. Meanwhile, [server/middleware/auth.ts](file:///e:/Garments/server/middleware/auth.ts#L146-L178) enforces `assertProductionAuthSafety()` at server boot ([server/index.ts](file:///e:/Garments/server/index.ts#L70)) and throws `FATAL SECURITY ERROR: Strong non-default COMMERCE_JWT_SECRET (min 24 chars) is required in production` if missing or identical to `JWT_SECRET`.
- **Affected Files / Services:** [server/middleware/auth.ts](file:///e:/Garments/server/middleware/auth.ts#L146-L178), [server/index.ts](file:///e:/Garments/server/index.ts#L70), production `.env`.
- **Prod vs Staging Status:** Local staging uses development mode so boot succeeds without throwing; production startup **will crash-loop** if `COMMERCE_JWT_SECRET` (`>= 24` chars, distinct from `JWT_SECRET`) is absent on Hostinger.
- **Business Decision Required:** Confirm/provision independent `COMMERCE_JWT_SECRET` (and verify non-default `JWT_SECRET` `>= 24` chars) inside Hostinger production environment variables.
- **Recommended Action:** Verify Hostinger production env vars before starting the Node process.

### F-03: Uncommitted Working Tree & Deleted Legacy Static Assets
- **Severity:** `High (Release Hygiene Blocker)`
- **Actual Evidence:** `git status --short` (`task-20974`) shows `HEAD` at `77707be`, with >150 modified/untracked files across `server/`, `src/`, `prisma/`, `tests/`, docs, and 5 deleted legacy images under `public/assets/fashion/` (plus `public/images/` untracked).
- **Affected Files / Services:** Working tree of `e:\Garments`.
- **Prod vs Staging Status:** Staging runs latest local working tree; production runs older bundle.
- **Recommended Action:** Commit and tag the exact audited Stage 5 state cleanly to a release branch/commit before packaging or pulling to Hostinger so deployment and rollback reference immutable commits.

### F-04: Payment & Reconciliation Verification (No Bypasses Found)
- **Severity:** `P0 Critical (Resolved in Staging Code)`
- **Actual Evidence:** Searched all `prisma.payment` writes (`task-20976`):
  - Staff collection endpoints ([erpRoutes.ts:655](file:///e:/Garments/server/routes/erpRoutes.ts#L655), [erpAnalyticsRoutes.ts:287](file:///e:/Garments/server/routes/erpAnalyticsRoutes.ts#L287)) both delegate exclusively to `recordVerifiedOrderPayment()` ([paymentIntegrityService.ts:47](file:///e:/Garments/server/services/paymentIntegrityService.ts#L47)) using `FOR UPDATE` row lock, `Idempotency-Key` + `P2002` guard, duplicate `(provider, transactionReference)` rejection, and balance cap.
  - Other `prisma.payment.create` calls ([erpRoutes.ts:976](file:///e:/Garments/server/routes/erpRoutes.ts#L976) online checkout & `erpRoutes.ts:1434` bespoke tailoring advance) create initial `PENDING` payment records on brand-new orders (`1:1` order creation), not arbitrary post-order collections. Public E-Commerce online payments write cleanly to `prisma.commercePayment` ([paymentRoutes.ts:227](file:///e:/Garments/server/routes/customer/paymentRoutes.ts)).
  - Verified in isolated DB via [stage5Phase1Integrity.test.ts](file:///e:/Garments/tests/stage5Phase1Integrity.test.ts) (`4/4` tests passed).
- **Business Decision Required:** Historical `#021226001` (`₹1,300` paid vs `₹650` bill) remains flagged in Reconciliation (`OVERPAYMENT_EXCEEDS_TOTAL`); owner decision needed on refund/credit note vs accounting annotation.

### F-05: Production Environment Parity, Backups & Pending Business Decisions
- **Severity:** `High`
- **Actual Evidence:**
  - `STAGE4_BACKUP_DIR` unset in `.env`; `.private_backups/` does not exist locally. [backupService.ts](file:///e:/Garments/server/services/backupService.ts) creates logical JSON snapshots verified cleanly by [stage4MasterSuite.test.ts](file:///e:/Garments/tests/stage4MasterSuite.test.ts), which does **not** replace a native Hostinger `mysqldump` SQL backup + disposable DB restore test.
  - Live production currently serves `/login`, `/register`, `/tailoring/appointment`, and `/commerce/dashboard` as `404`; `45/45` catalogue products are `price: 0` (`Custom Quote`); `T-001`..`T-004` tailors are `active: false`; Razorpay keys are unset in local `.env`.
- **Business Decision Required:** Confirm catalogue pricing roadmap, tailor reactivation, Razorpay/COD production settings, WATI v3 WhatsApp opt-in, and whether `/commerce/*` routes are intended to go live on the main domain.

---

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

---

# GIRIRAJ CITY GARMENTS — STAGE 5 DATABASE & BACKUP VERIFICATION (AUDITS 2 & 5)

> **Audit Scope:** Strictly read-only inspection of [prisma/schema.prisma](file:///e:/Garments/prisma/schema.prisma), [prisma/migrations](file:///e:/Garments/prisma/migrations), [server/services/backupService.ts](file:///e:/Garments/server/services/backupService.ts), [server/services/mediaStorageService.ts](file:///e:/Garments/server/services/mediaStorageService.ts), and live `npx prisma migrate status` against `u728224207_City_garments`. **Zero database writes, migrations, or production media/order mutations performed.**

---

## 1. Production Database Identity & Prisma Migration Status

- **Observed Datasource (`npx prisma migrate status`, `task-20977`):**
  - Provider: `MySQL / MariaDB` (`11.8.9-MariaDB-log` observed via dev server log)
  - Database Name: `u728224207_City_garments` at host `srv1189.hstgr.io:3306` (credentials redacted)
- **Migrations Present in `prisma/migrations`:**
  1. `20261202000001_init` (Applied)
  2. `20261202000002_fulltext_indexes` (Applied)
  3. **`20261206000003_auth_sessions` — NOT YET APPLIED** (`npx prisma migrate status` exited with code `1`)

| Severity | Finding | Evidence | Prod vs Staging Status | Action Required |
|---|---|---|---|---|
| **High (Pre-Deploy Blocker)** | Migration `20261206000003_auth_sessions` has not been applied in `_prisma_migrations` on `u728224207_City_garments`. | `task-20977`: *"Following migration have not yet been applied: 20261206000003_auth_sessions"* (`exit 1`). Runtime fallback `ensureAuthSessionsTable()` uses `CREATE TABLE IF NOT EXISTS auth_sessions`, so sessions can function, but Prisma migration tracking is out of sync. | Pending on `u728224207_City_garments`. | Back up DB first, verify whether `auth_sessions` table exists via `SHOW TABLES`, run `npx prisma migrate deploy` (non-destructive), and confirm `prisma migrate status` exits `0`. |

---

## 2. Schema Parity, Integrity Constraints & Payment/Job Relationships

Verified across [prisma/schema.prisma](file:///e:/Garments/prisma/schema.prisma) and service usage:
- **Order & Payment Referential & Concurrency Guarantees:**
  - `Payment` includes unique `paymentId`, unique nullable `idempotencyKey` (`P2002` duplicate protection verified), and foreign key to `Order` (`orderId`).
  - [paymentIntegrityService.ts](file:///e:/Garments/server/services/paymentIntegrityService.ts) acquires `SELECT ... FOR UPDATE` inside `prisma.$transaction` on `orders` rows before inserting `Payment` rows.
  - Historical order `#021226001` (`₹650` bill, two `₹650 FINAL/UPI` payment rows totaling `₹1,300`) remains untouched and is flagged by [erpAnalyticsService.ts](file:///e:/Garments/server/services/erpAnalyticsService.ts) (`OVERPAYMENT_EXCEEDS_TOTAL`).
- **`ProductionJob` Relationships:**
  - `ProductionJob` keys deterministically by unique `jobId` (`B-<orderId>`, `L-<orderId>`, etc.) with `orderId` indexing.
  - `syncProductionJobProgressFromOrder()` ([productionJobService.ts](file:///e:/Garments/server/services/productionJobService.ts)) updates `assignedDepartment`, `productionStatus`, `fulfillmentStatus`, and transitions upon `PUT /api/orders/:id`. Verified in [stage5WorkflowAndPipeline.test.ts](file:///e:/Garments/tests/stage5WorkflowAndPipeline.test.ts) on isolated test DB (`TEST_DATABASE_URL`).
- **Connection Pool Discipline:**
  - Hostinger MariaDB enforces a `500/hr` `max_connections_per_hour` limit. `PRISMA_POOL_LIMIT` is set in `.env`, and automated integration suites (`npx vitest run --no-file-parallelism`) pass completely without hitting pool exhaustion (`40/40` files in `193.36s`).

---

## 3. Backup Integrity & Restore-Test Evidence

- **Implemented Application Backup ([backupService.ts](file:///e:/Garments/server/services/backupService.ts)):**
  - Exports tables (`orders`, `payments`, `productionJobs`, `customers`, etc.) to `database-snapshot.json` plus copies media files and computes SHA-256 checksums (`manifest.json`), with automated verification (`verifyBackupIntegrity()` — dry-run JSON parse + SHA-256 verification).
  - Verified against isolated test data in [stage4MasterSuite.test.ts](file:///e:/Garments/tests/stage4MasterSuite.test.ts) (`Stage 4F — detects tampering`).
- **Critical Gap Identified:**
  - **Severity:** `High (Pre-Deploy Blocker)`
  - **Evidence:** Local workspace check (`task-20974` & `task-20975`) confirmed **`STAGE4_BACKUP_DIR` is not set in `.env`** and no `.private_backups/` snapshot exists locally (`Only .local_private_media` & `dist` exist). Furthermore, `verifyBackupIntegrity()` validates JSON snapshot checksums — it does **not** perform a full SQL restore into a disposable database.
  - **Recommended Action:** Immediately prior to any approved Hostinger production rollout:
    1. Execute a full native `mysqldump` SQL export of `u728224207_City_garments` (via Hostinger hPanel / SSH) + archive production `MEDIA_STORAGE_ROOT`.
    2. Test-restore that `.sql` dump into a **separate disposable test database** (never production!) and verify row counts (`orders`, `payments`, `customers`, `media_assets`, `catalog_products`) before touching production files or running `prisma migrate deploy`.

---

## 4. Media Storage & Hostinger Audit (Audit 5)

| Check | Evidence Verified | Status | Notes / Production Action |
|---|---|---|---|
| **Non-Deploy Persistent Path Enforcement** | [mediaStorageService.ts:51–68](file:///e:/Garments/server/services/mediaStorageService.ts#L51-L68): `resolveMediaStorageRoot()` throws an explicit error if `MEDIA_STORAGE_ROOT` contains `/hbuilds/` or `/public_html/`. | **PASS (Code Guard Active)** | Prevents Hostinger deploy cleanups from wiping uploaded media binaries. |
| **Local vs Production Path** | Local `.env` sets `MEDIA_STORAGE_ROOT`; local directory `.local_private_media` holds test/dev assets (`task-20974`). | **Requires Prod Verification** | Confirm live Hostinger `MEDIA_STORAGE_ROOT` points to persistent storage outside `hbuilds` and `public_html` with RW permissions for Node user. |
| **Asset Retrieval, ETag Replacement & Access Control** | [server/index.ts:206](file:///e:/Garments/server/index.ts#L206) mounts `/api/media`; verified in [assetManagementConsistency.test.ts](file:///e:/Garments/tests/assetManagementConsistency.test.ts) (`?v=2` replacement + ETag `304` + audit). `PUBLIC_MEDIA_CATEGORIES` restricts unauthenticated public streaming to public categories only (`mediaStorageService.ts:23-31`). | **PASS (Verified Staging)** | Private `ORDER_REFERENCE` / `DESIGN_STUDIO` images remain auth-gated. |
| **Build Cleanup Safety (`npm run build`)** | [package.json:13](file:///e:/Garments/package.json#L13) build script only writes `dist/` and deletes `dist/sitemap.xml` — never touches `MEDIA_STORAGE_ROOT` or `.local_private_media`. | **PASS** | Safe against deploy cleanups when `MEDIA_STORAGE_ROOT` is outside deploy tree. |
| **Storefront Broken-Image Fallbacks** | [ProductDetailPage.tsx](file:///e:/Garments/src/public-site/ProductDetailPage.tsx) & [ProductCard.tsx](file:///e:/Garments/src/public-site/ProductCard.tsx) implement `onError` handlers avoiding broken image boxes. | **PASS (Staging)** | Live production still runs older bundle until approved deploy. |

---

# GIRIRAJ CITY GARMENTS — STAGE 5 DEPLOYMENT & ROLLBACK PLAN (AUDIT 8)

> **Release Guardrail:** Strictly documentation only. Do **NOT** execute any deployment, migration, service restart, or database modification until explicit stakeholder approval is granted and all 4 pre-deploy blockers in [GCG_STAGE5_FINAL_RELEASE_DECISION.md](file:///e:/Garments/GCG_STAGE5_FINAL_RELEASE_DECISION.md) are satisfied.

---

## 1. Exact Production Runtime & Artifact Requirements

- **Runtime Versions Verified:** Node.js `v24.4.0`, npm `11.4.2`, lockfile [package-lock.json](file:///e:/Garments/package.json) present.
- **Required Production Build Artifacts (`npm run build`):**
  1. `npx prisma generate` -> Generates Prisma Client v7.10.1 (`@prisma/client` via `@prisma/adapter-mariadb`)
  2. `npx tsc` (`tsc --noEmit` verified `0` errors)
  3. `npx vite build` -> Outputs static storefront & ERP bundle to `dist/` (`dist/index.html`, `dist/assets/*`) and removes `dist/sitemap.xml` so dynamic SEO sitemap serves live from Express ([server/routes/seoGrowthRoutes.ts](file:///e:/Garments/server/routes/seoGrowthRoutes.ts)).
- **Backend Production Files Required on Hostinger:**
  - `server/` (entry: `server/index.ts`, run via `tsx server/index.ts` or Node loader per `package.json` `"start": "tsx server/index.ts"`)
  - `prisma/` (`schema.prisma`, `migrations/`, `seed.ts`), `prisma.config.ts`
  - `dist/` (built Vite assets)
  - `public/` (static fallback fashion images/assets), `package.json`, `package-lock.json`, `.env` (server-side persistent secrets)

---

## 2. Step-by-Step Safe Production Deployment Sequence

### Step 0 — Mandatory Pre-Deploy Blockers (Must Pass Before Proceeding)
1. **Commit & Tag Audited Source Tree:** Commit the current audited `e:\Garments` working tree cleanly to Git (`git log` currently at `77707be` with >150 uncommitted Stage 4/5 files) and record the release commit SHA / tag.
2. **Verify Hostinger Production `.env` (Do Not Print Secrets):**
   - Confirm `NODE_ENV=production`
   - Confirm `JWT_SECRET` (`>= 24` chars, non-default)
   - Confirm **`COMMERCE_JWT_SECRET`** is present, `>= 24` chars, and **distinct from `JWT_SECRET`** (otherwise `assertProductionAuthSafety()` intentionally aborts boot)
   - Confirm `DATABASE_URL`, `ALLOWED_ORIGINS` (`https://girirajcitygarments.com,https://www.girirajcitygarments.com`), `PRISMA_POOL_LIMIT`, and `MEDIA_STORAGE_ROOT` (must be persistent path **outside `hbuilds` and `public_html`**).
   - Confirm optional business keys per owner decision: `RAZORPAY_*` keys, `SMTP_*`, `WHATSAPP_*` / WATI v3 key.
3. **Database Backup + Disposable Restore Test (Mandatory):**
   - Run full `mysqldump` snapshot of production `u728224207_City_garments` on Hostinger + copy current `dist/` & `server/` release directory as backup (`release_prev_<date>`).
   - Restore the `.sql` dump into a **separate disposable database** (`TEST_DATABASE_URL` or temporary staging schema — NEVER production!) and verify table existence & row counts (`orders`, `payments`, `customers`, `production_jobs`, `media_assets`, `catalog_products`, `activity_logs`).

### Step 1 — Non-Destructive Prisma Migration Check & Application
- Check current migration state:
  ```bash
  npx prisma migrate status
  ```
- Apply pending `20261206000003_auth_sessions` safely (note: verify first whether `auth_sessions` already exists from runtime `CREATE TABLE IF NOT EXISTS`; if Prisma reports P3018 table exists, resolve non-destructively rather than dropping/resetting!):
  ```bash
  npx prisma migrate deploy
  npx prisma generate
  ```
- **NEVER run** `prisma migrate reset`, `prisma db push --force-reset`, or destructive `DROP TABLE`.

### Step 2 — Clean Dependencies & Production Build
```bash
npm ci --omit=optional
npm run build
```
Confirm exit code `0`, `dist/` populated, and `MEDIA_STORAGE_ROOT` untouched outside deploy directory.

### Step 3 — Hostinger Process Restart
- Upload/switch release bundle cleanly keeping `MEDIA_STORAGE_ROOT` and `.env` persistent across release directories.
- Restart the Hostinger Node.js application (`hPanel -> Node.js -> Restart` or configured PM2/systemd service running `npm run start`).
- Inspect server boot logs to verify:
  - No `FATAL SECURITY ERROR` from `assertProductionAuthSafety()`
  - `Listening on http://0.0.0.0:<PORT>`
  - `Successfully connected to MariaDB/MySQL via Prisma`

### Step 4 — Post-Deploy Read-Only Smoke Verification (`https://girirajcitygarments.com/`)
1. `GET /api/health` -> `200 OK`
2. `GET /api/checkout/config` -> `200 OK`, accurate `razorpayConfigured` / `codEnabled` flags
3. Storefront checks (`1440×900` & `390×844`):
   - `/`, `/shop`, `/products/<id>` PIN `600001` check (`Chennai`, Made-to-Order ETA), image loading via `/api/media/*`
   - Legacy route redirects: `/login` -> `/account`, `/register` -> `/account`, `/tailoring/appointment` -> `/custom-tailoring` (`0` 404s)
4. Authenticated ERP checks:
   - `/erp/settings` -> `GET /api/erp/security/events` returns `200 OK` (no `500`)
   - `/erp/accounts` -> `Reconciliation` detects `#021226001` excess (`1 Mismatch`), `Settled` button disabled
   - `/erp/cutting`, `/erp/stitching`, `/erp/qc`, `/erp/dispatch`, `/erp/tailors`, `/erp/reports`, `/erp/dashboard` -> stage counts consistent, `0` failed requests, `0` `/api/commerce/auth/me` calls on `/erp/*`.

---

## 3. Deterministic Rollback Procedure (If Any Smoke Check or Boot Fails)

1. **Application Rollback:**
   - Switch symlink / restore previous backed-up `dist/` + `server/` directory (`release_prev_<date>`) on Hostinger while keeping persistent `.env` and `MEDIA_STORAGE_ROOT` intact.
   - Run `npm ci && npx prisma generate` (matching previous commit SHA `77707be` or prior release tag) and restart Node.js via Hostinger hPanel / PM2.
2. **Database Rollback (Only If Migration Caused Incompatibility):**
   - Note that `20261206000003_auth_sessions` only adds `auth_sessions` and is backward-compatible with older application versions (does not drop or alter existing `orders`/`payments`/`customers` columns). Therefore, application rollback alone works without destructive DB rollbacks.
   - If catastrophic DB corruption ever occurred, restore the pre-deploy `mysqldump` snapshot into a verified target after stopping writes, verify counts, and restart.
3. **Media Preservation Guarantee:**
   - Because `MEDIA_STORAGE_ROOT` sits strictly outside `hbuilds` and `public_html`, neither deploy nor rollback ever deletes uploaded images or PDFs.

---

# GIRIRAJ CITY GARMENTS — STAGE 5 FINAL RELEASE DECISION

## Formal Classification: **CONDITIONALLY READY**

*(Neither `NOT READY` — because Stage 5 application code, concurrency/payment integrity, pipeline workflow, security logic, and all 40 test suites passed cleanly — nor `READY FOR APPROVED PRODUCTION DEPLOYMENT` until the 4 mandatory pre-deploy operational blockers below are closed.)*

---

## 1. Evidence Backing Code Readiness
- **TypeScript & Build:** `npx tsc --noEmit` (`0` errors) and `npm run build` (`vite build`, `2278` modules) passed cleanly after final edits.
- **Full Automated Test Reproduction (`task-21003`):** Executed `npx vitest run --no-file-parallelism` against isolated MariaDB (`TEST_DATABASE_URL`) — **`40/40` test files passed, `231/231` tests passed (`193.36s`)**.
- **Audit Scope Verified Clean:** Transactional payment row locks & reconciliation ([paymentIntegrityService.ts](file:///e:/Garments/server/services/paymentIntegrityService.ts), [erpAnalyticsService.ts](file:///e:/Garments/server/services/erpAnalyticsService.ts)), `BigInt` security events fix ([sessionRoutes.ts](file:///e:/Garments/server/routes/sessionRoutes.ts)), 3-domain session isolation & token reuse revocation ([authSessionService.ts](file:///e:/Garments/server/services/authSessionService.ts)), unified stage queues & `ProductionJob` sync ([pipelineStage.ts](file:///e:/Garments/src/utils/pipelineStage.ts), [productionJobService.ts](file:///e:/Garments/server/services/productionJobService.ts)), QC unchecked defaults & Dispatch QC gate, Tailor badge/heading fixes, storefront PIN/checkout config & route aliases (`/login`, `/register`, `/tailoring/appointment`), global Garamond font scale & `0px` table overflow across viewports.

---

## 2. Mandatory Pre-Deploy Blockers (Must Clear Before Setting Status to Ready)

| # | Severity | Blocker Description & Actual Evidence | Impact If Released As-Is | Required Closure Action |
|---|---|---|---|---|
| **B-1** | **Critical** | **`COMMERCE_JWT_SECRET` absent in local `.env` (`task-20975`)**; host `.env` not directly readable from local workspace. | If `COMMERCE_JWT_SECRET` (`>= 24` chars, independent of `JWT_SECRET`) is missing on Hostinger in `NODE_ENV=production`, `assertProductionAuthSafety()` throws `FATAL SECURITY ERROR` and crashes startup. | Verify/set strong distinct `JWT_SECRET`, `COMMERCE_JWT_SECRET`, `NODE_ENV=production`, `ALLOWED_ORIGINS`, and `MEDIA_STORAGE_ROOT` on Hostinger before restart. |
| **B-2** | **High** | **Prisma migration `20261206000003_auth_sessions` unapplied on `u728224207_City_garments`** (`npx prisma migrate status` exited `1`, `task-20977`). | Migration state drift between codebase and production database schema history. | Execute non-destructive `npx prisma migrate deploy` immediately after pre-deploy SQL backup (or reconcile cleanly if `auth_sessions` already exists from runtime check). |
| **B-3** | **High** | **No native SQL (`mysqldump`) backup & disposable restore test executed yet** (`STAGE4_BACKUP_DIR` unset, no `.private_backups/` directory locally; `backupService.ts` only creates JSON snapshots). | Lack of tested, restorable point-in-time production SQL recovery point before deployment. | Perform full `mysqldump` export of `u728224207_City_garments`, test-restore it into a disposable test DB, and verify row counts. |
| **B-4** | **High** | **Uncommitted Git working tree** (`>150` Stage 4/5 files ahead of commit `77707be`, `task-20974`), plus unverified live `MEDIA_STORAGE_ROOT` directory on Hostinger host. | Cannot roll back cleanly to a tagged commit or guarantee Hostinger file-vault persistence without verifying the exact production mount path outside `hbuilds`/`public_html`. | Commit and tag the audited tree; confirm Hostinger `MEDIA_STORAGE_ROOT` path permissions outside `hbuilds`/`public_html`. |

---

## 3. Pending Owner / Business Decisions (Non-Code Configuration)
1. **Historical Order `#021226001` Excess Payment (`₹650` overpayment):** Preserved untouched in MariaDB and flagged under Reconciliation; decide accounting disposition (refund / credit note / note).
2. **Catalogue Pricing (`45/45` items at `price: 0` `Custom Quote`):** Intentionally preserved as `Custom Quote`; price ready-to-wear SKUs when ready.
3. **Inactive Tailors (`T-001`..`T-004`, `active: false`):** Reactivate from `/erp/tailors` if returning to capacity.
4. **Live Payment Gateway (`Razorpay`), COD & WATI v3 WhatsApp Integration:** Confirm Hostinger `RAZORPAY_*` keys/COD bounds, and confirm whether WATI API v3 (`live-mt-server.wati.io/api/ext/v3`) should be integrated into [whatsappBusinessService.ts](file:///e:/Garments/server/services/whatsappBusinessService.ts) once `+1 479-802-4855` sandbox opt-in is complete.
5. **Production `/commerce/*` Exposure:** Live production currently returns `404` on `/commerce/dashboard`; confirm whether `/commerce/*` routes go live on the same deployment.

---

## 4. Next Step (Waiting for Explicit Approval)
**No production deployment, DB migration, or further code edits will start automatically.** Once you confirm the Hostinger `.env`/backup blockers (`B-1`..`B-4`) and any business decisions above and give explicit approval, deployment can follow [GCG_STAGE5_DEPLOYMENT_AND_ROLLBACK_PLAN.md](file:///e:/Garments/GCG_STAGE5_DEPLOYMENT_AND_ROLLBACK_PLAN.md).
