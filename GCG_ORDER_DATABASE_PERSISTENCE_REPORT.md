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
