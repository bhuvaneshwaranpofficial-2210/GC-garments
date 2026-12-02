# GIRIRAJ CITY GARMENTS — CONSOLIDATED AUDIT, CROSS-DEVICE SYNC & STAGE A MIGRATION REPORT

**Compiled Date:** 2026-12-02  
**Production Domain:** https://girirajcitygarments.com/  
**Current Database:** MongoDB Atlas (`giriraj_garments`)  
**Target Migration Architecture:** Express.js + Prisma + Hostinger MariaDB (`u728224207_City_garments`) + Verified Persistent Hostinger Storage  
**Included Documents:** 14 Reports Combined in Full (6 Cross-Device Synchronisation Reports + 8 Stage A Migration Discovery Reports)

---

## Table of Contents

### Part I — Cross-Device Order Synchronisation, Persistence & Print Fix Audit (6 Reports)
1. `GCG_CROSS_DEVICE_SYNC_ROOT_CAUSE_REPORT.md`
2. `GCG_ORDER_DATABASE_PERSISTENCE_REPORT.md`
3. `GCG_API_AND_ENVIRONMENT_CONSISTENCY_REPORT.md`
4. `GCG_LOCAL_ORDER_RECOVERY_REPORT.md`
5. `GCG_MULTI_DEVICE_TEST_REPORT.md`
6. `GCG_CROSS_DEVICE_SYNC_FINAL_REPORT.md`

### Part II — Stage A: MongoDB to MariaDB Migration Discovery & Hostinger Storage Feasibility (8 Reports)
7. `GCG_STAGE_A_MONGODB_INVENTORY.md`
8. `GCG_STAGE_A_SQL_SCHEMA_DESIGN.md`
9. `GCG_STAGE_A_DATA_MAPPING.md`
10. `GCG_STAGE_A_HOSTINGER_STORAGE_FEASIBILITY.md`
11. `GCG_STAGE_A_MEDIA_ARCHITECTURE.md`
12. `GCG_STAGE_A_MONGODB_DEPENDENCY_AUDIT.md`
13. `GCG_STAGE_A_MIGRATION_RISK_REPORT.md`
14. `GCG_STAGE_A_FINAL_RECOMMENDATION.md`

---

# PART I.1 — GCG_CROSS_DEVICE_SYNC_ROOT_CAUSE_REPORT.md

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

---

# PART I.2 — GCG_ORDER_DATABASE_PERSISTENCE_REPORT.md

# GIRIRAJ CITY GARMENTS — ORDER DATABASE PERSISTENCE REPORT

**Audit Date:** 2026-12-02  
**Authoritative Store:** MongoDB Atlas — Database `giriraj_garments`  
**Authoritative Collections:** `orders`, `customers`, `mediaassets`, `productionjobs`, `payments`, `tailors`, `users`, `branches`

---

## 1. Persistence Architecture Overview

MongoDB Atlas (`giriraj_garments`) is now enforced as the **single source of truth** for all order creation, retrieval, update, measurement snapshot, reference media, customer master, and tailor master operations across all devices.

| Layer | Previous Behavior (Defective) | Remediated Behavior (Authoritative) |
|---|---|---|
| Initial Order State (`OrderContext`) | Loaded `localStorage` (`giriraj_garments_orders_v6`) or `SAMPLE_ORDERS` | Initializes `[]`; fetches live records from `GET /api/orders` upon verified staff auth |
| Order Creation (`POST /api/orders`) | Swallowed errors; showed green toast; risked bill-number collision overwrite | Server-allocated `DDMMYY###` (`GET /api/orders/next-number`), `Idempotency-Key` deduplication, collision auto-reassignment, `runValidators: true`, write acknowledgement check |
| Department Updates (`PUT /api/orders/:id`) | Sent `POST /api/orders` (`create` permission -> `403` for production roles) | Dedicated `PUT /api/orders/:id` (`update` permission + branch check); preserves historical measurements unless explicit `amendmentNote` provided |
| Order Details Hydration | Read stale array element from client memory | `GET /api/orders/:id` hydrates live MongoDB order + `MediaAssetModel` reference images on inspect/open in Order Book & Cutting Panel |
| Failure Handling | Silent catch -> optimistic local save -> fake confirmation | Structured error returned; UI enters `SYNC_FAILED`; active form inputs retained for safe idempotent retry |
| Public Tailoring (`TailoringPage.tsx`) | Called staff-only `POST /api/orders` (`401`), saved to `localStorage`, showed fake confirmation | Calls `POST /api/public/tailoring/order` with `Idempotency-Key`; persists directly to `OrderModel` (`orderSource: 'ONLINE'`) or displays real error |
| Public E-Commerce Checkout (`CheckoutPage.tsx`) | Crashed with `ReferenceError` / `CastError` / invalid enums | Fixed `productId` lookup, valid `OrderModel`/`PaymentModel` schema fields, `Idempotency-Key` deduplication, atomic stock reservation |

---

## 2. Schema & Validation Hardening

### `server/models/Order.ts`
- Added explicit `branchId` (`String`, default `'BR-001'`, indexed) and `idempotencyKey` (`String`, sparse index).
- Added explicit schema fields for `orderStatus`, `productionStatus`, `fulfillmentStatus`, `stitchingDetails`, `qcDetails`, `dispatchDetails`, `capacityOverride`, `workflowHistory`, `notificationHistory`, `productionMilestones`, `customer.oldRNo`, and `customer.email` so Mongoose strict mode never drops operational fields.
- Normalized `serialNumber` and `customer.fullAddress` to `default: ''` (preventing spurious validation rejections on minimal quick-save drafts) and allowed `'None'` in `customer.relationshipType`.

### `server/services/orderMutationService.ts`
- Strips immutable MongoDB metadata (`_id`, `__v`) before persistence.
- Preserves immutable `orderSource` (`ONLINE` vs `OFFLINE`) across edits.
- Normalizes invalid legacy status strings (e.g., `'Confirmed'` -> `existing?.status || 'NEW'`).
- Enforces historical measurement snapshot protection: updating customer details or order status without an explicit `amendmentNote` preserves the order's original recorded measurements intact.

---

## 3. End-to-End Pathway Verification Matrix

| Order Pathway | Endpoint | Collection | Auth / RBAC | Idempotency | Schema Aligned | Verified |
|---|---|---|---|---|---|---|
| Front Desk Order Entry | `POST /api/orders` | `orders` | `requireAuth`, `requireStaff`, `create` + Branch | Yes (`Idempotency-Key` + collision guard) | Yes | Verified (Tests 1, 9) |
| Cutting / Stitching / QC / Dispatch Updates | `PUT /api/orders/:id` | `orders` | `requireAuth`, `requireStaff`, `update` + Branch | Atomic `$set` update | Yes | Verified (Test 4) |
| Public E-Commerce Checkout | `POST /api/public/checkout` | `orders`, `payments` | Public (rate-limited) | Yes (`Idempotency-Key`) | Yes | Verified (Test 12) |
| Guided Tailoring & Design Studio Handoff | `POST /api/public/tailoring/order` | `orders`, `payments` | Public (rate-limited) | Yes (`Idempotency-Key`) | Yes | Verified (Test 12) |
| Authenticated Customer Portal Order | `POST /api/customer/me/orders` | `orders` | `requireAuth` (Customer) | Order ID + valid schema | Yes | Fixed & Verified |
| Controlled Local Recovery | `POST /api/sync` | `orders` | `requireAuth`, `requireStaff`, `create` + Branch | Skips existing IDs (non-destructive) | Yes | Verified (Test 9) |
| Order Reference Images | `POST /api/media/order-reference` | `mediaassets` + `orders` | `requireAuth`, `requireStaff`, `update` + Branch | Binary magic-byte validated | Yes | Verified (Test 6) |
| Tailor Master Records | `GET/POST/PUT/DELETE /api/tailors` | `tailors` | `requireAuth`, `requireStaff`, role + Branch | MongoDB authoritative | Yes | Verified |

---

## 4. Reference Media & Cross-Device Visibility

- Reference images are stored as binary documents in MongoDB (`mediaassets` collection via `multer.memoryStorage()` + `saveBinaryImageToMongo()`), eliminating ephemeral local disk dependencies on Hostinger.
- `GET /api/orders/:id` automatically merges any `MediaAssetModel` records linked to `orderId` into `order.referenceImages`, ensuring Device B and the Cutting / Admin Panel always see every uploaded reference image even if an image was attached independently of an order save.
- `GET /api/media/:fileId` verifies authenticated access and branch authorization before streaming the exact verified MIME binary.

---

# PART I.3 — GCG_API_AND_ENVIRONMENT_CONSISTENCY_REPORT.md

# GIRIRAJ CITY GARMENTS — API & ENVIRONMENT CONSISTENCY REPORT

**Audit Date:** 2026-12-02  
**Official Domain:** https://girirajcitygarments.com/  
**Hosting:** Hostinger (`Server: hcdn` edge layer + Node/Express backend)  
**Database:** MongoDB Atlas (`giriraj_garments`)

---

## 1. API Base URL & Origin Consistency

A complete audit of frontend API clients (`src/services/api.ts` and all component `fetch()` calls) confirmed:

- `src/services/api.ts` uses relative same-origin `const API_BASE = '/api'`.
- **Zero hardcoded legacy URLs** (`onrender.com`, `localhost:5000`, `127.0.0.1`) exist in production API calls — all devices accessing `https://girirajcitygarments.com/` automatically communicate with the exact same origin and backend Express service.
- All authenticated fetches now consistently include `credentials: 'include'` and `cache: 'no-store'`, fixing five operational components that previously relied on unset `localStorage` bearer tokens (`OrderStageTickBar.tsx`, `OrderChecklistPanel.tsx`, `MyWorkTodayPanel.tsx`, `ChecklistTemplateAdmin.tsx`, and `DesignStudioPage.tsx`).

---

## 2. Database Environment & Deployment Identity Consistency

| Check | Result |
|---|---|
| Local `.env` `MONGODB_URI` target database | `giriraj_garments` (verified via redacted read-only connection check; credentials omitted) |
| `DB_PASSWORD` & `JWT_SECRET` present | Yes (redacted) |
| `ALLOW_DEV_AUTH_BYPASS` | Unset (fail-closed in production; `assertProductionAuthSafety()` throws if enabled in production) |
| Active DB readiness tracking | Upgraded from static boolean to dynamic `isDatabaseReady()` (`isDbConnected \|\| mongoose.connection.readyState === 1`) with Mongoose `connected` / `disconnected` listeners |
| Public health endpoint (`GET /api/health`) | Minimal `{ status: "ok", timestamp }` — zero database URIs, hostnames, credentials, or stack details (preserves Stage 02 F-08) |
| Staff DB status endpoint (`GET /api/health/status`) | Authenticated staff-only; returns redacted `{ status, timestamp, environment, deploymentId, database: { connected, readyState, name } }` |
| Admin diagnostics endpoint (`GET /api/health/diagnostics`) | Authenticated admin-only; returns redacted `{ status, timestamp, environment, deploymentId, database: { connected, readyState, name }, counts }` — zero credentials or shard hostnames |

> **Hostinger Deployment Verification Requirement:** Before production rollout, verify in the Hostinger Node.js environment panel that `MONGODB_URI`, `DB_PASSWORD`, `JWT_SECRET`, and `NODE_ENV=production` match the exact `giriraj_garments` MongoDB Atlas database and that no secondary legacy deployment (e.g., Render) is serving traffic or DNS records for `girirajcitygarments.com`.

---

## 3. Caching & CDN Header Remediation

Live inspection of `https://girirajcitygarments.com/` confirmed responses traverse Hostinger's CDN (`Server: hcdn`) and previously lacked `Cache-Control: no-store` on private ERP API routes.

### Server Middleware Applied (`server/index.ts`)
All `/api/*` routes (excluding immutable binary image fetches `GET /api/media/:fileId`) now emit:
```http
Cache-Control: no-store, no-cache, must-revalidate, private
Pragma: no-cache
Expires: 0
Surrogate-Control: no-store
```

### Client Fetch Enforcement (`src/services/api.ts` & Operational Components)
- Every API request sets `credentials: 'include'` and `cache: 'no-store'`.
- `OrderContext.tsx` performs automatic re-sync on:
  - Staff authentication (`App.tsx` + `OrderProvider`)
  - Mounting Orders Master Ledger (`OrdersManagementView.tsx`) and Cutting / Admin Panel (`CuttingDashboard.tsx`)
  - Tab visibility / window focus return (throttled to avoid noisy bursts)
  - 30-second periodic background refresh while the tab is visible
  - Explicit manual "Refresh" buttons in Orders and Cutting views

---

## 4. Security & SEO Regression Check

- **Stage 02 Security Controls Preserved:** `tests/stage02Security.test.ts` (16/16 passed) and `tests/media.test.ts` (4/4 passed) confirm fail-closed auth, RBAC, zero bundled customer PII, MongoDB binary media validation, and minimal public `/api/health`.
- **Stage 03 SEO & Security Headers Preserved:** `tests/stage03SeoAndHeaders.test.ts` (7/7 passed) confirms canonical redirects, dynamic sitemap/robots, SSR metadata injection, and security headers remain intact.

---

# PART I.4 — GCG_LOCAL_ORDER_RECOVERY_REPORT.md

# GIRIRAJ CITY GARMENTS — LOCAL ORDER RECOVERY & RECONCILIATION REPORT

**Audit Date:** 2026-12-02  
**Authoritative Database:** MongoDB Atlas (`giriraj_garments`)  
**Policy:** Zero silent data loss; never delete device-local `localStorage` orders until verified persisted in MongoDB.

---

## 1. Current MongoDB Atlas Baseline (`giriraj_garments`)

A read-only inspection of live `giriraj_garments` established the authoritative server-side baseline (customer PII strictly excluded):

| Metric | Live Atlas Count | Notes |
|---|---|---|
| Total Persisted Orders | 12 | 12 `OFFLINE`, 0 `ONLINE` |
| Recent Live Orders Verified in Atlas | 2 | `021226001` (`NEW`, created `2026-12-02T10:36:37Z`, updated `2026-12-02T11:07:49Z`); `011226001` (`READY_FOR_QC`, created `2026-12-01T14:43:02Z`, updated `2026-12-01T15:50:19Z`) |
| Historical Sample/Early Records | 10 | `GG-2026-0101` through `GG-2026-0110` |
| Master Customer Records | 4,227 | Authoritative in `customers` collection |
| Binary Media Assets | 68 | Authoritative in `mediaassets` collection |
| Tailor Profiles | 4 | Authoritative in `tailors` collection |

Because legacy Front Desk/Cutting devices previously wrote orders into browser `localStorage` key `giriraj_garments_orders_v6` even when API calls failed (e.g., due to `RC-02` silent errors or `RC-03` HTTP 403 on production roles), individual workstations (such as Device A) may still hold unsynced orders in their browser storage.

---

## 2. Non-Destructive Reconciliation & Recovery Mechanism Implemented

To guarantee **zero loss of legitimate employee-entered orders** while transitioning cleanly to MongoDB-only persistence:

1. **Read-Only Reconciliation Endpoint (`POST /api/orders/reconcile`):**
   - Accepts up to 500 local order IDs (IDs only — no PII required during detection).
   - Enforces `requireAuth`, `requireStaff`, `requirePermission('read')`, and `buildOrderBranchFilter(req.user)`.
   - Compares each local ID against MongoDB Atlas `OrderModel` and returns `{ existingIds, missingIds, existingCount, missingCount, serverRecords }`.
2. **Non-Destructive Recovery Endpoint (`POST /api/sync`):**
   - Enforces `requireAuth`, `requireStaff`, `requirePermission('create')`, and `canAccessBranch(req.user, targetBranch)`.
   - For every candidate local order:
     - Checks `OrderModel.exists({ id })`: if the order **already exists in MongoDB**, it is **skipped (`skippedExisting`)** and **never overwrites** the authoritative database record.
     - If truly missing from MongoDB, validates through `validateAndPrepareOrderMutation()` and inserts cleanly into `OrderModel`.
   - Returns `{ imported, skippedExisting, importedIds, skippedIds, failed }`.
3. **Automatic Detection & Controlled Recovery UI (`OrderContext.tsx` & `OrdersManagementView.tsx`):**
   - On authenticated staff login, `OrderContext` inspects legacy `localStorage` (`giriraj_garments_orders_v6`) strictly in read-only mode (excluding `SAMPLE_ORDERS` and customer-ID placeholders like `A001`).
   - Sends only those local IDs to `POST /api/orders/reconcile`.
   - If **zero** missing local orders remain (all are verified present in MongoDB Atlas), the obsolete `giriraj_garments_orders_v6` cache is safely cleared so stale local data never re-appears.
   - If **one or more** unsynced device-local orders are detected, the **Orders Master Ledger** displays a prominent warning banner showing the exact count of unsynced device-local orders with a one-click **"Sync Unsynced Local Orders to MongoDB"** button (`recoverLocalOrders()`).
   - Legacy `localStorage` is cleared **only after** `failed === 0` and all recovered orders are verified in MongoDB Atlas via `refreshOrders(true)`.
4. **Legacy Customer PII Cache Purge:**
   - `giriraj_garments_customers_v1` and `giriraj_garments_customers_v3` are no longer written anywhere (`persistCustomersLocal` removed) and are automatically cleared on customer sync so customer PII does not linger in browser storage.

---

## 3. Operational Recovery Checklist (After Deployment)

Once the updated build is approved and deployed to `https://girirajcitygarments.com/`:

1. **On each workstation used prior to deployment (especially Device A):**
   - Open `https://girirajcitygarments.com/` in the **same browser profile** previously used by staff (do **not** clear site data first).
   - Sign in with an authorized `SUPER_ADMIN` or `FRONT_DESK` account.
   - Open **Orders Master Ledger** (`/erp/orders`).
2. **Inspect the recovery banner:**
   - **If no banner appears:** All previously local orders on that browser were already persisted in MongoDB Atlas (or only sample records existed), and the obsolete local cache has been cleaned automatically.
   - **If the amber "Unsynced Device-Local Orders Detected" banner appears:** Click **"Sync Unsynced Local Orders to MongoDB"**, wait for the success confirmation toast, and verify the recovered order numbers now appear in the MongoDB Atlas ledger and on Device B after refresh.
3. **Public Tailoring Device Cleanup:**
   - Any guest drafts left in `giriraj_public_tailoring_draft_v1` remain preserved until cleanly submitted to `POST /api/public/tailoring/order`.

---

# PART I.5 — GCG_MULTI_DEVICE_TEST_REPORT.md

# GIRIRAJ CITY GARMENTS — MULTI-DEVICE & PERSISTENCE TEST REPORT

**Test Execution Date:** 2026-12-02  
**Automated Runner:** Vitest v5.1.1 + Supertest v7.2.1 + Express App + Isolated MongoDB Atlas Test DB (`giriraj_garments_sync_test`)  
**Production Database Isolation:** Hard assertion `expect(mongoose.connection.name).toBe('giriraj_garments_sync_test')` and `expect(mongoose.connection.name).not.toBe('giriraj_garments')` enforced before any test write; isolated test database dropped cleanly in `afterAll`.

---

## 1. Automated Verification Summary

| Suite | File | Passed | Failed | Status |
|---|---|---|---|---|
| Cross-Device Sync & DB Persistence (12 Scenarios) | `tests/crossDeviceOrderSync.test.ts` | 12 | 0 | **PASS** |
| Stage 02 P0 Security & Data Integrity Regression | `tests/stage02Security.test.ts` | 16 | 0 | **PASS** |
| Stage 03 SEO, Canonical Routing & Security Headers Regression | `tests/stage03SeoAndHeaders.test.ts` | 7 | 0 | **PASS** |
| Order Reference Media Validation & Auth Regression | `tests/media.test.ts` | 4 | 0 | **PASS** |
| **Total** | **4 Test Suites** | **39** | **0** | **100% PASS** |

Build & static verification:
- `npx tsc --noEmit`: **Exit 0** (0 errors)
- `npm run build` (`tsc && vite build`): **Exit 0** (2,184 modules built cleanly)

---

## 2. Detailed 12-Scenario Cross-Device Sync Test Matrix (`tests/crossDeviceOrderSync.test.ts`)

