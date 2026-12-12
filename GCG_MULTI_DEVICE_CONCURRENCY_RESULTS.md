# GIRIRAJ CITY GARMENTS — MULTI-DEVICE CONCURRENCY RESULTS

**Status:** `Tested` · `Database verified`  
**Date:** 2026-12-09  
**Test Suite:** `tests/multiDeviceConcurrency.test.ts` (`--testTimeout=30000 --no-file-parallelism`)

---

## 1. Executed Concurrency & Stress Benchmarks

| # | Concurrency Scenario | Executed Load | Observed Latency | Result |
|---:|---|---|---|---|
| 1 | Concurrent Customer Registration (unique ID generation, zero duplicates) | 10× & 25× parallel | 10× avg `3093ms` (`2043–4228ms`); 25× avg `4347ms` (`1394–7223ms`) | **PASS** |
| 2 | Bill Number Allocation Stress (strictly unique sequential bill numbers) | 25× parallel | avg `1285ms` (`406–2238ms`) | **PASS** |
| 3 | ERP Order Intake + Same-Customer Multi-Device Retention | 10× & 25× parallel | 10× avg `3632ms`; 25× avg `10059ms` | **PASS** |
| 4 | Duplicate Submission Idempotency (`Idempotency-Key` unique constraint) | 10× simultaneous retries | Exactly **1** order created; 9 retries idempotently resolved | **PASS** |
| 5 | E-Commerce Checkout + Atomic Last-Item Stock Race (`stock = 1`) | 10× checkouts + 10× retries | avg `1743ms` (`562–3093ms`); zero oversell | **PASS** |
| 6 | Cross-Device ERP Sync & Optimistic Concurrency (`expectedUpdatedAt`) | Stale vs fresh write | `409 Conflict` returned on stale update + RBAC enforced | **PASS** |
| 7 | Parallel Customer Portal Sessions (IDOR protection & session revocation) | Multi-session parallel | Strict customer data isolation & revoked token rejection | **PASS** |

## 2. Summary

- **7/7** concurrency and multi-device integrity tests passed against live Hostinger MariaDB (`48.33s` total runtime).
