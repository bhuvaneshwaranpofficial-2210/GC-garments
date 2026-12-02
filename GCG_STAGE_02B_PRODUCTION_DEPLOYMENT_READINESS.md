# GIRIRAJ CITY GARMENTS — STAGE 02B PRODUCTION DEPLOYMENT READINESS REPORT
**Mode:** Pre-Release Readiness & Verification (Zero Git push, zero Hostinger/Render/DNS/MongoDB mutations executed)  
**Date:** December 2, 2026  
**Official Domain:** `https://girirajcitygarments.com/` (Hostinger)  
**Legacy Reference:** `https://garments-u131.onrender.com/` (Render)  
**Repository:** `e:\Garments` (`main` at `685a893` locally; `GC-garments/main` at `75e78b7` on GitHub)  
**Status:** **NOT YET DEPLOYED — BLOCKED ON MANUAL PREREQUISITES & USER APPROVAL**

---

## 1. Source Control Verification

| Check | Verified State |
|---|---|
| **Active Branch** | `main` (`685a893` locally, 6 commits ahead of `origin/main`; `GC-garments/main` at `75e78b7`) |
| **Modified Tracked Files (9)** | `server/index.ts`, `server/middleware/auth.ts`, `server/models/Tailor.ts`, `server/routes/erpRoutes.ts`, `server/routes/mediaRoutes.ts`, `src/App.tsx`, `src/context/OrderContext.tsx`, `src/data/initialCustomers.ts`, `src/services/api.ts` |
| **New Stage 02 Code/Test Files (3)** | `scripts/importInitialCustomersToMongo.ts`, `src/utils/authRedirect.ts`, `tests/stage02Security.test.ts` |
| **Untracked Report Files (8)** | `GCG_STAGE_01_*.md` (7), `GCG_STAGE_02_COMBINED_REPORT.md` (1) — do not include Stage 01/02 scratch reports in production release if not desired, or keep strictly non-sensitive docs only |
| **Secrets / `.env` Check** | `.env` and `dist/` are listed in `.gitignore`; `git status` shows zero `.env` or credential files tracked |
| **Private JSON Dataset (`src/data/initialCustomers.json`)** | Present on disk for offline server-side reconciliation only; **zero** imports in frontend (`src/`) or server runtime (`server/`); **not** included in `dist/` |
| **Build Output (`dist/`)** | `SOURCE_MAPS=0`, `SENSITIVE_HITS=0`, `OLD_BUNDLE=False` (`index-DfrEWVIE.js` absent) |

---

## 2. Legacy Render Containment (`https://garments-u131.onrender.com/`)

### Dependency Verification
- Confirmed across `src/`, `server/`, and `vite.config.ts`: **Hostinger (`girirajcitygarments.com`) does NOT depend on Render** for any frontend asset, API call (`/api` relative path), or media asset (`/api/media/:fileId`).
- Note: `server/index.ts:47` still lists `https://garments-u131.onrender.com` in the default `ALLOWED_ORIGINS` fallback list; once `ALLOWED_ORIGINS` is explicitly set in Hostinger hPanel to `https://girirajcitygarments.com,https://www.girirajcitygarments.com`, Render is excluded from CORS too.

### Containment Procedure (Manual in Render Dashboard — Preferred: Suspend)
1. Open the **Render Dashboard** → select service `garments-u131` → **Settings** → **Suspend Web Service** (do **not** delete the service or modify DNS).
2. **Safest Alternative (if suspension is unavailable):** In Render **Environment**, delete or clear `MONGODB_URI` and `DB_PASSWORD`, save, and trigger a manual deploy of an empty/maintenance response or Stage 02 build so Render cannot connect to production MongoDB Atlas or serve the old `2.07 MB` JS bundle.