| # | Scenario | Verification Performed | Result |
|---|---|---|---|
| **Test 1** | Order Creation on Device A | Authenticated Device A (`FRONT_DESK`, real `/api/auth/login` HttpOnly cookie) requests `GET /api/orders/next-number`, submits `POST /api/orders` with `Idempotency-Key`, receives `201`, and test verifies the saved document directly in MongoDB `OrderModel` (customer, garments, measurements, billing). | **PASS** |
| **Test 2** | Independent Retrieval on Device B | Independent Device B session (separate `FRONT_DESK` user cookie jar) queries `GET /api/orders` and `GET /api/orders/:id`; confirms Device A's order appears in Order Book and full details load accurately. | **PASS** |
| **Test 3** | Browser Refresh Simulation & Anti-Cache Headers | Fresh request from Device B verifies order returns directly from MongoDB and response emits `Cache-Control: no-store, no-cache, must-revalidate, private`, `Pragma: no-cache`, and `Surrogate-Control: no-store`. | **PASS** |
| **Test 4** | Department Updates Across Devices | Independent `CUTTING`, `STITCHING`, `QC`, and `DISPATCH` sessions (`create: false, update: true`) sequentially update the order via `PUT /api/orders/:id` (`IN_CUTTING`, `IN_STITCHING`, `READY_FOR_DISPATCH`, `DELIVERED`); Device B immediately observes all updates from MongoDB. | **PASS** |
| **Test 5** | Order-Specific Measurement Persistence & Snapshot Immutability | Updating `CustomerModel` via `PUT /api/customers/:id` and updating the order without `amendmentNote` both preserve the order's historical measurement snapshot (`14.5in`, `36in`); supplying an explicit `amendmentNote` updates measurements (`15in`) and syncs to Device B. | **PASS** |
| **Test 6** | Reference Image Upload & Cross-Device Retrieval | Device A uploads a valid PNG binary via `POST /api/media/order-reference`; verified persisted in `MediaAssetModel`; Device B receives hydrated `referenceImages` from `GET /api/orders/:id` and downloads the verified PNG binary from `GET /api/media/:fileId`. | **PASS** |
| **Test 7** | Unauthenticated Device Blocked | Unauthenticated requests to all 11 protected order, reconciliation, sync, media, and health-status endpoints return `401 Unauthorized`. | **PASS** |
| **Test 8** | Role-Based Access Control (RBAC) | `CUSTOMER` blocked (`403`) from staff ERP endpoints and media uploads; `CUTTING` blocked (`403`) from `POST /api/orders`, `DELETE`, and diagnostics while allowed `GET`/`PUT`; `FRONT_DESK` blocked (`403`) from `DELETE` and diagnostics; `SUPER_ADMIN` authorized across all. | **PASS** |
| **Test 9** | Duplicate Prevention, Collision Safety & Local Recovery | Replaying `POST /api/orders` with the same `Idempotency-Key` returns `200 deduplicated: true` (1 DB doc total). Colliding bill number from Device B for a different customer auto-allocates a unique ID (`reassignedFromId`), preserving Device A's order and media untouched. `/api/orders/reconcile` and `/api/sync` skip existing DB orders (never overwriting `DELIVERED`) while importing truly missing local orders. | **PASS** |
| **Test 10** | Database Failure Simulation | Disconnecting Mongoose causes `/api/orders` (GET/POST/PUT), `/api/public/tailoring/order`, and `/api/sync` to fail closed with `503 Service Unavailable`, and `/api/health/status` to report `status: "degraded", database.connected: false`. | **PASS** |
| **Test 11** | Branch Permissions Isolation | `BR-002` `BRANCH_MANAGER` is excluded from `BR-001` orders in list and receives `403` on GET/PUT/DELETE/POST targeting `BR-001`; succeeds creating/reading `BR-002` orders; `BR-001` staff cannot access `BR-002` (`403`); `SUPER_ADMIN` sees both branches. | **PASS** |
| **Test 12** | API/Env Consistency & Public Order Persistence | Verifies `src/services/api.ts` uses relative `/api` + `credentials: 'include'` + `cache: 'no-store'` (no `localhost`/`onrender.com`), dead `giriraj_staff_logged_in` flag is absent from `OrderContext.tsx`, health status redacts credentials/hostnames, and both `POST /api/public/tailoring/order` and `POST /api/public/checkout` persist real orders into MongoDB visible to Device B staff. | **PASS** |

---

## 3. Defects Caught & Fixed During Automated Testing

Running the real integration suite against an isolated Atlas database uncovered and eliminated two additional defects before delivery:
1. **`POST /api/public/checkout` `CastError`:** Looking up `{ $or: [{ productId }, { _id: productId }] }` failed with HTTP `400` whenever `productId` was a string code such as `EC-001` rather than a 24-hex MongoDB ObjectId. Fixed by conditionally including `_id` only for valid 24-hex ObjectId strings.
2. **Collision Media Re-Linking Scope (`POST /api/orders`):** On bill-number collision reassignment, re-linking `MediaAssetModel` by `orderId` alone could have re-assigned Device A's existing media to Device B's new order ID. Tightened to re-link strictly by `{ orderId: reassignedFromId, fileId: { $in: incomingRefIds } }` and exposed `reassignedFromId` in the API response.

---

## 4. Post-Deployment Live Production Two-Device Verification Protocol

After user approval and Hostinger deployment, execute this quick non-destructive verification on `https://girirajcitygarments.com/` using two separate browsers/devices (using a clearly labelled test order that is archived/deleted afterward):

1. **Device A (Browser 1 — Front Desk / Admin):**
   - Log in at `https://girirajcitygarments.com/staff/login`.
   - Create a labelled test order (e.g., Test Customer, 1 Blouse, sample measurements, 1 reference image) and submit.
   - Confirm green toast shows MongoDB Atlas save confirmation and record the assigned `DDMMYY###` order number.
   - Hard-refresh Device A (`Ctrl+Shift+R`) and confirm the order remains in Orders Master Ledger.
2. **Device B (Browser 2 / Incognito / Second Computer):**
   - Log in with an authorized staff account at `https://girirajcitygarments.com/staff/login`.
   - Open **Orders Master Ledger** -> search the order number -> click **Inspect** -> verify customer, garment, measurement snapshot, and reference image load identically.
   - Refresh Device B and confirm the order persists.
3. **Device C (Cutting / Admin Panel):**
   - Open **Cutting / Admin Panel** -> mark the test order **Noted** and advance status to **In Cutting** -> refresh Device B -> verify **In Cutting** and **Noted** status appear immediately on Device B.
   - Confirm browser DevTools Network tab shows `Cache-Control: no-store, no-cache, must-revalidate, private` on `/api/orders`.
4. **Cleanup:** Delete the labelled test order from the Cutting / Orders panel once verified.

---

# PART I.6 — GCG_CROSS_DEVICE_SYNC_FINAL_REPORT.md

# GIRIRAJ CITY GARMENTS — CROSS-DEVICE SYNCHRONISATION FINAL REPORT

**Date:** 2026-12-02  
**Status:** Remediated, Built & Verified Locally — **Awaiting Explicit User Approval for Production Deployment**  
**Priority:** P0 — Critical Business Data Integrity  
**Repository:** `e:\Garments`  
**Target Production Domain:** https://girirajcitygarments.com/ (Hostinger + MongoDB Atlas `giriraj_garments`)

---

## 1. Executive Summary

Both requested items have been resolved and verified:

1. **P0 Cross-Device Order Synchronisation & Database Persistence Remediation:**
   - Root-cause audit confirmed **7 defects (`RC-01`–`RC-07`)**, led by a dead `localStorage` flag check (`giriraj_staff_logged_in`) in `OrderContext.tsx` that completely prevented Device B from ever fetching orders from MongoDB Atlas, combined with optimistic fake-success writes, `POST /api/orders` HTTP `403` failures for production roles (`CUTTING`, `STITCHING`, `QC`, `DISPATCH`), missing CDN `no-store` headers behind Hostinger `hcdn`, missing branch isolation on orders, cross-device bill-number collision overwrite risks, and broken public tailoring/checkout persistence pathways.
   - MongoDB Atlas (`giriraj_garments`) is now enforced end-to-end as the single source of truth across Front Desk, Orders Master Ledger, Cutting/Admin, Stitching, QC, Dispatch, Reference Media, Public Guided Tailoring, Design Studio, and E-Commerce Checkout.
   - Non-destructive local recovery (`POST /api/orders/reconcile` + `POST /api/sync` + Orders Ledger banner) ensures zero unsynced orders on existing workstations are lost during rollout.
2. **Extra Reference Print Popup Window Removed:**
   - Replaced the `window.open('', '_blank')` (`about:blank`) popup in `src/components/OrderReferenceImageSection.tsx` with direct hidden-iframe printing and clean single-page A4 scaling.

---

## 2. Files Modified & Created

### Backend (5 files)
- `server/models/Order.ts` — Explicit `branchId` (default `'BR-001'`), sparse `idempotencyKey`, explicit workflow/production/QC/dispatch fields, relaxed draft defaults.
- `server/services/orderMutationService.ts` — Strips `_id`/`__v`, preserves immutable `orderSource`, normalizes legacy statuses, preserves historical measurement snapshots unless explicitly amended.
- `server/index.ts` — `/api` `Cache-Control: no-store, private` middleware; dynamic `isDatabaseReady()`; redacted `/api/health/status` & `/api/health/diagnostics`; `GET /api/orders/next-number`; `POST /api/orders/reconcile`; branch-scoped `GET/POST/PUT/DELETE /api/orders`; `Idempotency-Key` deduplication & collision auto-reassignment; media hydration in `GET /api/orders/:id`; non-destructive `POST /api/sync`.
- `server/routes/erpRoutes.ts` — Fixed `POST /api/public/checkout` (`updatePayload` crash, non-ObjectId `productId` `CastError`, valid schema enums, idempotency), `POST /api/public/tailoring/order` (valid schema, idempotency, fallback quote), `GET/POST /api/customer/me/orders`, and `/catalog/upload` (`getDbConnected()`).
- `server/routes/mediaRoutes.ts` — Updated `POST /api/media/order-reference` from `requirePermission('create')` to `requirePermission('update')` so authorized Cutting/Production staff can upload reference images while blocking `CUSTOMER` (`403`) and unauthenticated (`401`).

### Frontend (16 files)
- `src/services/api.ts` — Enforced `credentials: 'include'` & `cache: 'no-store'`; added structured `createOrder`, `updateOrder`, `deleteOrder`, `getNextOrderNumber`, `reconcileLocalOrders`, `checkStaffDbStatus`, and Tailor CRUD APIs.
- `src/context/OrderContext.tsx` — Removed dead `giriraj_staff_logged_in` gate; MongoDB-first `savedOrders` (`[]` initial state, no `localStorage` ledger mirror); `refreshOrders`, `fetchOrderById`, 30s polling & visibility/focus sync; DB-first create/update/delete without fake success; non-destructive `unsyncedLocalOrders` detection & `recoverLocalOrders()`; removed `persistCustomersLocal` PII storage; wired Tailor mutations to MongoDB.
- `src/App.tsx` — Passed verified `isStaffAuthenticated={Boolean(staffUser)}` to `OrderProvider` and triggers `refreshOrders(true)` on staff login.
- `src/modules/orders/OrdersManagementView.tsx` — Authoritative MongoDB refresh on mount, manual Refresh button, live sync indicator, non-destructive Unsynced Local Orders recovery banner, and fresh `fetchOrderById` on Inspect.
- `src/modules/cutting/CuttingDashboard.tsx` — Authoritative MongoDB refresh on mount and refresh button; fresh `fetchOrderById` when opening `CuttingOrderDetailPage`.
- `src/components/OrderDetailModal.tsx` — Hydrates fresh order & reference images via `fetchOrderById` on open.
- `src/components/OrderSummaryBillingPanel.tsx` — Fixed valid `status` default and triggers `refreshOrders(true)` after persistence.
- `src/components/OrderReferenceImageSection.tsx` — Eliminated extra `about:blank` print popup window via hidden iframe A4 print.
- `src/public-site/TailoringPage.tsx` — Replaced broken staff-only `api.saveOrder` + fake local confirmation with real `POST /api/public/tailoring/order` + `Idempotency-Key` + honest error handling preserving draft data.
- `src/public-site/CheckoutPage.tsx` — Added `Idempotency-Key` and `cache: 'no-store'`.
- `src/public-site/DesignStudioPage.tsx`, `src/components/OrderStageTickBar.tsx`, `src/components/OrderChecklistPanel.tsx`, `src/components/MyWorkTodayPanel.tsx`, `src/components/ChecklistTemplateAdmin.tsx`, `src/components/ProductionJobsPanel.tsx` — Enforced `credentials: 'include'` and `cache: 'no-store'` (and fixed cookie-auth saved design loading).

### Automated Tests & Audit Reports (7 files)
- `tests/crossDeviceOrderSync.test.ts` — 12-scenario multi-device, multi-role, multi-branch, media, failure, and public-pathway integration test suite.
- `GCG_CROSS_DEVICE_SYNC_ROOT_CAUSE_REPORT.md`
- `GCG_ORDER_DATABASE_PERSISTENCE_REPORT.md`
- `GCG_API_AND_ENVIRONMENT_CONSISTENCY_REPORT.md`
- `GCG_LOCAL_ORDER_RECOVERY_REPORT.md`
- `GCG_MULTI_DEVICE_TEST_REPORT.md`
- `GCG_CROSS_DEVICE_SYNC_FINAL_REPORT.md`

---

## 3. Verification Results

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **PASS** (exit 0) |
| `npm run build` (`tsc && vite build`) | **PASS** (exit 0) |
| `tests/crossDeviceOrderSync.test.ts` (isolated Atlas test DB) | **12 / 12 PASS** |
| `tests/stage02Security.test.ts` (Stage 02 security regression) | **16 / 16 PASS** |
| `tests/stage03SeoAndHeaders.test.ts` (Stage 03 SEO/headers regression) | **7 / 7 PASS** |
| `tests/media.test.ts` (Media binary validation & RBAC regression) | **4 / 4 PASS** |

---

## 4. Database Impact & Remaining Operational Considerations

- **Live `giriraj_garments` database was NOT modified** during this audit or testing (read-only audit only; automated tests ran exclusively against isolated `giriraj_garments_sync_test`, which was dropped upon completion).
- **Backward compatibility:** Existing 12 orders in `giriraj_garments` with unset `branchId` are seamlessly accessible to `BR-001` and `SUPER_ADMIN` users via `buildOrderBranchFilter`.
- **Remaining Pre-Go-Live Checks:**
  1. Confirm Hostinger production environment variables (`MONGODB_URI`, `DB_PASSWORD`, `JWT_SECRET`, `NODE_ENV=production`) target `giriraj_garments` and `ALLOW_DEV_AUTH_BYPASS` is unset.
  2. Confirm no old Render deployment or conflicting DNS record serves `girirajcitygarments.com`.
  3. After deployment, run the non-destructive local recovery check on Device A (see `GCG_LOCAL_ORDER_RECOVERY_REPORT.md`) before clearing any browser cache, then run the 2-device live verification checklist (see `GCG_MULTI_DEVICE_TEST_REPORT.md`).

---

## 5. Deployment Approval Checklist

No commits have been pushed and no production deployment has been triggered. Pending your explicit approval:

