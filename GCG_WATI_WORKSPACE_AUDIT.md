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
