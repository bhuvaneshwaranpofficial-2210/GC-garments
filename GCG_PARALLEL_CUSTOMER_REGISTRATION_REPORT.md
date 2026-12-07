# GIRIRAJ CITY GARMENTS — PARALLEL CUSTOMER REGISTRATION REPORT

**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation`  
**Date:** 7 December 2026

---

## 1. Endpoints & Database Constraints Audited

- **ERP Customer Registration:** `POST /api/customers` (`server/index.ts`, `server/repositories/customerRepository.ts`)
- **Customer Portal Registration:** `POST /api/auth/customer/register` (`server/routes/erpRoutes.ts`)
- **Constraints:** `customers.customer_id` (`@id`), `customer_phones` (`@@unique([customerId, normalized10])`), `staff_users.username` (`@unique`), `staff_users.user_id` (`@id`).

---

## 2. Parallel & Stress Test Results (`tests/multiDeviceConcurrency.test.ts`)

| Scenario | Concurrent Requests | Unique IDs Generated | Duplicates | Errors | Measured Latency (min / avg / max) |
|---|---:|---:|---:|---:|---|
| ERP Customer Registration (`Zara Guest 1..10`) | 10 | 10 (`100%`) | 0 | 0 | `2742ms` / `4822ms` / `6829ms` |
| ERP Customer Stress (`Yamini Guest 1..25`) | 25 | 25 (`100%`) | 0 | 0 | `2714ms` / `8711ms` / `15124ms` |
| Portal Registration (`Iso A`, `Iso B`) | 2 | 2 (`100%`) | 0 | 0 | Included in isolation suite (`6123ms` total) |

---

## 3. Defects Fixed

- Replaced non-atomic `SELECT customer_id FROM customers` scan in `generateNextCustomerId()` with `site_contents` (`CUST_SEQ_<LETTER>`) + `SELECT ... FOR UPDATE` + InnoDB deadlock/pool retry loop.
- Replaced `USR-${Date.now().toString().slice(-6)}` in `POST /api/auth/customer/register` with `USR-${crypto.randomUUID()...}` and added `P2002 -> 409 Conflict` handling.