- [ ] Review modified files and the 6 audit reports.
- [ ] Approve commit & push to repository.
- [ ] Deploy updated build (`npm run build` + restart Node server) on Hostinger.
- [ ] Perform Device A local recovery check (if any unsynced orders exist in Device A's browser).
- [ ] Execute 2-device live smoke verification on `https://girirajcitygarments.com/`.

---

# PART II.1 — GCG_STAGE_A_MONGODB_INVENTORY.md

# GIRIRAJ CITY GARMENTS — STAGE A: COMPLETE MONGODB INVENTORY

**Audit Date:** 2026-12-02  
**Audit Type:** STRICTLY READ-ONLY Discovery (`giriraj_garments`)  
**Source Code Audited:** `e:\Garments\server\models\` (22 schema modules), `server\` services & routes  
**Live Atlas Audit:** Read-only inspection of `giriraj_garments` (Zero PII printed; zero mutations performed)

---

## 1. Executive Summary

- **Total Mongoose Model Files:** 22 files defining **26 Mongoose Models**
- **Total Materialized Collections in Live Atlas (`giriraj_garments`):** **27 collections** (25 application/entity collections + 2 GridFS collections: `media_gridfs.files` and `media_gridfs.chunks`)
- **Unmaterialized Model in Live Atlas (0 docs):** `site_contents` (`SiteContentModel` exists in `server/models/SiteContent.ts` and schema is active, not yet populated) -> **28 logical collections total**
- **Total Live Documents:** **4,388 documents** across 10 populated collections (plus 17/18 empty initialized collections)
- **Active Binary Storage Usage:** `media_assets` stores **68 binaries totaling 12,769,012 bytes (~12.18 MiB)** using inline BSON `Buffer` (`storageType: "BSON"`); `media_gridfs.*` currently holds **0 chunks / 0 bytes**.
- **MongoDB Transactions / Aggregations:** Application runtime code uses **0 `startSession()` transactions** and **0 `$lookup`/`.aggregate()` pipelines** (all queries use `.find()`, `.findOne()`, `.findOneAndUpdate()`, `.countDocuments()`, `.updateOne()`, `.updateMany()`, `.create()`). Two routes in `erpRoutes.ts` rely on MongoDB atomic positional `$inc` (`CatalogProduct.variants.$.stock` in `/public/checkout` and `User.tokenVersion` in `/auth/logout`), and `POST /api/customers/:customerId` / `DELETE` uses `$push` for bounded `history` arrays.

---

## 2. Complete Collection Inventory Matrix (Live Atlas `giriraj_garments`)

| # | MongoDB Collection | Mongoose Model (`server/models/`) | Live Count | Indexes | Observed Key Paths | Status |
|---|---|---|---|---|---|---|
| 1 | `customers` | `CustomerModel` (`Customer.ts`) | **4,227** | 6 | 24 | Populated (Master Register) |
| 2 | `media_assets` | `MediaAssetModel` (`MediaAsset.ts`) | **68** | 13 | 21 (+ `data` binary) | Populated (`66` Catalog, `2` Order Ref) |
| 3 | `catalogproducts` | `CatalogProductModel` (`CatalogProduct.ts`) | **45** | 6 | 29 | Populated |
| 4 | `operationalalerts` | `OperationalAlertModel` (`OperationalAlert.ts`) | **18** | 4 | 11 | Populated |
| 5 | `orderchecklisttasks` | `OrderChecklistTaskModel` (`OrderChecklistTask.ts`) | **14** | 5 | 16 | Populated |
| 6 | `orders` | `OrderModel` (`Order.ts`) | **12** | 14 | 275 (nested paths) | Populated (`12` Offline, `0` Online) |
| 7 | `tailors` | `TailorModel` (`Tailor.ts`) | **4** | 3 | 13 | Populated |
| 8 | `payments` | `PaymentModel` (`Payment.ts`) | **2** | 7 | 17 | Populated |
| 9 | `branches` | `BranchModel` (`Branch.ts`) | **1** | 3 | 10 | Populated (`BR-001`) |
| 10 | `users` | `UserModel` (`User.ts`) | **1** | 6 | 15 | Populated (`USR-ADMIN-01`) |
| 11 | `checklisttemplates` | `ChecklistTemplateModel` (`ChecklistTemplate.ts`) | 0 | 4 | — | Schema + Indexes ready |
| 12 | `enquiries` | `EnquiryModel` (`Enquiry.ts`) | 0 | 4 | — | Schema + Indexes ready |
| 13 | `inventory_items` | `InventoryItemModel` (`Inventory.ts`) | 0 | 6 | — | Schema + Indexes ready |
| 14 | `kurthi_conversions` | `KurthiConversionModel` (`KurthiConversion.ts`) | 0 | 3 | — | Schema + Indexes ready |
| 15 | `media_gridfs.chunks` | Native GridFS (`mediaStorageService.ts`) | 0 | 2 | — | GridFS >8MB chunk bucket |
| 16 | `media_gridfs.files` | Native GridFS (`mediaStorageService.ts`) | 0 | 2 | — | GridFS >8MB file metadata |
| 17 | `notificationlogs` | `NotificationLogModel` (`NotificationLog.ts`) | 0 | 7 | — | Schema + Indexes ready |
| 18 | `production_jobs` | `ProductionJobModel` (`ProductionJob.ts`) | 0 | 7 | — | Schema + Indexes ready |
| 19 | `productreviews` | `ProductReviewModel` (`ProductReview.ts`) | 0 | 6 | — | Schema + Indexes ready |
| 20 | `saree_conversions` | `SareeConversionModel` (`SareeConversion.ts`) | 0 | 3 | — | Schema + Indexes ready |
| 21 | `saveddesigns` | `SavedDesignModel` (`SavedDesign.ts`) | 0 | 4 | — | Schema + Indexes ready |
| 22 | `stock_movements` | `StockMovementModel` (`Inventory.ts`) | 0 | 4 | — | Schema + Indexes ready |
| 23 | `tailoringdesigns` | `TailoringDesignModel` (`TailoringCatalogue.ts`) | 0 | 2 | — | Schema + Indexes ready |
| 24 | `tailoringfabrics` | `TailoringFabricModel` (`TailoringCatalogue.ts`) | 0 | 2 | — | Schema + Indexes ready |
| 25 | `tailoringgarments` | `TailoringGarmentModel` (`TailoringCatalogue.ts`) | 0 | 2 | — | Schema + Indexes ready |
| 26 | `tailoringsettings` | `TailoringSettingsModel` (`TailoringCatalogue.ts`) | 0 | 2 | — | Schema + Indexes ready |
| 27 | `tailoringworks` | `TailoringWorkModel` (`TailoringCatalogue.ts`) | 0 | 2 | — | Schema + Indexes ready |
| *(28)* | *`site_contents`* | `SiteContentModel` (`SiteContent.ts`) | *Unmaterialized (0)* | *Code-defined* | — | Defined in code, no docs in Atlas yet |

---

## 3. Detailed Collection & Schema Analysis

### 3.1 `customers` (`CustomerModel`, 4,227 docs)
- **Indexes:** `_id_`, `customerId_1` (**UNIQUE**), `customerName_1`, `primaryPhone_1`, `isArchived_1`, `oldRNo_1`.
- **Scalar Fields:** `customerId` (`string`, req, e.g. initial-wise `A001`, `G124`, `C0101`), `oldRNo` (`string`, opt, legacy register no. e.g. `CG039`), `customerName` (`string`, req), `relationshipType` (`enum: 'W/O'|'D/O'|'S/O'|'None'`), `husbandName`, `fatherName`, `primaryPhone` (`string`, req), `secondaryPhone`, `doorNo`, `street`, `areaLocation`, `city`, `state`, `pinCode`, `fullAddress`, `measurementUnit` (`'in'|'cm'`), `isArchived` (`boolean`, default `false`), `createdAt`, `updatedAt`.
- **Embedded Arrays & Dynamic Maps:**
  - `additionalPhones: string[]` (up to 3 additional slots; total 5 unique phone slots per customer).
  - `longDressMeasurements: Mixed` (key-value map of saved master measurement values).
  - `conversionWorksheet: Mixed` (key-value map; note Front Desk/Cutting rules isolate order manual conversions from leaking stale worksheets).
  - `history: Array<{ action: 'CREATED'|'UPDATED'|'ARCHIVED', timestamp: Date, note: string }>`.
- **Business Validation:** Uniqueness across all 5 phone numbers per customer (10-digit normalized key); immutable `customerId`; customers with linked orders cannot be hard-deleted (`isArchived: true` archive fallback).

### 3.2 `orders` (`OrderModel`, 12 docs, `strict: false`)
- **Indexes (14):** `_id_`, `id_1` (**UNIQUE**), `serialNumber_1`, `status_1`, `customer.customerId_1`, `customer.customerName_1`, `customer.primaryPhone_1`, compound **TEXT index** (`customer.customerName`, `customer.primaryPhone`, `customer.customerId`, `id`), `orderSource_1`, `branchId_1`, `idempotencyKey_1` (**sparse**), `orderStatus_1`, `productionStatus_1`, `fulfillmentStatus_1`.
- **Scalar & Top-Level Fields:** `id` (`string`, req, unique, `DDMMYY###`, `GG-YYYY-####`, `ONL-...`, `TLR-...`), `serialNumber`, `branchId` (default `'BR-001'`; legacy docs may omit `branchId`), `idempotencyKey` (sparse), `orderSource` (`'ONLINE'|'OFFLINE'`, immutable), `status` (12-value enum), `orderStatus`, `productionStatus`, `fulfillmentStatus`, `currentStep` (`number`), `createdAt`, `updatedAt`.
- **Embedded Objects & Arrays (Live Observed Structure):**
  - `customer` (denormalized snapshot + link): `customerId`, `oldRNo`, `billNumber`, `date`, `customerName`, `relationshipType`, `fatherName`, `husbandName`, `primaryPhone`, `secondaryPhone`, `additionalPhones[]`, `email`, `doorNo`, `street`, `city`, `state`, `pinCode`, `fullAddress`, `areaLocation`.
  - `garmentQuantities[]`: `{ id, category, label, quantity, isCustom }` (plus Mongoose subdoc `_id`).
  - `measurements` (historical order snapshot — MUST remain isolated from subsequent `customers` edits unless explicitly amended with `amendmentNote`): `id`, `name`, `unit` (`in|cm`), `date`, 35 numeric-or-empty-string fields (`shoulder`, `chest`, `bust`, `upperBust`, `underBust`, `shLowerChest`, `shUpperHip`, `waist`, `hip`, `armhole`, `sleeveLength`, `sleeveRound`, `bicep`, `elbow`, `wrist`, `blouseLength`, `topLength`, `frontLength`, `backLength`, `frontNeckDepth`, `backNeckDepth`, `frontNeckWidth`, `backNeckWidth`, `lowerWaist`, `lowerHip`, `thigh`, `knee`, `calf`, `ankle`, `bottomLength`, `inseam`, `outseam`, `crotch`), `customFields[]` (`{ id, code, label, value, note }`), `notes`, and **`rawMeasurements`** (nested `{ [key]: { value: number, unit: string } }` observed in live docs due to `strict: false`!).
  - `garmentSpecs[]`: `{ id, garmentNumber, category, title, sleeveType, garmentType, slit, zip, lining, neckType, frontNeckDesign, backNeckDesign, frontHookOrBack, neckDepthNotes, fitting, bottomStyle, regionalStyle, cuttingStatus, materials[], referenceImages[], stitchingDetails{}, customerInstructions, tailorInstructions, specialDesignNotes }`.
  - `billing`: `{ items[], additionalCharges: { stitchingCharges, materialCharges, designCharges, otherCharges, discount }, subtotal, grandTotal, advanceAmount, amountPaid, balanceAmount, paymentMethod, paymentStatus, orderDate, dueDate, priority, prioritySurcharge, priorityTurnaroundDays, prioritySnapshot{}, deliveryNotes, referralId, referredBy, referralNotes }`.
  - `cuttingDetails` (`Mixed`): `{ status, isNoted, startedAt, completedAt, holdReason, actualQuantityCut, cuttingRemarks, assignedMaster, materialsCheck: { customerMaterial, shopMaterial, liningMaterial, twoByTwoMaterial, otherMaterials, remarks } }`.
  - `stitchingDetails`, `qcDetails`, `dispatchDetails`, `capacityOverride` (`Mixed`).
  - `bottomWearRecords` (`Mixed` array), `conversionRecords` (`Mixed` — manual master tailoring conversion sheets keyed by garment/tab; NEVER auto-calculated).
  - `referenceImages[]`: `[{ id, mediaId, url, title, notes, garmentType, originalFilename, mimeType, fileSize, checksum, uploadedAt, uploadedBy }]`.
  - `workflowHistory[]` (`Array<{ fromStatus, toStatus, stage, changedBy, role, timestamp, note }>`), `notificationHistory[]` (`Mixed[]`), `productionMilestones` (`Record<MilestoneId, { milestoneId, label, status, completedBy, completedAt, notes }>`).
  - **Live Orders Ref Stats:** All 12 live orders have `garmentSpecs`; 1 has `referenceImages[]` embedded alongside 2 `ORDER_REFERENCE` records in `media_assets`; 10 legacy orders had `orderSource: null` (defaulting logically to `'OFFLINE'`), 2 have `orderSource: 'OFFLINE'`.

### 3.3 `media_assets` & `media_gridfs.*` (`MediaAssetModel`, 68 docs + 0 GridFS)
- **Indexes (13):** `_id_`, `fileId_1` (**UNIQUE**), `checksum_1`, `gridfsFileId_1`, `uploadedAt_1`, `branchId_1`, `orderId_1`, `garmentItemId_1`, `customerId_1`, `category_1`, `isDeleted_1`, compound `(orderId, garmentItemId, isDeleted)`, compound `(customerId, category, isDeleted)`.
- **Live Distribution:**
  - `CATALOG_PRODUCT` (`storageType: "BSON"`): **66 assets**, **12,423,585 bytes (~11.85 MiB)**.
  - `ORDER_REFERENCE` (`storageType: "BSON"`): **2 assets**, **345,427 bytes (~337 KiB)**.
  - **Total Binary Payload:** **12,769,012 bytes (~12.18 MiB)**.
- **Schema Fields:** `fileId` (`MED-...`, unique), `originalFilename`, `mimeType` (`image/jpeg|image/png|image/webp`), `fileSize`, `checksum` (SHA-256), `storageType` (`BSON|GRIDFS`), `data` (`Buffer`, `select: false`), `gridfsFileId` (`ObjectId`), `uploadedAt`, `uploadedBy`, `branchId`, `orderId`, `garmentItemId`, `garmentType`, `customerId`, `category` (11 enum values), `title`, `altText`, `notes`, `tags[]`, `usageRefs[]`, `width`, `height`, `isDeleted`.

### 3.4 `catalogproducts` (`CatalogProductModel`, 45 docs)
- **Indexes (6):** `_id_`, `productId_1` (**UNIQUE**), `sku_1` (**UNIQUE**), `category_1`, `publicationStatus_1`, `isActive_1`.
- **Fields:** `productId`, `sku`, `name`, `category`, `price`, `mrp`, `costPrice`, `publicationStatus` (`DRAFT|PENDING_REVIEW|PUBLISHED|UNPUBLISHED|ARCHIVED`), `isActive`, `availability`, `customizable`, `images[]`, `imageGallery[]` (`{ url, angle, isPrimary, size, mimeType }`), `mainImage`, `variants[]` (`{ sku, size, color, stock, availability, priceAdjustment }`), `description`, `fabricNote`, `fabric`, `occasion`, `embellishment`.
- **Business Rule:** Strictly separated from ERP workshop `inventory_items`. Uses atomic conditional stock decrement on `variants.$.stock` in `POST /api/public/checkout`.

### 3.5 Operational, Financial, Production & Auth Collections
- **`branches` (1 doc):** `branchId` (unique, `'BR-001'`), `name`, `address`, `phone`, `managerName`, `status` (`ACTIVE|INACTIVE|PLANNED`).
- **`users` (1 doc):** `userId` (unique), `username` (unique), `fullName`, `email`, `phone`, `passwordHash` (excluded in safe projections), `role` (11-role enum), `branchIds: string[]`, `customerId`, `isActive`, `tokenVersion` (revocation counter incremented on `/auth/logout`), `lastLoginAt`. Permissions matrix currently defined in TypeScript constant `ROLE_PERMISSIONS` (`server/middleware/auth.ts`).
- **`tailors` (4 docs):** `id` (`TLR-...`, unique), `name`, `phone`, `specialization`, `experienceYears`, `defaultPieceRate`, `availability`, `active`, `branchId`, `notes`. Historical order linkage checked before deletion (soft-deactivates if referenced).
- **`payments` (2 docs):** `paymentId` (unique), `orderId`, `customerId`, `amount`, `paymentType`, `paymentMethod`, `provider`, `transactionReference`, `idempotencyKey` (unique sparse), `paymentDate`, `paymentStatus`, `receivedBy`, `branchId`, `notes`. Special **partial unique index** `(provider, transactionReference)` where `transactionReference > ""`.
- **`orderchecklisttasks` (14 docs):** `taskId`, `orderId`, `department`, `title`, `mandatory`, `orderIndex`, `status`, `completedBy`, `completedAt`, `notes`, `templateId`, `templateVersion`. Unique compound index `(orderId, taskId)`.
- **`operationalalerts` (18 docs):** `alertKey` (unique), `orderId`, `department`, `type`, `title`, `reason`, `isRead`.
- **`checklisttemplates` (0 docs):** `templateId` (unique), `name`, `department`, `garmentCategories[]`, `isActive`, `version`, `tasks[]`.
- **`production_jobs` (0 docs):** `jobId` (unique), `orderId`, `orderItemId`, `customerId`, `customerName`, `garmentType`, `quantity`, `measurementSnapshot`, `conversionInstructions`, `bottomWearDetails`, `assignedDepartment`, `assignedEmployee`, `priority`, `dueDate`, `productionStatus`, `fulfillmentStatus`, `reworkHistory[]`, `transitionHistory[]`.
- **`inventory_items` & `stock_movements` (0 docs each):** Strictly workshop material stock & immutable ledger of `RECEIVED | ISSUED | ADJUSTMENT` movements (`previousQuantity`, `newQuantity`, `recordedBy`, `note`).
- **`saree_conversions` & `kurthi_conversions` (0 docs each):** `orderId` (unique), `customerId`, `customerName`, `billNumber`, `unit`, `worksheet` (`Mixed`), `updatedBy`.
- **`saveddesigns` (0 docs):** `designProjectId` (unique), `customerId`, `title`, `garmentId`, `garmentName`, `garmentCategory`, `silhouette`, `fabricId`, `fabricName`, `customerProvidedFabric`, `colorName`, `colorHex`, `frontNeckId/Name`, `backNeckId/Name`, `sleeveId/Name`, `sleeveLength`, `borderStyle`, `liningOption`, `workIds[]`, `workNames[]`, `designNotes`, `previewConfig`, `quotationSnapshot`, `status`, `approvalHistory[]`, `version`.
- **`tailoringgarments`, `tailoringfabrics`, `tailoringdesigns`, `tailoringworks`, `tailoringsettings` (0 docs each):** Tailoring studio configurator catalog & global pricing rules.
- **`enquiries`, `productreviews`, `notificationlogs` (0 docs each):** Customer enquiries, moderated product reviews (unique `(productId, customerId)`), and WhatsApp/Email delivery audit logs (`idempotencyKey` unique sparse).
- **`site_contents` (code-defined, 0 docs):** Keyed CMS blocks (`HERO`, `ANNOUNCEMENT`, `CATEGORY`, `COLLECTION`, `PROMO_BANNER`, `EDITORIAL`, `FAQ`, `CONTACT`, `SEO_OVERRIDE`) referencing `mediaFileIds[]`.

---

## 4. Relationship & Data Integrity Observations for SQL Migration

1. **Logical Foreign Keys Without DB Enforcement:** MongoDB currently holds string identifiers (`order.customer.customerId` -> `customers.customerId`, `payment.orderId` -> `orders.id`, `media_assets.orderId` -> `orders.id`) without referential constraints. During SQL import, orphan checks must inspect historical IDs (e.g., online guest `WEB-...` customerIds that may not exist in `customers`!) before adding strict `FOREIGN KEY` constraints.
2. **Legacy Data Hygiene Already Observed in Atlas:**
   - 10 of 12 `orders` have `orderSource: null` -> map safely to `'OFFLINE'` during ETL.
   - `orders` documents created before branch enforcement lack `branchId` -> map `NULL`/`""` -> `'BR-001'`.
   - `orders.measurements` can hold empty strings `""` for unmeasured numeric fields due to `Schema.Types.Mixed` -> transform `""` -> `SQL NULL` (`DECIMAL(6,2) NULL`).
   - `orders` relies on `strict: false` for runtime keys such as `measurements.rawMeasurements` and `garmentSpecs[].stitchingDetails` -> explicitly model these in relational tables/columns so zero live data is dropped!

---

# PART II.2 — GCG_STAGE_A_SQL_SCHEMA_DESIGN.md

# GIRIRAJ CITY GARMENTS — STAGE A: RELATIONAL MARIADB & PRISMA SCHEMA DESIGN

**Target Engine:** Hostinger MariaDB (`srv1189.hstgr.io:3306`, Database `u728224207_City_garments`, InnoDB, `utf8mb4_unicode_ci`)  
**Target ORM:** Prisma (`provider = "mysql"` — full MariaDB compatibility with explicit `@db.*` annotations)  
**Target Storage Quota:** `3,072 MB` (verified Hostinger limit — binary media stored on verified persistent filesystem, NOT in SQL)

---

## 1. Architectural Design Principles

1. **Preserve Business Identifiers as Natural / Immutable Keys:**
   - Existing `customerId` (`A001`, `G124`, `C0101`), `oldRNo` (`CG039`), `order.id` (`021226001`, `GG-2026-0101`, `ONL-...`, `TLR-...`), `productId` (`EC-001`), `fileId` (`MED-...`), `branchId` (`BR-001`), `userId` (`USR-ADMIN-01`), `tailor.id` (`TLR-001`), `paymentId` (`PAY-...`), and `jobId` (`B-021226001`) are preserved **verbatim** so zero QR codes, customer cards, printed receipts, or media URLs break.
2. **Strict Separation of Product Management & ERP Inventory:**
   - `products`, `product_variants`, `categories`, `collections` govern public/e-commerce storefront items.
   - `inventory_items` and `stock_movements` govern internal workshop materials (linings, canvas, threads, fabrics). Never merged.
3. **Immutable Order-Level Historical Measurement & Pricing Snapshots:**
   - `customer_measurements` stores the customer's reusable latest master measurements.
   - `measurement_snapshots` + `measurement_custom_fields` are **1:1 owned by each Order** so updating a customer profile never alters past orders, unless an authorized staff member submits an explicit amendment (`order_notes` / audit trail).
4. **Manual Garment Conversions Preserved Exact-As-Entered:**
   - `manual_conversions` stores master cutting conversion sheets (`order_id`, `conversion_type`, `garment_key`, `unit`, `worksheet_json`, `updated_by`) without replacing manual tailoring judgment with automated formulas.
5. **MariaDB-Specific SQL Compatibility Notes:**
   - MariaDB allows multiple `NULL` values in a `UNIQUE` index (ideal for `idempotency_key` when nullable!).
   - MariaDB **does not support PostgreSQL-style partial unique indexes** (`WHERE transaction_reference <> ''`). For `payments(provider, transaction_reference)`, store empty/unprovided `transaction_reference` as `NULL` (never `""`) so MariaDB `UNIQUE(provider, transaction_reference)` allows unlimited cash/manual payments with `NULL` reference while strictly rejecting duplicate non-null gateway references (`RAZORPAY`, `STRIPE`, `CASHFREE`)!

---

## 2. Normalized Entity-Relationship Overview (39 Tables)

| Domain | Tables |
|---|---|
| **Core Organization & Security** | `branches`, `roles`, `permissions`, `role_permissions`, `staff_users`, `user_branch_access`, `activity_logs` |
| **Customer Master** | `customers`, `customer_phones`, `customer_addresses`, `customer_measurements`, `customer_history` |
| **Orders, Snapshots & Conversions** | `orders`, `order_items`, `order_garment_specs`, `order_garment_materials`, `measurement_snapshots`, `measurement_custom_fields`, `order_notes`, `order_status_history`, `bottom_wear_records`, `manual_conversions` |
| **Storefront Catalog & Reviews** | `categories`, `collections`, `products`, `product_variants`, `product_gallery_images`, `product_reviews` |
| **Workshop Inventory (Separate)** | `inventory_items`, `stock_movements` |
| **Payments Ledger** | `payments` |
| **Production & Tailors** | `tailors`, `production_jobs`, `production_milestones`, `checklist_templates`, `checklist_template_tasks`, `order_checklist_tasks`, `operational_alerts` |
| **Tailoring Studio & Design Studio** | `tailoring_garments`, `tailoring_fabrics`, `tailoring_designs`, `tailoring_works`, `tailoring_settings`, `saved_designs`, `design_approval_history` |
| **CMS, Notifications & Media** | `site_contents`, `enquiries`, `notification_logs`, `media_assets`, `order_reference_media`, `product_media` |

---

## 3. Complete Draft Prisma Schema (`schema.prisma` — Reference Design Only, Not Executed)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL") // mysql://user:pass@srv1189.hstgr.io:3306/u728224207_City_garments
}

// ── 1. ORGANIZATION, RBAC & AUDIT ─────────────────────────────────────────────

model Branch {
  branchId    String   @id @map("branch_id") @db.VarChar(32)
  name        String   @db.VarChar(160)
  address     String   @default("") @db.Text
  phone       String   @default("") @db.VarChar(32)
  managerName String   @default("") @map("manager_name") @db.VarChar(120)
  status      BranchStatus @default(ACTIVE)
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  userBranches   UserBranchAccess[]
  orders         Order[]
  inventoryItems InventoryItem[]
  stockMovements StockMovement[]
  payments       Payment[]
  tailors        Tailor[]
  mediaAssets    MediaAsset[]

  @@index([status])
  @@map("branches")
}

enum BranchStatus {
  ACTIVE
  INACTIVE
  PLANNED
}

model Role {
  code        String   @id @db.VarChar(32) // SUPER_ADMIN, OWNER, BRANCH_MANAGER, FRONT_DESK, CUTTING, STITCHING, QC, DISPATCH, ACCOUNTS, INVENTORY, CUSTOMER
  displayName String   @map("display_name") @db.VarChar(80)
  description String   @default("") @db.VarChar(255)
  permissions RolePermission[]
  users       StaffUser[]

  @@map("roles")
}

model Permission {
  code        String @id @db.VarChar(32) // read, create, update, deleteArchive, approve, export, financial, allBranches, inventory, production, admin
  description String @default("") @db.VarChar(255)
  roles       RolePermission[]

  @@map("permissions")
}

model RolePermission {
  roleCode       String @map("role_code") @db.VarChar(32)
  permissionCode String @map("permission_code") @db.VarChar(32)

  role       Role       @relation(fields: [roleCode], references: [code], onDelete: Cascade)
  permission Permission @relation(fields: [permissionCode], references: [code], onDelete: Cascade)

  @@id([roleCode, permissionCode])
  @@map("role_permissions")
}

model StaffUser {
  userId       String    @id @map("user_id") @db.VarChar(48)
  username     String    @unique @db.VarChar(80)
  fullName     String    @map("full_name") @db.VarChar(160)
  email        String    @default("") @db.VarChar(160)
  phone        String    @default("") @db.VarChar(32)
  passwordHash String    @map("password_hash") @db.VarChar(255)
  roleCode     String    @map("role_code") @db.VarChar(32)
  customerId   String?   @map("customer_id") @db.VarChar(48) // Linked when roleCode == CUSTOMER
  isActive     Boolean   @default(true) @map("is_active")
  tokenVersion Int       @default(0) @map("token_version")
  lastLoginAt  DateTime? @map("last_login_at")
  createdAt    DateTime  @default(now()) @map("created_at")
  updatedAt    DateTime  @updatedAt @map("updated_at")

  role         Role               @relation(fields: [roleCode], references: [code])
  customer     Customer?          @relation(fields: [customerId], references: [customerId], onDelete: SetNull)
  branchAccess UserBranchAccess[]
  activityLogs ActivityLog[]

  @@index([phone])
  @@index([roleCode])
  @@index([customerId])
  @@map("staff_users")
}

model UserBranchAccess {
  userId   String @map("user_id") @db.VarChar(48)
  branchId String @map("branch_id") @db.VarChar(32)

  user   StaffUser @relation(fields: [userId], references: [userId], onDelete: Cascade)
  branch Branch    @relation(fields: [branchId], references: [branchId], onDelete: Cascade)

  @@id([userId, branchId])
  @@map("user_branch_access")
}

