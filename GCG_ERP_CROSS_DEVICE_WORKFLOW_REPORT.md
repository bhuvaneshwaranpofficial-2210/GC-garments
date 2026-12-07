# GIRIRAJ CITY GARMENTS — ERP CROSS-DEVICE WORKFLOW REPORT

**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation`  
**Date:** 7 December 2026

---

## 1. Cross-Device Sync & Optimistic Concurrency Control (`PUT /api/orders/:id`)

- **Optimistic Locking:** `server/index.ts` (`PUT /api/orders/:id`) inspects `req.body.expectedUpdatedAt` / `x-expected-updated-at` header against `existing.updatedAt`. When a concurrent update has modified the order (`|actualMs - expectedMs| > 1000ms`), the server rejects the stale write with **`409 Conflict`** (`code: 'ORDER_CONFLICT'`, returning `latestUpdatedAt` and `latestOrder` for reconciliation).
- **Client Synchronization (`src/context/OrderContext.tsx`):** Authoritative `savedOrders` are fetched from `/api/orders` on mount, refreshed every `15s` via polling, and refreshed on `focus` / `visibilitychange` (throttled to `5s`).

---

## 2. Verified Workflow & Role Boundaries

| Test Case | Suite | Result |
|---|---|---|
| Super Admin reads order created by Front Desk (`GET /api/orders/:id`) | `tests/multiDeviceConcurrency.test.ts` (Test 6) | Passed (`200 OK`) |
| Cutting Master updates order to `IN_CUTTING` with current `expectedUpdatedAt` | `tests/multiDeviceConcurrency.test.ts` (Test 6) | Passed (`200 OK`, status `IN_CUTTING`) |
| Stale browser attempts overwrite with outdated `expectedUpdatedAt` | `tests/multiDeviceConcurrency.test.ts` (Test 6) | Rejected (`409 ORDER_CONFLICT`) |
| Unauthorized `STITCHING` role attempts admin `POST /api/branches` | `tests/multiDeviceConcurrency.test.ts` (Test 6) | Rejected (`403 Forbidden`) |
| 15-stage milestone workflow, QC rework gate & department RBAC | `tests/smartProductionWorkflow.test.ts` | Passed (`2 / 2`) |
