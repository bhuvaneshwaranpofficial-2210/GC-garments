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
