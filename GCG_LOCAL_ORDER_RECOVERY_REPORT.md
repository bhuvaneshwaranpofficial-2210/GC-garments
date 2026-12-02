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
