# Giriraj City Garments — Customer Notification & Lifecycle Mapping

**Date:** 2026-12-07  
**Service Layer:** `server/services/whatsapp/whatsappOutboxService.ts`

---

## 1. Customer-Facing Order Identifier Resolution (Phase 13 Fix)

All **8** order-scoped notifications resolve the displayed order number via `resolveCustomerOrderNumber()` in `server/services/whatsapp/whatsappOutboxService.ts`, ensuring customers see the familiar ERP bill number (`Order.billNumber`) or storefront order reference (`CommerceOrder.orderNumber`) rather than internal database primary keys (`Order.id`):

- `notifyOrderConfirmed` -> `orderNumber || orderId`
- `notifyPaymentReceipt` -> `orderNumber || orderId`
- `notifyProductionProgress` -> `orderNumber || orderId`
- `notifyTrialReady` -> `orderNumber || orderId`
- `notifyReadyForPickup` -> `billNumber || orderNumber || id`
- `notifyOrderDispatched` -> `orderNumber || orderId`
- `notifyOrderDelivered` -> `orderNumber || orderId`
- `notifyBalanceDueReminder` -> queries live `Order.billNumber` from MariaDB

Updated backend hook call sites: `server/index.ts`, `server/routes/erpRoutes.ts`, `server/services/paymentIntegrityService.ts`, `server/services/productionNotificationService.ts`, and `server/routes/customer/paymentRoutes.ts`.

---

## 2. Complete Event -> Hook -> Suppression Guard Matrix

| # | Event | Trigger / Hook Function | Customer Consent Category | Business & Integrity Guards |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Order Confirmation** | `notifyOrderConfirmed()` (`server/index.ts`, ERP/Commerce order creation) | `TRANSACTIONAL` | Valid 10/12-digit E.164 phone; idempotent per `orderId` + `sourceTag`. |
| 2 | **Payment Receipt** | `notifyPaymentReceipt()` (`paymentIntegrityService.ts`, `paymentRoutes.ts`) | `TRANSACTIONAL` | Sends **only** on `VERIFIED` non-refund payments (`paymentStatus === 'VERIFIED'`, non-refund type). Pending/refund events skip cleanly. |
| 3 | **Production Progress** | `notifyProductionProgress()` (`productionNotificationService.ts`) | `TRANSACTIONAL` | **Suppresses internal QC rework** (`isInternalRework: true`) so customers never receive internal rework alerts. |
| 4 | **Trial Ready** | `notifyTrialReady()` | `TRANSACTIONAL` | Fires when fitting trial milestone is reached for custom tailoring orders. |
| 5 | **Ready for Pickup / Collection** | `notifyReadyForPickup()` (`productionNotificationService.ts`, `erpRoutes.ts`) | `TRANSACTIONAL` | Enforces mandatory **QC Approval Gate** (`isOrderReadyForDispatch`). Adjusts `balance_note` copy for `deliveryMode: 'STORE_PICKUP'` (`in-store pickup`) vs courier. |
| 6 | **Order Dispatched (Courier Only)** | `notifyOrderDispatched()` (`erpRoutes.ts`) | `TRANSACTIONAL` | Enforces `deliveryMode` separation: **`STORE_PICKUP` orders skip courier `DISPATCHED`** with explicit reason; only `COURIER` / tracked shipments emit `gcg_order_dispatched_v1`. |
| 7 | **Order Delivered / Counter Handover** | `notifyOrderDelivered()` (`erpRoutes.ts`) | `TRANSACTIONAL` | Final handover confirmation for both in-store counter handover and courier delivery. |
| 8 | **Balance Due Reminder** | `notifyBalanceDueReminder()` | `TRANSACTIONAL` | Re-queries live `Order` record in MariaDB; skips automatically when `balanceAmount <= 0` or settled; enforces `balanceReminderCooldownHours`. |
| 9 | **Tailoring Appointment Confirmation** | `notifyTailoringAppointment(action: 'CONFIRMATION')` | `TRANSACTIONAL` | Triggered only when appointment status is confirmed/booked (never on cancelled appointments). |
| 10 | **Tailoring Appointment Reminder** | `notifyTailoringAppointment(action: 'REMINDER')` | `TRANSACTIONAL` | Suppresses cancelled appointments (`status === 'CANCELLED'`). |

---

## 3. Store Pickup vs Courier Dispatch Flow Separation

```
Walk-In / Store Pickup Order (deliveryMode: 'STORE_PICKUP')
  ORDER_CONFIRMATION -> PRODUCTION_PROGRESS -> [TRIAL_READY]
  -> QC Passed Gate -> READY_FOR_PICKUP ("in-store pickup")
  -> Counter Handover -> DELIVERED
  (Courier DISPATCHED notification is explicitly skipped)

Courier / Online Delivery Order (deliveryMode: 'COURIER')
  ORDER_CONFIRMATION -> PRODUCTION_PROGRESS
  -> QC Passed Gate -> READY_FOR_PICKUP
  -> Courier Handover + Tracking -> DISPATCHED
  -> Delivery Confirmation -> DELIVERED
```
