# GIRIRAJ CITY GARMENTS — CONCURRENT ORDER CREATION REPORT

**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation`  
**Date:** 7 December 2026

---

## 1. Endpoints & Constraints Audited

- **ERP Order Creation:** `POST /api/orders` (`server/index.ts`, `server/repositories/orderRepository.ts`)
- **Bill Allocation:** `allocateNextBillNumber(datePrefixDDMMYY)`
- **Constraints:** `orders.id` (`@id`), `orders.idempotency_key` (`@unique`), `order_items.id` (`@id`).

---

## 2. Parallel, Stress & Duplicate Submission Results (`tests/multiDeviceConcurrency.test.ts`)

| Scenario | Concurrent Requests | Unique Orders Created | Duplicates / Collisions | Measured Latency (min / avg / max) |
|---|---:|---:|---:|---|
| ERP Order Intake (10 parallel) | 10 | 10 (`201 Created`) | 0 | `6912ms` / `7573ms` / `8204ms` |
| ERP Order Stress (25 parallel) | 25 | 25 (`201 Created`) | 0 | `18250ms` / `19584ms` / `21567ms` |
| Same Customer, Device A + Device B | 2 | 2 (`201 Created`) | 0 (both retained) | Included in Test 3 |
| Duplicate Submission (`Idempotency-Key` retry) | 10 simultaneous | 1 DB row (`10/10` got same `id`) | 0 | `8312ms` total |

---

## 3. Defects Fixed

- Added `P2002` catch on `orders_idempotency_key_key` in `POST /api/orders` so simultaneous identical retries return `200 { ...dupByKey, deduplicated: true }`.
- Scoped `order_items.id` in `upsertOrderRecord` to `${oid}-${rawItemId}` to prevent global PK collisions when parallel orders submit identical client item IDs (`bi-0`).
- Increased `upsertOrderRecord` interactive transaction `{ maxWait: 25000, timeout: 30000 }` to prevent `P2028` pool-wait failures under 25x concurrent load.
