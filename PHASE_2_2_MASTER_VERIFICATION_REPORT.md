# Giriraj City Garments — Phase 2.2 Master Verification & Go-Live Readiness Report

**Date:** 2026-12-03T01:00:35+05:30 (`2026-12-02T19:30:35Z`)  
**Production Domain:** `https://girirajcitygarments.com/` (Untouched)  
**Staging Domain:** `https://patient-lightblue-barracuda-60.hostingersite.com` (Order ID `1010470123`)  
**Isolated Test DB:** `u728224207_City_test` (`srv1189.hstgr.io:3306`, MariaDB 11.8.9)

---

## Executive Summary

Phase 2.2 Blocker Resolution resolved the **MySQL/MariaDB Cross-Device Test Database** blocker and the **Hostinger Non-Production Staging Persistence Canary** blocker:

1. **Task 1 — Isolated MariaDB Test Database (`PASS`):** Provisioned `u728224207_City_test` with dedicated user `u728224207_City_test`, applied migrations exclusively to it, fixed the MariaDB 11.8.9 `1267 Illegal mix of collations` bug in `server/prisma.ts`, `customerRepository.ts`, and `orderRepository.ts`, and achieved **13/13 PASS** on `tests/mysqlCrossDeviceSync.test.ts` (**51/51 PASS** across the full 5-file regression suite).
2. **Task 2 — Hostinger Non-Production Staging & Storage Canary (`PASS` on 5/7, `BLOCKED` on 2/7 hPanel-only checks):** Deployed to isolated staging `patient-lightblue-barracuda-60.hostingersite.com` with `MEDIA_STORAGE_ROOT=/home/u728224207/domains/patient-lightblue-barracuda-60.hostingersite.com/private_media`. Verified `outsideDeploymentPaths: true`, `0750`/`0640` permissions, `u728224207` ownership, >6m `lsnode` idle shutdown survival (`lsnode: no request in 300 seconds, exit.`), explicit restart survival, redeployment survival, and concurrent atomic writes. Tests 5 (rollback) and 6 (File Manager/Backups GUI) require manual hPanel UI verification.
3. **Task 3 — SFTP Media Upload (`BLOCKED`):** `.local_private_media/` contains 69/69 verified binaries (100% SHA-256 parity). SFTP upload to production `private_media/` requires SFTP credentials not present in `.env` or Hostinger MCP.
4. **Task 4 — Final Delta Reconciliation (`PASS` Baseline / `BLOCKED` Fresh MariaDB Query):** Live MongoDB Atlas counts (`4,395` docs across 11 collections) show **zero drift** since the `2026-12-02T18:49:11.099Z` baseline reconciliation (`₹46,400` grandTotal, `₹30,150` amountPaid). Fresh MariaDB query to `u728224207_City_garments` hit Hostinger's `ER_USER_LIMIT_REACHED 1226 (max_connections_per_hour = 500)` hourly quota.

---

## Detailed Reports

- [phase_2_2_storage_canary_report.md](scripts/migration/reports/phase_2_2_storage_canary_report.md)
- [phase_2_2_cross_device_test_report.md](scripts/migration/reports/phase_2_2_cross_device_test_report.md)
- [phase_2_2_media_upload_report.json](scripts/migration/reports/phase_2_2_media_upload_report.json)
- [phase_2_2_final_reconciliation_report.md](scripts/migration/reports/phase_2_2_final_reconciliation_report.md)
- [phase_2_2_go_live_readiness_report.md](scripts/migration/reports/phase_2_2_go_live_readiness_report.md)
