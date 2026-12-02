# Phase 2.2 Go-Live Readiness Report

**Generated:** 2026-12-03T01:00:35+05:30 (`2026-12-02T19:30:35Z`)  
**Target Production Domain:** `https://girirajcitygarments.com/` (untouched)  
**Go-Live Status:** **CONDITIONAL / NOT READY FOR PHASE 9 CUTOVER YET** (3 manual/operator actions remaining; all code & staging blockers resolved)

---

## Readiness Gate Matrix

| Gate | Status | Notes |
| :--- | :--- | :--- |
| Prisma schema, migrations, TypeScript & Vite build | **PASS** | `npx prisma validate`, `npx tsc --noEmit`, `npm run build` all pass |
| Isolated MariaDB Test DB (`u728224207_City_test`) | **PASS** | Provisioned with dedicated user; `13/13` live tests pass in `tests/mysqlCrossDeviceSync.test.ts` |
| Full Regression Suite | **PASS** | `51/51` tests pass across 5 test files (`stage03SeoAndHeaders`, `stage02Security`, `media`, `mysqlMigration`, `mysqlCrossDeviceSync`) |
| Hostinger Non-Production Staging (`patient-lightblue-barracuda-60.hostingersite.com`) | **PASS** | Isolated staging app deployed; `MEDIA_STORAGE_ROOT` outside `hbuilds/` & `public_html/` verified |
| Storage Canary Tests 1, 2, 3, 4, 7 | **PASS** | Path/ownership (`0750`/`0640`), >6m `lsnode` idle exit survival, restart survival, redeploy survival, concurrent writes |
| Storage Canary Tests 5 & 6 (Rollback & hPanel File Manager/Backup UI) | **NOT TESTED (BLOCKED)** | Hostinger MCP lacks shared-hosting rollback, backup, and outside-`public_html` listing APIs; requires manual hPanel UI check |
| Task 3: SFTP Upload of 69 Production Media Binaries | **BLOCKED** | `.local_private_media/` has 69/69 binaries (100% SHA-256 parity); SFTP credentials not in `.env`/MCP |
| Task 4: MongoDB vs MariaDB Reconciliation | **PASS (Baseline) / BLOCKED (Fresh MariaDB Re-query)** | Live MongoDB has 0 drift (4,395 docs); fresh MariaDB query hit `max_connections_per_hour = 500` (`1226`) |

---

## Remaining Steps Before Phase 9 Cutover

1. **hPanel Manual Verification (Tests 5 & 6):**
   - Open hPanel File Manager & Backups for `patient-lightblue-barracuda-60.hostingersite.com` and verify `/home/u728224207/domains/patient-lightblue-barracuda-60.hostingersite.com/private_media` is visible and included in backups.
   - Optionally trigger a deployment rollback in hPanel Node.js Deployments UI and re-check `GET /api/media/admin/storage-diagnostic?action=verify`.
2. **Upload 69 Media Binaries via SFTP:**
   - Upload `.local_private_media/*` to `/home/u728224207/domains/girirajcitygarments.com/private_media/` via SFTP/File Manager and verify 69/69 SHA-256 parity against `scripts/migration/reports/media_export_manifest.json`.
3. **Re-run Final Delta Reconciliation:**
   - Run `npx tsx scripts/migration/reconcileData.ts` after the hourly `max_connections_per_hour = 500` window resets.
