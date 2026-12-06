# GIRIRAJ CITY GARMENTS — WATI TEMPLATE MAPPING & PROPOSALS (PHASE 6)

> **Governance Rule:** Workspace `10308319` currently contains `30` WATI demo templates and **`0` approved Giriraj City Garments Utility templates**. **No unapproved template will ever be dispatched by GCG backend.** All 10 proposed GCG templates below require explicit owner review before calling `wati_create_template` for Meta submission.

---

## 1. Existing Workspace `UTILITY` Templates Inspected

| Existing Template Name | Category | Language | Status | Suitable for Production GCG Transactional Use? |
|---|---|---|---|---|
| `shopify_default_order_complete_v5` | `UTILITY` | `en_US` | `APPROVED` | **No** — references Shopify checkout links & says *"Please do not reply to this number"*. |
| `appointment_reminder_with_buttons_v2` | `UTILITY` | `en_US` | `APPROVED` | **Not directly** — generic text without GCG branding; usable only if owner explicitly selects it. |
| `testforwati_v2` | `UTILITY` | `en_US` | `APPROVED` | **No** — WATI test ticket expiry notice. |
| `visit_website_v2` | `UTILITY` | `en_US` | `APPROVED` | **No** — generic inquiry welcome. |

---

## 2. Proposed GCG Transactional Utility Templates (`PENDING_OWNER_REVIEW`)

All 10 templates strictly use category **`UTILITY`**, subCategory **`STANDARD`**, language **`en`**, and zero promotional/marketing language so Meta Utility approval succeeds cleanly. Named parameters align identically with `customParams` and GCG backend `parameterSnapshotJson`:

