# Giriraj City Garments — Database Audit

**Updated:** 2026-12-06  
**Engine:** Hostinger MariaDB / MySQL (`@prisma/adapter-mariadb`, Prisma v7.10.1)  
**Schema:** `prisma/schema.prisma` (`server/prisma.ts`)  

## 1. Connection & Isolation
- Production `DATABASE_URL` and isolated `TEST_DATABASE_URL` are separated; automated tests run exclusively against `TEST_DATABASE_URL` via dynamic `prisma` proxy binding (`getPrisma()`).
- Walk-in ERP tables (`Customer`, `Order`, `Payment`, `ProductionMilestone`, `Tailor`, `Branch`, `StaffUser`, `ActivityLog`, `OperationalAlert`, `NotificationLog`, `ErpExpense`) remain strictly isolated from E-Commerce tables (`CommerceCustomer`, `CommerceCustomerAddress`, `CommerceOrder`, `CommerceOrderItem`, `CommercePayment`, `CatalogProduct`, `ErpCommerceHandoff`).

## 2. Fixes Applied Across Phases & Sprints (Zero Schema Destruction)
- **Address Serialization:** `CommerceCustomerAddress.id` (`BigInt`) explicitly serialized as `String(a.id)` in customer profile/address endpoints (`server/routes/customer/customerAccountRoutes.ts`).
- **Checkout & Payment Alignment:** `CommerceOrder` + `CommercePayment` creation in `/api/payment/verify` aligned to `orderNumber`, `specialInstructions`, `garmentName`, `paymentId`, `gatewayRef`, `status: 'CAPTURED'` with `idempotencyKey` deduplication (`server/routes/customer/paymentRoutes.ts`).
- **Media Restoration:** Restored checksum-verified binary (`b6affb8dec117203fb1662b0dc9d84b95dbb7b1833e0826d1012928cc19877c0`, 17,925 bytes) for `MediaAsset` `MED-1796294562022-E17F165C`.
- **ERP Billing GST Persistence:** Persisted ERP Page 03 `gstPercent`, `gstAmount`, and `transactionRef` inside `Order.prioritySnapshotJson` (`server/repositories/orderRepository.ts`, `server/services/orderMutationService.ts`) and synchronized payments into `Payment` rows.
- **Dynamic Client Binding:** Replaced stale module-level `getPrisma()` captures in `erpAnalyticsRoutes.ts` and modularized `server/routes/customer/*` sub-routers with dynamic `prisma` proxy imports so isolated `TEST_DATABASE_URL` runs switch cleanly.

## 3. Sprint 3 Persistence, FK Safety & Data Integrity Guarantees
- **Non-Destructive `SiteContent` Config & Lock Keys (zero DDL alteration required):**
  - `SPRINT3_CLV_SETTINGS`: Stores configurable CLV / customer segment thresholds.
  - `SPRINT3_TAILOR_CAPACITY_CONFIG`: Stores max concurrent weighted units & garment complexity weights.
  - `SPRINT3_ORDER_SAVED_VIEWS`: Stores shared & per-user custom saved order views.
  - `SPRINT3_PRIORITY_SCHEDULER_LOCK` & `SPRINT3_PRIORITY_SCHEDULER_LOG`: Distributed 10-minute scheduler lock and daily run history.
- **`Order.prioritySnapshotJson` GST Preservation:** `runScheduledPriorityEscalation` spreads existing `prioritySnapshotJson` keys when persisting updated priorities so Sprint 2 `gstPercent` and `gstAmount` fields are never overwritten.
- **Transactional Payment Collection (`POST /api/erp/orders/:id/collect-payment`):** Executes inside `prisma.$transaction`, enforces branch access and non-overpayment/idempotency (`idempotencyKey` / `transactionRef`), inserts `Payment`, updates `Order.amountPaid`/`balanceAmount`/`paymentStatus`, and checks `tx.staffUser.findUnique` before setting `ActivityLog.actorId` (avoiding FK constraint violations against `staff_users.user_id` by falling back cleanly to `actorId: null` while recording `actorName` & `actorRole`).
- **Digest Idempotency (`NotificationLog`):** Daily management summary emails enforce unique `idempotencyKey` (`MGMT_DIGEST:<YYYY-MM-DD>:<email>`).
- **Schema Field Verification:** `CommercePayment` timestamps query `paidAt`, and `StaffUser` queries use `isActive` and `roleCode` matching `prisma/schema.prisma`.