model ActivityLog {
  id         BigInt   @id @default(autoincrement())
  actorId    String?  @map("actor_id") @db.VarChar(48)
  actorName  String   @map("actor_name") @db.VarChar(120)
  actorRole  String   @default("") @map("actor_role") @db.VarChar(32)
  branchId   String   @default("BR-001") @map("branch_id") @db.VarChar(32)
  entityType String   @map("entity_type") @db.VarChar(48)
  entityId   String   @map("entity_id") @db.VarChar(64)
  action     String   @db.VarChar(48)
  detailsJson Json?   @map("details_json")
  ipAddress  String?  @map("ip_address") @db.VarChar(64)
  createdAt  DateTime @default(now()) @map("created_at")

  actor StaffUser? @relation(fields: [actorId], references: [userId], onDelete: SetNull)

  @@index([entityType, entityId])
  @@index([branchId, createdAt])
  @@map("activity_logs")
}

// ── 2. CUSTOMERS, PHONES, ADDRESSES & MASTER MEASUREMENTS ─────────────────────

model Customer {
  customerId       String           @id @map("customer_id") @db.VarChar(48) // Initial-wise R.NO e.g. A001, G124, C0101
  oldRNo           String           @default("") @map("old_r_no") @db.VarChar(48)
  customerName     String           @map("customer_name") @db.VarChar(180)
  relationshipType RelationshipType @default(None) @map("relationship_type")
  husbandName      String           @default("") @map("husband_name") @db.VarChar(160)
  fatherName       String           @default("") @map("father_name") @db.VarChar(160)
  primaryPhone     String           @map("primary_phone") @db.VarChar(32) // Retained indexed denormalized slot + synced to customer_phones
  measurementUnit  MeasureUnit      @default(in) @map("measurement_unit")
  isArchived       Boolean          @default(false) @map("is_archived")
  createdAt        DateTime         @default(now()) @map("created_at")
  updatedAt        DateTime         @updatedAt @map("updated_at")

  phones             CustomerPhone[]
  addresses          CustomerAddress[]
  masterMeasurements CustomerMeasurement?
  history            CustomerHistory[]
  portalUsers        StaffUser[]
  orders             Order[]
  payments           Payment[]
  savedDesigns       SavedDesign[]
  productReviews     ProductReview[]

  @@index([oldRNo])
  @@index([customerName])
  @@index([primaryPhone])
  @@index([isArchived])
  @@map("customers")
}

enum RelationshipType {
  W_O @map("W/O")
  D_O @map("D/O")
  S_O @map("S/O")
  None
}

enum MeasureUnit {
  in
  cm
}

model CustomerPhone {
  id           BigInt  @id @default(autoincrement())
  customerId   String  @map("customer_id") @db.VarChar(48)
  slotType     PhoneSlot @map("slot_type") // PRIMARY, SECONDARY, ADDITIONAL_1..3
  slotOrder    Int     @default(1) @map("slot_order") @db.TinyInt
  rawPhone     String  @map("raw_phone") @db.VarChar(32)
  normalized10 String  @map("normalized_10") @db.VarChar(16)

  customer Customer @relation(fields: [customerId], references: [customerId], onDelete: Cascade)

  @@unique([customerId, normalized10])
  @@index([normalized10])
  @@map("customer_phones")
}

enum PhoneSlot {
  PRIMARY
  SECONDARY
  ADDITIONAL
}

model CustomerAddress {
  id           BigInt  @id @default(autoincrement())
  customerId   String  @map("customer_id") @db.VarChar(48)
  label        String  @default("DEFAULT") @db.VarChar(32)
  doorNo       String  @default("") @map("door_no") @db.VarChar(64)
  street       String  @default("") @db.VarChar(180)
  areaLocation String  @default("") @map("area_location") @db.VarChar(180)
  city         String  @default("") @db.VarChar(100)
  district     String  @default("") @db.VarChar(100)
  state        String  @default("") @db.VarChar(100)
  pinCode      String  @default("") @map("pin_code") @db.VarChar(16)
  fullAddress  String  @default("") @map("full_address") @db.Text
  isDefault    Boolean @default(true) @map("is_default")

  customer Customer @relation(fields: [customerId], references: [customerId], onDelete: Cascade)

  @@index([customerId, isDefault])
  @@map("customer_addresses")
}

model CustomerMeasurement {
  customerId            String      @id @map("customer_id") @db.VarChar(48)
  unit                  MeasureUnit @default(in)
  longDressJson         Json        @map("long_dress_json") // Latest reusable customer master measurements
  conversionTemplateJson Json?      @map("conversion_template_json")
  updatedAt             DateTime    @updatedAt @map("updated_at")

  customer Customer @relation(fields: [customerId], references: [customerId], onDelete: Cascade)

  @@map("customer_measurements")
}

model CustomerHistory {
  id         BigInt   @id @default(autoincrement())
  customerId String   @map("customer_id") @db.VarChar(48)
  action     String   @db.VarChar(24) // CREATED, UPDATED, ARCHIVED
  note       String   @default("") @db.Text
  createdAt  DateTime @default(now()) @map("created_at")

  customer Customer @relation(fields: [customerId], references: [customerId], onDelete: Cascade)

  @@index([customerId, createdAt])
  @@map("customer_history")
}

// ── 3. ORDERS, ITEMS, MEASUREMENT SNAPSHOTS & MANUAL CONVERSIONS ─────────────

model Order {
  id                  String      @id @db.VarChar(48) // Preserved exact Bill/Order ID: 021226001, GG-2026-0101, ONL-..., TLR-...
  serialNumber        String      @default("") @map("serial_number") @db.VarChar(48)
  branchId            String      @default("BR-001") @map("branch_id") @db.VarChar(32)
  idempotencyKey      String?     @unique @map("idempotency_key") @db.VarChar(120)
  orderSource         OrderSource @default(OFFLINE) @map("order_source")
  status              String      @default("NEW") @db.VarChar(32)
  orderStatus         String      @default("CONFIRMED") @map("order_status") @db.VarChar(32)
  productionStatus    String      @default("AWAITING_CUTTING") @map("production_status") @db.VarChar(32)
  fulfillmentStatus   String      @default("NOT_READY") @map("fulfillment_status") @db.VarChar(32)
  currentStep         Int         @default(1) @map("current_step") @db.TinyInt

  // Customer reference + immutable order-time billing snapshot (for receipts even if customer edits profile)
  customerId          String?     @map("customer_id") @db.VarChar(48)
  oldRNo              String      @default("") @map("old_r_no") @db.VarChar(48)
  billNumber          String      @map("bill_number") @db.VarChar(48)
  orderDateStr        String      @default("") @map("order_date_str") @db.VarChar(20)
  dueDateStr          String      @default("") @map("due_date_str") @db.VarChar(20)
  customerNameSnap    String      @map("customer_name_snap") @db.VarChar(180)
  customerPhoneSnap   String      @map("customer_phone_snap") @db.VarChar(32)
  customerAddressSnap String      @default("") @map("customer_address_snap") @db.Text
  customerEmailSnap   String      @default("") @map("customer_email_snap") @db.VarChar(160)
  customerSnapshotJson Json?      @map("customer_snapshot_json") // Full address breakdown, secondary/additionalPhones, relationship

  // Billing totals & priority
  subtotal            Decimal     @default(0) @db.Decimal(12, 2)
  stitchingCharges    Decimal     @default(0) @map("stitching_charges") @db.Decimal(12, 2)
  materialCharges     Decimal     @default(0) @map("material_charges") @db.Decimal(12, 2)
  designCharges       Decimal     @default(0) @map("design_charges") @db.Decimal(12, 2)
  otherCharges        Decimal     @default(0) @map("other_charges") @db.Decimal(12, 2)
  discount            Decimal     @default(0) @db.Decimal(12, 2)
  grandTotal          Decimal     @default(0) @map("grand_total") @db.Decimal(12, 2)
  advanceAmount       Decimal     @default(0) @map("advance_amount") @db.Decimal(12, 2)
  amountPaid          Decimal     @default(0) @map("amount_paid") @db.Decimal(12, 2)
  balanceAmount       Decimal     @default(0) @map("balance_amount") @db.Decimal(12, 2)
  paymentMethod       String      @default("Cash") @map("payment_method") @db.VarChar(32)
  paymentStatus       PayStatus   @default(UNPAID) @map("payment_status")
  priority            OrderPriority @default(Normal)
  prioritySurcharge   Decimal     @default(0) @map("priority_surcharge") @db.Decimal(10, 2)
  prioritySnapshotJson Json?      @map("priority_snapshot_json")
  deliveryNotes       String      @default("") @map("delivery_notes") @db.Text
  referralId          String      @default("") @map("referral_id") @db.VarChar(48)
  referredBy          String      @default("") @map("referred_by") @db.VarChar(120)
  referralNotes       String      @default("") @map("referral_notes") @db.Text

  // Department & snapshot blobs preserved without data loss
  cuttingIsNoted      Boolean     @default(false) @map("cutting_is_noted")
  cuttingDetailsJson  Json?       @map("cutting_details_json")
  stitchingDetailsJson Json?      @map("stitching_details_json")
  qcDetailsJson       Json?       @map("qc_details_json")
  dispatchDetailsJson Json?       @map("dispatch_details_json")
  capacityOverrideJson Json?      @map("capacity_override_json")
  customizationSnapJson Json?     @map("customization_snap_json")
  garmentQuantitiesJson Json?     @map("garment_quantities_json")

  createdAt           DateTime    @default(now()) @map("created_at")
  updatedAt           DateTime    @updatedAt @map("updated_at")

  branch              Branch      @relation(fields: [branchId], references: [branchId])
  customer            Customer?   @relation(fields: [customerId], references: [customerId], onDelete: SetNull)
  items               OrderItem[]
  garmentSpecs        OrderGarmentSpec[]
  measurementSnapshot MeasurementSnapshot?
  notes               OrderNote[]
  statusHistory       OrderStatusHistory[]
  bottomWearRecords   BottomWearRecord[]
  manualConversions   ManualConversion[]
  payments            Payment[]
  productionJobs      ProductionJob[]
  milestones          ProductionMilestone[]
  checklistTasks      OrderChecklistTask[]
  alerts              OperationalAlert[]
  referenceMediaLinks OrderReferenceMedia[]

  @@index([branchId, status])
  @@index([customerId])
  @@index([billNumber])
  @@index([customerPhoneSnap])
  @@index([orderSource, createdAt])
  @@index([orderDateStr])
  @@index([dueDateStr])
  @@map("orders")
}

enum OrderSource {
  ONLINE
  OFFLINE
}

enum PayStatus {
  PAID
  PARTIAL
  UNPAID
}

enum OrderPriority {
  Normal
  Urgent
  Express
}

model OrderItem {
  id          String  @id @db.VarChar(64)
  orderId     String  @map("order_id") @db.VarChar(48)
  productId   String? @map("product_id") @db.VarChar(48) // Populated for e-commerce / bespoke SKUs
  category    String  @default("") @db.VarChar(80)
  itemName    String  @map("item_name") @db.VarChar(180)
  description String  @default("") @db.Text
  quantity    Int     @default(1)
  rate        Decimal @default(0) @db.Decimal(12, 2)
  amount      Decimal @default(0) @db.Decimal(12, 2)

  order   Order           @relation(fields: [orderId], references: [id], onDelete: Cascade)
  product CatalogProduct? @relation(fields: [productId], references: [productId], onDelete: SetNull)

  @@index([orderId])
  @@map("order_items")
}

model OrderGarmentSpec {
  id                 String  @id @db.VarChar(64) // e.g. spec-101-1
  orderId            String  @map("order_id") @db.VarChar(48)
  garmentNumber      Int     @map("garment_number")
  category           String  @db.VarChar(80)
  title              String  @db.VarChar(180)
  sleeveType         String  @default("") @map("sleeve_type") @db.VarChar(120)
  garmentType        String  @default("") @map("garment_type") @db.VarChar(120)
  slit               String  @default("No") @db.VarChar(32)
  zip                String  @default("No") @db.VarChar(32)
  lining             String  @default("Yes") @db.VarChar(32)
  neckType           String  @default("Standard") @map("neck_type") @db.VarChar(64)
  frontNeckDesign    String  @default("") @map("front_neck_design") @db.VarChar(180)
  backNeckDesign     String  @default("") @map("back_neck_design") @db.VarChar(180)
  frontHookOrBack    String  @default("Front Hook") @map("front_hook_or_back") @db.VarChar(48)
  neckDepthNotes     String  @default("") @map("neck_depth_notes") @db.Text
  fitting            String  @default("M+") @db.VarChar(48)
  bottomStyle        String  @default("Salwar") @map("bottom_style") @db.VarChar(64)
  regionalStyle      String  @default("") @map("regional_style") @db.VarChar(64)
  cuttingStatus      String  @default("Pending") @map("cutting_status") @db.VarChar(32)
  stitchingDetailsJson Json? @map("stitching_details_json")
  customerInstructions String @default("") @map("customer_instructions") @db.Text
  tailorInstructions   String @default("") @map("tailor_instructions") @db.Text
  specialDesignNotes   String @default("") @map("special_design_notes") @db.Text

  order          Order                 @relation(fields: [orderId], references: [id], onDelete: Cascade)
  materials      OrderGarmentMaterial[]
  referenceMedia OrderReferenceMedia[]

  @@index([orderId, garmentNumber])
  @@map("order_garment_specs")
}

model OrderGarmentMaterial {
  id             String @id @db.VarChar(64)
  garmentSpecId  String @map("garment_spec_id") @db.VarChar(64)
  category       String @default("") @db.VarChar(64)
  name           String @default("") @db.VarChar(120)
  quantity       String @default("") @db.VarChar(64)
  source         String @default("") @db.VarChar(48)
  receivedStatus String @default("") @map("received_status") @db.VarChar(32)
  notes          String @default("") @db.Text

  garmentSpec OrderGarmentSpec @relation(fields: [garmentSpecId], references: [id], onDelete: Cascade)

  @@index([garmentSpecId])
  @@map("order_garment_materials")
}

model MeasurementSnapshot {
  orderId        String      @id @map("order_id") @db.VarChar(48)
  sourceId       String      @default("") @map("source_id") @db.VarChar(64)
  name           String      @default("") @db.VarChar(160)
  unit           MeasureUnit @default(in)
  measuredDate   String      @default("") @map("measured_date") @db.VarChar(20)
  shoulder       Decimal?    @db.Decimal(6, 2)
  chest          Decimal?    @db.Decimal(6, 2)
  bust           Decimal?    @db.Decimal(6, 2)
  upperBust      Decimal?    @map("upper_bust") @db.Decimal(6, 2)
  underBust      Decimal?    @map("under_bust") @db.Decimal(6, 2)
  shLowerChest   Decimal?    @map("sh_lower_chest") @db.Decimal(6, 2)
  shUpperHip     Decimal?    @map("sh_upper_hip") @db.Decimal(6, 2)
  waist          Decimal?    @db.Decimal(6, 2)
  hip            Decimal?    @db.Decimal(6, 2)
  armhole        Decimal?    @db.Decimal(6, 2)
  sleeveLength   Decimal?    @map("sleeve_length") @db.Decimal(6, 2)
  sleeveRound    Decimal?    @map("sleeve_round") @db.Decimal(6, 2)
  bicep          Decimal?    @db.Decimal(6, 2)
  elbow          Decimal?    @db.Decimal(6, 2)
  wrist          Decimal?    @db.Decimal(6, 2)
  blouseLength   Decimal?    @map("blouse_length") @db.Decimal(6, 2)
  topLength      Decimal?    @map("top_length") @db.Decimal(6, 2)
  frontLength    Decimal?    @map("front_length") @db.Decimal(6, 2)
  backLength     Decimal?    @map("back_length") @db.Decimal(6, 2)
  frontNeckDepth Decimal?    @map("front_neck_depth") @db.Decimal(6, 2)
  backNeckDepth  Decimal?    @map("back_neck_depth") @db.Decimal(6, 2)
  frontNeckWidth Decimal?    @map("front_neck_width") @db.Decimal(6, 2)
  backNeckWidth  Decimal?    @map("back_neck_width") @db.Decimal(6, 2)
  lowerWaist     Decimal?    @map("lower_waist") @db.Decimal(6, 2)
  lowerHip       Decimal?    @map("lower_hip") @db.Decimal(6, 2)
  thigh          Decimal?    @db.Decimal(6, 2)
  knee           Decimal?    @db.Decimal(6, 2)
  calf           Decimal?    @db.Decimal(6, 2)
  ankle          Decimal?    @db.Decimal(6, 2)
  bottomLength   Decimal?    @map("bottom_length") @db.Decimal(6, 2)
  inseam         Decimal?    @db.Decimal(6, 2)
  outseam        Decimal?    @db.Decimal(6, 2)
  crotch         Decimal?    @db.Decimal(6, 2)
  notes          String      @default("") @db.Text
  rawMeasurementsJson Json?  @map("raw_measurements_json") // Preserves raw strings (e.g. "36+") or unit annotations
  createdAt      DateTime    @default(now()) @map("created_at")
  updatedAt      DateTime    @updatedAt @map("updated_at")

  order        Order                    @relation(fields: [orderId], references: [id], onDelete: Cascade)
  customFields MeasurementCustomField[]

  @@map("measurement_snapshots")
}

model MeasurementCustomField {
  id        BigInt  @id @default(autoincrement())
  orderId   String  @map("order_id") @db.VarChar(48)
  fieldKey  String  @map("field_key") @db.VarChar(48)
  code      String  @default("") @db.VarChar(24)
  label     String  @db.VarChar(120)
  valueStr  String  @default("") @map("value_str") @db.VarChar(48)
  note      String  @default("") @db.VarChar(255)

  snapshot MeasurementSnapshot @relation(fields: [orderId], references: [orderId], onDelete: Cascade)

  @@index([orderId])
  @@map("measurement_custom_fields")
}

model OrderNote {
  id        BigInt   @id @default(autoincrement())
  orderId   String   @map("order_id") @db.VarChar(48)
  noteType  String   @default("AMENDMENT") @map("note_type") @db.VarChar(32) // GENERAL, CUTTING, AMENDMENT, DISPATCH
  author    String   @default("STAFF") @db.VarChar(120)
  content   String   @db.Text
  createdAt DateTime @default(now()) @map("created_at")

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([orderId, createdAt])
  @@map("order_notes")
}

model OrderStatusHistory {
  id         BigInt   @id @default(autoincrement())
  orderId    String   @map("order_id") @db.VarChar(48)
  fromStatus String   @map("from_status") @db.VarChar(40)
  toStatus   String   @map("to_status") @db.VarChar(40)
  stage      String   @db.VarChar(24) // ORDER, PRODUCTION, FULFILLMENT
  changedBy  String   @map("changed_by") @db.VarChar(120)
  role       String   @default("") @db.VarChar(32)
  note       String   @default("") @db.Text
  changedAt  DateTime @default(now()) @map("changed_at")

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([orderId, changedAt])
  @@map("order_status_history")
}

model BottomWearRecord {
  id                       BigInt  @id @default(autoincrement())
  orderId                  String  @map("order_id") @db.VarChar(48)
  bottomType               String  @map("bottom_type") @db.VarChar(64)
  quantity                 Int     @default(1)
  identificationColor      String  @default("") @map("identification_color") @db.VarChar(48)
  measurementsJson         Json?   @map("measurements_json")
  convertedMeasurementsJson Json?  @map("converted_measurements_json")

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([orderId])
  @@map("bottom_wear_records")
}

// Unified manual conversion table replacing embedded orders.conversionRecords + saree_conversions + kurthi_conversions
model ManualConversion {
  id             BigInt      @id @default(autoincrement())
  orderId        String      @map("order_id") @db.VarChar(48)
  conversionType String      @map("conversion_type") @db.VarChar(32) // ORDER_WORKSHEET, SAREE, KURTHI
  garmentKey     String      @default("DEFAULT") @map("garment_key") @db.VarChar(64)
  customerId     String      @default("") @map("customer_id") @db.VarChar(48)
  customerName   String      @default("") @map("customer_name") @db.VarChar(180)
  billNumber     String      @default("") @map("bill_number") @db.VarChar(48)
  unit           MeasureUnit @default(in)
  worksheetJson  Json        @map("worksheet_json")
  updatedBy      String      @default("") @map("updated_by") @db.VarChar(120)
  createdAt      DateTime    @default(now()) @map("created_at")
  updatedAt      DateTime    @updatedAt @map("updated_at")

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@unique([orderId, conversionType, garmentKey])
  @@index([customerId])
  @@map("manual_conversions")
}

// ── 4. STOREFRONT CATALOG (STRICTLY SEPARATED FROM WORKSHOP INVENTORY) ────────

model Category {
  id          String  @id @db.VarChar(48) // slug e.g. gagra-top
  name        String  @unique @db.VarChar(80)
  subtitle    String  @default("") @db.VarChar(160)
  description String  @default("") @db.Text
  bannerMediaId String? @map("banner_media_id") @db.VarChar(48)
  displayOrder Int    @default(0) @map("display_order")
  isActive    Boolean @default(true) @map("is_active")

  products    CatalogProduct[]
  bannerMedia MediaAsset? @relation("CategoryBanner", fields: [bannerMediaId], references: [fileId], onDelete: SetNull)

  @@map("categories")
}

