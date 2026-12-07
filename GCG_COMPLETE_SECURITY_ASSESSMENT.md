# GCG Complete Security Assessment

**Date:** 2026-12-08
**Environment Tested:** Isolated local test server (`http://127.0.0.1:5099`) backed by `TEST_DATABASE_URL` (`NODE_ENV=test`, mocked external providers). Production (`https://girirajcitygarments.com/`) was **not** scanned or load-tested.
**Final Security Classification:** **`SECURITY_ASSESSED_WITH_REMAINING_RISKS`**

---

## 1. Tools Used & Versions

| Tool | Version / Status | Scope Executed |
|---|---|---|
| **Postman / Newman** | `newman` via `npx` | Executed `security/postman/GCG_API_SECURITY_TEST.postman_collection.json` (24 folders, 35 requests, **35/35 assertions passed**) |
| **Grafana k6** | `k6 v2.4.0` (`agent:v0.2.1`) | Executed `smoke.js` (84/84 checks), `baseline.js`, `rate-limit.js` (20/20 checks, 429 verified), `resource-intensive.js` (5/5 checks, 413 verified) |
| **OWASP ZAP** | **Not installed locally** (`zap.bat` / `docker` absent) | Configured `security/zap/zap.yaml`, `context.yaml`, and `README.md`; passive header/cookie checks verified via Vitest + Newman (`NOT_TESTED` for active ZAP scanner) |
| **Vitest Security Suites** | `vitest 5.1.1` | `masterSecurityRegression.test.ts` (4/4), `workerAuthAndPermissions.test.ts` (6/6), `security.test.ts` (5/5), `completeCustomerAuth.test.ts` (35/35) — **50/50 passed** |

## 2. Executive Summary of Findings & Remediations
- **Discovered Attack Surface**: `369` backend route handlers across `server/routes/` documented in `GCG_API_ENDPOINT_INVENTORY.md`.
- **Confirmed Vulnerabilities Fixed & Retested (`FIXED_AND_RETESTED`)**:
  - `VULN-001` (High): Restricted workers could read `/api/erp/activity-logs` and `/api/erp/automation/status` -> Fixed with `canAccessAnalyticsOrAudit` (`REPORTS` / `SETTINGS` or manager/admin role).
  - `VULN-002` (High): `/api/orders/:orderId/billing-lifecycle` and `additional-work` routes lacked `requireTabPermission('ORDERS', ...)` -> Fixed.
  - `VULN-003` (Medium): Unbounded `rateLimitStore` Map growth and unbounded `GET /api/payments` query -> Fixed with `pruneRateLimitStore` (10,000-entry cap) and `take <= 500`.
  - `VULN-004` (Medium): Raw `err?.message` returned on `500` in `workerAuthRoutes.ts` and `orderBillingLifecycleRoutes.ts` -> Masked to generic fallback in `NODE_ENV=production`.
  - `VULN-005` (Medium): Public `/worker-auth/*` endpoints inherited global `25mb` JSON limit -> Added `64KB` `rejectOversizedAuthPayload` guard (`413`).
- **Remaining Risks / Limitations**:
  - Active OWASP ZAP scan and full k6 `stress`/`spike`/`soak` runs against an isolated staging server remain `NOT_TESTED` locally because ZAP/Docker and a separate staging host are not provisioned.
  - In-memory rate limiting (`createRateLimiter`) is single-process; multi-instance horizontal scaling would require Redis-backed rate limiting.
