# GIRIRAJ CITY GARMENTS — STAGE 02 COMBINED SECURITY & DATA INTEGRITY REMEDIATION REPORT
**Mode:** Controlled P0 Security & Data Integrity Remediation (Local Verified — **Not Yet Deployed to Production**, awaiting approval)  
**Date:** December 2, 2026  
**Official Website:** `https://girirajcitygarments.com/`  
**Legacy Reference:** `https://garments-u131.onrender.com/`  
**Repository:** `e:\Garments` (Discovery Commit: `75e78b7` on `GC-garments/main`)  
**Scope:** Strictly P0 security & data integrity (`F-01`, `F-02`, `F-03`, `F-07`, `F-08` + Legacy Render containment). Zero visual redesign or Stage 03 SEO changes made.

---

## 1. Source-of-Truth Verification & Discrepancies Found
All five Stage 01 findings were independently verified against the repository before editing:
- **F-01 (Confirmed + Additional Occurrence Found):** `TEMPORARY_BYPASS_AUTH = true` at `server/middleware/auth.ts:129` and `TEMPORARY_BYPASS_STAFF_LOGIN = true` at `src/App.tsx:314`. **Additional finding:** `server/routes/mediaRoutes.ts:238` also referenced `TEMPORARY_BYPASS_AUTH` for non-catalog media reads — remediated as part of F-01.
- **F-02 (Confirmed + Count Clarification):** `src/data/initialCustomers.json` (`1.76 MB`) was imported by `src/data/initialCustomers.ts` and consumed by both `src/context/OrderContext.tsx` (bundling it into `dist/assets/index-*.js`) and `server/index.ts`. **Discrepancy noted:** The raw JSON contains **4,467** total rows (**4,227** unique `customerId`s, 240 duplicate IDs), not ~2,599. All **4,227** unique `customerId`s are already persisted in MongoDB Atlas (`missingInDbCount: 0`).
- **F-03 (Confirmed + Line-Number Discrepancy):** `PUT /api/tailors/:id` and `DELETE /api/tailors/:id` lacked auth middleware at `server/index.ts:708` and `server/index.ts:726` (reported as `702,720` in Stage 01).
- **F-07 (Confirmed):** `POST /api/catalog/upload` at `server/routes/erpRoutes.ts:1441` used `multer.diskStorage` targeting `public/uploads/catalog`.
- **F-08 (Confirmed):** `GET /api/health` at `server/index.ts:192` publicly exposed `database.host` and `database.uriMasked` (containing DB username and MongoDB Atlas cluster hostname).

---

## 2. Security Remediation Summary (F-01, F-02, F-03, F-07, F-08)

| Finding | Original Vulnerability | Root Cause | Modified / Created Files | Implemented Fix |
|---|---|---|---|---|
| **F-01** | Production auth bypasses (`TEMPORARY_BYPASS_AUTH = true`, `TEMPORARY_BYPASS_STAFF_LOGIN = true`); no safe `returnTo` | Dev flags left enabled in production backend & frontend | `server/middleware/auth.ts`, `server/routes/mediaRoutes.ts`, `server/index.ts`, `src/App.tsx`, `src/utils/authRedirect.ts` | Set `TEMPORARY_BYPASS_AUTH = false`; added opt-in local-dev-only `isDevAuthBypassEnabled()` (hard-rejected when `NODE_ENV=production`) + startup `assertProductionAuthSafety()` guard; removed `TEMPORARY_BYPASS_STAFF_LOGIN` and hardcoded bypass admin from `src/App.tsx`; implemented strict `sanitizeReturnTo()` & RBAC-enforced `resolvePostLoginDestination()` for `/staff/login?returnTo=...`. |
| **F-02** | 4,227 customer PII records bundled in public frontend JS (`1,759.25 kB`) | Static `initialCustomers.json` imported into `OrderContext.tsx` and cached in `localStorage` | `src/data/initialCustomers.ts`, `src/context/OrderContext.tsx`, `server/index.ts`, `scripts/importInitialCustomersToMongo.ts` | Removed `initialCustomers.json` import from frontend & server startup; `OrderContext.tsx` now loads customers exclusively from authenticated `/api/customers` and purges legacy `localStorage` PII keys; added idempotent, PII-safe dry-run reconciliation script `scripts/importInitialCustomersToMongo.ts`. |
| **F-03** | Unauthenticated `PUT /api/tailors/:id` and `DELETE /api/tailors/:id` | Missing auth/RBAC middleware, branch isolation, and field validation | `server/index.ts`, `server/models/Tailor.ts` | Protected `PUT` with `requireAuth, requireStaff, requirePermission('production')`, whitelisted updatable fields (blocking mass assignment), strict type/range validation (`400`), and branch isolation (`canAccessBranch` → `403`). Protected `DELETE` with `requireAuth, requireStaff, requirePermission('deleteArchive')`, branch isolation, and safe soft-deactivation (`active: false`) if linked orders exist. |
| **F-07** | Catalog uploads written to ephemeral local disk (`public/uploads/catalog`) | `multer.diskStorage` used in `erpRoutes.ts` | `server/routes/erpRoutes.ts` | Migrated `POST /api/catalog/upload` to `multer.memoryStorage()` + `saveBinaryImageToMongo()` (`category: 'CATALOG_PRODUCT'`, magic-byte validation, `<= 8 MB` BSON / `> 8 MB` GridFS in MongoDB Atlas), returning `{ fileId, url: '/api/media/:fileId', ... }`. |
| **F-08** | Public `/api/health` leaked DB username, Atlas cluster host, and `X-Powered-By` | Raw `uriMasked` and `dbHost` returned in unauthenticated health response | `server/index.ts`, `src/services/api.ts`, `src/context/OrderContext.tsx` | Disabled `X-Powered-By`; reduced public `GET /api/health` to `{ status: "ok", timestamp }`; added admin-only `GET /api/health/diagnostics` (`requireAuth, requireStaff, requirePermission('admin')`) returning redacted connection state with zero credentials or hostnames. |