model Collection {
  id           String  @id @db.VarChar(48)
  slug         String  @unique @db.VarChar(64)
  name         String  @db.VarChar(120)
  description  String  @default("") @db.Text
  coverMediaId String? @map("cover_media_id") @db.VarChar(48)
  displayOrder Int     @default(0) @map("display_order")
  isActive     Boolean @default(true) @map("is_active")

  products   CatalogProduct[]
  coverMedia MediaAsset? @relation("CollectionCover", fields: [coverMediaId], references: [fileId], onDelete: SetNull)

  @@map("collections")
}

model CatalogProduct {
  productId         String            @id @map("product_id") @db.VarChar(48)
  sku               String            @unique @db.VarChar(64)
  name              String            @db.VarChar(180)
  categoryName      String            @map("category_name") @db.VarChar(80)
  categoryId        String?           @map("category_id") @db.VarChar(48)
  collectionId      String?           @map("collection_id") @db.VarChar(48)
  price             Decimal           @db.Decimal(12, 2)
  mrp               Decimal?          @db.Decimal(12, 2)
  costPrice         Decimal           @default(0) @map("cost_price") @db.Decimal(12, 2)
  publicationStatus PublicationStatus @default(DRAFT) @map("publication_status")
  isActive          Boolean           @default(true) @map("is_active")
  availability      AvailabilityStatus @default(MADE_TO_ORDER)
  customizable      Boolean           @default(true)
  mainImage         String            @default("") @map("main_image") @db.VarChar(255)
  description       String            @default("") @db.Text
  fabricNote        String            @default("") @map("fabric_note") @db.Text
  fabric            String            @default("") @db.VarChar(80)
  occasion          String            @default("") @db.VarChar(80)
  embellishment     String            @default("") @db.VarChar(80)
  createdAt         DateTime          @default(now()) @map("created_at")
  updatedAt         DateTime          @updatedAt @map("updated_at")

  categoryRef    Category?             @relation(fields: [categoryId], references: [id], onDelete: SetNull)
  collectionRef  Collection?           @relation(fields: [collectionId], references: [id], onDelete: SetNull)
  variants       ProductVariant[]
  gallery        ProductGalleryImage[]
  reviews        ProductReview[]
  orderItems     OrderItem[]
  mediaLinks     ProductMedia[]

  @@index([categoryName])
  @@index([publicationStatus, isActive])
  @@map("products")
}

enum PublicationStatus {
  DRAFT
  PENDING_REVIEW
  PUBLISHED
  UNPUBLISHED
  ARCHIVED
}

enum AvailabilityStatus {
  IN_STOCK
  LOW_STOCK
  OUT_OF_STOCK
  MADE_TO_ORDER
}

model ProductVariant {
  id              BigInt             @id @default(autoincrement())
  productId       String             @map("product_id") @db.VarChar(48)
  sku             String             @db.VarChar(64)
  size            String             @db.VarChar(32)
  color           String             @default("Standard") @db.VarChar(48)
  stock           Int                @default(0)
  availability    AvailabilityStatus @default(IN_STOCK)
  priceAdjustment Decimal            @default(0) @map("price_adjustment") @db.Decimal(10, 2)

  product CatalogProduct @relation(fields: [productId], references: [productId], onDelete: Cascade)

  @@unique([productId, sku])
  @@index([sku])
  @@map("product_variants")
}

model ProductGalleryImage {
  id        BigInt  @id @default(autoincrement())
  productId String  @map("product_id") @db.VarChar(48)
  mediaId   String? @map("media_id") @db.VarChar(48)
  url       String  @db.VarChar(255)
  angle     String  @default("front") @db.VarChar(16) // front, back, side, detail
  isPrimary Boolean @default(false) @map("is_primary")
  sortOrder Int     @default(0) @map("sort_order")

  product CatalogProduct @relation(fields: [productId], references: [productId], onDelete: Cascade)

  @@index([productId, sortOrder])
  @@map("product_gallery_images")
}

model ProductReview {
  reviewId            String   @id @map("review_id") @db.VarChar(48)
  productId           String   @map("product_id") @db.VarChar(48)
  customerId          String   @map("customer_id") @db.VarChar(48)
  customerDisplayName String   @map("customer_display_name") @db.VarChar(160)
  rating              Int      @db.TinyInt
  title               String   @default("") @db.VarChar(180)
  comment             String   @db.Text
  verifiedPurchase    Boolean  @default(false) @map("verified_purchase")
  moderationStatus    String   @default("PENDING") @map("moderation_status") @db.VarChar(24)
  moderatedBy         String   @default("") @map("moderated_by") @db.VarChar(80)
  moderatedAt         DateTime? @map("moderated_at")
  createdAt           DateTime @default(now()) @map("created_at")
  updatedAt           DateTime @updatedAt @map("updated_at")

  product  CatalogProduct @relation(fields: [productId], references: [productId], onDelete: Cascade)
  customer Customer       @relation(fields: [customerId], references: [customerId], onDelete: Cascade)

  @@unique([productId, customerId])
  @@index([moderationStatus])
  @@map("product_reviews")
}

// ── 5. WORKSHOP INVENTORY, PAYMENTS, PRODUCTION & CHECKLISTS ──────────────────

model InventoryItem {
  itemId     String   @id @map("item_id") @db.VarChar(48)
  name       String   @db.VarChar(160)
  category   String   @db.VarChar(80)
  unit       String   @db.VarChar(32)
  quantity   Decimal  @default(0) @db.Decimal(12, 3)
  minStock   Decimal  @default(10) @map("min_stock") @db.Decimal(12, 3)
  branchId   String   @default("BR-001") @map("branch_id") @db.VarChar(32)
  isArchived Boolean  @default(false) @map("is_archived")
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")

  branch    Branch          @relation(fields: [branchId], references: [branchId])
  movements StockMovement[]

  @@index([branchId, category, isArchived])
  @@map("inventory_items")
}

model StockMovement {
  movementId       String   @id @map("movement_id") @db.VarChar(64)
  itemId           String   @map("item_id") @db.VarChar(48)
  itemName         String   @map("item_name") @db.VarChar(160)
  type             String   @db.VarChar(24) // RECEIVED, ISSUED, ADJUSTMENT
  quantity         Decimal  @db.Decimal(12, 3)
  previousQuantity Decimal  @map("previous_quantity") @db.Decimal(12, 3)
  newQuantity      Decimal  @map("new_quantity") @db.Decimal(12, 3)
  branchId         String   @default("BR-001") @map("branch_id") @db.VarChar(32)
  recordedBy       String   @default("SYSTEM") @map("recorded_by") @db.VarChar(120)
  note             String   @default("") @db.Text
  createdAt        DateTime @default(now()) @map("created_at")

  item   InventoryItem @relation(fields: [itemId], references: [itemId], onDelete: Restrict)
  branch Branch        @relation(fields: [branchId], references: [branchId])

  @@index([itemId, createdAt])
  @@index([branchId, createdAt])
  @@map("stock_movements")
}

model Payment {
  paymentId            String    @id @map("payment_id") @db.VarChar(64)
  orderId              String    @map("order_id") @db.VarChar(48)
  customerId           String?   @map("customer_id") @db.VarChar(48)
  amount               Decimal   @db.Decimal(12, 2)
  paymentType          String    @default("PARTIAL") @map("payment_type") @db.VarChar(24)
  paymentMethod        String    @default("CASH") @map("payment_method") @db.VarChar(32)
  provider             String    @default("MANUAL") @db.VarChar(32)
  transactionReference String?   @map("transaction_reference") @db.VarChar(128) // NULL when unprovided -> unique(provider, transactionReference) works natively in MariaDB
  idempotencyKey       String?   @unique @map("idempotency_key") @db.VarChar(120)
  paymentDate          DateTime  @default(now()) @map("payment_date")
  paymentStatus        String    @default("VERIFIED") @map("payment_status") @db.VarChar(24)
  receivedBy           String    @default("STAFF") @map("received_by") @db.VarChar(120)
  branchId             String    @default("BR-001") @map("branch_id") @db.VarChar(32)
  notes                String    @default("") @db.Text
  createdAt            DateTime  @default(now()) @map("created_at")
  updatedAt            DateTime  @updatedAt @map("updated_at")

  order    Order     @relation(fields: [orderId], references: [id], onDelete: Restrict)
  customer Customer? @relation(fields: [customerId], references: [customerId], onDelete: SetNull)
  branch   Branch    @relation(fields: [branchId], references: [branchId])

  @@unique([provider, transactionReference])
  @@index([orderId])
  @@index([branchId, paymentDate])
  @@map("payments")
}

model Tailor {
  id               String   @id @db.VarChar(48) // TLR-001
  name             String   @db.VarChar(160)
  phone            String   @db.VarChar(32)
  specialization   String   @db.VarChar(160)
  experienceYears  Int      @default(5) @map("experience_years")
  defaultPieceRate Decimal  @default(250) @map("default_piece_rate") @db.Decimal(10, 2)
  availability     String   @default("Available") @db.VarChar(24)
  active           Boolean  @default(true)
  branchId         String   @default("BR-001") @map("branch_id") @db.VarChar(32)
  notes            String   @default("") @db.Text
  createdAt        DateTime @default(now()) @map("created_at")
  updatedAt        DateTime @updatedAt @map("updated_at")

  branch Branch @relation(fields: [branchId], references: [branchId])

  @@index([branchId, active])
  @@map("tailors")
}

model ProductionJob {
  jobId                  String   @id @map("job_id") @db.VarChar(64)
  orderId                String   @map("order_id") @db.VarChar(48)
  orderItemId            String   @map("order_item_id") @db.VarChar(64)
  customerId             String   @map("customer_id") @db.VarChar(48)
  customerName           String   @map("customer_name") @db.VarChar(180)
  garmentType            String   @map("garment_type") @db.VarChar(120)
  quantity               Int      @default(1)
  measurementSnapJson    Json     @map("measurement_snap_json")
  conversionInstJson     Json     @map("conversion_inst_json")
  bottomWearJson         Json?    @map("bottom_wear_json")
  assignedDepartment     String   @default("CUTTING") @map("assigned_department") @db.VarChar(24)
  assignedEmployee       String   @default("") @map("assigned_employee") @db.VarChar(120)
  priority               OrderPriority @default(Normal)
  dueDate                String   @default("") @map("due_date") @db.VarChar(20)
  productionStatus       String   @default("AWAITING_CUTTING") @map("production_status") @db.VarChar(32)
  fulfillmentStatus      String   @default("NOT_READY") @map("fulfillment_status") @db.VarChar(32)
  reworkHistoryJson      Json?    @map("rework_history_json")
  transitionHistoryJson  Json?    @map("transition_history_json")
  createdAt              DateTime @default(now()) @map("created_at")
  updatedAt              DateTime @updatedAt @map("updated_at")

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([orderId])
  @@index([assignedDepartment, productionStatus])
  @@map("production_jobs")
}

model ProductionMilestone {
  orderId     String    @map("order_id") @db.VarChar(48)
  milestoneId String    @map("milestone_id") @db.VarChar(48) // MS-MATERIAL-RECEIVED .. MS-DESPATCHED
  label       String    @db.VarChar(80)
  status      String    @default("PENDING") @db.VarChar(16)
  completedBy String    @default("") @map("completed_by") @db.VarChar(120)
  completedAt DateTime? @map("completed_at")
  notes       String    @default("") @db.Text

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@id([orderId, milestoneId])
  @@map("production_milestones")
}

model ChecklistTemplate {
  templateId            String   @id @map("template_id") @db.VarChar(48)
  name                  String   @db.VarChar(160)
  department            String   @db.VarChar(24)
  garmentCategoriesJson Json     @map("garment_categories_json")
  isActive              Boolean  @default(true) @map("is_active")
  version               Int      @default(1)
  createdAt             DateTime @default(now()) @map("created_at")
  updatedAt             DateTime @updatedAt @map("updated_at")

  tasks ChecklistTemplateTask[]

  @@index([department, isActive])
  @@map("checklist_templates")
}

model ChecklistTemplateTask {
  id         BigInt  @id @default(autoincrement())
  templateId String  @map("template_id") @db.VarChar(48)
  taskId     String  @map("task_id") @db.VarChar(48)
  title      String  @db.VarChar(180)
  mandatory  Boolean @default(true)
  orderIndex Int     @default(0) @map("order_index")

  template ChecklistTemplate @relation(fields: [templateId], references: [templateId], onDelete: Cascade)

  @@unique([templateId, taskId])
  @@map("checklist_template_tasks")
}

model OrderChecklistTask {
  orderId         String    @map("order_id") @db.VarChar(48)
  taskId          String    @map("task_id") @db.VarChar(48)
  department      String    @db.VarChar(24)
  title           String    @db.VarChar(180)
  mandatory       Boolean   @default(true)
  orderIndex      Int       @default(0) @map("order_index")
  status          String    @default("PENDING") @db.VarChar(16)
  completedBy     String    @default("") @map("completed_by") @db.VarChar(120)
  completedAt     DateTime? @map("completed_at")
  notes           String    @default("") @db.Text
  templateId      String    @default("") @map("template_id") @db.VarChar(48)
  templateVersion Int       @default(1) @map("template_version")
  createdAt       DateTime  @default(now()) @map("created_at")
  updatedAt       DateTime  @updatedAt @map("updated_at")

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@id([orderId, taskId])
  @@index([department, status])
  @@map("order_checklist_tasks")
}

model OperationalAlert {
  alertKey   String   @id @map("alert_key") @db.VarChar(80)
  orderId    String   @map("order_id") @db.VarChar(48)
  department String   @default("OPERATIONS") @db.VarChar(32)
  type       String   @default("OVERDUE_ORDER") @db.VarChar(32)
  title      String   @db.VarChar(180)
  reason     String   @default("") @db.Text
  isRead     Boolean  @default(false) @map("is_read")
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([isRead, orderId])
  @@map("operational_alerts")
}

// ── 6. TAILORING STUDIO CATALOGUE, SAVED DESIGNS, CMS & MEDIA LIBRARY ─────────

model TailoringGarment {
  garmentId      String   @id @map("garment_id") @db.VarChar(48)
  name           String   @db.VarChar(120)
  category       String   @db.VarChar(80)
  description    String   @default("") @db.Text
  imageUrl       String   @default("") @map("image_url") @db.VarChar(255)
  basePrice      Decimal  @default(0) @map("base_price") @db.Decimal(10, 2)
  turnaroundDays Int      @default(7) @map("turnaround_days")
  isActive       Boolean  @default(true) @map("is_active")
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")

  @@map("tailoring_garments")
}

model TailoringFabric {
  fabricId          String   @id @map("fabric_id") @db.VarChar(48)
  name              String   @db.VarChar(120)
  code              String   @default("") @db.VarChar(48)
  category          String   @default("Silk") @db.VarChar(64)
  imageUrl          String   @default("") @map("image_url") @db.VarChar(255)
  description       String   @default("") @db.Text
  colorsJson        Json?    @map("colors_json")
  pricePerMetre     Decimal  @default(0) @map("price_per_metre") @db.Decimal(10, 2)
  defaultMetres     Decimal  @default(2) @map("default_metres") @db.Decimal(6, 2)
  compatibleGarmentsJson Json? @map("compatible_garments_json")
  isActive          Boolean  @default(true) @map("is_active")
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")

  @@map("tailoring_fabrics")
}

model TailoringDesign {
  designId          String   @id @map("design_id") @db.VarChar(48)
  name              String   @db.VarChar(120)
  code              String   @default("") @db.VarChar(48)
  designCategory    String   @map("design_category") @db.VarChar(32)
  imageUrl          String   @default("") @map("image_url") @db.VarChar(255)
  description       String   @default("") @db.Text
  additionalPrice   Decimal  @default(0) @map("additional_price") @db.Decimal(10, 2)
  compatibleGarmentsJson Json? @map("compatible_garments_json")
  displayOrder      Int      @default(0) @map("display_order")
  isActive          Boolean  @default(true) @map("is_active")
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")

  @@map("tailoring_designs")
}

model TailoringWork {
  workId            String   @id @map("work_id") @db.VarChar(48)
  name              String   @db.VarChar(120)
  description       String   @default("") @db.Text
  imageUrl          String   @default("") @map("image_url") @db.VarChar(255)
  pricingMethod     String   @default("FIXED") @map("pricing_method") @db.VarChar(24)
  price             Decimal  @default(0) @db.Decimal(10, 2)
  compatibleGarmentsJson Json? @map("compatible_garments_json")
  isActive          Boolean  @default(true) @map("is_active")
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")

  @@map("tailoring_works")
}

model TailoringSettings {
  key               String  @id @default("GLOBAL") @db.VarChar(32)
  advancePercentage Int     @default(50) @map("advance_percentage")
  deliveryCharge    Decimal @default(0) @map("delivery_charge") @db.Decimal(10, 2)

  @@map("tailoring_settings")
}

model SavedDesign {
  designProjectId       String   @id @map("design_project_id") @db.VarChar(64)
  customerId            String   @map("customer_id") @db.VarChar(48)
  title                 String   @db.VarChar(180)
  garmentId             String   @map("garment_id") @db.VarChar(48)
  garmentName           String   @map("garment_name") @db.VarChar(120)
  garmentCategory       String   @map("garment_category") @db.VarChar(80)
  silhouetteView        String   @default("front") @map("silhouette_view") @db.VarChar(16)
  silhouetteStyle       String   @default("Classic") @map("silhouette_style") @db.VarChar(64)
  fabricId              String   @default("") @map("fabric_id") @db.VarChar(48)
  fabricName            String   @default("") @map("fabric_name") @db.VarChar(120)
  customerProvidedFabric Boolean @default(false) @map("customer_provided_fabric")
  colorName             String   @default("Burgundy") @map("color_name") @db.VarChar(64)
  colorHex              String   @default("#571B2A") @map("color_hex") @db.VarChar(16)
  frontNeckId           String   @default("") @map("front_neck_id") @db.VarChar(48)
  frontNeckName         String   @default("") @map("front_neck_name") @db.VarChar(120)
  backNeckId            String   @default("") @map("back_neck_id") @db.VarChar(48)
  backNeckName          String   @default("") @map("back_neck_name") @db.VarChar(120)
  sleeveId              String   @default("") @map("sleeve_id") @db.VarChar(48)
  sleeveName            String   @default("") @map("sleeve_name") @db.VarChar(120)
  sleeveLength          String   @default("Elbow") @map("sleeve_length") @db.VarChar(48)
  borderStyle           String   @default("None") @map("border_style") @db.VarChar(64)
  liningOption          String   @default("Cotton Lining") @map("lining_option") @db.VarChar(64)
  workIdsJson           Json?    @map("work_ids_json")
  workNamesJson         Json?    @map("work_names_json")
  designNotes           String   @default("") @map("design_notes") @db.Text
  previewConfigJson     Json?    @map("preview_config_json")
  quotationSnapJson     Json?    @map("quotation_snap_json")
  status                String   @default("DRAFT") @db.VarChar(32)
  version               Int      @default(1)
  createdAt             DateTime @default(now()) @map("created_at")
  updatedAt             DateTime @updatedAt @map("updated_at")

  customer        Customer              @relation(fields: [customerId], references: [customerId], onDelete: Restrict)
  approvalHistory DesignApprovalEntry[]

  @@index([customerId, status])
  @@map("saved_designs")
}

model DesignApprovalEntry {
  id              BigInt   @id @default(autoincrement())
  designProjectId String   @map("design_project_id") @db.VarChar(64)
  action          String   @db.VarChar(48)
  actor           String   @db.VarChar(120)
  note            String   @default("") @db.Text
  timestampIso    String   @map("timestamp_iso") @db.VarChar(40)

  design SavedDesign @relation(fields: [designProjectId], references: [designProjectId], onDelete: Cascade)

  @@index([designProjectId])
  @@map("design_approval_history")
}

model SiteContent {
  key            String   @id @db.VarChar(80)
  section        String   @db.VarChar(32) // HERO, ANNOUNCEMENT, CATEGORY, COLLECTION, PROMO_BANNER, EDITORIAL, FAQ, CONTACT, SEO_OVERRIDE
  title          String   @db.VarChar(200)
  subtitle       String   @default("") @db.Text
  body           String   @default("") @db.Text
  mediaFileIdsJson Json?  @map("media_file_ids_json")
  seoTitle       String   @default("") @map("seo_title") @db.VarChar(180)
  seoDescription String   @default("") @map("seo_description") @db.VarChar(320)
  dataJson       Json?    @map("data_json")
  isPublished    Boolean  @default(true) @map("is_published")
  updatedBy      String   @default("SYSTEM") @map("updated_by") @db.VarChar(80)
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")

  @@index([section, isPublished])
  @@map("site_contents")
}

model Enquiry {
  enquiryId         String   @id @map("enquiry_id") @db.VarChar(64)
  type              String   @default("CONTACT") @db.VarChar(24)
  name              String   @db.VarChar(160)
  organization      String   @default("") @db.VarChar(160)
  phone             String   @db.VarChar(32)
  email             String   @default("") @db.VarChar(160)
  estimatedQuantity String   @default("") @map("estimated_quantity") @db.VarChar(48)
  message           String   @default("") @db.Text
  status            String   @default("NEW") @db.VarChar(24)
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")

  @@index([type, status])
  @@map("enquiries")
}

