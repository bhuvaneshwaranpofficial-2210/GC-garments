# GIRIRAJ CITY GARMENTS — CROSS-DEVICE SYNCHRONISATION ROOT CAUSE REPORT

**Audit Date:** 2026-12-02  
**Priority:** P0 — Critical Business Data Integrity  
**Production Domain:** https://girirajcitygarments.com/  
**Hosting & Database:** Hostinger + MongoDB Atlas (`giriraj_garments`)

---

## 1. Executive Summary

Investigation of the live production deployment, read-only MongoDB Atlas `giriraj_garments` audit, and full frontend/backend code review identified **seven confirmed root causes (RC-01 through RC-07)** explaining why orders created or updated on Device A appeared locally on Device A while failing to appear or update on Device B.

The **primary blocking root cause (`RC-01`)** was a dead `localStorage` flag check (`window.localStorage.getItem('giriraj_staff_logged_in') === 'true'`) inside `src/context/OrderContext.tsx`. That key was never written anywhere in the entire application after Stage 02 migrated staff authentication to HttpOnly JWT session cookies (`giriraj_session`). As a result, Device B **never executed `GET /api/orders`** against MongoDB Atlas upon login or browser refresh — even though recent Front Desk orders (`021226001`, `011226001`) were already persisted in `giriraj_garments`.

---

## 2. Live Production & Read-Only Database Evidence

Before modifying any code, live read-only checks confirmed:

1. **Live Production API (`https://girirajcitygarments.com/`):**
   - `GET /api/health` returned `200 OK` (`{"status":"ok","timestamp":"..."}`), served behind Hostinger CDN (`Server: hcdn`), with **no `Cache-Control: no-store, private` header** and a weak `ETag`.
   - Unauthenticated `GET /api/orders` returned `401 Unauthorized` (confirming Stage 02 fail-closed auth is active), also missing explicit `Cache-Control: no-store, private` headers.
2. **Read-Only MongoDB Atlas Audit (`giriraj_garments`):**
   - Total persisted orders: **12** (`0` online, `12` offline), including recent live production orders `021226001` (`NEW`, created `2026-12-02T10:36:37.325Z`, updated `2026-12-02T11:07:49.507Z`) and `011226001` (`READY_FOR_QC`, created `2026-12-01T14:43:02.059Z`, updated `2026-12-01T15:50:19.205Z`), plus 10 earlier records (`GG-2026-0101` through `GG-2026-0110`).
   - Total master customers: **4,227**.
   - Total staff users: **1** (`USR-ADMIN-01`, `SUPER_ADMIN`, `branchIds: ["BR-001"]`).
   - Total binary media assets: **68**. Total tailors: **4**.
   - Legacy order documents had `branchId` unset (implicitly main studio `BR-001`).

This proved that Front Desk creation *was* reaching MongoDB Atlas when an admin/front-desk session was valid, while **cross-device retrieval, department updates, and failure visibility were broken**.

---

## 3. Confirmed Root Causes

### RC-01 (CRITICAL — Primary Cause): Dead `localStorage` Gate Blocked All Order Fetches on Device B
- **Location:** `src/context/OrderContext.tsx` (previously line 524).
- **Defect:** `OrderContext` initialized `savedOrders` from `localStorage` (`giriraj_garments_orders_v6`, falling back to `SAMPLE_ORDERS`) and gated `api.getOrders()` behind `window.localStorage.getItem('giriraj_staff_logged_in') === 'true'`.
- **Verification:** Repository-wide search confirmed `giriraj_staff_logged_in` was **never set anywhere** in the codebase (`StaffLoginPage.tsx` and `App.tsx` authenticate via `/api/auth/login` + HttpOnly cookie + `/api/auth/me`).
- **Impact:** Device B never fetched orders from MongoDB Atlas, showing only empty/sample or device-local `localStorage` orders. Device A only saw orders it had created locally in its own `localStorage`.
- **Fix:** Passed real server-verified `isStaffAuthenticated={Boolean(staffUser)}` from `src/App.tsx` to `OrderProvider`, initialized `savedOrders` as `[]`, stopped mirroring `savedOrders` into `localStorage`, and added authoritative `refreshOrders()` on staff login, Orders/Cutting view mount, manual refresh, tab focus/visibility return, and 30-second background polling.

