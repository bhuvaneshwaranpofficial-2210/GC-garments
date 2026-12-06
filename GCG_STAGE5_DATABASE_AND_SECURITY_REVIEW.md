# GIRIRAJ CITY GARMENTS — STAGE 5 DATABASE & SECURITY REVIEW

## 1. Database Schema & Migration Safety
- **Zero Breaking Schema Changes:** Stage 5 required no destructive `ALTER TABLE`, column drops, or data-rewriting migrations. Existing MariaDB tables (`orders`, `payments`, `production_jobs`, `customers`, `tailors`, `catalog_products`, `activity_logs`, `staff_sessions`, `customer_sessions`) remain 100% compatible with both staging and production schemas.
- **Connection Discipline:** Hostinger MariaDB enforces a `max_connections_per_hour = 500` limit. All Vitest integration verification runs sequentially (`npx vitest run --no-file-parallelism`) cleanly using singleton Prisma pooling (`server/prisma.ts`) against `TEST_DATABASE_URL`, never modifying production `u728224207_City_garments`.

## 2. Financial Integrity & Concurrency Controls
1. **Row-Level Pessimistic Locking (`SELECT ... FOR UPDATE`):**
   - `recordVerifiedOrderPayment()` (`server/services/paymentIntegrityService.ts`) locks the target `orders` row inside `prisma.$transaction` before reading `grandTotal`, `amountPaid`, and `balanceAmount`. Concurrent duplicate double-clicks are serialized in MariaDB so the second request immediately sees the updated `balanceAmount === 0` and fails with `HTTP 409 ORDER_ALREADY_PAID`.
2. **Idempotency & Race Handling:**
   - Every payment request carries a per-action `Idempotency-Key` header (`ACC-...`, `QS-...`, `BILL-...`). Repeated retries return the original payment (`deduplicated: true`) without inserting duplicate ledger rows; Prisma `P2002` unique constraint races resolve cleanly to the committed record.
3. **Reference Replay & Overpayment Prevention:**
   - Duplicate non-empty `(provider, transactionReference)` combinations are rejected with `HTTP 409`.
   - Any payment amount greater than remaining balance (`remainingPaise`) is rejected with `HTTP 400 AMOUNT_EXCEEDS_BALANCE` unless explicitly authorized with `allowOverpayment: true` and an audit reason.
4. **Optimistic Order Concurrency (`HTTP 409 ORDER_CONFLICT`):**
   - `PUT /api/orders/:id` (`server/index.ts`) compares `expectedUpdatedAt` / `X-Expected-Updated-At` against `existing.updatedAt` (tolerance `1000 ms`) and rejects stale concurrent edits with `HTTP 409` plus `latestOrder`, preventing cross-device overwrites.

## 3. Authentication, Domain Isolation & Endpoint Hardening
- **3-Domain Cookie Isolation:** ERP Staff (`gcg_staff_session`), E-Commerce Admin (`gcg_commerce_session`), and Public Customer (`gcg_customer_session`) remain strictly separated.
- **Zero Unneeded Auth Polling on ERP Routes:** `src/App.tsx` no longer triggers `/api/commerce/auth/me` from `/erp/*`, eliminating spurious `401` noise while keeping `/commerce/*` fully isolated and protected.
- **Fixed `/api/erp/security/events` Serialization Crash (`BigInt` -> `String`):** `server/routes/sessionRoutes.ts` converts `ActivityLog.id` (`BigInt`) to `String(e.id)` and validates `limit`/`offset` bounds, restoring full security event auditing on `/erp/settings` (`HTTP 200`).
- **QC Gate Enforcement:** Fresh QC inspections default all 5 verification checkboxes unchecked (`false`) with empty decision state and mandatory inspector identity; Dispatch handover checks `getOrderQcSummary(order)` before permitting transition to `DELIVERED` and blocks collection above `billing.balanceAmount`.
