# GIRIRAJ CITY GARMENTS — MULTI-DEVICE ARCHITECTURE AUDIT

**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation`  
**Date:** 7 December 2026

---

## 1. System Source-of-Truth & Synchronization Architecture

| Layer | Authoritative Source | Client Storage Role (`localStorage`) | Sync / Concurrency Mechanism |
|---|---|---|---|
| **ERP Orders (`orders`)** | MariaDB via Prisma (`server/index.ts`, `orderRepository.ts`) | Only temporary Front Desk in-progress draft (`CURRENT_ORDER_KEY`); legacy caches purged on load | `OrderContext` 15s polling + `focus`/`visibilitychange` refresh (5s throttle) + `expectedUpdatedAt` `409 ORDER_CONFLICT` optimistic locking |
| **ERP Customers (`customers`, `customer_phones`, `customer_addresses`)** | MariaDB via Prisma (`customerRepository.ts`) | Zero authoritative customer PII cached in `localStorage` | Atomic `site_contents` `CUST_SEQ_<LETTER>` counter locked with `SELECT ... FOR UPDATE` |
| **Bill / Order Numbers** | Server (`allocateNextBillNumber` in `orderRepository.ts`) | Client preview only; server overrides/reassigns on `POST /api/orders` | Atomic `site_contents` `BILL_SEQ_<DDMMYY>` counter locked with `SELECT ... FOR UPDATE` |
| **Ecommerce Cart & Orders (`commerce_carts`, `orders`, `commerce_orders`)** | MariaDB via Prisma (`erpRoutes.ts`, `commerceRoutes.ts`) | Guest cart preference (`gcg_public_cart`); merged idempotently on customer login | `Idempotency-Key` unique index (`orders_idempotency_key_key`) + atomic stock `UPDATE ... WHERE stock >= qty` |
| **Payments (`payments`)** | MariaDB via Prisma (`paymentIntegrityService.ts`) | None | `FOR UPDATE` order lock + `payments.idempotency_key` unique index + `(provider, transaction_reference)` unique index |
| **Sessions (`staff_users`, `auth_sessions`)** | MariaDB + HttpOnly JWT cookies (`auth.ts`, `authSessionService.ts`) | None for permissions | `token_version` DB check on `requireAuth` + SHA-256 refresh token rotation |

---

## 2. Baseline Concurrency Gaps Identified & Repaired

1. **Non-atomic `generateNextCustomerId()` & `allocateNextBillNumber()`:** Previously scanned `customers` / `orders` without row locks. Repaired with `site_contents` `SELECT ... FOR UPDATE` + `1213`/`P2028`/`P2034` retry loop.
2. **Simultaneous `Idempotency-Key` `P2002` race on `POST /api/orders` & `POST /api/public/checkout`:** Two simultaneous identical retries passing pre-check at the exact same millisecond threw `P2002` (`500`/`400`). Repaired to catch `P2002`, fetch the committed original order, and return `200 { deduplicated: true }`.
3. **Global `order_items.PRIMARY` collision across concurrent orders:** `upsertOrderRecord` used unprefixed client `it.id` as `order_items.id`. Repaired by scoping `id` to `${oid}-${rawItemId}`.
4. **Checkout `ONL-*` / `USR-*` same-millisecond ID collisions:** Replaced `Date.now().slice(-8)` with `crypto.randomBytes`/`crypto.randomUUID` suffixes.
5. **JWT `tokenVersion` revocation gap in `requireAuth`:** `requireAuth` verified JWT signature without checking `staff_users.token_version`. Repaired so revoked sessions return `401` immediately.
6. **Prisma interactive `$transaction` `maxWait: 2000ms` under 25x concurrency:** Increased to `{ maxWait: 20000–25000, timeout: 25000–30000 }` on atomic allocators, `upsertOrderRecord`, and `POST /api/public/checkout`.
