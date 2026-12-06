# GIRIRAJ CITY GARMENTS — STAGE 6 WHATSAPP PRODUCTION REPORT

**Repository:** `E:\Garments`  
**Primary Provider Strategy:** Meta WhatsApp Cloud API Direct (`server/services/whatsapp/metaProvider.ts`)  
**Optional Fallback Retained:** WATI Adapter (`server/services/whatsapp/watiProvider.ts`)  
**Current Env Safety Guardrails:** `WHATSAPP_AUTOMATION_ENABLED=false`, `WHATSAPP_DRY_RUN=true`  

---

## 1. Stage 6 Enhancements on Top of Phase 14 Architecture

1. **Automated Transient Failure Retry Worker (`server/services/prioritySchedulerService.ts`):**
   - Added `runNotificationRetrySweep()` inside the ERP scheduler tick to query `NotificationLog` rows with `status: 'FAILED'`, `attempts < 3`, and `nextRetryAt <= now`.
   - Calls `retryWhatsAppNotification(notificationId)` (`server/services/whatsapp/whatsappOutboxService.ts`), which checks consent (`canSendWhatsApp`) and queries provider message status before resending on `UNKNOWN_OUTCOME` / `SERVER_ERROR` / `ACCEPTED` records to avoid duplicate customer messages.
2. **48-Hour Post-Delivery Review Invites (`server/services/abandonedCartService.ts`):**
   - `runPostDeliveryReviewInviteSweep()` targets delivered `CommerceOrder` records (`>= 48h` post-delivery), checks `canSendWhatsApp(phone, 'MARKETING')` / opt-out status, records `PostDeliveryReviewInvite` (`orderId` unique key) to prevent duplicates, and respects `WHATSAPP_DRY_RUN=true` / `WHATSAPP_AUTOMATION_ENABLED=false`.
3. **Staff Inbox AI Triage & Reply Suggestions (`server/services/aiAssistantService.ts`, `server/routes/aiAssistantRoutes.ts`):**
   - `POST /api/erp/whatsapp/inbox/conversations/:conversationId/suggest-reply` classifies inbound inquiry intent (`ORDER_STATUS`, `TAILORING_APPOINTMENT`, `BULK_ENQUIRY`, `RETURN_REFUND`, `PRICING_AVAILABILITY`, `GENERAL_SUPPORT`), inspects linked `Order` / `CommerceOrder` status, and generates a draft reply (`autoSent: false`, `requiresStaffApproval: true`). Staff must explicitly review and send messages from the ERP Inbox UI.

---

## 2. Production Safeguards Preserved

- Live WhatsApp dispatch remains **disabled** (`WHATSAPP_AUTOMATION_ENABLED=false`, `WHATSAPP_DRY_RUN=true`) until owner sign-off and production credential provisioning.
- Opt-out / `STOP` webhook enforcement, consent auditing (`WhatsappConsent`), fail-closed webhook HMAC-SHA256 verification (`X-Hub-Signature-256`), and monotonic message status progression (`QUEUED -> ACCEPTED -> SENT -> DELIVERED -> READ`) verified intact across existing Phase 12 & Phase 14 suites.