### RC-02 (CRITICAL): Silent Write Failures & Optimistic Fake-Success State
- **Location:** `src/services/api.ts` and `src/context/OrderContext.tsx` (`saveDraft`, `submitOrder`, `deleteOrder`, all update handlers).
- **Defect:** `api.saveOrder()` caught HTTP/network errors and returned `null`. `submitOrder()` and `saveDraft()` updated React state and `localStorage` optimistically and displayed green success toasts even when MongoDB rejected or failed the write.
- **Impact:** Employees believed orders were permanently saved when writes failed (network drop, 401/403, validation error, or DB outage), trapping orders solely in Device A's browser storage.
- **Fix:** Refactored `api.createOrder()` and `api.updateOrder()` to return structured `{ ok, status, order, error, deduplicated, reassignedFromId }`. All order mutations now wait for verified MongoDB persistence before updating `savedOrders` or showing success; failures keep temporary unsaved form data in the active form state, surface a clear warning with retry safety, and prevent duplicate creation via `Idempotency-Key`.

### RC-03 (CRITICAL): RBAC HTTP 403 on All Department Stage Updates
- **Location:** `src/context/OrderContext.tsx` (11 department update methods) + `server/index.ts` + `server/middleware/auth.ts`.
- **Defect:** Every production update (`updateCuttingStatus`, `updateGarmentCuttingStatus`, `updateMaterialCheck`, `markOrderCuttingNoted`, `saveOrderConversionRecords`, `allocateMultipleGarmentsToTailor`, `updateGarmentStitchingStatus`, `updateQCStatus`, `recordDispatch`, `recordCapacityOverride`, `updateOrderReferenceImages`) called `POST /api/orders` (`requirePermission('create')`) instead of `PUT /api/orders/:id` (`requirePermission('update')`). Additionally, `POST /api/media/order-reference` required `create` instead of `update`.
- **Impact:** `CUTTING`, `STITCHING`, `QC`, and `DISPATCH` roles have `create: false, update: true`. Every update performed by production staff silently returned HTTP `403 Forbidden`, updating only local browser state on that device.
- **Fix:** Added a dedicated branch-checked `PUT /api/orders/:id` (`requirePermission('update')`), routed all frontend updates through `api.updateOrder()`, and updated `/api/media/order-reference` to `requirePermission('update')` so authorized production staff can attach reference images.

### RC-04 (HIGH): Cross-Device Bill-Number Collisions & Silent Overwrite Risk
- **Location:** `src/context/OrderContext.tsx` (`generateNextBillNumber`) and `server/index.ts` (`POST /api/orders`).
- **Defect:** Sequential `DDMMYY###` bill numbers were computed solely from client-side `savedOrders`. Two devices creating orders concurrently generated the same bill number, and `POST /api/orders` used `findOneAndUpdate({ id }, ..., { upsert: true })`, risking silent overwrite of another customer's order.
- **Fix:** Added server-side collision-safe allocator `GET /api/orders/next-number`, added `idempotencyKey` deduplication on `OrderModel`, and added collision detection in `POST /api/orders` that automatically assigns a fresh unique bill number (`reassignedFromId`) rather than overwriting another customer's order (and restricts media re-linking strictly to the incoming payload's media IDs).

