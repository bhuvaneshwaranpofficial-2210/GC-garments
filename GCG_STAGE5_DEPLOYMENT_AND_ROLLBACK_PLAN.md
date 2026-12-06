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
