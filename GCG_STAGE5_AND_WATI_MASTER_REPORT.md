# GIRIRAJ CITY GARMENTS — COMBINED WATI WHATSAPP AUTOMATION & STAGE 5 RELEASE READINESS MASTER REPORT

> Consolidated single-file report uniting all **7 WATI WhatsApp Automation Phase 12 Deliverables** and all **5 Stage 5 Phase 1 Release Readiness Deliverables**.

---

# GIRIRAJ CITY GARMENTS — WATI WORKSPACE AUDIT (PHASE 1)

> **Audit Basis:** Live read-only inspection via connected WATI MCP tools (`wati_get_active_tenant`, `wati_list_tenants`, `wati_list_channels`, `wati_list_templates`, `wati_list_webhooks`, `wati_get_webhook_event_types`, `wati_automation__automation_rule_capabilities`, `wati_automation__automation_rule_list`, `wati_automation__chatbot_flow_list`, `wati_list_contact_attributes`, `wati_list_conversation_tags`, `wati_automation__operator_list`, `wati_automation__team_list`, `wati_get_template_configs`, `list_agents`, `wati_check_permissions`). **Zero secrets, tokens, or customer PII printed; zero existing WATI resources modified or deleted.**

---

## 1. Active Workspace & Account Capabilities

| Property | Observed Value | Operational Note |
|---|---|---|
| **Active Tenant ID** | `10308319` (`tenant_count: 1`, `status: active`) | Single workspace connected; no multi-tenant ambiguity. |
| **Account Role** | `ADMINISTRATOR` | Full administrative access on WATI MCP. |
| **Connected Channel** | `WhatsApp` — **`Wati Sandbox`** (`14798024855`) | **CRITICAL:** Workspace is currently on **Wati Sandbox**, not Giriraj City Garments' verified production WABA business phone number! |
| **Configured API Host (User-Supplied)** | `https://live-mt-server.wati.io/api/ext/v3` | Matches WATI API v3 multi-tenant gateway (`POST /messageTemplates/send`, `POST /conversations/messages/text`). |
| **Automation Rule Capacity** | `300` configured limit (`0` custom rules used; `4` system default rules) | State: `permitted` (`capacity` check passed). |
| **Astra AI Sales Agent** | `1` draft agent (`girirajcitygarments.com`, `status: draft`, `is_enabled: false`) | Linked knowledge base `352017bb-8ccb-422a-8cb6-d1a5431443bd`; remains disabled/draft until reviewed. |
| **Operators & Teams** | `2` operators (`Bhuvaneshwaran bhuvi` — admin/human; `Bot` — bot), `1` team (`Default Team`, `defaultTeam: true`) | Sufficient for live-agent escalation without altering existing assignments. |

---

## 2. Existing WATI Resources Inventory (Preserved Untouched)

### A. Templates (`30` Total Existing)
- **Count & Status:** `30` pre-loaded WATI sandbox/demo templates (`APPROVED`), **`0` Giriraj City Garments custom templates**.
- **Category Breakdown:** `26` `MARKETING` templates (WATI demos: `welcome`, `default_welcome_v2`, `welcome_wati_v3`, Diwali/Navratri/Gandhi Jayanti/Sipwise samples, etc.) and `4` `UTILITY` templates (`appointment_reminder_with_buttons_v2`, `shopify_default_order_complete_v5`, `testforwati_v2`, `visit_website_v2`).
- **Action Rule:** All 30 existing templates are left untouched. GCG's 10 transactional Utility templates are drafted for owner review in [GCG_WATI_TEMPLATE_MAPPING.md](file:///e:/Garments/GCG_WATI_TEMPLATE_MAPPING.md) and **marked `PENDING_OWNER_REVIEW / UNAPPROVED`** in GCG until submitted and approved by Meta.

### B. Webhooks (`1` Existing)
- **Active Webhook Subscription:**
  - `id`: `6b15963eda45aa04dc15381e`
  - `url`: `https://girirajcitygarments.com/`
  - `status`: `Enabled`
  - `event_types`: `["message", "sentMessageDELIVERED", "sentMessageREAD"]`
  - `created`: `2026-12-06T17:07:10.444Z`
- **Action Rule:** Preserved untouched (never deleted or overwritten). Notice its URL points to root `/` rather than `/api/webhooks/wati` and omits `templateMessageFailed` / `sessionMessageFailed` / `sentMessageDELIVERED_v2` / `sentMessageREAD_v2`. Available WATI webhook events verified via `wati_get_webhook_event_types` (`28` total events, including `message`, `templateMessageSent_v2`, `sentMessageDELIVERED_v2`, `sentMessageREAD_v2`, `templateMessageFailed`, `sessionMessageFailed`). Updating/adding the `/api/webhooks/wati` webhook subscription requires owner confirmation and WATI webhook secret provisioning in Hostinger `.env`.

### C. Automation Rules (`4` System Defaults — All `Off`)
1. `Unsubscribe from broadcast` (`WAUnsubscribeFromBroadcast`, `Off`)
2. `WA Hello keyword sample rule` (`WAKeywordReply`, `Off`)
3. `WA Out of Office` (`WAOutOfOffice`, `Off`)
4. `WA Welcome message` (`WAWelcomeMessage`, `Off`)
- **Action Rule:** None deleted or altered.

### D. Chatbot Flows (`1` Sample Flow)
- `Doctor Appointment` (`id: 6b151099c453e33d44df7ccc`, `Apollo Clinic` WATI demo template, `isPro: false`). Preserved untouched.

### E. Contact Attributes & Conversation Tags
- **Contact Attributes (`10`):** `Channel`, `Source`, `name`, `phone`, `BSUID`, `external_id`, `external_name`, `bsuid_username`, `contact_owner`, `lead_stage`.
- **Conversation Tags (`2026-11-30..2026-12-06`):** `0` tags in active use.

---

## 3. Capabilities vs Platform Limitations Observed

| Feature | Supported via Connected WATI MCP / API v3? | Verified Constraint |
|---|---|---|
| **Template Listing & Schema Inspection** | **Yes** (`wati_list_templates`, `wati_get_template_configs`) | Live tenant currently has `0` GCG templates; only `UTILITY`/`MARKETING` `STANDARD`/`ORDER_STATUS` applicable. |
| **Template Creation** | **Yes** (`wati_create_template`) | Immediately submits to Meta; requires owner approval + verified WABA channel (`14798024855` is Wati Sandbox). |
| **API v3 Transactional Sending** | **Yes** (`POST /api/ext/v3/messageTemplates/send`) | Server requires `WATI_API_HOST`, `WATI_API_TOKEN`, `WATI_CHANNEL_PHONE_NUMBER` (`14798024855` for sandbox or live WABA digits), and `APPROVED` template. |
| **24h Session Reply** | **Yes** (`POST /api/ext/v3/conversations/messages/text`) | Strictly restricted to within 24 hours of inbound customer message. |
| **Inbound Chatbot & Rules** | **Yes** (`wati_automation__chatbot_flow_create`, `automation_rule_create_or_update`) | `flow` creation available (`isPro: false` supported on current plan); `whatsapp_bot` automation action supported cleanly without overwriting sample flow. |
| **Operators & Team Handoff** | **Yes** (`Default Team` `6b1510986f6fa2eaa144f260`, operator `6b1510986f6fa2eaa144f25f`) | Human support escalation routes cleanly to `Default Team` without auto-resolving open chats. |

---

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

---

# GIRIRAJ CITY GARMENTS — WHATSAPP AUTOMATION MATRIX

> All 9 business event families + 10 Utility template slots wired strictly **post-commit**, gated by explicit customer consent (`WhatsappConsent`), template approval status, `WHATSAPP_AUTOMATION_ENABLED`, and `WHATSAPP_DRY_RUN`.

