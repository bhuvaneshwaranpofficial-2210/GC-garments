# Giriraj City Garments — WATI Template Final Approval & Registry Status

**Date:** 2026-12-07  
**WATI Tenant:** `10308319` (`Wati Sandbox`)  
**Workspace Template State:** `30` WATI demo templates present; **`0` GCG production templates created or approved**.

---

## 1. Governance Status

Per Phase 13 guardrails, no templates were created or submitted for Meta/WATI approval without explicit owner sign-off. In GCG runtime configuration (`DEFAULT_GCG_TEMPLATE_REGISTRY` in `server/services/whatsapp/whatsappConfig.ts`), all **10** GCG templates remain fail-closed with:
- `approved: false`
- `statusLabel: 'PENDING_OWNER_REVIEW'`

Attempting to send any unapproved template in runtime suppresses safely before provider dispatch with `failureCategory: 'INVALID_TEMPLATE'` (verified by `tests/watiWhatsAppAutomation.test.ts` Test 11-15).

---

## 2. Proposed GCG Template Registry (Awaiting Owner Review & WATI/Meta Submission)

| Event Type (`WhatsAppAutomationEvent`) | Template Name | Category | Language | Ordered Parameters | Draft Body Preview |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ORDER_CONFIRMATION` | `gcg_order_confirmation_v1` | `UTILITY` | `en` | `customer_name`, `order_number`, `garment_summary`, `tracking_url` | `Namaste {{customer_name}}, your order #{{order_number}} for {{garment_summary}} at Giriraj City Garments is confirmed. Track progress anytime at {{tracking_url}}. Reply STOP to opt out.` |
| `PAYMENT_RECEIPT` | `gcg_payment_receipt_v1` | `UTILITY` | `en` | `customer_name`, `amount_paid`, `payment_method`, `order_number`, `total_paid`, `balance_due` | `Namaste {{customer_name}}, we received Rs. {{amount_paid}} via {{payment_method}} for order #{{order_number}}. Total paid: Rs. {{total_paid}}. Remaining balance: Rs. {{balance_due}}.` |
| `PRODUCTION_PROGRESS` | `gcg_production_progress_v1` | `UTILITY` | `en` | `customer_name`, `order_number`, `garment_summary`, `milestone_label` | `Namaste {{customer_name}}, update on your Giriraj City Garments order #{{order_number}}: your {{garment_summary}} is now {{milestone_label}}.` |
| `TRIAL_READY` | `gcg_trial_ready_v1` | `UTILITY` | `en` | `customer_name`, `order_number` | `Namaste {{customer_name}}, your garment for order #{{order_number}} is ready for your fitting trial at Giriraj City Garments. Please visit us or reply to schedule your visit.` |
| `READY_FOR_PICKUP` | `gcg_ready_for_pickup_v1` | `UTILITY` | `en` | `customer_name`, `order_number`, `balance_note` | `Namaste {{customer_name}}, great news! Order #{{order_number}} has passed quality inspection and is ready for collection/dispatch. {{balance_note}}` |
| `DISPATCHED` | `gcg_order_dispatched_v1` | `UTILITY` | `en` | `customer_name`, `order_number`, `dispatch_date`, `tracking_details` | `Namaste {{customer_name}}, your order #{{order_number}} has been dispatched on {{dispatch_date}}. {{tracking_details}}` |
| `DELIVERED` | `gcg_order_delivered_v1` | `UTILITY` | `en` | `customer_name`, `order_number` | `Namaste {{customer_name}}, your Giriraj City Garments order #{{order_number}} has been delivered/handed over. Thank you for choosing our atelier.` |
| `BALANCE_REMINDER` | `gcg_balance_reminder_v1` | `UTILITY` | `en` | `customer_name`, `order_number`, `balance_due`, `grand_total`, `total_paid` | `Namaste {{customer_name}}, gentle reminder that order #{{order_number}} has a live remaining balance of Rs. {{balance_due}} (Total: Rs. {{grand_total}}, Paid: Rs. {{total_paid}}).` |
| `APPOINTMENT_CONFIRMATION` | `gcg_tailoring_appt_confirmed_v1` | `UTILITY` | `en` | `customer_name`, `appointment_id`, `appointment_status`, `appointment_date`, `time_slot` | `Namaste {{customer_name}}, your custom tailoring appointment (#{{appointment_id}}) with Giriraj City Garments is {{appointment_status}} for {{appointment_date}} ({{time_slot}}).` |
| `APPOINTMENT_REMINDER` | `gcg_tailoring_appt_reminder_v1` | `UTILITY` | `en` | `customer_name`, `appointment_id`, `appointment_date`, `time_slot` | `Namaste {{customer_name}}, reminder for your Giriraj City Garments tailoring appointment (#{{appointment_id}}) scheduled on {{appointment_date}} at {{time_slot}}.` |

---

## 3. Approval Gates Required Before Live Customer Use

1. **Owner Copy Sign-Off:** Business owner reviews the exact wording above (brand tone, Tamil/English regional fit, opt-out footer).
2. **Production WABA Setup:** Move from `Wati Sandbox` (`14798024855`) to Giriraj City Garments' verified production WhatsApp Business number if not keeping sandbox solely for internal tests.
3. **WATI Template Submission & Meta Approval:** Create the 10 templates inside WATI (`wati_create_template` or WATI UI) and wait until Meta reports status `APPROVED`.
4. **GCG Runtime Sync:** Update ERP **WhatsApp Settings** (`SiteContent` `WHATSAPP_AUTOMATION_CONFIG`) so only verified `APPROVED` templates in WATI have `approved: true`.