---

## 3. Customer Data Protection & Bundle Remediation Report (F-02)
- **MongoDB Atlas Reconciliation (`npx tsx scripts/importInitialCustomersToMongo.ts --dry-run`):**
  - Source JSON rows: **4,467** (`4,227` unique `customerId`s, `240` duplicate IDs skipped, `0` invalid IDs).
  - MongoDB Atlas `customers` docs: **4,227** (`4,227` already present, **`0` missing**, `0` extra).
  - Note: `oldRNo` is eligible for optional non-destructive backfill (`4,227` docs) once a verified MongoDB Atlas backup is confirmed. **No production DB write was executed automatically.**
  - `src/data/initialCustomers.json` was **not deleted** (preserved on disk pending backup verification), and is completely unimported by any frontend or server module.
- **Public Asset & Bundle Remediation Verification:**
  - **Before:** `dist/assets/index-DfrEWVIE.js` = `1,759.25 kB` (contained bundled customer PII).
  - **After (`npm run build`):** `dist/assets/index-BK3cEAFa.js` = **`454.16 kB`** (`87.74 kB` gzip) — **`1,305 kB` (-74.2%) reduction**.
  - `dist/` audit: `SOURCE_MAPS_COUNT=0`, `SENSITIVE_TOKEN_HITS=0`, `OLD_EXPOSED_BUNDLE_IN_DIST=False`.
  - **Exposure Window Note:** Previously deployed Hostinger bundle (`index-DfrEWVIE.js`) and legacy Render bundle (`index-Cap9H2_O.js`, `2.07 MB`) exposed customer records prior to Stage 02 deployment. Previously downloaded copies cannot be recalled; deploying this build and purging Hostinger `hcdn` cache plus containing Render will immediately stop ongoing public serving.

---