### RC-05 (HIGH): Missing Anti-Cache Headers Behind Hostinger CDN (`hcdn`)
- **Location:** `server/index.ts` and `src/services/api.ts`.
- **Defect:** Dynamic private API responses (`/api/orders`, `/api/customers`, `/api/auth/me`, etc.) did not send `Cache-Control: no-store, no-cache, must-revalidate, private`, `Pragma: no-cache`, or `Surrogate-Control: no-store`, and frontend fetches did not specify `cache: 'no-store'`.
- **Fix:** Added `/api` anti-caching middleware setting `Cache-Control: no-store, no-cache, must-revalidate, private`, `Pragma: no-cache`, `Expires: 0`, and `Surrogate-Control: no-store` for all dynamic API routes (while preserving immutable caching for `GET /api/media/:fileId`), plus `cache: 'no-store'` on frontend API calls.

### RC-06 (HIGH): Missing Branch Isolation on Orders & Unverified DB Health State
- **Location:** `server/index.ts` and `src/context/OrderContext.tsx`.
- **Defect:** Order CRUD endpoints lacked `canAccessBranch` checks and `branchId` query scoping. Additionally, after Stage 02 minimized public `GET /api/health` to `{ status: 'ok' }`, `OrderContext` falsely assumed MongoDB was connected even when disconnected.
- **Fix:** Added explicit `branchId` (default `'BR-001'`) on `OrderModel`, enforced `buildOrderBranchFilter(req.user)` + `canAccessBranch` across all order endpoints (mapping legacy unset-`branchId` documents safely to `BR-001`), and added authenticated redacted `GET /api/health/status` and enhanced admin `GET /api/health/diagnostics`.

### RC-07 (HIGH): Broken Public Order Pathways, Missing Cookie Auth on Operational Panels & Local PII Mirroring
- **Locations:** `server/routes/erpRoutes.ts`, `src/public-site/TailoringPage.tsx`, `src/public-site/CheckoutPage.tsx`, `src/public-site/DesignStudioPage.tsx`, `src/components/OrderStageTickBar.tsx`, `src/components/OrderChecklistPanel.tsx`, `src/components/MyWorkTodayPanel.tsx`, `src/components/ChecklistTemplateAdmin.tsx`, `src/context/OrderContext.tsx`.
- **Defects Found & Fixed:**
  1. `POST /api/public/checkout` had an undefined-variable `updatePayload` `ReferenceError`, invalid `OrderSchema` enum values (`ORDER_CONFIRMED`, `PENDING`), and an unguarded `{ _id: reqItem.productId }` `CastError` for non-ObjectId `productId` strings (e.g., `EC-001`).
  2. `POST /api/public/tailoring/order` and `POST /api/customer/me/orders` used invalid schema enums (`ORDER_CONFIRMED`, `Confirmed`, `PENDING`) and omitted required nested `customer` fields.
  3. `src/public-site/TailoringPage.tsx` submitted to staff-only `POST /api/orders` (always returning `401` for public users), swallowed the error, stored to `localStorage`, and displayed a fake confirmation screen. Now posts to `/api/public/tailoring/order` with `Idempotency-Key` and fails honestly on error without losing draft inputs.
  4. `OrderStageTickBar`, `OrderChecklistPanel`, `MyWorkTodayPanel`, `ChecklistTemplateAdmin`, and `DesignStudioPage` lacked `credentials: 'include'` (relying on unset `localStorage` bearer tokens).
  5. `OrderContext` still mirrored customer writes to `giriraj_garments_customers_v3` in `localStorage` and did not persist tailor mutations to `/api/tailors`. Both are now strictly MongoDB-backed.
  6. Fixed undefined `isDbConnected()` call in `server/routes/erpRoutes.ts` `/catalog/upload` (`getDbConnected()`).

---

## 4. Additional UI Fix Requested in Parallel

- **Extra Print Popup Window Removed (`src/components/OrderReferenceImageSection.tsx`):** Replaced `window.open('', '_blank', ...)` (which opened a blank `about:blank` Chrome popup window during reference image printing) with an off-screen hidden `<iframe>` (`gcg-ref-print-iframe`) and single-page A4 portrait CSS scaling with automatic cleanup after print.