model NotificationLog {
  notificationId    String   @id @map("notification_id") @db.VarChar(64)
  channel           String   @db.VarChar(16) // WHATSAPP, EMAIL
  eventType         String   @map("event_type") @db.VarChar(48)
  orderId           String   @default("") @map("order_id") @db.VarChar(48)
  customerId        String   @default("") @map("customer_id") @db.VarChar(48)
  recipient         String   @db.VarChar(64)
  templateName      String   @default("") @map("template_name") @db.VarChar(80)
  messageBody       String   @map("message_body") @db.Text
  idempotencyKey    String?  @unique @map("idempotency_key") @db.VarChar(120)
  status            String   @default("QUEUED") @db.VarChar(24)
  providerMessageId String   @default("") @map("provider_message_id") @db.VarChar(128)
  attempts          Int      @default(1)
  lastError         String   @default("") @map("last_error") @db.Text
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")

  @@index([orderId])
  @@index([status, createdAt])
  @@map("notification_logs")
}

// ── 7. CENTRAL MEDIA METADATA (RELATIONAL KEYS -> VERIFIED PERSISTENT FS) ─────

model MediaAsset {
  fileId           String          @id @map("file_id") @db.VarChar(64)
  fileKey          String          @unique @map("file_key") @db.VarChar(255) // Strictly relative path e.g. products/2026/12/MED-....webp
  originalFilename String          @map("original_filename") @db.VarChar(160)
  mimeType         String          @map("mime_type") @db.VarChar(32)
  fileSize         Int             @map("file_size")
  checksum         String          @db.Char(64) // SHA-256 hex digest
  width            Int?
  height           Int?
  category         MediaCategory   @default(ORDER_REFERENCE)
  title            String          @default("") @db.VarChar(200)
  altText          String          @default("") @map("alt_text") @db.VarChar(300)
  notes            String          @default("") @db.Text
  tagsJson         Json?           @map("tags_json")
  visibility       MediaVisibility @default(PRIVATE)
  version          Int             @default(1)
  branchId         String          @default("BR-001") @map("branch_id") @db.VarChar(32)
  uploadedBy       String          @default("SYSTEM") @map("uploaded_by") @db.VarChar(120)
  legacyOrderId    String          @default("") @map("legacy_order_id") @db.VarChar(48)
  legacyCustomerId String          @default("") @map("legacy_customer_id") @db.VarChar(48)
  legacyProductId  String          @default("") @map("legacy_product_id") @db.VarChar(48)
  isDeleted        Boolean         @default(false) @map("is_deleted")
  uploadedAt       DateTime        @default(now()) @map("uploaded_at")
  updatedAt        DateTime        @updatedAt @map("updated_at")

  branch              Branch                @relation(fields: [branchId], references: [branchId])
  orderLinks          OrderReferenceMedia[]
  productLinks        ProductMedia[]
  categoryBanners     Category[]            @relation("CategoryBanner")
  collectionCovers    Collection[]          @relation("CollectionCover")

  @@index([checksum])
  @@index([category, visibility, isDeleted])
  @@index([legacyOrderId])
  @@map("media_assets")
}

enum MediaCategory {
  ORDER_REFERENCE
  CATALOG_PRODUCT
  DESIGN_STUDIO
  ATTACHMENT
  HERO_BANNER
  CATEGORY_BANNER
  COLLECTION_COVER
  PROMO_BANNER
  EDITORIAL
  BRAND_ASSET
  INVENTORY_REFERENCE
}

enum MediaVisibility {
  PUBLIC
  PRIVATE
}

model OrderReferenceMedia {
  id            BigInt   @id @default(autoincrement())
  orderId       String   @map("order_id") @db.VarChar(48)
  garmentSpecId String?  @map("garment_spec_id") @db.VarChar(64)
  mediaId       String   @map("media_id") @db.VarChar(64)
  garmentType   String   @default("") @map("garment_type") @db.VarChar(80)
  title         String   @default("") @db.VarChar(200)
  notes         String   @default("") @db.Text
  createdAt     DateTime @default(now()) @map("created_at")

  order       Order             @relation(fields: [orderId], references: [id], onDelete: Cascade)
  garmentSpec OrderGarmentSpec? @relation(fields: [garmentSpecId], references: [id], onDelete: SetNull)
  media       MediaAsset        @relation(fields: [mediaId], references: [fileId], onDelete: Restrict) // Protects historical order images from deletion!

  @@unique([orderId, garmentSpecId, mediaId])
  @@index([mediaId])
  @@map("order_reference_media")
}

