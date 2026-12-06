# GIRIRAJ CITY GARMENTS — STAGE 5 RELEASE & ROLLBACK RECORD

---

## 1. Frozen Release Candidate Identity

| Artifact | Verified Value |
|---|---|
| **Release Branch** | `release/stage5-2026-12-06` (branched from `main` prior `77707be`) |
| **Frozen Release Commit SHA** | `7fbf5ff` (`release(stage5): audited Stage 4/5 candidate with 32-char independent JWT validator and 232 passing tests`) |
| **Annotated Release Tag** | `v5.0.0-rc1-20261206` |
| **Working Tree State at Tagging** | Clean (`0` staged/modified/untracked files at tag creation; `Stage 6` audit docs authored after freeze do not alter `v5.0.0-rc1-20261206`) |
| **Node.js & npm Verified** | Node `v24.4.0`, npm `11.4.2`, lockfile `package-lock.json` present |
| **Prisma Client** | `v7.10.1` (`@prisma/adapter-mariadb`), generated via `npm run build` |
| **Build Output (`dist/`)** | `2278` Vite modules compiled cleanly (`tsc --noEmit` `0` errors; `dist/sitemap.xml` unlinked so Express dynamic SEO serves it) |
| **Obsolete Deleted Assets Verified** | `5` legacy fashion images + `2` legacy CSS/theme files removed in working tree confirmed `0` active code references via `git grep` |
| **Push Status** | Kept local (`git push` intentionally NOT executed pending owner authorization) |

---

## 2. Hostinger Deployment & Persistence Invariants

1. **Media Storage Persistence Guarantee:**
   - [server/services/mediaStorageService.ts](file:///e:/Garments/server/services/mediaStorageService.ts#L51-L68) enforces a runtime throw if `MEDIA_STORAGE_ROOT` contains `/hbuilds/` or `/public_html/`.
   - Local development archive verified `74` `.local_private_media` binaries outside `dist/`.
   - Production DB `media_assets` confirms `3` active private `ORDER_REFERENCE` uploads exist solely on Hostinger server storage (`MEDIA_STORAGE_ROOT`). Hostinger directory archiving and permission verification remain access-gated pending Hostinger hPanel / SSH access.
2. **Database Schema & Backup Readiness:**
   - Full native SQL dump captured at `e:\Garments\.private_backups\u728224207_City_garments_backup_2026-12-06T18-14-29-900Z.sql` (`SHA-256: 1817d91a84ca971f8bf2df0b27e5b95888246ea086461b1e02d10613e795cffe`) and verified via full restore (`87/87` tables, `100%` constraint/index/row parity) into `u728224207_City_test`.
   - Prisma migration `20261206000003_auth_sessions` safely marked applied (`prisma migrate status` exit `0`) after proving 100% structural parity with the live `auth_sessions` table (`235` rows preserved intact).

---

## 3. Deterministic Rollback Procedure

| Failure Scenario | Immediate Rollback Action | Data & Media Safety Impact |
|---|---|---|
| **App Boot Crash (`FATAL SECURITY ERROR`)** | Verify/fix `COMMERCE_JWT_SECRET` (`>= 32` chars, distinct from `JWT_SECRET`) & `NODE_ENV=production` in Hostinger env; or revert to prior Hostinger release archive (`77707be` equivalent) keeping `.env` and `MEDIA_STORAGE_ROOT` untouched. | Zero database or media loss. |
| **Post-Deploy API/UI Regression** | Restore pre-deploy Hostinger release backup folder (`server/`, `dist/`, `package*.json`), run `npm ci --omit=optional && npx prisma generate`, and restart Hostinger Node.js process. | `20261206000003_auth_sessions` is purely additive (`CREATE TABLE IF NOT EXISTS auth_sessions`) and backward-compatible with `77707be`; no destructive DB rollback needed. |
| **Severe Database Corruption (Emergency Only)** | Put app into maintenance/stop Node.js process; verify `.sql.sha256` (`1817d91a...`); restore `u728224207_City_garments_backup_2026-12-06T18-14-29-900Z.sql` via `mysql` CLI/hPanel import; verify row counts match `87` tables (`customers: 4,236`, `orders: 2`, `payments: 3`); restart Node.js. | Restores exact `2026-12-06T18:14:30Z` state; Hostinger `MEDIA_STORAGE_ROOT` outside `hbuilds`/`public_html` stays untouched. |
