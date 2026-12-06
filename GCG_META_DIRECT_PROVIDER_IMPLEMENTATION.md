# Giriraj City Garments — Meta Direct Provider Implementation

**Date:** 2026-12-07  
**Module:** `server/services/whatsapp/metaProvider.ts`  
**Config Module:** `server/services/whatsapp/whatsappConfig.ts`  
**Outbox Orchestrator:** `server/services/whatsapp/whatsappOutboxService.ts`

---

## 1. Architecture Summary

- **Single Active Provider per Environment:** Runtime switches cleanly between `'meta'` (recommended default) and `'wati'` (optional retained secondary adapter) via `getActiveWhatsAppProvider()`.
- **Zero Automatic Cross-Provider Fallback:** A failed Meta Cloud API request never silently falls back to WATI (or vice versa), preventing duplicate billable sends or consent confusion.
- **No Replay on Provider Switching:** Existing `NotificationLog` rows preserve their historical `provider` (`WATI` or `META`) and status (`ACCEPTED`/`SENT`/`DELIVERED`/`READ`), and `retryWhatsAppNotification()` explicitly refuses replaying already-accepted messages.
- **Controlled `SUPER_ADMIN` Provider Switching:** Switching provider via `PUT /api/erp/whatsapp/config` requires role `SUPER_ADMIN` (`403` otherwise) and explicit `confirmProviderSwitch: true` (`400` otherwise).

---

## 2. Implemented Methods in `MetaCloudWhatsAppProvider`

1. `sendTemplateMessage(req)`: Calls `POST https://graph.facebook.com/{version}/{phoneNumberId}/messages` with `messaging_product: 'whatsapp'`, `type: 'template'`, language code, and ordered body parameters. Maps HTTP 2xx + `messages[0].id` to `status: 'ACCEPTED'` (never premature `DELIVERED`).
2. `sendSessionMessage(req)`: Supports free-form text (`type: 'text'`), interactive quick-reply buttons (`type: 'interactive'`), images (`type: 'image'`), and documents (`type: 'document'`) inside open 24-hour customer service windows.
3. `getProviderHealth()` & `testConnection()`: Performs authenticated `GET https://graph.facebook.com/{version}/{phoneNumberId}?fields=display_phone_number,verified_name,quality_rating` and surfaces Meta verification/quality state without ever leaking tokens.
4. `getMessageStatus(providerMessageId)`: Reconciles asynchronous delivery/read/failed state from persisted webhook callbacks in `NotificationLog` / `WhatsappMessage` so unknown network outcomes are checked before any retry.
5. `normalizeProviderResponse(rawResponse, httpStatus)`: Parses Meta `messages[0].id` and maps Meta Graph API error codes (`190`, `10/200/294`, `130429/80007/4`, `132000–132099`, `131047`, `131026/131030`) + `5xx`/network faults (`unknownOutcome: true`).
6. `verifyWebhook(input)`: Validates raw-body `X-Hub-Signature-256` HMAC-SHA256 digest using `META_APP_SECRET` (`WHATSAPP_APP_SECRET` fallback) with `crypto.timingSafeEqual`.

---

## 3. Environment Variables (`.env.example`)

```env
WHATSAPP_PROVIDER=meta
WHATSAPP_AUTOMATION_ENABLED=false
WHATSAPP_DRY_RUN=true

META_GRAPH_API_VERSION=v27.0
# META_WHATSAPP_ACCESS_TOKEN=
# META_WHATSAPP_PHONE_NUMBER_ID=
# META_WHATSAPP_BUSINESS_ACCOUNT_ID=
# META_APP_SECRET=
# META_WEBHOOK_VERIFY_TOKEN=
```

All credential values remain strictly server-side and are never serialized to frontend responses or git commits.
