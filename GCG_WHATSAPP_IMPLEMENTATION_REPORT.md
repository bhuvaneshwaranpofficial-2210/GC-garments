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
