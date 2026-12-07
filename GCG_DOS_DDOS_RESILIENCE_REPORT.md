# GCG DoS & DDoS Resilience Report

**Scope:** Controlled application-level resilience testing via `k6 v2.4.0` against `http://127.0.0.1:5099` + architecture review. Production (`girirajcitygarments.com`) and Hostinger infrastructure were **not** attacked or load-tested.

---

## 1. Layer-by-Layer Resilience Findings

| Layer | Finding & Evidence | Status |
|---|---|---|
| **Application-Level DoS** | Global `express.json({ limit: '25mb' })` previously applied to public auth routes. Added `rejectOversizedAuthPayload` (`64KB` max, returns `413`) on all `/worker-auth/*` routes; verified by `k6` `resource-intensive.js` (`avg=1.73ms`, 5/5 `413`). | `FIXED_AND_RETESTED` |
| **API-Level Abuse** | `createRateLimiter` (`15 req / 15 min` on `/worker-auth/*`) verified with `k6` `rate-limit.js` (20 iterations: 15 allowed `200`, 5 throttled `429`). Added `pruneRateLimitStore` (10,000-key cap) to prevent memory growth under IP rotation. | `FIXED_AND_RETESTED` |
| **Database Resource Controls** | Added `take <= 500` bound on `GET /api/payments` (`erpRoutes.ts`). `GET /api/erp/activity-logs` already paginates (`pageSize <= 100`). Note: MariaDB test pool (`limit=3`) showed transient pool contention (`45028`) under rapid sequential restarts; production `PRISMA_POOL_LIMIT` should be sized appropriately. | `FIXED_AND_RETESTED` / `LIKELY` |
| **Hosting-Level Resilience** | `app.set('trust proxy', 1)` aligns with single-hop reverse proxy. In-memory rate limiting resets on process restart and does not share state across multiple Node workers. | `UNRESOLVED` (architectural limitation) |
| **Network-Level DDoS Protection** | Depends on Hostinger/CDN edge mitigation (not tested or verified in this audit). GCG cannot be claimed DDoS-proof at the network layer without verifying upstream CDN/WAF configuration. | `NOT_TESTED` |