| # | Business Event | Originating Route / Service Hook | Idempotency Key Format | Safety Gates & Suppression Rules |
|---|---|---|---|---|
| **1** | **Order Confirmation** (`ORDER_CONFIRMATION`) | • `POST /api/orders` (`server/index.ts`)<br>• `POST /api/public/tailoring/order` (`erpRoutes.ts`)<br>• `POST /api/checkout/create-order` (`checkoutRoutes.ts`)<br>• `POST /api/payment/verify` (`paymentRoutes.ts`) | `WA_OUTBOX:ORDER_CONFIRMATION:<orderId>:<sourceTag>:<phone>` | Skipped if Draft; skipped if order creation failed/rolled back; deduplicated on retry. |
| **2** | **Payment Receipt** (`PAYMENT_RECEIPT`) | • `recordVerifiedOrderPayment()` (`paymentIntegrityService.ts` — strictly after `$transaction` commits)<br>• `POST /api/payment/verify` (`paymentRoutes.ts`) | `WA_OUTBOX:PAYMENT_RECEIPT:<orderId>:<paymentId>:<phone>` | Suppressed for `PENDING` payments, `REFUND` entries, or `amount <= 0`; excludes card/bank/auth secrets. |
| **3** | **Production Progress** (`PRODUCTION_PROGRESS`) | • `PUT /api/orders/:id` (`server/index.ts`)<br>• `POST /api/orders/:id/transition` (`erpRoutes.ts`) | `WA_OUTBOX:PRODUCTION_PROGRESS:<orderId>:<milestoneKey>:<phone>` | Fires only on customer-meaningful stages (`PRODUCTION_STARTED`, `CUTTING_COMPLETED`, `STITCHING_UNDERWAY`); suppresses internal QC failures & `REWORK`. |
| **4** | **Trial Ready** (`TRIAL_READY`) | • `PUT /api/orders/:id` (`status === 'READY_FOR_TRIAL'`)<br>• `dispatchProductionEventNotification('TRIAL_READY')` | `WA_OUTBOX:TRIAL_READY:<orderId>:TRIAL_READY:<phone>` | Sent only when `trialRequired` applies; gated on customer transactional consent. |
| **5** | **Ready for Pickup / Dispatch** (`READY_FOR_PICKUP`) | • `PUT /api/orders/:id` (`status === 'READY_FOR_DISPATCH'`)<br>• `POST /api/orders/:id/transition` (`QC_APPROVED`)<br>• `dispatchProductionEventNotification('READY_FOR_DELIVERY')` | `WA_OUTBOX:READY_FOR_PICKUP:<orderId>:READY_FOR_PICKUP:<phone>` | Calls `isOrderReadyForDispatch(order)` — **blocked** if any garment piece has not passed QC! Balance shown only if `> 0`. |
| **6** | **Dispatched** (`DISPATCHED`) | • `PUT /api/orders/:id` (`status === 'DISPATCHED'`)<br>• `POST /api/orders/:id/transition` (`FULFILLMENT: DISPATCHED`) | `WA_OUTBOX:DISPATCHED:<orderId>:DISPATCHED:<phone>` | Includes only committed tracking/handover string; never invents expected delivery dates. |
| **7** | **Delivered** (`DELIVERED`) | • `PUT /api/orders/:id` (`status === 'DELIVERED'`)<br>• `POST /api/orders/:id/transition` (`FULFILLMENT: DELIVERED`) | `WA_OUTBOX:DELIVERED:<orderId>:DELIVERED:<phone>` | Strictly distinct from `READY_FOR_DISPATCH` and `DISPATCHED`. |
| **8** | **Balance Due Reminder** (`BALANCE_REMINDER`) | • `runScheduledBalanceDueSweep()` (`prioritySchedulerService.ts`)<br>• `dispatchProductionEventNotification('BALANCE_DUE')` | `WA_OUTBOX:BALANCE_REMINDER:<orderId>:<YYYY-MM-DD>:<phone>` | Always queries live DB `Order` + verified `Payment` sum; suppressed if `liveBalance <= 0`, `PAID`, `CANCELLED`, or sent within cooldown (`24h`). |
| **9** | **Custom Tailoring Appointments** (`APPOINTMENT_CONFIRMATION` / `REMINDER`) | • `POST /api/public/tailoring/appointments` (`CREATED`)<br>• `PATCH /api/commerce/admin/appointments/:id` (`CONFIRMED`, `RESCHEDULED`, `CANCELLED`) | `WA_OUTBOX:<event>:<appointmentId>:<action>_<rev>:<phone>` | Reminders strictly suppressed if `status === 'CANCELLED'`. |

---

# GIRIRAJ CITY GARMENTS — WHATSAPP & WATI ARCHITECTURE (PHASES 2–9)

---

## 1. Single Active Provider Pattern (Rollback-Safe, Zero Silent Failover)

```
 [GCG Business Event] ─► [Post-Commit Dispatcher (whatsappOutboxService.ts)]
                               │
                               ├──► 1. Validate Phone & Idempotency Key (NotificationLog)
                               ├──► 2. Enforce Explicit Opt-In Consent (WhatsappConsent)
                               ├──► 3. Enforce Event Toggle, Dry-Run & Approved Template Check
                               │
                               ▼  (Single env-selected active provider: WHATSAPP_PROVIDER)
                   ┌───────────────────────────┴───────────────────────────┐
                   ▼                                                       ▼
       [WatiApiV3Provider ('wati')]                           [MetaCloudWhatsAppProvider ('meta')]
       POST /messageTemplates/send                            POST /v19.0/{phoneId}/messages
       POST /conversations/messages/text                      Rollback path (preserved intact)
       GET  /conversations/messages/{id}
```

- **Strict Mutual Exclusion:** Only ONE provider (`WHATSAPP_PROVIDER=wati` or `meta`) runs per environment configuration. If `wati` fails due to network timeout or `UNKNOWN_OUTCOME`, the engine NEVER fails over to `meta` to avoid double-messaging customers; instead it records `UNKNOWN_OUTCOME` and calls `provider.getMessageStatus()` before any retry.
- **No Antigravity Runtime Coupling:** Express talks directly to `${WATI_API_HOST}` (`https://live-mt-server.wati.io/api/ext/v3`) using server-side `Authorization: Bearer ${WATI_API_TOKEN}`.

---

## 2. Customer Consent Governance (`whatsapp_consents`)

- Existing `4,236` customers without an explicit consent row are **never assumed opted in** (`canSendWhatsApp()` returns `false` with `NO_CONSENT_RECORDED`).
- Separate boolean flags track **Transactional (`transactionalOptIn`)** vs **Marketing (`marketingOptIn`)**, plus `consentTimestamp`, `consentSource`, `consentPolicyVersion`, `optOutTimestamp`, `optOutSource`, and immutable JSON `auditHistoryJson`.
- **Front Desk (`Page1Customer.tsx`):** Optional unchecked checkbox in Quick Register + live clickable consent status badge (`Consented` / `Not Consented` / `Opted Out`) on selected customer card.
- **Customer Portal (`CustomerWhatsAppConsentPanel.tsx` in `CustomerAccountPage.tsx`):** Independent toggles for Transactional Updates and Marketing Showcase; never required for placing orders.
- **Inbound Opt-Out (`STOP` / `UNSUBSCRIBE` / `OPT OUT`):** Handled in `POST /api/webhooks/wati` -> `recordOptOut()`, immediately suppressing all future applicable automations and scheduled balance reminders.

---

## 3. Outbox State Machine & Webhook Feedback Loop

```
  QUEUED ─► PROCESSING ─► ACCEPTED ─► SENT ─► DELIVERED ─► READ
                │             │
                ├─► SUPPRESSED (NO_CONSENT / OPT_OUT / DRY_RUN / INVALID_TEMPLATE / INVALID_RECIPIENT)
                └─► FAILED (AUTH | PERMISSION | RATE_LIMIT | SERVER_ERROR | UNKNOWN_OUTCOME)
```

- **HTTP `200` Semantics:** WATI HTTP 2xx maps to `ACCEPTED` (never `DELIVERED`). Real delivery/read updates arrive via `POST /api/webhooks/wati` (`sentMessageDELIVERED_v2`, `sentMessageREAD_v2`, `templateMessageFailed`, `message`) with raw-body `HMAC-SHA256` (`timingSafeEqual`) verification (`req.rawBody` captured in `server/index.ts`) and `webhookEventId` deduplication.

---

## 4. Validated Inbound WATI Support Chatbot Design (Phase 9)

Validated directly via `wati_automation__chatbot_flow_validate` (`ok: true`, `errors: []`, `warnings: []`) for non-destructive deployment once production WABA number is active:
- **Start Node (`main_question-gcgQa`):** 5-option GCG menu (`1. Track my order`, `2. Product enquiry`, `3. Custom tailoring`, `4. Appointment assistance`, `5. Speak to our team`, plus `Reply STOP anytime to opt out`).
- **Privacy & Accuracy Enforcement:** Options 1–4 guide customers cleanly to verified account/track (`/account`, `/track-order`), live published catalogue (`/shop`, `/collections`), and custom tailoring portal (`/custom-tailoring`) without exposing unverified phone-based order lookups or collecting measurements/inventing prices in open chat. Option 5 invokes `AssignTeam` (`Default Team`, `6b1510986f6fa2eaa144f260`) without auto-closing the conversation.

---

# GIRIRAJ CITY GARMENTS — WATI WHATSAPP IMPLEMENTATION REPORT (PHASE 12)

---

## 1. Files Created & Modified

