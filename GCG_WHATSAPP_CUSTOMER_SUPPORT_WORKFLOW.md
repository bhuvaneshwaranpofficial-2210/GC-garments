# Giriraj City Garments — Native Customer Support & Transactional Automation Workflow

**Date:** 2026-12-07  
**Support Automation:** `server/services/whatsapp/whatsappSupportService.ts`  
**Transactional Outbox:** `server/services/whatsapp/whatsappOutboxService.ts`

---

## 1. Interactive Customer Support Menu (Options 1–5)

Triggered automatically for inbound customer inquiries inside the open 24-hour customer service window (suppressed whenever `humanHandoffPending === true` or customer sends `STOP`/`UNSUBSCRIBE`):

| Option | Intent Keys | Automated Behaviour & Strict Guardrails |
| :--- | :--- | :--- |
| **1. Track my order** | `1`, `MENU_TRACK`, `track` | Returns authenticated portal links (`https://girirajcitygarments.com/track-order` & `/account`). **Never exposes customer order details using WhatsApp phone-number matching alone.** |
| **2. Product enquiry** | `2`, `MENU_PRODUCT`, `product` | Queries real **published** `CatalogProduct` items from MariaDB (`publicationStatus = PUBLISHED`, `isActive = true`) and lists verified price/availability tags without inventing discounts, colors, or delivery promises. |
| **3. Custom tailoring** | `3`, `MENU_TAILORING`, `tailoring` | Directs to `/tailoring` secure booking flow and instructs customers **not to share private body measurements in chat**. |
| **4. Appointment assistance** | `4`, `MENU_APPOINTMENT`, `appointment` | Directs to `/tailoring/appointments` for rescheduling or booking after cancellations, or Option 5 for Front Desk coordination. |
| **5. Speak to our team** | `5`, `MENU_AGENT`, `agent`, `human`, `support` | Flags conversation `humanHandoffPending: true`, sets status `ASSIGNED`, routes to `FRONT_DESK`, preserves message history, and halts bot auto-replies until cleared. |

---

## 2. Transactional Notification Coverage (14 Automated Scenarios -> 11 Templates)

All post-commit event triggers preserve existing business integrity checks:

1. **Order Confirmation** (`gcg_order_confirmation_v1`) — uses `Order.billNumber` / `CommerceOrder.orderNumber` (never raw DB PK).
2. **Advance Payment Receipt** (`gcg_payment_receipt_v1`) — strictly post-commit `VERIFIED` non-refund payment rows.
3. **Partial Payment Receipt** (`gcg_payment_receipt_v1`) — same verified payment guard.
4. **Final Payment Receipt** (`gcg_payment_receipt_v1`) — same verified payment guard.
5. **Production Progress** (`gcg_production_progress_v1`) — internal QC rework suppressed (`isInternalRework: true`).
6. **Trial Ready** (`gcg_trial_ready_v1`) — fitting milestone notification.
7. **QC-Approved Readiness & Pickup Ready** (`gcg_ready_for_pickup_v1`) — strictly enforces **mandatory QC Approval Gate** (`isOrderReadyForDispatch`). Distinguishes `STORE_PICKUP` copy (`in-store pickup`).
8. **Courier Dispatched** (`gcg_order_dispatched_v1`) — **skipped for `STORE_PICKUP`**; fires only for courier/tracked dispatches.
9. **Delivery Confirmation / Counter Handover** (`gcg_order_delivered_v1`) — sent on handover completion.
10. **Balance Reminder** (`gcg_balance_reminder_v1`) — live DB balance recalculated (`grandTotal - verifiedPaid`); skipped if settled/cancelled; cooldown gated.
11. **Tailoring Appointment Confirmation / Reschedule** (`gcg_tailoring_appt_confirmed_v1`).
12. **Tailoring Appointment Reminder** (`gcg_tailoring_appt_reminder_v1`) — suppressed if status `CANCELLED`.
13. **Tailoring Appointment Cancellation** (`gcg_tailoring_appt_cancelled_v1`) — dedicated cancellation template added in Phase 14.

All outbound templates remain fail-closed (`approved: false`, `PENDING_OWNER_REVIEW`) until reviewed by the owner and approved inside Meta Business Manager.