model ProductMedia {
  id        BigInt  @id @default(autoincrement())
  productId String  @map("product_id") @db.VarChar(48)
  mediaId   String  @map("media_id") @db.VarChar(64)
  angle     String  @default("front") @db.VarChar(16)
  isPrimary Boolean @default(false) @map("is_primary")
  sortOrder Int     @default(0) @map("sort_order")

  product CatalogProduct @relation(fields: [productId], references: [productId], onDelete: Cascade)
  media   MediaAsset     @relation(fields: [mediaId], references: [fileId], onDelete: Restrict)

  @@unique([productId, mediaId])
  @@index([mediaId])
  @@map("product_media")
}
```

---

## 4. Full-Text Search Indexes (Raw SQL Migration Addition)

Prisma supports `@@fulltext` in MySQL/MariaDB (`previewFeatures = ["fullTextIndex"]`) or post-migrate raw DDL for MariaDB InnoDB:
- `ALTER TABLE customers ADD FULLTEXT INDEX ft_customers_search (customer_id, old_r_no, customer_name, primary_phone);`
- `ALTER TABLE orders ADD FULLTEXT INDEX ft_orders_search (id, bill_number, customer_name_snap, customer_phone_snap);`
- `ALTER TABLE media_assets ADD FULLTEXT INDEX ft_media_search (title, alt_text, original_filename, file_id);`

---

# PART II.3 — GCG_STAGE_A_DATA_MAPPING.md

# GIRIRAJ CITY GARMENTS — STAGE A: MONGODB TO MARIADB DATA MAPPING

**Source:** MongoDB Atlas `giriraj_garments` (27 live collections + `site_contents`)  
**Target:** Hostinger MariaDB `u728224207_City_garments` (39 normalized InnoDB tables)

---

## 1. Identifier Preservation & Normalization Rules

| Domain Entity | MongoDB Field | Target PK Column | Transformation / Preservation Rule |
|---|---|---|---|
| Branch | `branches.branchId` | `branches.branch_id` | Preserve verbatim (e.g., `BR-001`). |
| Staff / Portal User | `users.userId` | `staff_users.user_id` | Preserve verbatim (e.g., `USR-ADMIN-01`). Drop Mongo `_id`. |
| Customer / Initial-Wise R.NO | `customers.customerId` | `customers.customer_id` | Preserve verbatim (`A001`..`Z999`, `G124`, `C0101`, `CUST-101`). Never regenerate. |
| Legacy Register Number | `customers.oldRNo` / `orders.customer.oldRNo` | `customers.old_r_no` / `orders.old_r_no` | Preserve verbatim (`CG039`, `""` when absent). |
| Order / Bill ID | `orders.id` & `orders.customer.billNumber` | `orders.id` & `orders.bill_number` | Preserve verbatim (`021226001`, `GG-2026-0101`, `ONL-...`, `TLR-...`). Reject `/^[A-Z]\d{3,4}$/` customer placeholders during sanity check. |
| Order Garment Spec ID | `orders.garmentSpecs[].id` | `order_garment_specs.id` | Preserve verbatim (`spec-101-1`). If duplicate across orders in legacy test data, namespace `${orderId}::${spec.id}`. |
| Order Billing Item ID | `orders.billing.items[].id` | `order_items.id` | Preserve verbatim (fallback `${orderId}-item-${idx}` if missing/colliding). |
| Catalog Product & SKU | `catalogproducts.productId`, `sku` | `products.product_id`, `sku` | Preserve verbatim (`EC-001`, SKU uppercase). |
| Media Asset | `media_assets.fileId` | `media_assets.file_id` | Preserve verbatim (`MED-...`); keep URL `/api/media/${fileId}` 100% compatible! |
| Payment | `payments.paymentId` | `payments.payment_id` | Preserve verbatim (`PAY-...`). Convert `transactionReference: ""` -> `NULL`. |
| Tailor | `tailors.id` | `tailors.id` | Preserve verbatim (`TLR-001`). |
| Production Job | `production_jobs.jobId` | `production_jobs.job_id` | Preserve verbatim (`B-021226001`). |

---

## 2. Collection-by-Collection Field Mapping

### 2.1 `customers` -> `customers`, `customer_phones`, `customer_addresses`, `customer_measurements`, `customer_history`

| Source Field | Target Table | Target Column | SQL Type | Null | Default | Key | Transformation / Validation |
|---|---|---|---|---|---|---|---|
| `customerId` | `customers` | `customer_id` | `VARCHAR(48)` | NO | — | **PK** | Trim uppercase; reject empty |
| `oldRNo` | `customers` | `old_r_no` | `VARCHAR(48)` | NO | `''` | IDX | Coerce `null/undefined` -> `''` |
| `customerName` | `customers` | `customer_name` | `VARCHAR(180)` | NO | — | IDX | Trim; required |
| `relationshipType` | `customers` | `relationship_type` | `ENUM('W/O','D/O','S/O','None')` | NO | `'None'` | — | Invalid values map to `'None'` |
| `husbandName`, `fatherName` | `customers` | `husband_name`, `father_name` | `VARCHAR(160)` | NO | `''` | — | Trim |
| `primaryPhone` | `customers` + `customer_phones` | `primary_phone`, `raw_phone`, `normalized_10` | `VARCHAR(32)` / `VARCHAR(16)` | NO | — | IDX | Insert slot `PRIMARY` (order `1`); normalize last 10 digits if >=10 |
| `secondaryPhone` | `customer_phones` | `raw_phone`, `normalized_10` | `VARCHAR(32)` / `VARCHAR(16)` | YES | — | UQ(cust,norm) | Insert slot `SECONDARY` (order `2`) when non-empty & distinct |
| `additionalPhones[]` | `customer_phones` | `raw_phone`, `normalized_10` | `VARCHAR(32)` / `VARCHAR(16)` | YES | — | UQ(cust,norm) | Deduplicate per customer (max 5 slots total per customer) |
| `doorNo, street, areaLocation, city, state, pinCode, fullAddress` | `customer_addresses` | matching columns | `VARCHAR` / `TEXT` | NO | `''` | FK `customer_id` | Insert 1 `is_default=true` row if any address field is non-empty |
| `longDressMeasurements`, `conversionWorksheet`, `measurementUnit` | `customer_measurements` | `long_dress_json`, `conversion_template_json`, `unit` | `JSON`, `ENUM('in','cm')` | YES / NO | `'in'` | **PK/FK** `customer_id` | Preserve JSON key-value map verbatim; `measurementUnit` default `'in'` |
| `isArchived` | `customers` | `is_archived` | `BOOLEAN` | NO | `false` | IDX | Coerce boolean |
| `history[]` | `customer_history` | `action`, `note`, `created_at` | `VARCHAR(24)`, `TEXT`, `DATETIME(3)` | NO | — | FK `customer_id` | 1 row per entry |

### 2.2 `orders` -> `orders`, `order_items`, `order_garment_specs`, `order_garment_materials`, `measurement_snapshots`, `measurement_custom_fields`, `bottom_wear_records`, `manual_conversions`, `order_status_history`, `production_milestones`, `order_reference_media`

| Source Field | Target Table | Target Column | SQL Type | Null | Default | Key | Transformation / Validation |
|---|---|---|---|---|---|---|---|
| `id` | `orders` | `id` | `VARCHAR(48)` | NO | — | **PK** | Trim; skip/quarantine placeholder `A001` IDs |
| `serialNumber` | `orders` | `serial_number` | `VARCHAR(48)` | NO | `''` | — | Coerce `null` -> `''` |
| `branchId` | `orders` | `branch_id` | `VARCHAR(32)` | NO | `'BR-001'` | FK `branches` | Missing/`null`/`''` -> `'BR-001'` (preserves legacy access) |
| `idempotencyKey` | `orders` | `idempotency_key` | `VARCHAR(120)` | YES | `NULL` | UQ | `""` -> `NULL` (allows unlimited orders without key) |
| `orderSource` | `orders` | `order_source` | `ENUM('ONLINE','OFFLINE')` | NO | `'OFFLINE'` | IDX | `null` (10 legacy docs) -> `'OFFLINE'` |
| `status`, `orderStatus`, `productionStatus`, `fulfillmentStatus`, `currentStep` | `orders` | matching columns | `VARCHAR(32)`, `TINYINT` | NO | `'NEW'` etc. | IDX | Coerce legacy/invalid via `mapLegacyOrderStatus` |
| `customer.customerId` | `orders` | `customer_id` | `VARCHAR(48)` | YES | `NULL` | FK `customers` (SET NULL) | If orphan (`WEB-...` guest missing from `customers`), auto-create placeholder/customer row before FK OR store in `customer_snapshot_json` with `customer_id=NULL` |
| `customer.{billNumber,oldRNo,date,customerName,primaryPhone,fullAddress,email,...}` | `orders` | `bill_number`, `old_r_no`, `order_date_str`, `*_snap`, `customer_snapshot_json` | `VARCHAR`/`TEXT`/`JSON` | NO | `''` | IDX | Immutable order-time billing snapshot preserved even if master customer changes |
| `garmentQuantities[]` | `orders` | `garment_quantities_json` | `JSON` | YES | `NULL` | — | Validated JSON array |
| `billing.{subtotal,additionalCharges.*,grandTotal,advanceAmount,amountPaid,balanceAmount,paymentMethod,paymentStatus,orderDate,dueDate,priority,prioritySurcharge,prioritySnapshot,deliveryNotes,referral*}` | `orders` | matching decimal/varchar/json columns | `DECIMAL(12,2)` / `ENUM` / `JSON` | NO | `0` | — | Coerce `NaN`/`undefined` -> `0`; normalize enum `'UNPAID'|'PARTIAL'|'PAID'` |
| `billing.items[]` | `order_items` | `id`, `order_id`, `product_id`, `category`, `item_name`, `description`, `quantity`, `rate`, `amount` | `VARCHAR`/`DECIMAL(12,2)` | NO | `0` | PK + FK `order_id` | Link `product_id` if present & valid in `products` |
| `cuttingDetails`, `stitchingDetails`, `qcDetails`, `dispatchDetails`, `capacityOverride`, `customizationSnapshot` | `orders` | `cutting_is_noted`, `*_json` | `BOOLEAN` + `JSON` | YES | `NULL` | — | Extract `cuttingDetails.isNoted` boolean for fast queue filtering + preserve full JSON |
| `measurements` (all 33 scalar dimensions + `rawMeasurements` + `notes`) | `measurement_snapshots` | `order_id` + 33 `DECIMAL(6,2)` cols + `raw_measurements_json` | `DECIMAL(6,2)` / `JSON` | YES | `NULL` | **PK/FK** `orders.id` | **`""` or non-numeric strings -> `NULL` in DECIMAL col AND exact original preserved in `raw_measurements_json`!** |
| `measurements.customFields[]` | `measurement_custom_fields` | `order_id`, `field_key`, `code`, `label`, `value_str`, `note` | `VARCHAR` | NO | `''` | FK `order_id` | Store `String(value)` in `value_str` so values like `"36 in"` or `16.5` convert losslessly |
| `garmentSpecs[]` | `order_garment_specs` | `id`, `order_id`, `garment_number`, `category`, `title`, specs + `cutting_status` + `stitching_details_json` | `VARCHAR`/`TEXT`/`JSON` | NO | `'Standard'` etc. | PK + FK `order_id` | Extract `stitchingDetails` sub-object into `stitching_details_json` |
| `garmentSpecs[].materials[]` | `order_garment_materials` | matching columns | `VARCHAR` | NO | `''` | PK + FK `garment_spec_id` | Preserves garment material checklist |
| `bottomWearRecords[]` | `bottom_wear_records` | `order_id`, `bottom_type`, `quantity`, `identification_color`, `measurements_json`, `converted_measurements_json` | `VARCHAR`/`INT`/`JSON` | NO | `1` | FK `order_id` | 1 row per entry |
| `conversionRecords` (embedded map) | `manual_conversions` | `conversion_type='ORDER_WORKSHEET'`, `garment_key`, `worksheet_json` | `VARCHAR`/`JSON` | NO | — | UQ(order,type,key) | Store 1 row per non-empty garment key without altering values |
| `saree_conversions` / `kurthi_conversions` | `manual_conversions` | `conversion_type='SAREE'|'KURTHI'`, `garment_key='DEFAULT'`, `unit`, `worksheet_json`, `updated_by` | `VARCHAR`/`JSON` | NO | — | UQ(order,type,key) | Unified without merging Saree vs Kurthi `conversion_type` |
| `workflowHistory[]` | `order_status_history` | `from_status`, `to_status`, `stage`, `changed_by`, `role`, `note`, `changed_at` | `VARCHAR`/`DATETIME(3)` | NO | — | FK `order_id` | Parse ISO `timestamp` string -> `DATETIME(3)` |
| `productionMilestones` (map of 7 keys) | `production_milestones` | `order_id`, `milestone_id`, `label`, `status`, `completed_by`, `completed_at`, `notes` | `VARCHAR`/`DATETIME(3)` | YES | `'PENDING'` | **PK**(order,ms) | Expand object entries to rows |
| `referenceImages[]` & `garmentSpecs[].referenceImages[]` | `order_reference_media` | `order_id`, `garment_spec_id`, `media_id`, `garment_type`, `title`, `notes` | `VARCHAR`/`TEXT` | YES | `''` | FK `order_id`, FK `media_assets.file_id` | Resolve `mediaId \|\| id` against `media_assets` |

### 2.3 Remaining 18 Operational, Media, Catalog, Inventory & Auth Collections

| MongoDB Collection | Target MariaDB Table(s) | Key Transformation & Validation Rules |
|---|---|---|
| `branches` (1) | `branches` | Direct 1:1 map (`branchId -> branch_id`, enum `status`). |
| `users` (1) | `staff_users` + `user_branch_access` | `role -> role_code` (FK `roles.code`); expand `branchIds[]` into `user_branch_access` rows; preserve `bcrypt` `passwordHash` and `tokenVersion` verbatim; empty `customerId: ""` -> `NULL` when `role !== 'CUSTOMER'`. |
| `tailors` (4) | `tailors` | Direct 1:1 map; default unset `branchId` -> `'BR-001'`; `defaultPieceRate -> DECIMAL(10,2)`. |
| `payments` (2) | `payments` | Preserve `paymentId`, `amount -> DECIMAL(12,2)`; **`""` in `transactionReference` or `idempotencyKey` MUST become `NULL`** so MariaDB unique constraints behave identically to MongoDB partial/sparse indexes. Order FK uses `ON DELETE RESTRICT` to protect audit ledger. |
| `catalogproducts` (45) | `products`, `product_variants`, `product_gallery_images`, `product_media` + `categories` | Map `category` string to `category_name` + normalized slug `categories.id`; expand `variants[]` to `product_variants`; expand `imageGallery[]` & `images[]` into `product_gallery_images` and link `/api/media/:fileId` URLs into `product_media` (`ON DELETE RESTRICT`). |
| `productreviews` (0) | `product_reviews` | Direct 1:1 map + compound `UNIQUE(product_id, customer_id)` + `CHECK (rating BETWEEN 1 AND 5)` enforced in app + DB. |
| `inventory_items` (0) | `inventory_items` | Direct 1:1 map (`quantity`, `minStock` -> `DECIMAL(12,3)`). Kept completely separate from `products`. |
| `stock_movements` (0) | `stock_movements` | Direct 1:1 map (`ON DELETE RESTRICT` on `item_id` so ledger history is immutable). |
| `media_assets` (68) + `media_gridfs.*` (0) | `media_assets` (+ persistent filesystem binary) | Decode BSON `data` or stream GridFS file -> validate magic bytes + verify SHA-256 checksum matches `checksum` -> write atomically to `${MEDIA_STORAGE_ROOT}/${fileKey}` -> store relative `file_key` (e.g. `catalog_product/2026/12/MED-....webp`); set `visibility = 'PUBLIC'` for `PUBLIC_MEDIA_CATEGORIES` and `'PRIVATE'` otherwise; keep legacy references `legacy_order_id`, `legacy_customer_id`, `legacy_product_id` and link `order_reference_media` / `product_media`. |
| `checklisttemplates` (0) | `checklist_templates` + `checklist_template_tasks` | Map `garmentCategories[]` -> `garment_categories_json`; expand `tasks[]` into normalized child rows. |
| `orderchecklisttasks` (14) | `order_checklist_tasks` | Direct 1:1 map with composite PK `(order_id, task_id)`. Check for any orphan `orderId` prior to FK creation. |
| `operationalalerts` (18) | `operational_alerts` | Direct 1:1 map keyed by `alert_key` with FK `order_id`. Verify existing 18 alert rows reference valid live orders in `orders` before adding `ON DELETE CASCADE` FK! |
| `production_jobs` (0) | `production_jobs` | Preserve `jobId`, `measurementSnapshot` -> JSON, `conversionInstructions` -> JSON, `reworkHistory`/`transitionHistory` -> JSON, FK `order_id`. |
| `saveddesigns` (0) | `saved_designs` + `design_approval_history` | Flatten `silhouette.view/style`; normalize `approvalHistory[]` into child table. |
| `tailoringgarments`, `tailoringfabrics`, `tailoringdesigns`, `tailoringworks`, `tailoringsettings` (0) | `tailoring_garments`, `tailoring_fabrics`, `tailoring_designs`, `tailoring_works`, `tailoring_settings` | Direct 1:1 tables (`DECIMAL(10,2)` for prices, JSON for color/compatibility arrays). |
| `enquiries` (0) | `enquiries` | Direct 1:1 map. |
| `notificationlogs` (0) | `notification_logs` | Direct 1:1 map (`idempotency_key: ""` -> `NULL`). |
| `site_contents` (code-defined, 0) | `site_contents` | Direct 1:1 map keyed by `key` + `section`, with `media_file_ids_json` linked to Central Media Library IDs. |

---

# PART II.4 — GCG_STAGE_A_HOSTINGER_STORAGE_FEASIBILITY.md

# GIRIRAJ CITY GARMENTS — STAGE A: HOSTINGER STORAGE & MARIADB FEASIBILITY REPORT

**Audit Date:** 2026-12-02  
**Audit Method:** Read-only Hostinger API inspection (`u728224207` / `girirajcitygarments.com`), live deployment log & `.htaccess` analysis, and official Hostinger Node.js Web App documentation  
**Strict Compliance:** Read-only audit. Zero files, hosting settings, or environment variables were modified.

---

## 1. Verified Hostinger Environment Telemetry

Live read-only inspection via Hostinger API established these **verified facts**:

| Property | Verified Value | Source |
|---|---|---|
| Account Username | `u728224207` | `hosting_websites_list` |
| Hosting Order ID & Plan | Order `1010470123` — Plan `hostinger_unlimited_v6` (Unlimited Web Hosting, CloudLinux / LiteSpeed Passenger) | `hosting_orders_list` / `billing_subscriptions_list` |
| Domain & App Type | `girirajcitygarments.com`, `website_type: "nodejs"`, `vhost_type: "main"` | `hosting_websites_list` |
| Runtime & Entrypoint | Node.js `v22` (`/opt/alt/alt-nodejs22/root/bin/node`), `server.js` (`app_type: "express"`) | Live `.htaccess` + `hosting_get-deployment` |
| Passenger Root (Deployment-Managed) | `/home/u728224207/domains/girirajcitygarments.com/hbuilds/current/nodejs` | Live `.htaccess` |
| Public Document Root | `/home/u728224207/domains/girirajcitygarments.com/public_html` (contains **only** `.htaccess`) | `hosting_websites_list` + `hosting_files_list-website-and-directories` |
| Deployment Source | GitHub auto-deploy (`bhuvaneshwaranpofficial-2210/GC-garments`, branch `main`) | `hosting_get-deployment` |
| Live Publish Sequence | `Cloning` -> `npm install` -> `npm run build` -> `Copying build output to version {uuid}` -> `Switching "current" to the new version` -> **`Syncing public_html`** -> `Restarting Node.js server` | Live build log (`01a2365b-...`) |
| Process Idle Spin-Down | **`lsnode: no request in 300 seconds, exit.`** (Confirmed every ~5 minutes of idle traffic) | Live `hosting_nodejs_runtime-logs` |
| Provisioned MariaDB/MySQL Database | `u728224207_City_garments` on `srv1189.hstgr.io:3306` (`max_size_mb: 3072` = **3 GB**), full SQL DDL/DML privileges | `hosting_databases_list` (user-provisioned during Stage A discovery) |
| CDN / Cache Status | Hostinger CDN (`hcdn`) enabled (`cdn.is_enabled: true`); LiteSpeed server cache disabled (`cache.is_enabled: false`) | `hosting_websites_get-settings` |
| SFTP / Account Access | Hostinger SFTP endpoint `195.35.44.131:65002` (user `u728224207`) confirmed for direct host file access outside `public_html` | Hostinger Web Hosting SFTP details |

---

## 2. CRITICAL FINDING: Managed Paths (`hbuilds/current` and `public_html`) Are Unsafe for Permanent Uploads

1. **`hbuilds/current` is ephemeral across deployments & rollbacks:**
   Live deployment logs verify each build creates `/home/u728224207/domains/girirajcitygarments.com/hbuilds/versions/{uuid}/nodejs` and atomically repoints the `hbuilds/current` symlink. Any upload written relative to `process.cwd()` or `hbuilds/current/` stays stranded in the old version directory on the next Git push and is destroyed when old build versions are pruned or rolled back.
2. **`public_html` is actively synchronized during deployment publish:**
   Live deployment logs explicitly execute **`Syncing public_html`**, and live directory listing confirms `public_html` contains **only `.htaccess`** (zero uploaded media or build assets reside safely there). Therefore, **neither `hbuilds/current` nor `public_html` may ever be used for uploaded files**, and `public_html` must never hold private customer reference images regardless (to prevent static Apache/LiteSpeed bypass of ERP auth).

---

## 3. Ten-Point Feasibility Evaluation for a Sibling Persistent Root

Candidate persistent directory **outside** both deployment-managed trees:
- Primary candidate: `/home/u728224207/domains/girirajcitygarments.com/private_media`
- Secondary candidate (account home): `/home/u728224207/gcg_private_media`

| # | Evaluation Criterion | Status | Verified Facts vs. Requires Stage B Pre-Flight Test |
|---|---|---|---|
| 1 | **Available account storage paths** | **PARTIALLY VERIFIED** | Verified domain root `/home/u728224207/domains/girirajcitygarments.com/` sits above both `hbuilds/` and `public_html/`. Exact directory existence outside `public_html` cannot be read via `hosting_files_list-website-and-directories` (API enforces `public_html` scope and rejects `..` with HTTP 422). |
| 2 | **Directory ownership** | **ASSUMED (`u728224207`) / MUST VERIFY** | Node process (`lsnode`) runs under account `u728224207` (verified by `.htaccess` path `/home/u728224207/...`). UID/GID ownership (`stat`) of `/home/u728224207/domains/girirajcitygarments.com/` must be verified at runtime. |
| 3 | **Node.js process permissions** | **MUST VERIFY** | CloudLinux CageFS / Passenger may confine Node.js writes or permit writes inside `/home/u728224207/`. Requires an empirical `fs.mkdirSync` + `fs.writeFileSync` + `fs.readFileSync` test on `private_media`. |
| 4 | **Read/Write permissions** | **MUST VERIFY** | Must verify Node.js can create nested `0750` directories and `0640` binary files outside `hbuilds/current` and `public_html`. |
| 5 | **Persistence across app restart** | **CRITICAL — MUST VERIFY** | Live logs prove Hostinger stops `lsnode` every **300 seconds of inactivity** (`lsnode: no request in 300 seconds, exit.`). Official Hostinger Node.js Web App docs warn local runtime storage on shared/cloud Node.js Web Apps can be ephemeral across container recycles/restarts if the runtime mounts an isolated container overlay rather than persistent home storage. |
| 6 | **Persistence across GitHub deployment** | **CRITICAL — MUST VERIFY** | Must verify a full Git push auto-deploy does NOT prune sibling directories under `/home/u728224207/domains/girirajcitygarments.com/` or `/home/u728224207/`. |
| 7 | **Persistence across deployment rollback** | **MUST VERIFY** | Triggering rollback / redeploy to previous `hbuilds/versions/{uuid}` must leave `private_media` 100% intact. |
| 8 | **File Manager accessibility** | **VERIFIED LIMITATION** | Hostinger API file-browser endpoint `hosting_files_list-website-and-directories` locks to `public_html` (`..` returns HTTP 422). hPanel File Manager GUI or SSH (if enabled on `hostinger_unlimited_v6`) must be checked to confirm operational inspection/download capability. |
| 9 | **Backup compatibility** | **ASSUMED / MUST VERIFY** | Hostinger Web Hosting account backups normally snapshot `/home/u728224207/` + MariaDB databases, whereas `tmp`/container overlays are excluded. Confirm `private_media` is included in hPanel Daily/Weekly File Backups. |
| 10 | **Total storage quota & MariaDB quota** | **VERIFIED QUOTA GAP** | MariaDB quota is verified at **3,072 MB (3 GB)** (`hosting_databases_list`). Web hosting NVMe disk/inode exact allocation for `hostinger_unlimited_v6` was not exposed by the read-only API and must be checked in hPanel -> Resource Usage / `df -h` / `quota`. Current media is 12.18 MiB (68 files), projected to grow with daily tailoring reference photos. |

---

## 4. Mandatory Empirical Validation Procedure (Before Stage B Image Migration)

Do **not** assume `/home/u728224207/domains/girirajcitygarments.com/private_media` is persistent merely because `fs.writeFile` succeeds once. Before migrating any image out of MongoDB, execute this exact 7-step canary validation protocol on Hostinger (after user approval):

1. **Path & Ownership Probe:** Have a temporary admin-authenticated diagnostic endpoint resolve `process.env.MEDIA_STORAGE_ROOT` (e.g., `/home/u728224207/domains/girirajcitygarments.com/private_media`), check `!root.includes('hbuilds') && !root.includes('public_html')`, inspect `os.userInfo()`, `fs.statfsSync`, and write a non-PII PNG canary (`__persistence_canary__.png`, known SHA-256).
2. **Process Spin-Down Survival Test:** Wait >6 minutes so `lsnode` triggers its verified 300s idle exit (`lsnode: no request in 300 seconds, exit.`), hit the canary read endpoint on cold wake-up, and confirm identical file size and SHA-256.
3. **Explicit App Restart Test:** Trigger `hosting_nodejs_restart-application`, then verify canary SHA-256.
4. **GitHub Auto-Deployment Survival Test:** Push a benign commit, wait for Hostinger GitHub build + `"Switching current to the new version"` + `"Syncing public_html"`, and verify canary SHA-256 remains untouched.
5. **Rollback Survival Test:** Switch/redeploy a prior commit/version and verify canary SHA-256 remains untouched.
6. **File Manager & Backup Verification:** Confirm via hPanel File Manager & Backups that `/home/u728224207/domains/girirajcitygarments.com/private_media` (or `/home/u728224207/gcg_private_media`) is visible to the administrator and included in Hostinger snapshot backups.
7. **Concurrent Write & Permission Verification:** Verify uploaded files have `0640` permissions (no execute bit), directories `0750`, and atomic temp-file + `rename` writes succeed cleanly.

---

## 5. Clear Go / Fallback Recommendation (No External Cloud Storage)

Per project rules, **Cloudinary, AWS S3, and Firebase Storage are strictly excluded**.

### Outcome A — If the 7-Step Canary Validation Passes 100%
- Configure `MEDIA_STORAGE_ROOT=/home/u728224207/domains/girirajcitygarments.com/private_media` (or `/home/u728224207/gcg_private_media`) in Hostinger environment variables, outside `hbuilds` and `public_html`.
- Store binaries exclusively there with metadata, SHA-256 checksums, and relative keys in MariaDB (`u728224207_City_garments`), served strictly via authenticated/category-checked Express routes (`/api/media/:fileId`).

### Outcome B — If the Shared/Cloud Web App Runtime Fails Any Persistence Test (Stops, Deploys, or Rollbacks Wipe or Isolate the Path)
Because **Hostinger's managed Web App platform itself documents local runtime filesystem storage as non-guaranteed across recycles/scale events**, and `hostinger_unlimited_v6` stops the Node process every 300s idle:
- **DO NOT silently fall back to `hbuilds/current` or `public_html`.**
- **Primary Recommended Alternative:** Upgrade backend hosting to a **Hostinger KVM VPS** (Ubuntu/CloudLinux with CloudPanel/PM2 + persistent NVMe volume `/var/lib/gcg-private-media/` + local or Hostinger MariaDB). This eliminates the 300s idle spin-down (fixing slow cold starts and enabling true background jobs), provides 100% guaranteed persistent local NVMe storage across Git deploys and rollbacks, preserves all media under Hostinger ownership with zero external cloud vendors, and supports full disk backups.
- **Interim Short-Term Alternative (Only While Preparing VPS, Within Quota):** Keep image binaries in a **dedicated Hostinger MariaDB `media_blobs` table** (`LONGBLOB` separated from `media_assets` metadata), strictly monitoring the verified **3,072 MB** database ceiling (currently 12.18 MiB = 0.4% of quota), until Hostinger persistent filesystem / VPS is validated. *(Note: moving to Hostinger VPS persistent filesystem remains the target design once verified.)*

---

# PART II.5 — GCG_STAGE_A_MEDIA_ARCHITECTURE.md

# GIRIRAJ CITY GARMENTS — STAGE A: CENTRAL MEDIA LIBRARY & PERSISTENT STORAGE ARCHITECTURE

**Audit Date:** 2026-12-02  
**Current Media Inventory:** 68 binary assets in MongoDB `media_assets` (~12.18 MiB) + 68 static image files (~11.85 MiB) under `e:\Garments\public` (`assets/fashion` & `images`)  
**Target Storage Split:** Hostinger verified persistent filesystem (actual binary files) + MariaDB `media_assets` (metadata & relative keys)

---

## 1. Unified Central Media Architecture Principles

1. **Single Express Media API Shared by Website & ERP:**
   - All uploads, metadata updates, library browsing, and binary streaming route through `/api/media/*` (`server/routes/mediaRoutes.ts` backed by a rewritten `server/services/mediaStorageService.ts`).
   - Both the public storefront (categories, collections, hero banners, promo banners, Design Studio) and internal ERP (Front Desk order references, Cutting printouts, Catalog Product Management, Inventory references, Brand assets) reference immutable `/api/media/:fileId` URLs — **eliminating hardcoded image duplication** (such as the static arrays in `src/public-site/HomePage.tsx` and `src/public-site/PublicHeader.tsx`, and static `/images/long-dress/*.png` paths).
2. **No External Cloud Vendors:** Strictly no Cloudinary, AWS S3, or Firebase Storage. All binaries reside on verified persistent Hostinger storage; metadata resides in Hostinger MariaDB (`u728224207_City_garments`).
3. **Never Use `hbuilds/current` or `public_html`:**
   - Root path configured strictly via environment variable `MEDIA_STORAGE_ROOT` (e.g., `/home/u728224207/domains/girirajcitygarments.com/private_media` once validated across restart/deploy/rollback, or `/var/lib/gcg-private-media` on Hostinger KVM VPS if shared Web App fails canary checks).
   - Startup safety assertion refuses to boot/write if `MEDIA_STORAGE_ROOT` resolves inside `hbuilds` or `public_html`.

---

## 2. Persistent Filesystem Layout & Storage Keys

MariaDB stores **only relative forward-slash `file_key` values** — never machine-specific paths like `/home/u728224207/...` or Windows paths.

```text
${MEDIA_STORAGE_ROOT}/
  products/               (CATALOG_PRODUCT)
  categories/             (CATEGORY_BANNER)
  hero/                   (HERO_BANNER)
  collections/            (COLLECTION_COVER)
  promotions/             (PROMO_BANNER)
  editorial/              (EDITORIAL)
  brand/                  (BRAND_ASSET)
  customer_references/    (ORDER_REFERENCE)
  design_studio/          (DESIGN_STUDIO)
  attachments/            (ATTACHMENT, INVENTORY_REFERENCE)
```

- **Relative Key Convention:** `<folder>/<YYYY>/<MM>/<fileId>.<ext>` (e.g., `customer_references/2026/12/MED-1733140000-A1B2C3D4.webp`).
- **Collision-Resistant Internal Filenames:** `MED-${Date.now()}-${crypto.randomBytes(6).toString('hex').toUpperCase()}.${verifiedExt}`, ignoring user-supplied paths/extensions for disk naming while preserving sanitized `originalFilename` in MariaDB metadata.

---

## 3. MariaDB Metadata Design (`media_assets` & Link Tables)

`media_assets` stores all required attributes:
- **Identity & Storage:** `file_id` (PK `MED-...`), `file_key` (unique relative key), `original_filename`, `mime_type`, `file_size`, `checksum` (SHA-256 hex digest), `width`, `height`, `version` (monotonic integer for replacements).
- **Classification & Discovery:** `category` (`MediaCategory` enum covering products, hero, categories, collections, promos, editorial, brand, customer references, design studio, attachments), `title`, `alt_text`, `notes`, `tags_json`.
- **Ownership & Security:** `visibility` (`PUBLIC` vs `PRIVATE`), `branch_id`, `uploaded_by`, `uploaded_at`, `is_deleted`.
- **Relational Integrity:** `order_reference_media` (`order_id`, `garment_spec_id`, `media_id` with `ON DELETE RESTRICT`), `product_media` (`product_id`, `media_id` with `ON DELETE RESTRICT`), plus `categories.banner_media_id`, `collections.cover_media_id`, and `site_contents.media_file_ids_json`.

---

## 4. Security, File Validation & Access Control

1. **Magic-Byte Inspection & Re-Validation:** Retain and reuse `detectImageMimeFromBytes()` on raw memory buffers (`multer.memoryStorage()`, 15 MB limit) — accepting strictly verified `image/jpeg`, `image/png`, and `image/webp`. Reject SVGs, HTML, PDFs disguised as images, PHP/JS scripts, and double-extension executables (`shell.php.jpg`).
2. **SHA-256 Integrity:** Compute SHA-256 prior to disk write; write atomically to `${fileKey}.tmp` and `fs.rename()` to final path; immediately re-stat size before committing MariaDB metadata (with compensating unlink on DB error).
3. **Directory & File Permissions + Traversal Prevention:**
   - Directories created with `0750`; image files written with `0640` (non-executable).
   - Strict `path.resolve(MEDIA_STORAGE_ROOT, fileKey)` verification confirming `resolved.startsWith(path.resolve(MEDIA_STORAGE_ROOT) + path.sep)` before every read/write/unlink.
   - No Apache/LiteSpeed static alias to `MEDIA_STORAGE_ROOT`; zero directory indexing (`Options -Indexes`).
4. **Access Authorization on `GET /api/media/:fileId`:**
   - `visibility === 'PUBLIC'` (`CATALOG_PRODUCT`, `HERO_BANNER`, `CATEGORY_BANNER`, `COLLECTION_COVER`, `PROMO_BANNER`, `EDITORIAL`, `BRAND_ASSET`): Served publicly with `X-Content-Type-Options: nosniff`, `ETag`, and `Cache-Control: public, max-age=86400`.
   - `visibility === 'PRIVATE'` (`ORDER_REFERENCE`, `DESIGN_STUDIO`, `ATTACHMENT`, `INVENTORY_REFERENCE`): Requires valid HttpOnly cookie auth; `CUSTOMER` role limited strictly to matching `customerId`; `STAFF` role checked via `canAccessBranch(user, media.branchId)` and `order_reference_media`; emits `Cache-Control: private, max-age=3600` (never cached publicly on Hostinger `hcdn`).

---

## 5. Replacement, Historical Order Protection & Deletion Rules

- **Safe Replacement:** Upload new file & insert/update new version (`version + 1` or new `MED-...` ID) first; link to product/order; only unlink old binary on disk if zero remaining records in `order_reference_media`, `product_media`, `categories`, `collections`, or `site_contents` reference that `file_id`.
- **Dependency & Historical Protection:**
  - `DELETE /api/media/:fileId` checks all reference tables (`order_reference_media`, `product_media`, `categories`, `collections`, `site_contents`).
  - If `order_reference_media` references the image, deletion is **hard-blocked** (`409 Conflict` — never delete images tied to historical orders; only unlinking from an active draft/unprocessed order is permitted if authorized).

---

## 6. Hardcoded Frontend Image Consolidation Plan

Audit of `e:\Garments\src\` identified duplicated hardcoded paths in:
- `src/public-site/HomePage.tsx` (8 category banner paths `/assets/fashion/categories/*.webp` + hero)
- `src/public-site/PublicHeader.tsx` (8 duplicate category mega-menu paths)
- `src/public-site/LongDressIllustration.tsx` (4 measurement guide `/images/...` illustrations)

**Target Central Media Library Flow:**
1. Import all 68 MongoDB `media_assets` binaries + any remaining static website images into `${MEDIA_STORAGE_ROOT}` with `MediaAsset` rows in MariaDB.
2. Populate `categories`, `collections`, and `site_contents` (HERO, CATEGORY, COLLECTION, PROMO_BANNER, EDITORIAL) with database `fileId`s (`/api/media/:fileId`).
3. Expose lightweight public bootstrap endpoints (`GET /api/public/site-content`, `GET /api/public/categories`, `GET /api/catalog`) and replace hardcoded `HomePage` / `PublicHeader` image URLs with DB-backed Media Library selections manageable directly inside the ERP Media Library module.

---

# PART II.6 — GCG_STAGE_A_MONGODB_DEPENDENCY_AUDIT.md

# GIRIRAJ CITY GARMENTS — STAGE A: APPLICATION MONGODB DEPENDENCY AUDIT

**Audit Date:** 2026-12-02  
**Scope:** Complete backend (`server/`), scripts (`scripts/`), and test suite (`tests/`)

---

## 1. Quantitative Dependency Summary

A repository-wide static scan counted **280+ direct Mongoose/MongoDB symbol references** across **33 backend/script files**, plus test suites:

| File / Group | References | Migration Effort | Primary Role / Impact |
|---|---|---|---|
| `server/db.ts` | 3 (MongoClient, URI builder) | **Replace** | Replace with PrismaClient singleton (`server/prisma.ts`) + MariaDB pool config. |
| `server/models/*.ts` (22 files) | 40+ schemas/enums | **Replace** | Consolidated & replaced by `prisma/schema.prisma` + TypeScript domain DTO mappers. |
| `server/index.ts` | **70** (`OrderModel`, `CustomerModel`, `UserModel`, `BranchModel`, `TailorModel`, `MediaAssetModel`) | **High Rewrite** | Core app boot, health diagnostics, bill-number allocator, `/api/orders/*`, `/api/customers/*`, `/api/tailors/*`, `/api/sync`. |
| `server/routes/erpRoutes.ts` | **145** (`User`, `InventoryItem`, `StockMovement`, `Branch`, `Payment`, `Order`, `ProductionJob`, `CatalogProduct`, `OrderChecklistTask`, `ChecklistTemplate`, `OperationalAlert`, `Enquiry`, `SavedDesign`, `ProductReview`, `NotificationLog`, `SareeConversion`, `KurthiConversion`, `Tailoring*`) | **Very High Rewrite** | 65 REST endpoints spanning auth, inventory, payments, checkout, design studio, checklists, alerts, reviews, WhatsApp, conversions. |
| `server/services/mediaStorageService.ts` | **24** (BSON `Buffer`, `GridFSBucket`, `ObjectId`) | **Rewrite** | Replace BSON/GridFS reads/writes/deletes with atomic Hostinger persistent FS I/O + Prisma `media_assets` & dependency guards. |
| `server/routes/mediaRoutes.ts` | **14** (`MediaAssetModel`, `OrderModel`) | **Medium Rewrite** | Swap Mongoose queries & embedded `referenceImages` array mutations to Prisma relational queries (`OrderReferenceMedia`, `ProductMedia`). |
| `server/services/seoService.ts` | **8** (`CatalogProductModel`) | **Low Rewrite** | Swap `.find({ publicationStatus: 'PUBLISHED', isActive: true })` to Prisma `catalogProduct.findMany`. |
| `server/services/whatsappBusinessService.ts` | **6** (`NotificationLogModel`) | **Low Rewrite** | Swap `.findOne`/`.create` to Prisma `notificationLog`. |
| `server/services/tailoringPricingService.ts` | **5** (`Tailoring*Model`) | **Low Rewrite** | Swap 5 sequential `findOne`/`find` calls to Prisma (`in: [...]`). |
| `server/services/productionJobService.ts` | **2** (`ProductionJobModel` upsert `$setOnInsert`) | **Medium Rewrite** | Replace `findOneAndUpdate(..., { upsert: true, $setOnInsert })` with Prisma `upsert({ update: {}, create: ... })` inside a transaction. |
| `server/seedDatabase.ts`, `migrateLegacyOrders.ts`, `importCustomersFromExcel.ts` | 19 | **Archive / Rewrite** | Historical MongoDB scripts superseded by Stage C/D Mongo->MariaDB ETL migration & Prisma seeders. |
| `tests/*.test.ts` (20 test files) | `mongoose`, `OrderModel`, etc. | **High Rewrite** | Update integration tests to run against an isolated MariaDB test schema (`u728224207_City_garments_test` or local MariaDB test DB). |

---

## 2. MongoDB-Specific Features Requiring Special SQL Translation

Code inspection confirmed **0 `.aggregate()` pipelines** and **0 `.populate()` calls** in application routes, which simplifies translation considerably. However, **8 MongoDB-specific idioms** do NOT map 1:1 without careful SQL design:

1. **`OrderSchema` `strict: false` & Dynamic `Mixed` Sub-Objects:**
   - Live orders store arbitrary/evolving keys inside `measurements.rawMeasurements`, `garmentSpecs[].stitchingDetails`, `cuttingDetails`, `conversionRecords`, `bottomWearRecords`, `workflowHistory`, and `productionMilestones`.
   - **SQL Solution:** Model stable relational structure (`measurement_snapshots`, `measurement_custom_fields`, `order_garment_specs`, `order_status_history`, `production_milestones`, `manual_conversions`, `bottom_wear_records`) AND preserve raw flexible dictionaries (`raw_measurements_json`, `cutting_details_json`, `worksheet_json`) in MariaDB `JSON` columns so zero attributes are ever silently dropped!
2. **Atomic Positional Array Decrement (`$inc: { 'variants.$.stock': -qty }` in `erpRoutes.ts:687`):**
   - `POST /api/public/checkout` atomically decrements variant stock only if `stock >= qty`, and compensates (`$inc: +qty`) on error.
   - **SQL Solution:** Execute inside `prisma.$transaction(async (tx) => ...)` using guarded atomic update `UPDATE product_variants SET stock = stock - ? WHERE product_id = ? AND sku = ? AND stock >= ?` and checking `affectedRows === 1` (automatic rollback on failure — cleaner & safer than Mongo's compensating loop!).
3. **Partial Unique Index on `payments` (`{ provider: 1, transactionReference: 1 }, { partialFilterExpression: { transactionReference: { $gt: '' } } }`):**
   - MariaDB has no partial index `WHERE` predicate. Storing empty string `""` in a `UNIQUE(provider, transaction_reference)` index would fail on the second cash payment!
   - **SQL Solution:** Normalize `""` -> SQL `NULL` before every insert/update; MariaDB allows multiple `NULL`s in `UNIQUE(provider, transaction_reference)` while enforcing uniqueness on all non-null gateway references.
4. **MongoDB `upsert: true` + `setDefaultsOnInsert` + `new: true` (used in `POST /api/orders`, `PUT /api/tailors/:id`, `PUT /api/conversions`, `syncProductionJobsForOrder`):**
   - **SQL Solution:** Use explicit Prisma `$transaction` + `findUnique` / `upsert` (`create` vs `update`), plus normalized child replacement (`deleteMany` + `createMany` for order items/specs/notes when updating within a single ACID transaction).
5. **Bounded `$push` History Arrays & `$inc: { tokenVersion: 1 }`:**
   - Customer `history` `$push` maps to clean normalized `INSERT INTO customer_history`.
   - `UserModel.updateOne(..., { $inc: { tokenVersion: 1 } })` maps natively to `prisma.staffUser.update({ data: { tokenVersion: { increment: 1 } } })`.
6. **MongoDB `$regex` Case-Insensitive Search & Compound `text` Index (`orders`):**
   - Case-insensitive `RegExp(escapeRegex(q), 'i')` queries across `customers`, `orders`, `inventory_items`, `media_assets` map to MariaDB `utf8mb4_unicode_ci` case-insensitive `contains` (`LIKE '%...%'`) plus `FULLTEXT` indexes where needed.
7. **Sequential ID Allocators (`allocateNextOrderBillNumber`, `customerId`, `itemId`, `productId`):**
   - Current Mongoose code scans max IDs in memory (`find().select().lean()`) and checks `exists()` in a loop, which can race under concurrent requests.
   - **SQL Solution:** Wrap allocation + `INSERT` inside a MariaDB `SERIALIZABLE` / row-locked transaction (`SELECT ... FOR UPDATE` on a sequence/counter or `max` prefix query) with automatic retry on `P2002` duplicate key.
8. **MongoDB GridFS (`media_gridfs.files` & `.chunks`) & `ObjectId`:**
   - Only `MediaAsset.gridfsFileId` uses `ObjectId` at the schema level (`CatalogProduct` check also had `24-hex _id` fallback). Moving binaries to Hostinger persistent FS completely eliminates `GridFSBucket` and `ObjectId` dependencies!

---

## 3. Data-Access Refactoring Strategy (Zero Business Logic Regression)

Before touching routes in Stage C, introduce a clean repository/service boundary (`server/repositories/*`) or direct Prisma service helpers matching every response shape expected by the React frontend (`src/context/OrderContext.tsx`, `src/services/api.ts`, and public storefront pages), preserving:
- Exact JSON response contracts (so the React TypeScript frontend requires **minimal or zero breaking changes** during the DB swap!).
- Exact error codes (`400`, `401`, `403`, `404`, `409`, `503`) expected by our 39 existing Vitest security, SEO, media, and cross-device sync tests.

---

# PART II.7 — GCG_STAGE_A_MIGRATION_RISK_REPORT.md

# GIRIRAJ CITY GARMENTS — STAGE A: MIGRATION RISK & CROSS-DEVICE SYNC REPORT

**Audit Date:** 2026-12-02  
**Risk Scope:** MongoDB Atlas -> Hostinger MariaDB migration + Hostinger persistent image storage + Cross-Device Order Synchronisation

---

## 1. Cross-Device Synchronisation Root Cause Verdict (Must Not Wait on SQL Migration)

Our root-cause audit (`GCG_CROSS_DEVICE_SYNC_ROOT_CAUSE_REPORT.md`) and 12-scenario multi-device test suite (`tests/crossDeviceOrderSync.test.ts`) proved conclusively:

- **MongoDB vs. SQL was NOT the cause of the cross-device order visibility failure.** Orders created on Device A *were* already persisting in `giriraj_garments` (e.g., `021226001`, `011226001`).
- The failure originated from:
  1. **Frontend dead `localStorage` flag (`giriraj_staff_logged_in`):** Device B never called `GET /api/orders`.
  2. **Silent API failure & optimistic fake-success state:** Failed writes stayed trapped in Device A `localStorage`.
  3. **Production RBAC `403` mismatch:** `CUTTING`/`STITCHING`/`QC`/`DISPATCH` roles called `POST /api/orders` (`create: false`) instead of `PUT /api/orders/:id` (`update: true`).
  4. **Missing CDN `Cache-Control: no-store, private` headers behind Hostinger `hcdn`**.
  5. **Client-only bill number collision & missing order branch scoping**.
  6. **Broken public tailoring / checkout handlers**.
- **Critical Principle:** Migrating to MariaDB/Prisma does **not** fix cross-device sync automatically unless **every one of those API, RBAC, branch-filtering, caching, and React state guarantees is carried into the Prisma/Express backend**. All 12 automated cross-device sync scenarios must be ported to run against MariaDB and pass 100% before cutover.

---

## 2. Migration & Infrastructure Risk Register

| Risk ID | Category | Severity | Verified Evidence / Cause | Mitigation / Control Gate |
|---|---|---|---|---|
| **RSK-01** | Hostinger Shared Web App Storage Volatility | **CRITICAL** | `.htaccess` uses `hbuilds/current`; build logs run `"Syncing public_html"`; `lsnode` exits every 300s idle; official Hostinger Web App docs mark local runtime disk as non-guaranteed across container recycles/deploys. | Execute mandatory 7-step canary validation via SFTP (`195.35.44.131:65002`) + deploy + rollback before moving any image. If any check fails, migrate runtime to **Hostinger KVM VPS** (or temporary MariaDB `media_blobs` within 3GB quota). Never store uploads in `hbuilds/current` or `public_html`. |
| **RSK-02** | Hostinger MariaDB `3,072 MB` Database Size Quota | **HIGH** | `hosting_databases_list` verifies `u728224207_City_garments` has `max_size_mb: 3072`. | Store binaries on persistent Hostinger filesystem, NOT in SQL `LONGBLOB` permanently. Enforce 15 MB upload ceiling, magic-byte validation, and media quota telemetry in Admin diagnostics. |
| **RSK-03** | Unmasked Connection / Credential Exposure & Open `%` Remote IP | **HIGH** | Live setup screenshots showed raw password and `Any IP address (%)` remote access enabled on `srv1189.hstgr.io:3306`. | Wait for user rotation of MariaDB password after cutover; switch Remote MySQL IP rule from `%` to `localhost` / specific deployment IP once ETL completes; store credentials only in Hostinger encrypted env vars, never in Git. |
| **RSK-04** | Orphaned Legacy IDs Blocking Strict SQL Foreign Keys | **HIGH** | `orders` may link to `WEB-...` guest IDs absent from `customers` (4,227 rows); `operationalalerts` (18) and `orderchecklisttasks` (14) must match existing `orders.id` (12). | Pre-ETL dry-run validator script inspects every `order.customer.customerId`, `payment.orderId`, `alert.orderId`, and `task.orderId`; resolves/quarantines orphans before enabling strict `FOREIGN KEY` constraints. |
| **RSK-05** | `payments` Unique Index with Empty `transactionReference` | **MEDIUM** | MongoDB uses `partialFilterExpression: { transactionReference: { $gt: '' } }`; MariaDB lacks partial indexes. | Normalize `""` -> SQL `NULL` across `transaction_reference` and `idempotency_key` before import and inside all Prisma write services. |
| **RSK-06** | Lossy Measurement Type Casting (`""` vs `number` vs `rawMeasurements`) | **MEDIUM** | Live Atlas `orders` contain both `number` and `string` values in measurement keys plus `measurements.rawMeasurements` (`strict: false`). | Convert numeric values into `DECIMAL(6,2)` (and empty strings to `NULL`), AND preserve original unparsed strings in `raw_measurements_json` and `measurement_custom_fields.value_str`. |
| **RSK-07** | Concurrent `lsnode` Request Cold Starts & Race Conditions | **MEDIUM** | Live logs show `lsnode` restarts after 300s idle; Prisma cold connect + bill-number generation under concurrent devices can race. | Configure single global `PrismaClient` with connection pool limits compatible with Hostinger `unlimited_v6` NPROC; use transactional row-locking / duplicate-retry (`P2002`) for sequential IDs (`DDMMYY###`, `A001`). |
| **RSK-08** | No Permanent Dual-Write Split-Brain | **HIGH** | Dual-writing MongoDB + MariaDB creates silent divergence across devices. | Enforce strict single authoritative DB at every cutover step: MongoDB authoritative pre-cutover -> brief maintenance read-only export/verify -> atomic env/code switch to MariaDB -> MongoDB retained strictly read-only for 14-day emergency rollback window. |

---

## 3. Rollback & Recovery Strategy

1. **Pre-Cutover Immutable Snapshot:** Export compressed `mongodump` / JSON snapshot of all 27 collections + SHA-256 manifest of all 68 media binaries before any write touches MariaDB or Hostinger FS.
2. **Instant Read-Only Emergency Rollback (If Cutover Verification Fails):**
   - MongoDB Atlas remains **unmodified and untouched** during cutover testing.
   - Reverting Hostinger Git branch/commit + restoring `MONGODB_URI` & `DB_PASSWORD` env vars and restarting Node returns production to verified Stage 02/03/Sync-hardened MongoDB state in < 2 minutes (noting any brand-new orders created strictly during the brief cutover window must be reconciled via `/api/sync` export before reopening).

---

# PART II.8 — GCG_STAGE_A_FINAL_RECOMMENDATION.md

# GIRIRAJ CITY GARMENTS — STAGE A: FINAL ARCHITECTURE & MIGRATION RECOMMENDATION

**Audit Date:** 2026-12-02  
**Status:** Stage A Read-Only Discovery Complete — **No Files, Databases, Hosting Settings, or Deployments Modified**  
**Prepared For:** Giriraj City Garments (`https://girirajcitygarments.com/`)

---

## 1. Stage A Executive Conclusions

1. **Complete MongoDB Atlas Footprint Mapped (`giriraj_garments`):**
   - **27 live collections** (4,388 documents total: `customers` 4,227; `media_assets` 68 totaling ~12.18 MiB; `catalogproducts` 45; `operationalalerts` 18; `orderchecklisttasks` 14; `orders` 12; `tailors` 4; `payments` 2; `branches` 1; `users` 1; plus 17 empty schema/GridFS collections and unmaterialized `site_contents`).
   - Full relational architecture designed in [GCG_STAGE_A_SQL_SCHEMA_DESIGN.md](file:///e:/Garments/GCG_STAGE_A_SQL_SCHEMA_DESIGN.md) (**39 InnoDB tables** in Prisma schema matching Hostinger MariaDB `u728224207_City_garments`, `3,072 MB` quota) and mapped field-by-field in [GCG_STAGE_A_DATA_MAPPING.md](file:///e:/Garments/GCG_STAGE_A_DATA_MAPPING.md).
2. **Hostinger Storage Feasibility Verdict:**
   - **Verified Unsafe:** Both `hbuilds/current` (version-switched symlink) and `public_html` (`Syncing public_html` runs on every deploy, leaving only `.htaccess`) are deployment-managed and **must never store permanent uploads**.
   - **Verified Available Database:** `u728224207_City_garments` on `srv1189.hstgr.io:3306` (`3,072 MB` max size, full InnoDB DDL/DML grants).
   - **Unverified Persistent Filesystem Outside Deployment Roots:** Although `/home/u728224207/domains/girirajcitygarments.com/private_media` or `/home/u728224207/gcg_private_media` sits outside `hbuilds` and `public_html` (and SFTP `195.35.44.131:65002` is available), Hostinger's shared Web App runtime stops `lsnode` every **300 seconds idle** and Hostinger docs classify local runtime disk on shared Web Apps as non-guaranteed without verification.
   - **Mandatory Pre-Stage-B Gate:** Execute the 7-step empirical canary test ([GCG_STAGE_A_HOSTINGER_STORAGE_FEASIBILITY.md](file:///e:/Garments/GCG_STAGE_A_HOSTINGER_STORAGE_FEASIBILITY.md)). If the path survives idle exit, app restart, GitHub auto-deploy, and rollback (and is visible in backups), proceed on current hosting. If it fails any check, move backend hosting to **Hostinger KVM VPS** (never fall back to `hbuilds/current` or `public_html`, and never introduce external cloud object stores).
3. **Cross-Device Synchronisation Verdict:**
   - Already diagnosed and remediated in our local MongoDB-backed workspace (12/12 `crossDeviceOrderSync.test.ts` passing, pending approval to deploy).
   - Every safeguard (HttpOnly auth, `PUT /api/orders/:id` RBAC, branch isolation, `Cache-Control: no-store, private`, server-side bill numbers, `Idempotency-Key`, measurement snapshot immutability) must be preserved 1:1 in the Prisma/MariaDB implementation.

---

## 3. Recommended Safe Phased Execution Plan (Awaiting Approval)

1. **Immediate Pre-Migration Step (Cross-Device Sync First):**
   - Deploy the already-completed & verified cross-device sync + print-window fix on the current MongoDB backend (preserving live operations immediately while Stage B prepares MariaDB cleanly), and recover any Device A local orders (`GCG_LOCAL_ORDER_RECOVERY_REPORT.md`).
2. **Stage B — Environment & Persistent Storage Canary Verification:**
   - Rotate `u728224207_City_garments` password after setup; inspect `/home/u728224207/` via SFTP (`195.35.44.131:65002`) for quota/ownership; run the 7-step persistent-directory canary test across restart, deploy, and rollback. Confirm Go vs. KVM VPS upgrade before touching production images.
3. **Stage C — Prisma + MariaDB Backend & Central Media Service Implementation:**
   - Initialize `prisma/schema.prisma`, run schema migrations on `u728224207_City_garments`, rewrite repositories & services (`server/index.ts`, `server/routes/erpRoutes.ts`, `server/routes/mediaRoutes.ts`, `mediaStorageService.ts`, `seoService.ts`, etc.), add the ERP Central Media Library UI & CMS `site_contents` endpoints replacing hardcoded frontend category/banner URLs, and pass all 39+ integration tests (including 12 cross-device tests) against an isolated MariaDB test database.
4. **Stage D — Dry-Run ETL, Reconciliation & Verification:**
   - Take full `mongodump` backup; run idempotent ETL export/transform/import (`4,227` customers, `12` orders, `45` products, `68` binary images -> persistent FS + MariaDB metadata, plus checklists/alerts/payments/tailors/users/branches); verify 100% row-count parity, zero broken FKs, 68/68 SHA-256 media matches, and sample spot-checks of measurements, manual conversions, and payments.
5. **Stage E — Controlled Cutover & Post-Cutover Lockdown:**
   - Short maintenance window -> final delta sync -> switch Hostinger env vars to MariaDB (`DATABASE_URL`, `MEDIA_STORAGE_ROOT`) -> redeploy & run live 2-device smoke test (`ORDER` create, inspect, cutting/stitching/QC/dispatch update, reference image load, checkout, tailoring studio) -> restrict MariaDB Remote IP allowlist away from `%` -> keep MongoDB Atlas untouched in read-only standby for 14 days before retirement.

---

## 4. Complete Stage A Deliverable Index

1. [GCG_STAGE_A_MONGODB_INVENTORY.md](file:///e:/Garments/GCG_STAGE_A_MONGODB_INVENTORY.md)
2. [GCG_STAGE_A_SQL_SCHEMA_DESIGN.md](file:///e:/Garments/GCG_STAGE_A_SQL_SCHEMA_DESIGN.md)
3. [GCG_STAGE_A_DATA_MAPPING.md](file:///e:/Garments/GCG_STAGE_A_DATA_MAPPING.md)
4. [GCG_STAGE_A_HOSTINGER_STORAGE_FEASIBILITY.md](file:///e:/Garments/GCG_STAGE_A_HOSTINGER_STORAGE_FEASIBILITY.md)
5. [GCG_STAGE_A_MEDIA_ARCHITECTURE.md](file:///e:/Garments/GCG_STAGE_A_MEDIA_ARCHITECTURE.md)
6. [GCG_STAGE_A_MONGODB_DEPENDENCY_AUDIT.md](file:///e:/Garments/GCG_STAGE_A_MONGODB_DEPENDENCY_AUDIT.md)
7. [GCG_STAGE_A_MIGRATION_RISK_REPORT.md](file:///e:/Garments/GCG_STAGE_A_MIGRATION_RISK_REPORT.md)
8. [GCG_STAGE_A_FINAL_RECOMMENDATION.md](file:///e:/Garments/GCG_STAGE_A_FINAL_RECOMMENDATION.md)

**Awaiting your explicit approval** to proceed to Stage B (Hostinger persistent filesystem canary validation) and/or deploy the Stage 04 cross-device sync fixes first.

---
