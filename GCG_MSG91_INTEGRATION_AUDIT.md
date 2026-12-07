# GCG MSG91 Integration Audit

**Repository:** `E:\Garments`  
**Audit Scope:** Existing WhatsApp, Consent, Cost, Inbox, Template & Campaign Architecture prior to MSG91 Integration

---

## 1. Existing Architecture Audited

1. **Provider Abstraction (`server/services/whatsapp/types.ts`, `server/services/whatsapp/whatsappOutboxService.ts`)**
   - Existing `WhatsAppProvider` interface supported `meta` (`MetaCloudWhatsAppProvider` in `server/services/whatsapp/metaProvider.ts`) and `wati` (`WatiApiV3Provider` in `server/services/whatsapp/watiProvider.ts`).
   - Outbox dispatch used `NotificationLog.idempotencyKey @unique` and `unknownOutcome` safety guards.

2. **Database Models (`prisma/schema.prisma`)**
   - `NotificationLog` (`notification_logs`): Per-order automated lifecycle notifications.
   - `WhatsappConsent` (`whatsapp_consents`): `normalizedPhone @unique`, `transactionalOptIn`, `marketingOptIn`, `optOutTimestamp`, `consentSource`, `auditHistoryJson`.
   - `WhatsappConversation` & `WhatsappMessage`: Native `/erp/whatsapp-inbox` (`src/modules/whatsapp/WhatsAppInboxView.tsx`).
   - `WhatsappRateCard` (`whatsapp_rate_cards`): Configurable India INR rate cards (`marketingRate`, `utilityRate`, `authenticationRate`, `serviceRate`, `taxRatePercent`, `bspPlatformFeeMonthly`).

3. **Runtime Config & Routes (`server/services/whatsapp/whatsappConfig.ts`, `server/routes/whatsappAutomationRoutes.ts`)**
   - 11 Utility lifecycle events stored in `site_contents` (`WHATSAPP_AUTOMATION_CONFIG`).
   - Existing regression suites: `tests/metaWhatsAppDirectAndInbox.test.ts` and `tests/watiWhatsAppAutomation.test.ts`.

---

## 2. Gaps Identified & Preserved Boundaries

- **Gaps:** No `MSG91Provider`, no bulk campaign queue/batching engine, no CSV/Excel recipient import & preview, no promotional-language Utility policy guard, no MSG91 webhook ingestion, and no dedicated `Customer Communication` ERP menu.
- **Preserved:** Meta Cloud API Direct, WATI, native `/erp/whatsapp-inbox`, existing `WhatsappConsent` records, existing order lifecycle, billing calculations, and A4 print layouts were all preserved untouched.
