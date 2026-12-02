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
