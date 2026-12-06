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
