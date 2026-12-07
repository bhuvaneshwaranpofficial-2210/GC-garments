# GCG MSG91 Implementation Report

**Repository:** `E:\Garments`  
**Module:** ERP Customer Communication (`CUSTOMER_COMMUNICATION` — `/erp/customer-communication`)

---

## 1. Database Changes (`prisma/schema.prisma` & `prisma/migrations/20261207000004_msg91_whatsapp_campaigns/migration.sql`)
Added 4 additive tables while reusing `WhatsappConsent`, `WhatsappRateCard`, `NotificationLog`, `Customer`, `Order`, and `ActivityLog`:
- `whatsapp_templates` (`WhatsAppTemplate`) — unique `(provider, templateName, language)`
- `whatsapp_campaigns` (`WhatsAppCampaign`) — unique `idempotencyKey`
- `whatsapp_campaign_recipients` (`WhatsAppCampaignRecipient`) — unique `(campaignId, normalizedPhone)` and `idempotencyKey`, FK cascade to `WhatsAppCampaign`
- `whatsapp_message_events` (`WhatsAppMessageEvent`) — unique `webhookEventId`

*(Note: No production migrations were executed; isolated test DB tables are initialized safely via migration SQL / `ensureWhatsAppCampaignTables()`.)*

---

## 2. Backend Services & API Endpoints
- **`server/services/whatsapp/msg91Provider.ts` (`Msg91WhatsAppProvider`)**:
  - `POST https://control.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk`
  - `GET https://control.msg91.com/api/v5/whatsapp/get-template-client/{integrated_number}`
  - Server-side `authkey` header authentication, batch request ID tracking, `UNKNOWN_OUTCOME` timeout protection, and timing-safe `verifyWebhook()`.
- **`server/services/whatsapp/whatsappCampaignService.ts`**:
  - Live DB customer selection (`selectEligibleCustomers`) with up-to-date `Customer.primaryPhone` and `WhatsappConsent` enforcement.
  - CSV contact import validation & preview (`previewImportedContacts`) — never auto-grants marketing consent.
  - Meta template category & promotional-language policy guard (`validateTemplateClassification`).
  - Rate-card cost estimation (`estimateCampaignCost` via `WhatsappRateCard`).
  - Batch sending engine (`processCampaignBatches`) with pause, resume, cancel (`QUEUED`), safe retry (`FAILED` only, never `UNKNOWN`), and webhook event deduplication (`handleMsg91WebhookPayload`).
- **`server/routes/whatsappCampaignRoutes.ts`** mounted in `server/index.ts`:
  - `GET /api/whatsapp/campaigns/dashboard`
  - `POST /api/whatsapp/campaigns/customers/preview`
  - `POST /api/whatsapp/campaigns/csv/preview`
  - `GET /api/whatsapp/campaigns/templates`, `POST /api/whatsapp/campaigns/templates/sync`, `POST /api/whatsapp/campaigns/templates/validate`
  - `POST /api/whatsapp/campaigns/estimate`
  - `GET /api/whatsapp/campaigns`, `GET /api/whatsapp/campaigns/:campaignId`, `POST /api/whatsapp/campaigns`
  - `POST /api/whatsapp/campaigns/:campaignId/{approve,send,pause,resume,cancel,retry-failed}`
  - `GET /api/whatsapp/campaigns/cost-report`, `GET /api/whatsapp/campaigns/provider-settings`, `POST /api/whatsapp/campaigns/provider-settings/test`
  - `POST /api/whatsapp/webhooks/msg91`

---

## 3. Frontend ERP Menu (`src/modules/whatsapp/CustomerCommunicationView.tsx`)
Wired `CUSTOMER_COMMUNICATION` into `SidebarNav.tsx`, `ErpUiContext.tsx`, `seoConfig.ts`, `rbac.ts`, `Header.tsx`, and `App.tsx` with all **12 subsections** and the **7-step Bulk Campaign Wizard** using the Cacao × Ember × Saffron Morphism theme.