| # | Event Key | Proposed `elementName` | Draft Message Body & Variables | Sample `customParams` | GCG DB Mapping |
|---|---|---|---|---|---|
| **1** | `ORDER_CONFIRMATION` | `gcg_order_confirmation_v1` | `Namaste {{customer_name}}, your order #{{order_number}} for {{garment_summary}} at Giriraj City Garments is confirmed. Track progress anytime at {{tracking_url}}. Reply STOP to opt out.` | `customer_name`: `"Lakshmi"`, `order_number`: `"061226001"`, `garment_summary`: `"Custom Blouse (1)"`, `tracking_url`: `"https://girirajcitygarments.com/track-order"` | `Order.customerNameSnap` / `CommerceOrder.customerName`, `Order.billNumber` / `CommerceOrder.orderNumber`, `OrderItem` / `garmentQuantitiesJson` summary, static `/track-order` URL |
| **2** | `PAYMENT_RECEIPT` | `gcg_payment_receipt_v1` | `Namaste {{customer_name}}, we received Rs. {{amount_paid}} via {{payment_method}} for order #{{order_number}}. Total paid: Rs. {{total_paid}}. Remaining balance: Rs. {{balance_due}}.` | `customer_name`: `"Lakshmi"`, `amount_paid`: `"1,000"`, `payment_method`: `"UPI"`, `order_number`: `"061226001"`, `total_paid`: `"1,000"`, `balance_due`: `"1,360"` | `Payment.amount` / `CommercePayment.amount`, `Payment.paymentMethod`, `Order.id`, `Order.amountPaid`, `Order.balanceAmount` |
| **3** | `PRODUCTION_PROGRESS` | `gcg_production_progress_v1` | `Namaste {{customer_name}}, update on your Giriraj City Garments order #{{order_number}}: your {{garment_summary}} is now {{milestone_label}}.` | `customer_name`: `"Lakshmi"`, `order_number`: `"061226001"`, `garment_summary`: `"Silk Kurthi"`, `milestone_label`: `"Cutting Completed & In Stitching"` | `Order.customerNameSnap`, `Order.id`, garment label, curated customer-visible milestone string |
| **4** | `TRIAL_READY` | `gcg_trial_ready_v1` | `Namaste {{customer_name}}, your garment for order #{{order_number}} is ready for your fitting trial at Giriraj City Garments. Please visit us or reply to schedule your visit.` | `customer_name`: `"Lakshmi"`, `order_number`: `"061226001"` | `Order.customerNameSnap`, `Order.id` (triggered strictly when `trialRequired = true` and QC passes) |
| **5** | `READY_FOR_PICKUP` | `gcg_ready_for_pickup_v1` | `Namaste {{customer_name}}, great news! Order #{{order_number}} has passed quality inspection and is ready for collection/dispatch. {{balance_note}}` | `customer_name`: `"Lakshmi"`, `order_number`: `"061226001"`, `balance_note`: `"Balance due on pickup: Rs. 1,360."` | `Order.customerNameSnap`, `Order.id`, `Order.balanceAmount` (`"Paid in full."` if `<= 0`) |
| **6** | `DISPATCHED` | `gcg_order_dispatched_v1` | `Namaste {{customer_name}}, your order #{{order_number}} has been dispatched on {{dispatch_date}}. {{tracking_details}}` | `customer_name`: `"Lakshmi"`, `order_number`: `"061226001"`, `dispatch_date`: `"07 Dec 2026"`, `tracking_details`: `"Courier AWB: BD123456789"` | `Order.customerNameSnap`, `Order.id`, `dispatchDetailsJson.dispatchedAt` / `CommerceShipment.shippedAt`, actual carrier/tracking string (no invented ETAs) |
| **7** | `DELIVERED` | `gcg_order_delivered_v1` | `Namaste {{customer_name}}, your Giriraj City Garments order #{{order_number}} has been delivered/handed over. Thank you for choosing our atelier.` | `customer_name`: `"Lakshmi"`, `order_number`: `"061226001"` | `Order.customerNameSnap`, `Order.id` (`Order.status === 'DELIVERED'` / `CommerceOrder.status === 'DELIVERED'`) |
| **8** | `BALANCE_REMINDER` | `gcg_balance_reminder_v1` | `Namaste {{customer_name}}, gentle reminder that order #{{order_number}} has a live remaining balance of Rs. {{balance_due}} (Total: Rs. {{grand_total}}, Paid: Rs. {{total_paid}}).` | `customer_name`: `"Lakshmi"`, `order_number`: `"061226001"`, `balance_due`: `"1,360"`, `grand_total`: `"2,360"`, `total_paid`: `"1,000"` | Live recalculated `Order.grandTotal`, `Order.amountPaid`, `Order.balanceAmount` (`> 0` only) |
| **9** | `APPOINTMENT_CONFIRMATION` | `gcg_tailoring_appt_confirmed_v1` | `Namaste {{customer_name}}, your custom tailoring appointment (#{{appointment_id}}) with Giriraj City Garments is {{appointment_status}} for {{appointment_date}} ({{time_slot}}).` | `customer_name`: `"Lakshmi"`, `appointment_id`: `"APT-1001"`, `appointment_status`: `"Confirmed"`, `appointment_date`: `"10 Dec 2026"`, `time_slot`: `"11:30 AM"` | Tailoring appointment record (`COMMERCE_TAILORING_APPOINTMENTS` JSON in `SiteContent`) |
| **10** | `APPOINTMENT_REMINDER` | `gcg_tailoring_appt_reminder_v1` | `Namaste {{customer_name}}, reminder for your Giriraj City Garments tailoring appointment (#{{appointment_id}}) scheduled on {{appointment_date}} at {{time_slot}}.` | `customer_name`: `"Lakshmi"`, `appointment_id`: `"APT-1001"`, `appointment_date`: `"10 Dec 2026"`, `time_slot`: `"11:30 AM"` | Tailoring appointment record (suppressed immediately if `status === 'CANCELLED'`) |

---

## 3. Server Enforcement Guarantee

Inside `server/services/whatsapp/whatsappConfig.ts` and `whatsappOutboxService.ts`:
- Every template entry defaults to **`approved: false` (`PENDING_OWNER_REVIEW`)**.
- Live provider dispatch throws/logs `SUPPRESSED` (`reason: TEMPLATE_NOT_APPROVED`) whenever `approved !== true`, **guaranteeing zero unapproved template calls can ever be sent to WATI or Meta**.
- In `WHATSAPP_DRY_RUN=true` mode, previews and outbox audit rows log full resolved parameters cleanly for QA without contacting WATI.
