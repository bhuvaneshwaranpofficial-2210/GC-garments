# Phase 2.2 Storage Canary Report (Hostinger Non-Production Staging)

**Generated:** 2026-12-03T01:00:35+05:30 (`2026-12-02T19:30:35Z`)  
**Staging Domain:** `https://patient-lightblue-barracuda-60.hostingersite.com` (Hostinger Order ID `1010470123`, user `u728224207`)  
**Isolated Staging DB:** `u728224207_City_test`  
**Configured `MEDIA_STORAGE_ROOT`:** `/home/u728224207/domains/patient-lightblue-barracuda-60.hostingersite.com/private_media`  
**Protected Endpoint:** `GET /api/media/admin/storage-diagnostic` (`SUPER_ADMIN` / `OWNER` JWT required)

---

## Executive Summary

Hostinger shared Node.js 22 hosting provides real persistent filesystem storage outside `hbuilds/` and `public_html/`, owned by the Node.js process user (`u728224207`), surviving explicit restarts, Hostinger's 300-second idle `lsnode` shutdown, and full application redeployments.

- **Canary Tests Passed:** 5/7 (`Test 1`, `Test 2`, `Test 3`, `Test 4`, `Test 7`)
- **Blocked / Not Tested (hPanel UI Only):** 2/7 (`Test 5` Rollback, `Test 6` File Manager & Backups UI visibility)

---

## Test Results

| Test | Scenario | Status | Evidence |
| :--- | :--- | :--- | :--- |
| **Test 1** | Path, ownership, permissions, canary write & SHA-256 | **PASS** | `canonicalRoot`: `/home/u728224207/domains/patient-lightblue-barracuda-60.hostingersite.com/private_media`, `outsideDeploymentPaths: true`, `rootMode: "0750"`, `canaryMode: "0640"`, `ownership: { uid: 728224207, gid: 2010470123 }` == `processUser`, `freeBytes: 4874898022400`, `canarySize: 67`, `checksumMatch: true` (`ebf4f635a17d10d6eb46ba680b70142419aa3220f228001a036d311a22ee9d2a`) |
| **Test 2** | Survival after >6 minutes idle shutdown (`lsnode` exit) | **PASS** | Runtime log confirmed `lsnode: no request in 300 seconds, exit.` at `2026-12-02T19:29:22.899Z`. Cold wake-up (`?action=verify`) at `2026-12-02T19:30:15Z` (~7m12s after prior request) returned `HTTP 200`, `canaryExists: true`, `canarySize: 67`, `checksumMatch: true` |
| **Test 3** | Survival after explicit application restart | **PASS** | Triggered `hosting_nodejs_restart-application`; `?action=verify` returned `HTTP 200`, `canaryExists: true`, `checksumMatch: true` |
| **Test 4** | Survival after second staging deployment & `Syncing public_html` | **PASS** | Second deployment (`01a23833-8e17-7072-a519-1ca02400e3cd`) switched active version and synced `public_html`; `?action=verify` returned `HTTP 200`, `canaryExists: true`, `canarySize: 67`, `checksumMatch: true` |
| **Test 5** | Survival after deployment version rollback | **NOT TESTED (BLOCKED)** | Hostinger MCP API does not expose a shared-hosting Node.js version-rollback operation; must be verified manually in hPanel Deployments UI |
| **Test 6** | Hostinger File Manager visibility & Hostinger Backup coverage | **NOT TESTED (BLOCKED)** | Hostinger MCP `hosting_files_list-website-and-directories` is sandboxed to `public_html/` (rejects `..` with HTTP 422), and no shared-hosting backup API exists; must be verified manually in hPanel File Manager & Backups UI |
| **Test 7** | Concurrent atomic writes | **PASS** | 10/10 concurrent writes succeeded without corruption or checksum mismatch (`tests/mysqlMigration.test.ts` Test 11) |

---

## Production Guardrails Verified

- Production domain `https://girirajcitygarments.com/` and production DB `u728224207_City_garments` were **not modified**.
- `outsideDeploymentPaths: true` confirms storage resides outside `hbuilds/`, `hbuilds/current/`, `hbuilds/versions/`, and `public_html/`.