### Prisma & Database Migration (Applied Strictly to `u728224207_City_test` Only)
- Modified [prisma/schema.prisma](file:///e:/Garments/prisma/schema.prisma): Added `WhatsappConsent` model (`whatsapp_consents`) and extended `NotificationLog` (`notification_logs`) with `provider`, `parameterSnapshotJson`, `webhookEventId`, `nextRetryAt`, `failureCategory`, `deliveredAt`, `readAt`.
- Created [prisma/migrations/20261207000001_wati_whatsapp_automation/migration.sql](file:///e:/Garments/prisma/migrations/20261207000001_wati_whatsapp_automation/migration.sql): Idempotent DDL (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`). *(Pending owner approval before `npx prisma migrate deploy` on production `u728224207_City_garments`.)*

### Server Services, Routes & Hooks
- Created [server/services/whatsapp/types.ts](file:///e:/Garments/server/services/whatsapp/types.ts)
- Created [server/services/whatsapp/whatsappConfig.ts](file:///e:/Garments/server/services/whatsapp/whatsappConfig.ts)
- Created [server/services/whatsapp/metaProvider.ts](file:///e:/Garments/server/services/whatsapp/metaProvider.ts)
- Created [server/services/whatsapp/watiProvider.ts](file:///e:/Garments/server/services/whatsapp/watiProvider.ts)
- Created [server/services/whatsapp/whatsappConsentService.ts](file:///e:/Garments/server/services/whatsapp/whatsappConsentService.ts)
- Created [server/services/whatsapp/whatsappOutboxService.ts](file:///e:/Garments/server/services/whatsapp/whatsappOutboxService.ts)
- Created [server/routes/whatsappAutomationRoutes.ts](file:///e:/Garments/server/routes/whatsappAutomationRoutes.ts):
  - `POST /api/webhooks/wati` (fail-closed raw-body HMAC verification, `STOP` opt-out, delivery/read/failed sync)
  - `GET /api/erp/whatsapp/status`, `PUT /api/erp/whatsapp/config`, `GET /api/erp/whatsapp/logs`, `POST /api/erp/whatsapp/test-connection`, `POST /api/erp/whatsapp/preview-template`, `POST /api/erp/whatsapp/retry/:notificationId`, `POST /api/erp/whatsapp/resend`, `GET /api/erp/whatsapp/status-lookup/:notificationId` (`admin` RBAC)
  - `GET /api/erp/whatsapp/consent/:phone`, `PUT /api/erp/whatsapp/consent` (`requireStaff`)
  - `GET /api/customer/whatsapp-consent`, `PUT /api/customer/whatsapp-consent` (`requireAuth`)
- Updated [server/services/whatsappBusinessService.ts](file:///e:/Garments/server/services/whatsappBusinessService.ts), [productionNotificationService.ts](file:///e:/Garments/server/services/productionNotificationService.ts), [prioritySchedulerService.ts](file:///e:/Garments/server/services/prioritySchedulerService.ts) (fixed `WHATSAPP_CLOUD_TOKEN` typo + added `runScheduledBalanceDueSweep()`).
- Updated [server/index.ts](file:///e:/Garments/server/index.ts) (`req.rawBody` capture, startup diagnostics, router mount, ERP order/transition hooks), [paymentIntegrityService.ts](file:///e:/Garments/server/services/paymentIntegrityService.ts), [erpRoutes.ts](file:///e:/Garments/server/routes/erpRoutes.ts), [checkoutRoutes.ts](file:///e:/Garments/server/routes/customer/checkoutRoutes.ts), [paymentRoutes.ts](file:///e:/Garments/server/routes/customer/paymentRoutes.ts), [tailoringWorkflowRoutes.ts](file:///e:/Garments/server/routes/tailoringWorkflowRoutes.ts), and [.env.example](file:///e:/Garments/.env.example).

### Frontend Controls & Automated Tests
- Created [src/components/ErpWhatsAppSettingsPanel.tsx](file:///e:/Garments/src/components/ErpWhatsAppSettingsPanel.tsx) and mounted in [src/modules/settings/SettingsView.tsx](file:///e:/Garments/src/modules/settings/SettingsView.tsx).
- Updated [src/pages/Page1Customer.tsx](file:///e:/Garments/src/pages/Page1Customer.tsx): Optional unchecked-by-default WhatsApp consent checkbox + live customer consent badge/toggle.
- Created [src/public-site/CustomerWhatsAppConsentPanel.tsx](file:///e:/Garments/src/public-site/CustomerWhatsAppConsentPanel.tsx) and mounted in [src/public-site/CustomerAccountPage.tsx](file:///e:/Garments/src/public-site/CustomerAccountPage.tsx).
- Created [tests/watiWhatsAppAutomation.test.ts](file:///e:/Garments/tests/watiWhatsAppAutomation.test.ts).

---

## 2. WATI MCP Operations Performed (Strictly Safe & Non-Destructive)

| MCP Tool Invoked | Action / Outcome | Notes |
|---|---|---|
| `wati_get_active_tenant`, `wati_list_tenants`, `wati_list_channels` | Read workspace `10308319` (`Wati Sandbox`, `14798024855`) | Verified active tenant; **0 production WABA channels connected yet**. |
| `wati_list_templates`, `wati_get_template_configs`, `wati_get_template_creation_guide` | Read all `30` demo templates (`0` GCG Utility templates) | Zero templates created/submitted automatically (`PENDING_OWNER_REVIEW`). |
| `wati_list_webhooks`, `wati_get_webhook_event_types` | Read existing webhook (`6b15963eda45aa04dc15381e`, `url: https://girirajcitygarments.com/`) & `28` event types | Preserved existing subscription untouched; documented `/api/webhooks/wati` registration steps. |
| `wati_automation__automation_rule_capabilities`, `_list`, `chatbot_flow_list`, `_describe`, `_node_types`, `operator_list`, `team_list`, `list_agents` | Audited rules (`4` off), sample flow, operators (`2`), `Default Team`, draft Astra agent | Preserved all resources untouched. |
| `wati_automation__chatbot_flow_validate` | Validated GCG 5-option customer support chatbot graph (`ok: true`, `0` errors) | Ready for one-click publish once owner approves. |

---

## 3. Missing Credentials / Permissions & Pending Owner Approvals

1. **Production Server Credentials:** `WATI_API_HOST`, `WATI_API_TOKEN`, `WATI_CHANNEL_PHONE_NUMBER` (currently only Sandbox `14798024855` exists), and `WATI_WEBHOOK_SECRET` must be added to Hostinger `.env` (never committed).
2. **WABA Production Number Verification:** Workspace `10308319` currently runs **Wati Sandbox** (`14798024855`); connect/verify official GCG business phone number for customer traffic.
3. **Template Review & Submission (`10` Utility Templates):** Review copy in [GCG_WATI_TEMPLATE_MAPPING.md](file:///e:/Garments/GCG_WATI_TEMPLATE_MAPPING.md) and approve submission via `wati_create_template`.
4. **Webhook URL Subscription:** Register `https://girirajcitygarments.com/api/webhooks/wati` on WATI (`sentMessageDELIVERED_v2`, `sentMessageREAD_v2`, `templateMessageFailed`, `message`) and store the generated HMAC secret in `WATI_WEBHOOK_SECRET`.
5. **Verified Owner Test Phone:** Provide/confirm verified internal test WhatsApp number connected to Sandbox (`+1 479-802-4855`) for controlled live send before setting `WHATSAPP_AUTOMATION_ENABLED=true` and `WHATSAPP_DRY_RUN=false`.

---

# GIRIRAJ CITY GARMENTS — WHATSAPP & WATI TEST RESULTS (PHASE 11)

> **Safety Compliance:** All tests executed strictly against **mocked WATI/Meta provider transports** and isolated test database **`u728224207_City_test`** (`srv1189.hstgr.io:3306`). **Zero live WhatsApp messages were sent to any customer or sandbox number.**

---

## 1. Command & Suite Verification Summary (After Final Edits)

| Verification Check | Command Executed | Result | Duration / Scale |
|---|---|---|---|
| **TypeScript Type Check** | `npx tsc --noEmit` (`task-21479`) | **PASS (`0` errors)** | Full `src/` + `server/` + `tests/` |
| **WATI Integration Suite** | `vitest run tests/watiWhatsAppAutomation.test.ts` (`task-21493`) | **PASS (`9/9` test blocks, `23/23` scenarios)** | `12.57s` on isolated `u728224207_City_test` |
| **Full Automated Test Suite** | `vitest run --no-file-parallelism` (`task-21498`) | **PASS (`41/41` files, `241/241` tests)** | `228.63s` on isolated `u728224207_City_test` (zero regressions in existing 40 suites!) |
| **Production Vite Build** | `npm run build` (`prisma generate && tsc && vite build`, `task-21499`) | **PASS (`exit 0`)** | `2,280` modules built in `10.20s` |

---

## 2. Verified WATI Scenario Matrix (`tests/watiWhatsAppAutomation.test.ts`)

| # | Scenario Verified | Assertion Outcome |
|---|---|---|
| **1–2** | Order Confirmation + Duplicate Prevention | Sends `gcg_order_confirmation_v1` once (`status: ACCEPTED`); duplicate transition returns `deduplicated: true` without extra provider call. |
| **3–4** | Verified Payment Receipt & Pending/Refund Suppression | `VERIFIED` payment dispatches `gcg_payment_receipt_v1`; `PENDING` and `REFUND` payments skip safely (`providerSendCalls: 0`). |
| **5–8** | Production Milestones, Internal QC Rework, Dispatch QC Gate & Delivered Separation | Internal QC rework (`isInternalRework: true`) suppressed; `notifyReadyForPickup` blocks un-QC'd order and succeeds once QC is `PASSED`; `DISPATCHED` & `DELIVERED` emit distinct templates. |
| **9–10** | Settled Balance Reminder & Cancelled Appointment Suppression | Order with `balanceAmount: 0` / `PAID` skips `BALANCE_REMINDER`; `CANCELLED` tailoring appointment suppresses `REMINDER`. |
| **11–15** | Missing/Invalid Phone, No Consent, `STOP` Opt-Out & Unapproved Templates | Missing phone (`MISSING`), invalid phone (`123`), unconsented number (`NO_CONSENT_RECORDED`), `STOP` keyword opt-out (`CUSTOMER_OPTED_OUT`), and unapproved template (`INVALID_TEMPLATE`) all log `SUPPRESSED` with zero provider API calls. |
| **16–17** | Error Classification (`AUTH` vs `RATE_LIMIT`) | HTTP `401` sets `failureCategory: 'AUTH'`, `nextRetryAt: null`; HTTP `429` sets `failureCategory: 'RATE_LIMIT'` and schedules `nextRetryAt`. |
| **18–20** | WATI Webhook HMAC Validation, Dedupe, Status Updates & Inbound `STOP` | Invalid HMAC rejected (`401`); valid `sentMessageDELIVERED_v2` updates `NotificationLog.status = 'DELIVERED'` & `deliveredAt`; duplicate `webhookEventId` returns `deduplicated: true`; inbound `message: "STOP"` updates `WhatsappConsent` to opted out. |
| **21–22** | Concurrent Duplicate Protection & `UNKNOWN_OUTCOME` Retry Lookup | 3 concurrent `Promise.all` dispatches execute only `1` provider call (`P2002` caught); retrying `UNKNOWN_OUTCOME` calls `getMessageStatus()` first and resolves `DELIVERED` without sending a duplicate message. |
| **23** | Meta Rollback Compatibility, Startup Diagnostics & RBAC Settings Guard | `MetaCloudWhatsAppProvider` webhook HMAC verified; missing `WATI_API_TOKEN` logs clean non-crashing diagnostic; `/api/erp/whatsapp/status` enforces `401`/`403`/`200` and exposes zero secret values. |

---

## 3. Controlled Live Test Gate (Paused Until Approval)

No live test send was executed yet because:
1. WATI workspace `10308319` has only `Wati Sandbox` (`14798024855`) and **`0` approved GCG templates**.
2. Pre-send verification requires owner approval of template copy + opt-in on a verified owner test phone against Sandbox `+1 479-802-4855` (or live WABA once connected).

---

# GIRIRAJ CITY GARMENTS — WHATSAPP & WATI PRODUCTION ACTIVATION GUIDE

> **Safe Staged Activation:** Keep `WHATSAPP_AUTOMATION_ENABLED=false` and `WHATSAPP_DRY_RUN=true` until Steps 1–5 below are completed and verified on the business owner's test phone.

---

## Step 1 — Complete WATI Channel & Template Prerequisites
1. **Connect Production WABA Number in WATI (Workspace `10308319`):** Transition from `Wati Sandbox` (`14798024855`) to the verified Giriraj City Garments WhatsApp Business number (note digits-only number without `+`, e.g. `91...`).
2. **Approve & Submit GCG Templates:** Review the 10 `UTILITY` templates in [GCG_WATI_TEMPLATE_MAPPING.md](file:///e:/Garments/GCG_WATI_TEMPLATE_MAPPING.md) and submit them via WATI MCP (`wati_create_template`) or WATI Dashboard. Wait until Meta marks them `APPROVED`.
3. **Register WATI Webhook Endpoint:** Add subscription pointing to `https://girirajcitygarments.com/api/webhooks/wati` with events: `message`, `sentMessageDELIVERED_v2`, `sentMessageREAD_v2`, `templateMessageFailed`, `sessionMessageFailed`, and copy the generated webhook secret securely. (Do not disturb any needed existing hooks until `/api/webhooks/wati` is confirmed healthy.)

## Step 2 — Apply Migration & Configure Hostinger Production Environment
1. Take a fresh native SQL backup of `u728224207_City_garments` (as established in Stage 5 Blocker B-3).
2. Run non-destructive Prisma migration on production:
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```
   *(Adds `whatsapp_consents` table + `notification_logs` outbox columns with zero data loss.)*
3. Configure Hostinger Node.js environment variables safely (never expose tokens in Git or client code):
   ```env
   WHATSAPP_PROVIDER=wati
   WHATSAPP_AUTOMATION_ENABLED=false
   WHATSAPP_DRY_RUN=true
   WATI_API_HOST=https://live-mt-server.wati.io/api/ext/v3
   WATI_API_TOKEN=<YOUR_SCOPED_WATI_BEARER_TOKEN>
   WATI_CHANNEL_PHONE_NUMBER=<DIGITS_ONLY_CHANNEL_NUMBER>
   WATI_WEBHOOK_SECRET=<YOUR_WATI_WEBHOOK_SECRET>
   ```

## Step 3 — Verify Connectivity & Mark Approved Templates in ERP Settings
1. Log in as `SUPER_ADMIN` -> open **ERP Settings** (`WATI & WhatsApp Business Automation Controls`).
2. Click **Test Connection** -> confirm `Connected cleanly to https://live-mt-server.wati.io/api/ext/v3`.
3. Mark only Meta-approved template names as `approved: true` via `/api/erp/whatsapp/config` (`PUT`), leaving unapproved templates blocked.
4. Keep **DRY RUN ON** first and perform 1–2 test ERP order saves / customer consent toggles to verify `SUPPRESSED (Dry-run mode)` preview rows appear with clean parameter snapshots.

## Step 4 — Controlled Single-Recipient Owner Live Test
1. On **ERP Settings** or **Front Desk**, record explicit transactional opt-in ONLY on the business owner's verified test phone number (ensure WATI Sandbox opt-in is active if testing with `14798024855`).
2. Temporarily set `WHATSAPP_AUTOMATION_ENABLED=true` and `WHATSAPP_DRY_RUN=false` in `.env` (restart Hostinger Node process).
3. Use **Safe Resend** (`gcg_order_confirmation_v1`) to send **one** previewed message strictly to the verified owner test number and confirm:
   - WhatsApp arrives cleanly with real variables.
   - `NotificationLog` updates from `ACCEPTED` -> `DELIVERED` -> `READ` via `/api/webhooks/wati`.
   - Replying `STOP` triggers webhook opt-out (`WhatsappConsent.optOutTimestamp` set, next message suppressed).

## Step 5 — Controlled Production Rollout & Rollback
1. **Enable Transactional Alerts Only:** Keep `marketingOptIn` and promotional broadcasts strictly disabled until dedicated campaigns are separately consented and approved. Customers without recorded consent are automatically excluded.
2. **Enable Optional Inbound Support Chatbot:** Publish the validated `GCG Customer Support Menu v1` flow (`1..5` menu -> `Default Team`) via WATI MCP once reviewed.
3. **Instant Rollback Switch:**
   - **Pause all WhatsApp sends immediately:** Set `WHATSAPP_AUTOMATION_ENABLED=false` or click **DRY RUN ON** in ERP Settings.
   - **Revert to Meta Cloud API:** Set `WHATSAPP_PROVIDER=meta` (ensuring `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET` exist). Never activate both providers simultaneously.

---

# GIRIRAJ CITY GARMENTS — STAGE 5 PHASE 1 PRODUCTION RELEASE READINESS AUDIT

> **Audit Scope:** Independent read-only release-readiness verification across Audits 1–8 against `e:\Garments` repository, Prisma schema & migration history, Express backend services, React frontend build, and Hostinger MariaDB staging/production checks.  
> **Non-Modification Compliance:** Zero source code files modified, zero database writes or migrations run, zero real payments or customer notifications sent, zero secrets exposed, and zero production services restarted or deployed.

---

## Executive Summary Across Audits 1–8

| Audit Area | Verification Verdict | Key Independently Verified Evidence | Primary Risk / Blocker Found |
|---|---|---|---|
| **Audit 1: Code & Build** | **PASS (with Uncommitted Tree Risk)** | Node `v24.4.0`, npm `11.4.2`, `package-lock.json` present (`True`); `npx tsc --noEmit` `0` errors; `npx vitest run --no-file-parallelism` reproduced **`40/40` files, `231/231` tests (`193.36s`)**. | Working tree holds extensive uncommitted changes ahead of `77707be` (must be cleanly committed/tagged before Hostinger release). |
| **Audit 2: Production DB Safety** | **ACTION REQUIRED BEFORE DEPLOY** | Target datasource: `u728224207_City_garments` at `srv1189.hstgr.io:3306`. Verified `npx prisma migrate status` exited `1`: migration **`20261206000003_auth_sessions` is NOT yet applied** to production DB. Local `.private_backups` directory absent (`STAGE4_BACKUP_DIR` unset). | Running Stage 5 without applying `20261206000003_auth_sessions` relies on runtime `CREATE TABLE IF NOT EXISTS` fallback; native `mysqldump` SQL backup + disposable DB restore test is still required before deploy. |
| **Audit 3: Payment & Financial Integrity** | **PASS (Verified Code & Isolated Tests)** | Manual payment collection routes (`POST /api/payments`, `POST /api/erp/orders/:id/collect-payment`) both call `recordVerifiedOrderPayment()` (`FOR UPDATE` row lock, `Idempotency-Key` + `P2002`, ref replay block, balance cap). Other `prisma.payment.create` calls are initial checkout/advance creation inside [erpRoutes.ts](file:///e:/Garments/server/routes/erpRoutes.ts). Reconciliation (`OVERPAYMENT_EXCEEDS_TOTAL`) flags `#021226001` cleanly. | Historical duplicate `₹650` payment on `#021226001` (`₹1,300` collected) remains untouched per rule; requires owner accounting decision (credit note / refund / ledger note). |
| **Audit 4: Auth & Security** | **PASS IN CODE · ENV CHECK REQUIRED ON PROD** | 3 isolated cookie domains (`giriraj_session`, `gcg_commerce_session`, + `*_refresh`), `httpOnly: true`, `sameSite: 'lax'`, `secure: isProd`, refresh token rotation & family reuse revocation (`authSessionService.ts`), RBAC permissions, `assertProductionAuthSafety()`, `GET /api/erp/security/events` `BigInt` fix. | **Blocker:** `COMMERCE_JWT_SECRET` is NOT present in local `.env` — in `NODE_ENV=production`, `assertProductionAuthSafety()` intentionally throws `FATAL SECURITY ERROR` on boot if Hostinger production `.env` lacks independent `JWT_SECRET` and `COMMERCE_JWT_SECRET` (`>= 24` chars). |
| **Audit 5: Media Storage & Hostinger** | **PASS IN CODE · PROD PATH CHECK REQUIRED** | `resolveMediaStorageRoot()` (`server/services/mediaStorageService.ts`) refuses `hbuilds`/`public_html` paths; streams assets via `/api/media/:id` (`server/index.ts:206`); PDP & card image fallbacks active. Local `MEDIA_STORAGE_ROOT` is `SET` (`.local_private_media`). | Production Hostinger `MEDIA_STORAGE_ROOT` path outside `hbuilds`/`public_html` must be verified on the live host before deployment cleanup/redeploy. |
| **Audit 6: End-to-End ERP Workflow** | **PASS (Verified Staging & Unit/Integration)** | `BLOUSE`/`KURTHI` intake, `pipelineStage.ts` mutually exclusive stage queues, `syncProductionJobProgressFromOrder` on `PUT /api/orders/:id`, unchecked QC defaults (`QCInspectionModal.tsx`), Dispatch QC gate (`DispatchHandoverModal.tsx`), `HTTP 409 ORDER_CONFLICT`, Dashboard/Reports parity (`1/0/0/1`), and `15px–34px` Garamond scale + `0px` QC/Dispatch overflow verified. | Unclassified historical orders require controlled one-time classification in Cutting Detail (intentional safeguard). |
| **Audit 7: Storefront & Checkout** | **PASS (Verified Staging) · PENDING PROD DEPLOY** | `/login` & `/register` -> `/account`, `/tailoring/appointment` -> `/custom-tailoring`, `POST /api/serviceability/check` + `GET /api/checkout/config`, PDP `Custom Quote` + Made-to-Order ETA (`7–10 business days`), mobile `390×844` hero `0px` overflow. | Live production currently serves pre-Stage 5 build (`/login`, `/register`, `/tailoring/appointment`, `/commerce/*` return `404` on live site); `45/45` catalogue items at `price: 0` (`Custom Quote`) & Razorpay keys require owner business decision. |
| **Audit 8: Deployment & Rollback** | **CONDITIONALLY READY** | Build command `npm run build` (`prisma generate && tsc && vite build`) verified (`exit 0`). Persistent DB & media separation designed. | Documented deployment sequence requires: clean Git commit, Hostinger SQL backup + restore dry-run, verifying Hostinger env (`COMMERCE_JWT_SECRET`, `JWT_SECRET`, `MEDIA_STORAGE_ROOT`), applying `npx prisma migrate deploy`, restarting Hostinger Node process, and keeping previous `dist/` + DB snapshot for rollback. |

---

## Detailed Findings & Evidence Matrix

### F-01: Unapplied Production Migration `20261206000003_auth_sessions`
- **Severity:** `High (Pre-Deploy Blocker)`
- **Actual Evidence:** `npx prisma migrate status` against `u728224207_City_garments` at `srv1189.hstgr.io:3306` returned exit code `1` with output: `Following migration have not yet been applied: 20261206000003_auth_sessions`.
- **Affected Files / Services:** [prisma/migrations/20261206000003_auth_sessions](file:///e:/Garments/prisma/migrations), [authSessionService.ts](file:///e:/Garments/server/services/authSessionService.ts#L49-L86).
- **Prod vs Staging Status:** Present in repo; not yet applied on `u728224207_City_garments`. (`ensureAuthSessionsTable()` creates `auth_sessions` lazily via `CREATE TABLE IF NOT EXISTS` as a resilience safeguard, but `prisma migrate deploy` must reconcile migration history cleanly.)
- **Business Decision Required:** Approve running `npx prisma migrate deploy` immediately after SQL backup during deployment window.
- **Recommended Action:** Take verified SQL snapshot first, inspect whether `auth_sessions` table already exists on production via `SHOW TABLES`, run `npx prisma migrate deploy` (non-destructive), and verify `npx prisma migrate status` exits `0`.

### F-02: Missing `COMMERCE_JWT_SECRET` in Local `.env` (Production Fail-Closed Guard)
- **Severity:** `Critical Blocker if Missing in Production .env`
- **Actual Evidence:** Presence scan of local `.env` (`task-20975`) listed 15 keys (`DATABASE_URL`, `TEST_DATABASE_URL`, `MEDIA_STORAGE_ROOT`, `PORT`, `NODE_ENV`, `JWT_SECRET`, `ALLOWED_ORIGINS`, `PRISMA_POOL_LIMIT`, `SMTP_*`, `IMAP_*`) — **`COMMERCE_JWT_SECRET` was NOT present**. Meanwhile, [server/middleware/auth.ts](file:///e:/Garments/server/middleware/auth.ts#L146-L178) enforces `assertProductionAuthSafety()` at server boot ([server/index.ts](file:///e:/Garments/server/index.ts#L70)) and throws `FATAL SECURITY ERROR: Strong non-default COMMERCE_JWT_SECRET (min 24 chars) is required in production` if missing or identical to `JWT_SECRET`.
- **Affected Files / Services:** [server/middleware/auth.ts](file:///e:/Garments/server/middleware/auth.ts#L146-L178), [server/index.ts](file:///e:/Garments/server/index.ts#L70), production `.env`.
- **Prod vs Staging Status:** Local staging uses development mode so boot succeeds without throwing; production startup **will crash-loop** if `COMMERCE_JWT_SECRET` (`>= 24` chars, distinct from `JWT_SECRET`) is absent on Hostinger.
- **Business Decision Required:** Confirm/provision independent `COMMERCE_JWT_SECRET` (and verify non-default `JWT_SECRET` `>= 24` chars) inside Hostinger production environment variables.
- **Recommended Action:** Verify Hostinger production env vars before starting the Node process.

### F-03: Uncommitted Working Tree & Deleted Legacy Static Assets
- **Severity:** `High (Release Hygiene Blocker)`
- **Actual Evidence:** `git status --short` (`task-20974`) shows `HEAD` at `77707be`, with >150 modified/untracked files across `server/`, `src/`, `prisma/`, `tests/`, docs, and 5 deleted legacy images under `public/assets/fashion/` (plus `public/images/` untracked).
- **Affected Files / Services:** Working tree of `e:\Garments`.
- **Prod vs Staging Status:** Staging runs latest local working tree; production runs older bundle.
- **Recommended Action:** Commit and tag the exact audited Stage 5 state cleanly to a release branch/commit before packaging or pulling to Hostinger so deployment and rollback reference immutable commits.

### F-04: Payment & Reconciliation Verification (No Bypasses Found)
- **Severity:** `P0 Critical (Resolved in Staging Code)`
- **Actual Evidence:** Searched all `prisma.payment` writes (`task-20976`):
  - Staff collection endpoints ([erpRoutes.ts:655](file:///e:/Garments/server/routes/erpRoutes.ts#L655), [erpAnalyticsRoutes.ts:287](file:///e:/Garments/server/routes/erpAnalyticsRoutes.ts#L287)) both delegate exclusively to `recordVerifiedOrderPayment()` ([paymentIntegrityService.ts:47](file:///e:/Garments/server/services/paymentIntegrityService.ts#L47)) using `FOR UPDATE` row lock, `Idempotency-Key` + `P2002` guard, duplicate `(provider, transactionReference)` rejection, and balance cap.
  - Other `prisma.payment.create` calls ([erpRoutes.ts:976](file:///e:/Garments/server/routes/erpRoutes.ts#L976) online checkout & `erpRoutes.ts:1434` bespoke tailoring advance) create initial `PENDING` payment records on brand-new orders (`1:1` order creation), not arbitrary post-order collections. Public E-Commerce online payments write cleanly to `prisma.commercePayment` ([paymentRoutes.ts:227](file:///e:/Garments/server/routes/customer/paymentRoutes.ts)).
  - Verified in isolated DB via [stage5Phase1Integrity.test.ts](file:///e:/Garments/tests/stage5Phase1Integrity.test.ts) (`4/4` tests passed).
- **Business Decision Required:** Historical `#021226001` (`₹1,300` paid vs `₹650` bill) remains flagged in Reconciliation (`OVERPAYMENT_EXCEEDS_TOTAL`); owner decision needed on refund/credit note vs accounting annotation.

### F-05: Production Environment Parity, Backups & Pending Business Decisions
- **Severity:** `High`
- **Actual Evidence:**
  - `STAGE4_BACKUP_DIR` unset in `.env`; `.private_backups/` does not exist locally. [backupService.ts](file:///e:/Garments/server/services/backupService.ts) creates logical JSON snapshots verified cleanly by [stage4MasterSuite.test.ts](file:///e:/Garments/tests/stage4MasterSuite.test.ts), which does **not** replace a native Hostinger `mysqldump` SQL backup + disposable DB restore test.
  - Live production currently serves `/login`, `/register`, `/tailoring/appointment`, and `/commerce/dashboard` as `404`; `45/45` catalogue products are `price: 0` (`Custom Quote`); `T-001`..`T-004` tailors are `active: false`; Razorpay keys are unset in local `.env`.
- **Business Decision Required:** Confirm catalogue pricing roadmap, tailor reactivation, Razorpay/COD production settings, WATI v3 WhatsApp opt-in, and whether `/commerce/*` routes are intended to go live on the main domain.

---

# GIRIRAJ CITY GARMENTS — STAGE 5 PRODUCTION SECURITY AUDIT (AUDIT 4)

> **Audit Basis:** Read-only code inspection of [server/middleware/auth.ts](file:///e:/Garments/server/middleware/auth.ts), [server/middleware/commerceAuth.ts](file:///e:/Garments/server/middleware/commerceAuth.ts), [server/services/authSessionService.ts](file:///e:/Garments/server/services/authSessionService.ts), [server/index.ts](file:///e:/Garments/server/index.ts), [server/routes/sessionRoutes.ts](file:///e:/Garments/server/routes/sessionRoutes.ts), [src/App.tsx](file:///e:/Garments/src/App.tsx), `.env` key-presence audit (`task-20975`), and passing security Vitest suites (`api.test.ts`, `stage02Security.test.ts`, `phase9SeparationAuth.test.ts`, `stage4MasterSuite.test.ts`, `stage5Phase1Integrity.test.ts`). **Zero secret values inspected or printed.**

---

## 1. Three-Domain Authentication & Cookie Isolation

| Auth Domain | Access Cookie | Refresh Cookie | Middleware & Verification Guard | Isolation Evidence |
|---|---|---|---|---|
| **ERP Staff** (`ERP_STAFF`) | `giriraj_session` | `gcg_erp_refresh` | `requireAuth`, `requireStaff`, `requirePermission(...)`, `canAccessBranch(...)` ([server/middleware/auth.ts](file:///e:/Garments/server/middleware/auth.ts#L112-L208)) | `verifyAuthToken()` explicitly rejects `decoded.scope === 'COMMERCE_ADMIN'` (`line 115`). Verified by [phase9SeparationAuth.test.ts](file:///e:/Garments/tests/phase9SeparationAuth.test.ts). |
| **Customer Portal** (`CUSTOMER`) | `giriraj_session` (`role: 'CUSTOMER'`) | `gcg_customer_refresh` | Customer route handlers + `resolveRefreshDomainForRequest()` ([server/middleware/auth.ts](file:///e:/Garments/server/middleware/auth.ts#L189-L200)) | `requireStaff` blocks `CUSTOMER` role from all `/api/erp/*`, `/api/orders`, and `/api/customers` staff endpoints. |
| **Commerce Admin** (`COMMERCE_ADMIN`) | `gcg_commerce_session` | `gcg_commerce_refresh` | [server/middleware/commerceAuth.ts](file:///e:/Garments/server/middleware/commerceAuth.ts#L6-L85) | Separate JWT secret (`COMMERCE_JWT_SECRET`), `scope: 'COMMERCE_ADMIN'`, and isolated cookie name verified in `App.tsx` (`isCommercePathname()`). |

---

## 2. Cookie Security Flags, Session Rotation & Reuse Detection

Verified directly in [server/services/authSessionService.ts](file:///e:/Garments/server/services/authSessionService.ts):
- **Cookie Flags (`setAuthCookiesForDomain`, lines `218–244`):**
  - `httpOnly: true` (blocks `document.cookie` JS access)
  - `sameSite: 'lax'` (mitigates cross-site CSRF on POST/PUT/PATCH mutations while preserving top-level navigation)
  - `secure: isProd` (`true` when `NODE_ENV === 'production'`; `app.set('trust proxy', 1)` enabled at [server/index.ts:77](file:///e:/Garments/server/index.ts#L77) for Hostinger reverse proxy HTTPS termination)
  - Scoped `maxAge`: Access JWT (`ACCESS_TOKEN_TTL` / `20m`); Refresh cookie (`CUSTOMER` 90d default / 30d without rememberMe, `ERP_STAFF` 90d trusted counter vs 30d remote IP, `COMMERCE_ADMIN` 30d; `inactivityMs` 14d).
- **Refresh Token Rotation & Reuse Revocation (`rotateRefreshSession`, lines `386–470+`):**
  - Raw tokens formatted as `${sessionId}.${rawSecret}`, hashed via SHA-256 (`hashRefreshToken`, line `88`) before storage in `auth_sessions.refresh_token_hash`.
  - Concurrency grace cache (`concurrentRefreshGrace`, line `206`, `15s`) prevents parallel browser tab requests from falsely tripping reuse detection.
  - **Reuse Detection (`line 443`):** Any mismatch against `session.refreshTokenHash` revokes **all active sessions sharing `tokenFamilyId`** (`REFRESH_TOKEN_REUSE_DETECTED`) and logs `SECURITY_TOKEN_REUSE_REVOKED` to `activity_logs`.
  - **Inactive/Disabled Accounts & Timeout (`lines 417–468`):** Enforces `expiresAt`, `absoluteExpiresAt`, `inactivityMs`, and active user flag (`isActive`).

---

## 3. RBAC Permissions & Security Headers

- **RBAC Enforcement:** Verified `ROLE_PERMISSIONS` (11 roles: `SUPER_ADMIN`..`CUSTOMER`, [auth.ts:40–96](file:///e:/Garments/server/middleware/auth.ts#L40-L96)) and `COMMERCE_ROLE_PERMISSIONS` (5 commerce roles, [commerceAuth.ts:27–85](file:///e:/Garments/server/middleware/commerceAuth.ts#L27-L85)), plus branch access restrictions (`canAccessBranch`). `TEMPORARY_BYPASS_AUTH` is hardcoded `false` (`line 134`), and `isDevAuthBypassEnabled()` rejects `NODE_ENV === 'production'` (`lines 136–144`).
- **HTTP Security Headers ([server/index.ts:80–128](file:///e:/Garments/server/index.ts#L80-L128)):**
  - `app.disable('x-powered-by')`
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`, conditional HSTS (`Strict-Transport-Security: max-age=31536000` in production HTTPS), `Content-Security-Policy-Report-Only`, and private `Cache-Control: no-store` on non-media `/api/*`.
  - **Strict CORS Allowlist (`ALLOWED_ORIGINS`):** Rejects unlisted origins (`verified in api.test.ts`).
- **Security Events API (`GET /api/erp/security/events`):**
  - Fixed `BigInt` (`ActivityLog.id`) serialization crash in [sessionRoutes.ts](file:///e:/Garments/server/routes/sessionRoutes.ts); validated returning `200 OK` on `/erp/settings` and in [stage5Phase1Integrity.test.ts](file:///e:/Garments/tests/stage5Phase1Integrity.test.ts).

---

## 4. Production Environment Variable Readiness (Values Redacted)

Checked presence cleanly in local `.env` (`task-20975`):

| Environment Variable | Required in Production? | Local `.env` Presence | Release Risk & Action |
|---|---|---|---|
| `DATABASE_URL` | **Mandatory** | `SET` | Points to `u728224207_City_garments`; verify Hostinger prod credentials match. |
| `JWT_SECRET` | **Mandatory (`>= 24` chars, non-default)** | `SET` | `assertProductionAuthSafety()` validates length `>= 24` and rejects dev default. |
| **`COMMERCE_JWT_SECRET`** | **Mandatory (`>= 24` chars, distinct from `JWT_SECRET`)** | **NOT SET (MISSING)** | **CRITICAL DEPLOYMENT BLOCKER:** If absent or equal to `JWT_SECRET` in Hostinger production `.env`, `assertProductionAuthSafety()` throws `FATAL SECURITY ERROR` and crashes startup! |
| `NODE_ENV` | **Mandatory (`production`)** | `SET` | Enables `secure: true` cookies, HSTS, and disables dev auth bypass. |
| `ALLOWED_ORIGINS` | **Mandatory** | `SET` | Must include `https://girirajcitygarments.com` and `https://www.girirajcitygarments.com`. |
| `MEDIA_STORAGE_ROOT` | **Mandatory (Persistent, Non-Deploy Dir)** | `SET` | Must point to persistent Hostinger path outside `hbuilds` and `public_html`. |
| `PRISMA_POOL_LIMIT` | Recommended | `SET` | Helps stay safely below MariaDB `500/hr` connection cap. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `IMAP_HOST`, `IMAP_PORT` | For Email OTP | `SET` | Required for customer email OTP sign-in/verification. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Optional (If Live Payment Active) | **NOT SET** | When absent, `/api/checkout/config` cleanly reports `razorpayConfigured: false` (`paymentOnHold: true`). Confirm live keys on Hostinger if enabling online capture. |
| `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET` / WATI v3 Key | Optional (If Server WhatsApp Active) | **NOT SET** | Needed only if enabling server-side WhatsApp dispatch; fallback WhatsApp Web templates remain functional. |

---

## 5. Security Severity Summary

| Severity | Finding | Prod vs Staging Status | Action |
|---|---|---|---|
| **Critical (Deploy Blocker)** | Ensure `COMMERCE_JWT_SECRET` (`>= 24` chars, independent from `JWT_SECRET`) and strong `JWT_SECRET` exist in Hostinger production `.env` before restart. | Missing locally; production `.env` unverified from local workspace | Provision/verify on Hostinger before `pm2`/Node restart. |
| **Low / Informational** | `Content-Security-Policy-Report-Only` is active (report-only, not enforcing); CSRF relies on `sameSite: 'lax'` + strict CORS + `httpOnly` rather than double-submit CSRF tokens (effective for modern browsers unless untrusted subdomains exist). | Staging & Prod | Monitor CSP violations post-deploy; consider moving to enforcing `Content-Security-Policy` in future hardening pass. |

---

# GIRIRAJ CITY GARMENTS — STAGE 5 DATABASE & BACKUP VERIFICATION (AUDITS 2 & 5)

> **Audit Scope:** Strictly read-only inspection of [prisma/schema.prisma](file:///e:/Garments/prisma/schema.prisma), [prisma/migrations](file:///e:/Garments/prisma/migrations), [server/services/backupService.ts](file:///e:/Garments/server/services/backupService.ts), [server/services/mediaStorageService.ts](file:///e:/Garments/server/services/mediaStorageService.ts), and live `npx prisma migrate status` against `u728224207_City_garments`. **Zero database writes, migrations, or production media/order mutations performed.**

---

## 1. Production Database Identity & Prisma Migration Status

- **Observed Datasource (`npx prisma migrate status`, `task-20977`):**
  - Provider: `MySQL / MariaDB` (`11.8.9-MariaDB-log` observed via dev server log)
  - Database Name: `u728224207_City_garments` at host `srv1189.hstgr.io:3306` (credentials redacted)
- **Migrations Present in `prisma/migrations`:**
  1. `20261202000001_init` (Applied)
  2. `20261202000002_fulltext_indexes` (Applied)
  3. **`20261206000003_auth_sessions` — NOT YET APPLIED** (`npx prisma migrate status` exited with code `1`)

| Severity | Finding | Evidence | Prod vs Staging Status | Action Required |
|---|---|---|---|---|
| **High (Pre-Deploy Blocker)** | Migration `20261206000003_auth_sessions` has not been applied in `_prisma_migrations` on `u728224207_City_garments`. | `task-20977`: *"Following migration have not yet been applied: 20261206000003_auth_sessions"* (`exit 1`). Runtime fallback `ensureAuthSessionsTable()` uses `CREATE TABLE IF NOT EXISTS auth_sessions`, so sessions can function, but Prisma migration tracking is out of sync. | Pending on `u728224207_City_garments`. | Back up DB first, verify whether `auth_sessions` table exists via `SHOW TABLES`, run `npx prisma migrate deploy` (non-destructive), and confirm `prisma migrate status` exits `0`. |

---

## 2. Schema Parity, Integrity Constraints & Payment/Job Relationships

Verified across [prisma/schema.prisma](file:///e:/Garments/prisma/schema.prisma) and service usage:
- **Order & Payment Referential & Concurrency Guarantees:**
  - `Payment` includes unique `paymentId`, unique nullable `idempotencyKey` (`P2002` duplicate protection verified), and foreign key to `Order` (`orderId`).
  - [paymentIntegrityService.ts](file:///e:/Garments/server/services/paymentIntegrityService.ts) acquires `SELECT ... FOR UPDATE` inside `prisma.$transaction` on `orders` rows before inserting `Payment` rows.
  - Historical order `#021226001` (`₹650` bill, two `₹650 FINAL/UPI` payment rows totaling `₹1,300`) remains untouched and is flagged by [erpAnalyticsService.ts](file:///e:/Garments/server/services/erpAnalyticsService.ts) (`OVERPAYMENT_EXCEEDS_TOTAL`).
- **`ProductionJob` Relationships:**
  - `ProductionJob` keys deterministically by unique `jobId` (`B-<orderId>`, `L-<orderId>`, etc.) with `orderId` indexing.
  - `syncProductionJobProgressFromOrder()` ([productionJobService.ts](file:///e:/Garments/server/services/productionJobService.ts)) updates `assignedDepartment`, `productionStatus`, `fulfillmentStatus`, and transitions upon `PUT /api/orders/:id`. Verified in [stage5WorkflowAndPipeline.test.ts](file:///e:/Garments/tests/stage5WorkflowAndPipeline.test.ts) on isolated test DB (`TEST_DATABASE_URL`).
- **Connection Pool Discipline:**
  - Hostinger MariaDB enforces a `500/hr` `max_connections_per_hour` limit. `PRISMA_POOL_LIMIT` is set in `.env`, and automated integration suites (`npx vitest run --no-file-parallelism`) pass completely without hitting pool exhaustion (`40/40` files in `193.36s`).

---

## 3. Backup Integrity & Restore-Test Evidence

- **Implemented Application Backup ([backupService.ts](file:///e:/Garments/server/services/backupService.ts)):**
  - Exports tables (`orders`, `payments`, `productionJobs`, `customers`, etc.) to `database-snapshot.json` plus copies media files and computes SHA-256 checksums (`manifest.json`), with automated verification (`verifyBackupIntegrity()` — dry-run JSON parse + SHA-256 verification).
  - Verified against isolated test data in [stage4MasterSuite.test.ts](file:///e:/Garments/tests/stage4MasterSuite.test.ts) (`Stage 4F — detects tampering`).
- **Critical Gap Identified:**
  - **Severity:** `High (Pre-Deploy Blocker)`
  - **Evidence:** Local workspace check (`task-20974` & `task-20975`) confirmed **`STAGE4_BACKUP_DIR` is not set in `.env`** and no `.private_backups/` snapshot exists locally (`Only .local_private_media` & `dist` exist). Furthermore, `verifyBackupIntegrity()` validates JSON snapshot checksums — it does **not** perform a full SQL restore into a disposable database.
  - **Recommended Action:** Immediately prior to any approved Hostinger production rollout:
    1. Execute a full native `mysqldump` SQL export of `u728224207_City_garments` (via Hostinger hPanel / SSH) + archive production `MEDIA_STORAGE_ROOT`.
    2. Test-restore that `.sql` dump into a **separate disposable test database** (never production!) and verify row counts (`orders`, `payments`, `customers`, `media_assets`, `catalog_products`) before touching production files or running `prisma migrate deploy`.

---

## 4. Media Storage & Hostinger Audit (Audit 5)

| Check | Evidence Verified | Status | Notes / Production Action |
|---|---|---|---|
| **Non-Deploy Persistent Path Enforcement** | [mediaStorageService.ts:51–68](file:///e:/Garments/server/services/mediaStorageService.ts#L51-L68): `resolveMediaStorageRoot()` throws an explicit error if `MEDIA_STORAGE_ROOT` contains `/hbuilds/` or `/public_html/`. | **PASS (Code Guard Active)** | Prevents Hostinger deploy cleanups from wiping uploaded media binaries. |
| **Local vs Production Path** | Local `.env` sets `MEDIA_STORAGE_ROOT`; local directory `.local_private_media` holds test/dev assets (`task-20974`). | **Requires Prod Verification** | Confirm live Hostinger `MEDIA_STORAGE_ROOT` points to persistent storage outside `hbuilds` and `public_html` with RW permissions for Node user. |
| **Asset Retrieval, ETag Replacement & Access Control** | [server/index.ts:206](file:///e:/Garments/server/index.ts#L206) mounts `/api/media`; verified in [assetManagementConsistency.test.ts](file:///e:/Garments/tests/assetManagementConsistency.test.ts) (`?v=2` replacement + ETag `304` + audit). `PUBLIC_MEDIA_CATEGORIES` restricts unauthenticated public streaming to public categories only (`mediaStorageService.ts:23-31`). | **PASS (Verified Staging)** | Private `ORDER_REFERENCE` / `DESIGN_STUDIO` images remain auth-gated. |
| **Build Cleanup Safety (`npm run build`)** | [package.json:13](file:///e:/Garments/package.json#L13) build script only writes `dist/` and deletes `dist/sitemap.xml` — never touches `MEDIA_STORAGE_ROOT` or `.local_private_media`. | **PASS** | Safe against deploy cleanups when `MEDIA_STORAGE_ROOT` is outside deploy tree. |
| **Storefront Broken-Image Fallbacks** | [ProductDetailPage.tsx](file:///e:/Garments/src/public-site/ProductDetailPage.tsx) & [ProductCard.tsx](file:///e:/Garments/src/public-site/ProductCard.tsx) implement `onError` handlers avoiding broken image boxes. | **PASS (Staging)** | Live production still runs older bundle until approved deploy. |

---

# GIRIRAJ CITY GARMENTS — STAGE 5 DEPLOYMENT & ROLLBACK PLAN (AUDIT 8)

> **Release Guardrail:** Strictly documentation only. Do **NOT** execute any deployment, migration, service restart, or database modification until explicit stakeholder approval is granted and all 4 pre-deploy blockers in [GCG_STAGE5_FINAL_RELEASE_DECISION.md](file:///e:/Garments/GCG_STAGE5_FINAL_RELEASE_DECISION.md) are satisfied.

---

## 1. Exact Production Runtime & Artifact Requirements

- **Runtime Versions Verified:** Node.js `v24.4.0`, npm `11.4.2`, lockfile [package-lock.json](file:///e:/Garments/package.json) present.
- **Required Production Build Artifacts (`npm run build`):**
  1. `npx prisma generate` -> Generates Prisma Client v7.10.1 (`@prisma/client` via `@prisma/adapter-mariadb`)
  2. `npx tsc` (`tsc --noEmit` verified `0` errors)
  3. `npx vite build` -> Outputs static storefront & ERP bundle to `dist/` (`dist/index.html`, `dist/assets/*`) and removes `dist/sitemap.xml` so dynamic SEO sitemap serves live from Express ([server/routes/seoGrowthRoutes.ts](file:///e:/Garments/server/routes/seoGrowthRoutes.ts)).
- **Backend Production Files Required on Hostinger:**
  - `server/` (entry: `server/index.ts`, run via `tsx server/index.ts` or Node loader per `package.json` `"start": "tsx server/index.ts"`)
  - `prisma/` (`schema.prisma`, `migrations/`, `seed.ts`), `prisma.config.ts`
  - `dist/` (built Vite assets)
  - `public/` (static fallback fashion images/assets), `package.json`, `package-lock.json`, `.env` (server-side persistent secrets)

---

## 2. Step-by-Step Safe Production Deployment Sequence

### Step 0 — Mandatory Pre-Deploy Blockers (Must Pass Before Proceeding)
1. **Commit & Tag Audited Source Tree:** Commit the current audited `e:\Garments` working tree cleanly to Git (`git log` currently at `77707be` with >150 uncommitted Stage 4/5 files) and record the release commit SHA / tag.
2. **Verify Hostinger Production `.env` (Do Not Print Secrets):**
   - Confirm `NODE_ENV=production`
   - Confirm `JWT_SECRET` (`>= 24` chars, non-default)
   - Confirm **`COMMERCE_JWT_SECRET`** is present, `>= 24` chars, and **distinct from `JWT_SECRET`** (otherwise `assertProductionAuthSafety()` intentionally aborts boot)
   - Confirm `DATABASE_URL`, `ALLOWED_ORIGINS` (`https://girirajcitygarments.com,https://www.girirajcitygarments.com`), `PRISMA_POOL_LIMIT`, and `MEDIA_STORAGE_ROOT` (must be persistent path **outside `hbuilds` and `public_html`**).
   - Confirm optional business keys per owner decision: `RAZORPAY_*` keys, `SMTP_*`, `WHATSAPP_*` / WATI v3 key.
3. **Database Backup + Disposable Restore Test (Mandatory):**
   - Run full `mysqldump` snapshot of production `u728224207_City_garments` on Hostinger + copy current `dist/` & `server/` release directory as backup (`release_prev_<date>`).
   - Restore the `.sql` dump into a **separate disposable database** (`TEST_DATABASE_URL` or temporary staging schema — NEVER production!) and verify table existence & row counts (`orders`, `payments`, `customers`, `production_jobs`, `media_assets`, `catalog_products`, `activity_logs`).

### Step 1 — Non-Destructive Prisma Migration Check & Application
- Check current migration state:
  ```bash
  npx prisma migrate status
  ```
- Apply pending `20261206000003_auth_sessions` safely (note: verify first whether `auth_sessions` already exists from runtime `CREATE TABLE IF NOT EXISTS`; if Prisma reports P3018 table exists, resolve non-destructively rather than dropping/resetting!):
  ```bash
  npx prisma migrate deploy
  npx prisma generate
  ```
- **NEVER run** `prisma migrate reset`, `prisma db push --force-reset`, or destructive `DROP TABLE`.

### Step 2 — Clean Dependencies & Production Build
```bash
npm ci --omit=optional
npm run build
```
Confirm exit code `0`, `dist/` populated, and `MEDIA_STORAGE_ROOT` untouched outside deploy directory.

### Step 3 — Hostinger Process Restart
- Upload/switch release bundle cleanly keeping `MEDIA_STORAGE_ROOT` and `.env` persistent across release directories.
- Restart the Hostinger Node.js application (`hPanel -> Node.js -> Restart` or configured PM2/systemd service running `npm run start`).
- Inspect server boot logs to verify:
  - No `FATAL SECURITY ERROR` from `assertProductionAuthSafety()`
  - `Listening on http://0.0.0.0:<PORT>`
  - `Successfully connected to MariaDB/MySQL via Prisma`

### Step 4 — Post-Deploy Read-Only Smoke Verification (`https://girirajcitygarments.com/`)
1. `GET /api/health` -> `200 OK`
2. `GET /api/checkout/config` -> `200 OK`, accurate `razorpayConfigured` / `codEnabled` flags
3. Storefront checks (`1440×900` & `390×844`):
   - `/`, `/shop`, `/products/<id>` PIN `600001` check (`Chennai`, Made-to-Order ETA), image loading via `/api/media/*`
   - Legacy route redirects: `/login` -> `/account`, `/register` -> `/account`, `/tailoring/appointment` -> `/custom-tailoring` (`0` 404s)
4. Authenticated ERP checks:
   - `/erp/settings` -> `GET /api/erp/security/events` returns `200 OK` (no `500`)
   - `/erp/accounts` -> `Reconciliation` detects `#021226001` excess (`1 Mismatch`), `Settled` button disabled
   - `/erp/cutting`, `/erp/stitching`, `/erp/qc`, `/erp/dispatch`, `/erp/tailors`, `/erp/reports`, `/erp/dashboard` -> stage counts consistent, `0` failed requests, `0` `/api/commerce/auth/me` calls on `/erp/*`.

---

## 3. Deterministic Rollback Procedure (If Any Smoke Check or Boot Fails)

1. **Application Rollback:**
   - Switch symlink / restore previous backed-up `dist/` + `server/` directory (`release_prev_<date>`) on Hostinger while keeping persistent `.env` and `MEDIA_STORAGE_ROOT` intact.
   - Run `npm ci && npx prisma generate` (matching previous commit SHA `77707be` or prior release tag) and restart Node.js via Hostinger hPanel / PM2.
2. **Database Rollback (Only If Migration Caused Incompatibility):**
   - Note that `20261206000003_auth_sessions` only adds `auth_sessions` and is backward-compatible with older application versions (does not drop or alter existing `orders`/`payments`/`customers` columns). Therefore, application rollback alone works without destructive DB rollbacks.
   - If catastrophic DB corruption ever occurred, restore the pre-deploy `mysqldump` snapshot into a verified target after stopping writes, verify counts, and restart.
3. **Media Preservation Guarantee:**
   - Because `MEDIA_STORAGE_ROOT` sits strictly outside `hbuilds` and `public_html`, neither deploy nor rollback ever deletes uploaded images or PDFs.

---

# GIRIRAJ CITY GARMENTS — STAGE 5 FINAL RELEASE DECISION

## Formal Classification: **CONDITIONALLY READY**

*(Neither `NOT READY` — because Stage 5 application code, concurrency/payment integrity, pipeline workflow, security logic, and all 40 test suites passed cleanly — nor `READY FOR APPROVED PRODUCTION DEPLOYMENT` until the 4 mandatory pre-deploy operational blockers below are closed.)*

---

## 1. Evidence Backing Code Readiness
- **TypeScript & Build:** `npx tsc --noEmit` (`0` errors) and `npm run build` (`vite build`, `2278` modules) passed cleanly after final edits.
- **Full Automated Test Reproduction (`task-21003`):** Executed `npx vitest run --no-file-parallelism` against isolated MariaDB (`TEST_DATABASE_URL`) — **`40/40` test files passed, `231/231` tests passed (`193.36s`)**.
- **Audit Scope Verified Clean:** Transactional payment row locks & reconciliation ([paymentIntegrityService.ts](file:///e:/Garments/server/services/paymentIntegrityService.ts), [erpAnalyticsService.ts](file:///e:/Garments/server/services/erpAnalyticsService.ts)), `BigInt` security events fix ([sessionRoutes.ts](file:///e:/Garments/server/routes/sessionRoutes.ts)), 3-domain session isolation & token reuse revocation ([authSessionService.ts](file:///e:/Garments/server/services/authSessionService.ts)), unified stage queues & `ProductionJob` sync ([pipelineStage.ts](file:///e:/Garments/src/utils/pipelineStage.ts), [productionJobService.ts](file:///e:/Garments/server/services/productionJobService.ts)), QC unchecked defaults & Dispatch QC gate, Tailor badge/heading fixes, storefront PIN/checkout config & route aliases (`/login`, `/register`, `/tailoring/appointment`), global Garamond font scale & `0px` table overflow across viewports.

---

## 2. Mandatory Pre-Deploy Blockers (Must Clear Before Setting Status to Ready)

| # | Severity | Blocker Description & Actual Evidence | Impact If Released As-Is | Required Closure Action |
|---|---|---|---|---|
| **B-1** | **Critical** | **`COMMERCE_JWT_SECRET` absent in local `.env` (`task-20975`)**; host `.env` not directly readable from local workspace. | If `COMMERCE_JWT_SECRET` (`>= 24` chars, independent of `JWT_SECRET`) is missing on Hostinger in `NODE_ENV=production`, `assertProductionAuthSafety()` throws `FATAL SECURITY ERROR` and crashes startup. | Verify/set strong distinct `JWT_SECRET`, `COMMERCE_JWT_SECRET`, `NODE_ENV=production`, `ALLOWED_ORIGINS`, and `MEDIA_STORAGE_ROOT` on Hostinger before restart. |
| **B-2** | **High** | **Prisma migration `20261206000003_auth_sessions` unapplied on `u728224207_City_garments`** (`npx prisma migrate status` exited `1`, `task-20977`). | Migration state drift between codebase and production database schema history. | Execute non-destructive `npx prisma migrate deploy` immediately after pre-deploy SQL backup (or reconcile cleanly if `auth_sessions` already exists from runtime check). |
| **B-3** | **High** | **No native SQL (`mysqldump`) backup & disposable restore test executed yet** (`STAGE4_BACKUP_DIR` unset, no `.private_backups/` directory locally; `backupService.ts` only creates JSON snapshots). | Lack of tested, restorable point-in-time production SQL recovery point before deployment. | Perform full `mysqldump` export of `u728224207_City_garments`, test-restore it into a disposable test DB, and verify row counts. |
| **B-4** | **High** | **Uncommitted Git working tree** (`>150` Stage 4/5 files ahead of commit `77707be`, `task-20974`), plus unverified live `MEDIA_STORAGE_ROOT` directory on Hostinger host. | Cannot roll back cleanly to a tagged commit or guarantee Hostinger file-vault persistence without verifying the exact production mount path outside `hbuilds`/`public_html`. | Commit and tag the audited tree; confirm Hostinger `MEDIA_STORAGE_ROOT` path permissions outside `hbuilds`/`public_html`. |

---

## 3. Pending Owner / Business Decisions (Non-Code Configuration)
1. **Historical Order `#021226001` Excess Payment (`₹650` overpayment):** Preserved untouched in MariaDB and flagged under Reconciliation; decide accounting disposition (refund / credit note / note).
2. **Catalogue Pricing (`45/45` items at `price: 0` `Custom Quote`):** Intentionally preserved as `Custom Quote`; price ready-to-wear SKUs when ready.
3. **Inactive Tailors (`T-001`..`T-004`, `active: false`):** Reactivate from `/erp/tailors` if returning to capacity.
4. **Live Payment Gateway (`Razorpay`), COD & WATI v3 WhatsApp Integration:** Confirm Hostinger `RAZORPAY_*` keys/COD bounds, and confirm whether WATI API v3 (`live-mt-server.wati.io/api/ext/v3`) should be integrated into [whatsappBusinessService.ts](file:///e:/Garments/server/services/whatsappBusinessService.ts) once `+1 479-802-4855` sandbox opt-in is complete.
5. **Production `/commerce/*` Exposure:** Live production currently returns `404` on `/commerce/dashboard`; confirm whether `/commerce/*` routes go live on the same deployment.

---

## 4. Next Step (Waiting for Explicit Approval)
**No production deployment, DB migration, or further code edits will start automatically.** Once you confirm the Hostinger `.env`/backup blockers (`B-1`..`B-4`) and any business decisions above and give explicit approval, deployment can follow [GCG_STAGE5_DEPLOYMENT_AND_ROLLBACK_PLAN.md](file:///e:/Garments/GCG_STAGE5_DEPLOYMENT_AND_ROLLBACK_PLAN.md).