### Post-Containment Verification Commands
After suspending Render, all three must fail/return `503`/`404` (never `200`):
```powershell
curl.exe -sS -o NUL -w "RENDER_HEALTH:%{http_code}`n" "https://garments-u131.onrender.com/api/health"
curl.exe -sS -o NUL -w "RENDER_OLD_JS:%{http_code}`n" "https://garments-u131.onrender.com/assets/index-Cap9H2_O.js"
curl.exe -sS -o NUL -w "RENDER_API:%{http_code}`n" "https://garments-u131.onrender.com/api/tailors"
```

---

## 3. Hostinger Production Environment Variable Checklist
*(Scanned from `server/index.ts`, `server/db.ts`, `server/middleware/auth.ts`, `server/routes/erpRoutes.ts`, `server/services/whatsappBusinessService.ts`, and `.env.example`. Do **not** assume any variable is set merely because it appears in `.env.example`.)*

| Variable | Required in Prod? | Purpose & Code Reference | Manual Verification Needed in Hostinger hPanel |
|---|---|---|---|
| `NODE_ENV` | **MANDATORY** | Activates fail-closed auth (`auth.ts:133`), `secure: true` session cookies (`erpRoutes.ts:62`), and production startup guard | **MUST change from `development` to `production`** (earlier hPanel screenshot showed `development`) |
| `JWT_SECRET` | **MANDATORY** | Signs/verifies 12h JWT session cookies (`auth.ts:9`). Without it, falls back to dev default! | Set a strong 32+ char random secret in hPanel |
| `ALLOW_DEV_AUTH_BYPASS` | **MUST BE UNSET / `false`** | Startup throws fatal error if `true` when `NODE_ENV=production` (`auth.ts:143`) | Confirm **not set** in hPanel |
| `MONGODB_URI` | **MANDATORY** | MongoDB Atlas connection string (`db.ts:6`) | Verify points to `giriraj_garments` production cluster |
| `DB_PASSWORD` | Conditional | Replaces `<db_password>` placeholder in `MONGODB_URI` if used (`db.ts:7`) | Verify matches `MONGODB_URI` or omit if URI already contains password |
| `ALLOWED_ORIGINS` | **RECOMMENDED** | Strict CORS allowlist (`index.ts:46`) | Set to `https://girirajcitygarments.com,https://www.girirajcitygarments.com` |
| `ADMIN_PASSWORD` | Initial Seed Only | Used only when `users` collection is empty (`index.ts:139`) | Not needed once `admin` exists; change default password via ERP if still default |
| `PORT` | Platform-Managed | Express listen port (`index.ts:43`) | Leave unset on Hostinger Node.js hosting (or keep `5000` if required by hPanel Node app) |
| `PAYMENT_WEBHOOK_SECRET` | Optional (if using payment webhooks) | Verifies `POST /api/payments/webhook` HMAC (`erpRoutes.ts:1149`) | Set if payment gateway webhooks are active |
| `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` | Optional (if using Meta Cloud API) | Automated WhatsApp sending & webhook verification (`whatsappBusinessService.ts:23-79`, `erpRoutes.ts:2144-2153`) | Set only if Meta WhatsApp Business Cloud API is enabled |
| Frontend `VITE_*` / API Base URL | None required | Frontend uses relative `/api` (`src/services/api.ts:3`) on same origin | No `VITE_*` secrets needed; **never** put secrets in `VITE_*` |

**Cookie Security Note (`server/routes/erpRoutes.ts:59-64`):** `httpOnly: true`, `sameSite: 'lax'`, `secure: process.env.NODE_ENV === 'production'`, `maxAge: 12h`. Setting `NODE_ENV=production` in hPanel is essential so session cookies are marked `Secure` over HTTPS.

---

## 4. Database Backup & Customer Data Safety

