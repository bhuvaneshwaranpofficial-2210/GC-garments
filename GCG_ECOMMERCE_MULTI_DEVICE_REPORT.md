# GIRIRAJ CITY GARMENTS — ECOMMERCE MULTI-DEVICE REPORT

**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation`  
**Date:** 7 December 2026

---

## 1. Ecommerce Concurrency, Stock & Isolation Verification

| Scenario | Execution Method | Result |
|---|---|---|
| **10 Concurrent Public Checkouts** (`POST /api/public/checkout`) | `tests/multiDeviceConcurrency.test.ts` (Test 5) | `10 / 10` `201 Created`, `10` unique `ONL-*` order IDs (`min 1196ms`, `avg 3803ms`, `max 6378ms`) |
| **10 Simultaneous Duplicate Checkout Retries** (same `idempotencyKey`) | `tests/multiDeviceConcurrency.test.ts` (Test 5) | Exactly `1` order created in DB; all `10` callers received the same `orderId` |
| **Last-Item Atomic Stock Race (`stock = 1`, 2 concurrent buyers)** | `tests/multiDeviceConcurrency.test.ts` (Test 5) | `1` buyer received `201 Created`, `1` buyer received `409 Conflict` (`Insufficient stock`), final `product_variants.stock === 0` |
| **Cross-Device Cart Sync & Email OTP / PIN / Razorpay Idempotency** | `tests/customerAuthCheckout.test.ts` | `5 / 5` passed |
| **2-Context Browser Session Isolation** (Context A vs Context B) | Playwright (`http://localhost:3000`) | Context B `/cart` remained empty (`Shopping Bag (0 items)`) — zero cross-customer/session leakage |

---

## 2. Defects Fixed in `server/routes/erpRoutes.ts` (`POST /api/public/checkout`)

- Replaced `ONL-${Date.now().toString().slice(-8)}` and `b-item-${Date.now()}` with `crypto.randomBytes`-suffixed IDs to prevent same-millisecond collisions.
- Added `P2002` catch on `idempotencyKey` to return `200 { ok: true, deduplicated: true, orderId, billNumber, totalAmount }`.
- Returned `409 Conflict` (instead of generic `400`) when atomic stock decrement (`WHERE stock >= qty`) affects `0` rows (`Number(affected) !== 1`).
- Added `{ maxWait: 20000, timeout: 25000 }` to the checkout transaction.
