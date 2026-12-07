# WAAPI INTEGRATION PLAN (HALTED AT PHASE 2 / PHASE 6 GATE)

## 1. Gate Evaluation
Phase 6 explicitly states:
> *"Only proceed if WAAPI passes the official connection, security and reliability requirements."*  
> *"If the connection is unofficial, insecure or lacks reliable webhook delivery, stop before production integration and document the blockers."*

Because WAAPI failed Phase 2 (**unofficial QR/pairing-code WhatsApp Web automation**, **no Meta Business Portfolio / WABA**, **no template approval**, **no webhook HMAC signing secret**), **no `waapiProvider.ts` or ERP/inbox integration was implemented**.

## 2. Preserved Production Path (MSG91 + Direct Meta Cloud API)
GCG should continue using its already-implemented official integrations:
- **Primary Official BSP:** `server/services/whatsapp/msg91Provider.ts` (live integrated number `919489933756`, 10 Utility templates submitted, `whatsappCampaignService.ts` bulk system ready).
- **Direct Official Cloud API:** `server/services/whatsapp/metaProvider.ts` (HMAC `X-Hub-Signature-256` verified, official Meta Graph API).
- **Inbox & Automation:** Existing `/erp/whatsapp-inbox` (`WhatsappConversation`, `WhatsappMessage`) and `NotificationLog` idempotency pipeline.