### Live MongoDB Atlas Read-Only Snapshot (`giriraj_garments`)
- **Customers (`customers`):** **4,227** documents
- **Orders (`orders`):** **11** documents
- **Catalog Products (`catalogproducts`):** **45** documents (all referencing `/api/media/:fileId`)
- **Media Assets (`media_assets`, active):** **66** documents (`66` `CATALOG_PRODUCT`, `0` `ORDER_REFERENCE`)
- **Tailors (`tailors`):** **4** documents
- **Staff Users (`users`):** **1** active user (`SUPER_ADMIN`, username prefix `ad***`)
  - *Staff Login Readiness Note:* Because `TEMPORARY_BYPASS_STAFF_LOGIN` is now `false`, confirm the `admin` password is known and create individual staff accounts (Cutting, Stitching, QC, Dispatch, Front Desk, Accounts) in **Settings → Staff Users** as needed.

### Investigation of 240 Duplicate Rows in `src/data/initialCustomers.json`
Read-only comparison of all `4,467` rows (`4,227` unique `customerId`s) without exposing any PII:
- **Duplicate `customerId` keys:** `238` keys (`240` extra rows).
- **Exact duplicate rows:** `231` of `238` keys have identical `customerName`, `primaryPhone`, `oldRNo`, and `fullAddress`.
- **Conflicting / differing duplicate keys:** **`7` keys** differ across rows (`differingName`: 9, `differingPhone`: 9, `extraInfoInDup`: 1; `differingOldRNo`: 0, `differingAddress`: 0).
- **Safety Decision:** Do **not** auto-merge, auto-overwrite, or delete `initialCustomers.json`. Keep `initialCustomers.json` offline (excluded from `dist/`), and preserve existing MongoDB Atlas records untouched.

### MongoDB Atlas Backup & Restore Checklist (Manual in Atlas Console)
1. Log into **MongoDB Atlas** → Cluster `Cluster0` → **Backup**.
2. Verify automated continuous/cloud backup is enabled and take a manual **On-Demand Snapshot** before deploying Stage 02.
3. Confirm restore procedure: Atlas **Backup → Snapshots → Restore** to a staging/temp cluster or point-in-time restore to `giriraj_garments`.

---

## 5. Security Build Verification Results

| Check | Command / Inspection | Result |
|---|---|---|
| **TypeScript Check** | `npx tsc --noEmit` | **PASS** (`exit code 0`) |
| **Security & Regression Suite** | `npx vitest run tests/stage02Security.test.ts tests/security.test.ts tests/api.test.ts tests/media.test.ts tests/seoAndRouting.test.ts` | **PASS** (`5/5` files, `38/38` tests passed in `3.03s`) |
| **Production Build** | `npm run build` (`tsc && vite build`) | **PASS** (`✓ built in 7.19s`, `exit code 0`) |
| **Bundle Size (`dist/assets/index-BK3cEAFa.js`)** | `443.51 kB` (`454.16 kB` Vite output, `87.74 kB` gzip) | **PASS** (`-74.2%` vs old `1,759.25 kB`) |
| **PII / Secrets / Maps / Bypass Scan** | Scanned `dist/` for `*.map`, `initialCustomers`, `TEMPORARY_BYPASS_STAFF_LOGIN`, `TEMP_BYPASS_ADMIN_USER`, `mongodb+srv`, `JWT_SECRET`, `WHATSAPP_API_TOKEN`, `garments-u131` | **PASS** (`SOURCE_MAPS=0`, `SENSITIVE_HITS=0`, `OLD_BUNDLE=False`) |

---

## 6. Staged Production Deployment Plan

1. **Pre-Flight (Blockers):**
   - Take/verify MongoDB Atlas On-Demand Snapshot.
   - Suspend legacy Render service `garments-u131` (or remove its `MONGODB_URI`).
   - In Hostinger hPanel, set `NODE_ENV=production`, `JWT_SECRET=<strong-random-secret>`, `ALLOWED_ORIGINS=https://girirajcitygarments.com,https://www.girirajcitygarments.com`, and verify `ALLOW_DEV_AUTH_BYPASS` is unset.
   - Verify `admin` staff credentials work before/immediately after deploy.