## 4. Auth, RBAC & Security Regression Test Report
- **TypeScript Check:** `npx tsc --noEmit` — **PASSED (exit code 0)**.
- **Production Build:** `npm run build` — **PASSED (`✓ built in 6.86s`, exit code 0)**.
- **Vitest Security & Regression Suite:** `npx vitest run tests/stage02Security.test.ts tests/security.test.ts tests/api.test.ts tests/media.test.ts tests/seoAndRouting.test.ts`:
  - **5 test files passed, 38 / 38 tests passed (0 failed):**
    - `tests/stage02Security.test.ts` (16/16): `TEMPORARY_BYPASS_AUTH === false`, `NODE_ENV=production` fail-closed startup guard, unauthenticated `401` on `/api/customers`, `/api/orders`, `/api/tailors`, open-redirect rejection (`https://`, `//`, `/\`, `javascript:`, CRLF, `@`, `/staff/login`, `/shop`), RBAC fallback on `resolvePostLoginDestination`, zero frontend PII imports, Tailor `PUT`/`DELETE` `401`/`403` enforcement, Catalog upload `401`/`403` + magic-byte validation + zero `diskStorage`, `/api/health` sanitisation + `/api/health/diagnostics` `401`/`403`/`200` admin check.
    - `tests/security.test.ts` (5/5), `tests/api.test.ts` (7/7), `tests/media.test.ts` (4/4), `tests/seoAndRouting.test.ts` (6/6).

---

## 5. MongoDB Media Migration Report (F-07)
- **Existing Disk Directory Audit (`public/uploads/catalog`):** **0 files** present on disk; **0 orphaned files**.
- **MongoDB Catalog Reference Audit:** All **45 / 45** `CatalogProduct` documents already reference `/api/media/:fileId` (`catalogDiskUploadRefs: 0`). No bulk disk-to-Mongo migration is required.
- **New Upload Flow:** `POST /api/catalog/upload` now stores binaries directly in MongoDB Atlas (`media_assets` BSON for `<= 8 MB`, `media_gridfs` GridFS for `> 8 MB` up to `15 MB`) with magic-byte verification (JPEG/PNG/WEBP), returning `/api/media/:fileId` for cross-browser and post-redeployment persistence.

---

## 6. Legacy Render Deployment Containment & Production Verification Checklist

### Live Probe Evidence on Legacy Render (`https://garments-u131.onrender.com/`)
- `GET /api/customers` (unauthenticated): **`401 Unauthorized`** (auth active on legacy build).
- `GET /api/tailors` (unauthenticated): **`401 Unauthorized`**.
- `GET /api/health` (unauthenticated): **`200 OK`** — **EXPOSES `uriMasked` (DB username & cluster hostname)** and `X-Powered-By: Express`.
- `GET /assets/index-Cap9H2_O.js`: **`200 OK` (`2,079,063 bytes` / `2.07 MB`)** — **STILL EXPOSES BUNDLED CUSTOMER PII** in public JavaScript!
- **Containment Action Required (Manual in Render Dashboard — cannot be executed remotely without Render API credentials):**
  1. Immediately remove or invalidate `MONGODB_URI` on the Render service (`garments-u131`) OR suspend the Render web service until Stage 03 full retirement, so it cannot connect to production MongoDB Atlas or serve the old `2.07 MB` PII bundle.
  2. Do **not** delete the Render service or alter DNS in Stage 02.

### Hostinger Production Pre-Deployment Checklist (Awaiting User Approval)
1. **Database Backup:** Take/verify an on-demand snapshot in MongoDB Atlas before deploying.
2. **Hostinger hPanel Environment Variables:**
   - Set `NODE_ENV=production` (currently shown as `development` in earlier hPanel screenshot — **CRITICAL** so fail-closed production guards and secure cookies activate!).
   - Ensure `JWT_SECRET` is set to a strong random 32+ char secret (never committed to Git).
   - Ensure `ALLOW_DEV_AUTH_BYPASS` is **unset** (or `false`).
   - Verify `ADMIN_PASSWORD` / existing staff user credentials in MongoDB Atlas `users` collection so staff can sign in immediately after bypass removal.
3. **Deploy & Cache Purge:**
   - Push Stage 02 commit to `bhuvaneshwaranpofficial-2210/GC-garments` (`main`) upon your approval.
   - Trigger Hostinger rebuild & purge Hostinger CDN (`hcdn`) cache so old `index-DfrEWVIE.js` returns `404`.
4. **Post-Deploy Live Verification:**
   - Confirm `GET https://girirajcitygarments.com/api/health` returns only `{ status: "ok", timestamp }` without `X-Powered-By`.
   - Confirm `GET https://girirajcitygarments.com/api/customers`, `PUT /api/tailors/TLR-001`, `DELETE /api/tailors/TLR-001` return `401`.
   - Confirm `/erp/cutting` redirects unauthenticated users to `/staff/login?returnTo=%2Ferp%2Fcutting` and restores `/erp/cutting` after sign-in.
   - Confirm `https://girirajcitygarments.com/assets/index-DfrEWVIE.js` returns `404`.
5. **Rollback Procedure:** Revert `GC-garments` `main` to commit `75e78b7` in GitHub and redeploy via Hostinger if any unexpected login or API regression occurs.

### Remaining Risks (Until Deployment & Render Containment Complete)
- Production Hostinger (`girirajcitygarments.com`) and legacy Render (`garments-u131.onrender.com`) remain on their previous builds until you approve deploying Stage 02 and containing Render in the Render dashboard.
- Local `NODE_ENV` in Hostinger hPanel must be switched from `development` to `production`.
