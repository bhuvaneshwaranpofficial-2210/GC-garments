# GIRIRAJ CITY GARMENTS — STAGE A: FINAL ARCHITECTURE & MIGRATION RECOMMENDATION

**Audit Date:** 2026-12-02  
**Status:** Stage A Read-Only Discovery Complete — **No Files, Databases, Hosting Settings, or Deployments Modified**  
**Prepared For:** Giriraj City Garments (`https://girirajcitygarments.com/`)

---

## 1. Stage A Executive Conclusions

1. **Complete MongoDB Atlas Footprint Mapped (`giriraj_garments`):**
   - **27 live collections** (4,388 documents total: `customers` 4,227; `media_assets` 68 totaling ~12.18 MiB; `catalogproducts` 45; `operationalalerts` 18; `orderchecklisttasks` 14; `orders` 12; `tailors` 4; `payments` 2; `branches` 1; `users` 1; plus 17 empty schema/GridFS collections and unmaterialized `site_contents`).
   - Full relational architecture designed in [GCG_STAGE_A_SQL_SCHEMA_DESIGN.md](file:///e:/Garments/GCG_STAGE_A_SQL_SCHEMA_DESIGN.md) (**39 InnoDB tables** in Prisma schema matching Hostinger MariaDB `u728224207_City_garments`, `3,072 MB` quota) and mapped field-by-field in [GCG_STAGE_A_DATA_MAPPING.md](file:///e:/Garments/GCG_STAGE_A_DATA_MAPPING.md).
2. **Hostinger Storage Feasibility Verdict:**
   - **Verified Unsafe:** Both `hbuilds/current` (version-switched symlink) and `public_html` (`Syncing public_html` runs on every deploy, leaving only `.htaccess`) are deployment-managed and **must never store permanent uploads**.
   - **Verified Available Database:** `u728224207_City_garments` on `srv1189.hstgr.io:3306` (`3,072 MB` max size, full InnoDB DDL/DML grants).
   - **Unverified Persistent Filesystem Outside Deployment Roots:** Although `/home/u728224207/domains/girirajcitygarments.com/private_media` or `/home/u728224207/gcg_private_media` sits outside `hbuilds` and `public_html` (and SFTP `195.35.44.131:65002` is available), Hostinger's shared Web App runtime stops `lsnode` every **300 seconds idle** and Hostinger docs classify local runtime disk on shared Web Apps as non-guaranteed without verification.
   - **Mandatory Pre-Stage-B Gate:** Execute the 7-step empirical canary test ([GCG_STAGE_A_HOSTINGER_STORAGE_FEASIBILITY.md](file:///e:/Garments/GCG_STAGE_A_HOSTINGER_STORAGE_FEASIBILITY.md)). If the path survives idle exit, app restart, GitHub auto-deploy, and rollback (and is visible in backups), proceed on current hosting. If it fails any check, move backend hosting to **Hostinger KVM VPS** (never fall back to `hbuilds/current` or `public_html`, and never introduce external cloud object stores).
3. **Cross-Device Synchronisation Verdict:**
   - Already diagnosed and remediated in our local MongoDB-backed workspace (12/12 `crossDeviceOrderSync.test.ts` passing, pending approval to deploy).
   - Every safeguard (HttpOnly auth, `PUT /api/orders/:id` RBAC, branch isolation, `Cache-Control: no-store, private`, server-side bill numbers, `Idempotency-Key`, measurement snapshot immutability) must be preserved 1:1 in the Prisma/MariaDB implementation.

---

## 3. Recommended Safe Phased Execution Plan (Awaiting Approval)

1. **Immediate Pre-Migration Step (Cross-Device Sync First):**
   - Deploy the already-completed & verified cross-device sync + print-window fix on the current MongoDB backend (preserving live operations immediately while Stage B prepares MariaDB cleanly), and recover any Device A local orders (`GCG_LOCAL_ORDER_RECOVERY_REPORT.md`).
2. **Stage B — Environment & Persistent Storage Canary Verification:**
   - Rotate `u728224207_City_garments` password after setup; inspect `/home/u728224207/` via SFTP (`195.35.44.131:65002`) for quota/ownership; run the 7-step persistent-directory canary test across restart, deploy, and rollback. Confirm Go vs. KVM VPS upgrade before touching production images.
3. **Stage C — Prisma + MariaDB Backend & Central Media Service Implementation:**
   - Initialize `prisma/schema.prisma`, run schema migrations on `u728224207_City_garments`, rewrite repositories & services (`server/index.ts`, `server/routes/erpRoutes.ts`, `server/routes/mediaRoutes.ts`, `mediaStorageService.ts`, `seoService.ts`, etc.), add the ERP Central Media Library UI & CMS `site_contents` endpoints replacing hardcoded frontend category/banner URLs, and pass all 39+ integration tests (including 12 cross-device tests) against an isolated MariaDB test database.
4. **Stage D — Dry-Run ETL, Reconciliation & Verification:**
   - Take full `mongodump` backup; run idempotent ETL export/transform/import (`4,227` customers, `12` orders, `45` products, `68` binary images -> persistent FS + MariaDB metadata, plus checklists/alerts/payments/tailors/users/branches); verify 100% row-count parity, zero broken FKs, 68/68 SHA-256 media matches, and sample spot-checks of measurements, manual conversions, and payments.
5. **Stage E — Controlled Cutover & Post-Cutover Lockdown:**
   - Short maintenance window -> final delta sync -> switch Hostinger env vars to MariaDB (`DATABASE_URL`, `MEDIA_STORAGE_ROOT`) -> redeploy & run live 2-device smoke test (`ORDER` create, inspect, cutting/stitching/QC/dispatch update, reference image load, checkout, tailoring studio) -> restrict MariaDB Remote IP allowlist away from `%` -> keep MongoDB Atlas untouched in read-only standby for 14 days before retirement.

---

## 4. Complete Stage A Deliverable Index

1. [GCG_STAGE_A_MONGODB_INVENTORY.md](file:///e:/Garments/GCG_STAGE_A_MONGODB_INVENTORY.md)
2. [GCG_STAGE_A_SQL_SCHEMA_DESIGN.md](file:///e:/Garments/GCG_STAGE_A_SQL_SCHEMA_DESIGN.md)
3. [GCG_STAGE_A_DATA_MAPPING.md](file:///e:/Garments/GCG_STAGE_A_DATA_MAPPING.md)
4. [GCG_STAGE_A_HOSTINGER_STORAGE_FEASIBILITY.md](file:///e:/Garments/GCG_STAGE_A_HOSTINGER_STORAGE_FEASIBILITY.md)
5. [GCG_STAGE_A_MEDIA_ARCHITECTURE.md](file:///e:/Garments/GCG_STAGE_A_MEDIA_ARCHITECTURE.md)
6. [GCG_STAGE_A_MONGODB_DEPENDENCY_AUDIT.md](file:///e:/Garments/GCG_STAGE_A_MONGODB_DEPENDENCY_AUDIT.md)
7. [GCG_STAGE_A_MIGRATION_RISK_REPORT.md](file:///e:/Garments/GCG_STAGE_A_MIGRATION_RISK_REPORT.md)
8. [GCG_STAGE_A_FINAL_RECOMMENDATION.md](file:///e:/Garments/GCG_STAGE_A_FINAL_RECOMMENDATION.md)

**Awaiting your explicit approval** to proceed to Stage B (Hostinger persistent filesystem canary validation) and/or deploy the Stage 04 cross-device sync fixes first.