2. **Release (Upon User Approval):**
   - Push Stage 02 code/tests to `bhuvaneshwaranpofficial-2210/GC-garments` (`main`).
   - Trigger Hostinger build & Node.js restart.
   - Purge Hostinger CDN (`hcdn`) cache so `index-DfrEWVIE.js` is evicted immediately.
3. **Post-Deploy Smoke Tests (Section 7 below).**
4. **Safe Rollback Procedure (No Vulnerable Discovery Commit!):**
   - **Never** roll back to `75e78b7` (it contains `TEMPORARY_BYPASS_AUTH = true`, bundled PII, and unauthenticated tailor routes).
   - If a Stage 02 regression occurs after deploy:
     1. Immediately place Hostinger site into maintenance / stop Node app or revert only the specific regression commit while **keeping** `TEMPORARY_BYPASS_AUTH = false`, `initialCustomers.ts` empty, tailor auth middleware, and `/api/health` sanitisation intact.
     2. Restore MongoDB Atlas from the pre-deploy snapshot if any data integrity issue occurred.

---

## 7. Post-Deployment Verification Plan (Execute After Approved Release)

```powershell
# A. Public health (expect 200, only status + timestamp, NO database/uriMasked/X-Powered-By)
curl.exe -sS -i "https://girirajcitygarments.com/api/health"

# B. Customer API unauthenticated (expect 401)
curl.exe -sS -o NUL -w "CUSTOMERS_NO_AUTH:%{http_code}`n" "https://girirajcitygarments.com/api/customers"

# C. Tailor PUT/DELETE unauthenticated (expect 401 / 401)
curl.exe -sS -X PUT -o NUL -w "TAILOR_PUT_NO_AUTH:%{http_code}`n" "https://girirajcitygarments.com/api/tailors/TLR-001"
curl.exe -sS -X DELETE -o NUL -w "TAILOR_DEL_NO_AUTH:%{http_code}`n" "https://girirajcitygarments.com/api/tailors/TLR-001"

# D. Protected ERP route & old PII bundle check
curl.exe -sS -o NUL -w "OLD_PII_BUNDLE:%{http_code}`n" "https://girirajcitygarments.com/assets/index-DfrEWVIE.js"

# I. Legacy Render containment check (expect 503/404, not 200)
curl.exe -sS -o NUL -w "RENDER_HEALTH:%{http_code}`n" "https://garments-u131.onrender.com/api/health"
curl.exe -sS -o NUL -w "RENDER_OLD_JS:%{http_code}`n" "https://garments-u131.onrender.com/assets/index-Cap9H2_O.js"
```

**Authenticated Browser / Functional Checks (E, F, G, H, J):**
- **D/E/F (Protected ERP + Login + `returnTo`):** Open `https://girirajcitygarments.com/erp/cutting` in an incognito window → confirm URL redirects to `/staff/login?returnTo=%2Ferp%2Fcutting` → sign in with valid staff credentials → confirm automatic restoration to `/erp/cutting`.
- **G (No Customer PII in Public JS):** Inspect network-loaded `.js` chunks on `https://girirajcitygarments.com/` → confirm zero customer records and main bundle ~454 kB.
- **H (MongoDB Media):** Open `/shop` and verify product images load `200 OK` from `/api/media/:fileId`.
- **J (Business Operations):** In ERP, verify customer search, new order creation, measurements, and tailor assignment save cleanly to MongoDB Atlas for authorised staff.

---

## 8. Remaining Blockers Before Declaring Production Safe
1. **Legacy Render (`garments-u131.onrender.com`)** is still live (`200 OK`) serving the old `2.07 MB` PII bundle and leaking DB host/username on `/api/health`.
2. **Hostinger hPanel** still needs `NODE_ENV=production`, a strong `JWT_SECRET`, and `ALLOWED_ORIGINS` confirmed.
3. **MongoDB Atlas** on-demand backup snapshot must be confirmed before pushing Stage 02.
4. **Stage 02 code** is verified locally only and has **not** yet been pushed to `GC-garments/main` or deployed to Hostinger.
