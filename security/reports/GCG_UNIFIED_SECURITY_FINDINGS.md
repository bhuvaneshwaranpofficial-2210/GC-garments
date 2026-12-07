# GCG Unified Security Findings Register

| Finding ID | Tool | Module | Endpoint | Severity | Confidence | Root Cause | Fix | Retest |
|---|---|---|---|---|---|---|---|---|
| **VULN-001** | Manual Audit + Vitest | ERP Analytics & Audit | `GET /api/erp/activity-logs`, `GET /api/erp/automation/status` | **High** | `CONFIRMED` | Routes checked `requireAuth + requireStaff` only | Added `canAccessAnalyticsOrAudit` (`REPORTS`/`SETTINGS` or manager/admin role) | `FIXED_AND_RETESTED` |
| **VULN-002** | Manual Audit + Vitest | Order Billing Lifecycle | `GET /api/orders/:orderId/billing-lifecycle`, `POST/PATCH .../additional-work` | **High** | `CONFIRMED` | Missing `requireTabPermission('ORDERS', ...)` | Added `requireTabPermission('ORDERS', 'view'/'edit')` | `FIXED_AND_RETESTED` |
| **VULN-003** | Manual Audit + k6 + Vitest | Rate Limiter & Payments | `createRateLimiter`, `GET /api/payments` | **Medium** | `CONFIRMED` | Unbounded Map & query | Added `pruneRateLimitStore` (10k cap) & `take <= 500` | `FIXED_AND_RETESTED` |
| **VULN-004** | Manual Audit | Worker Auth & Billing Errors | `workerAuthRoutes.ts`, `orderBillingLifecycleRoutes.ts` | **Medium** | `CONFIRMED` | Raw `err?.message` on 500 | Masked to generic fallback in `NODE_ENV=production` | `FIXED_AND_RETESTED` |
| **VULN-005** | Manual Audit + k6 + Vitest | Public Worker Auth | `POST /api/worker-auth/*` | **Medium** | `CONFIRMED` | Global `25mb` body limit on auth | Added `64KB` `rejectOversizedAuthPayload` (`413`) | `FIXED_AND_RETESTED` |
| **LIM-001** | ZAP / Staging | External Scanners & Edge | OWASP ZAP, k6 `stress`/`spike`/`soak` | **Info** | `CONFIRMED` | ZAP binary/Docker and staging host unavailable locally | Prepared `security/zap/` and `security/k6/` + CI workflow | `NOT_TESTED` |
