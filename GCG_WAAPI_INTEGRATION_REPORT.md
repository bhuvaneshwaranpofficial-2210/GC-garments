# GIRIRAJ CITY GARMENTS — WAAPI QR WHATSAPP INTEGRATION REPORT

**Status:** `IMPLEMENTED` · `TESTED` · `CONFIGURATION_PENDING` (requires `WAAPI_API_TOKEN`, `WAAPI_INSTANCE_ID`, `WAAPI_WEBHOOK_TOKEN`, `WAAPI_ENABLED=true`, and QR scan)

## 1. Implementation Summary
- **`server/services/whatsapp/waapiProvider.ts` (`WaapiQrWhatsAppProvider`):**
  - QR Session management: `getSessionStatus()`, `getQrCode()`, `rebootInstance()`, `logoutInstance()`, mapped to `DISCONNECTED`, `QR_REQUIRED`, `CONNECTING`, `CONNECTED`, `SESSION_EXPIRED`, `CONNECTION_ERROR`.
  - Messaging: `sendTemplate()`, `sendSessionMessage()`, `sendDocumentBase64()` (sends PDF invoices/receipts via base64 without exposing private PDFs on public URLs).
  - Retry Protection: Timeouts and 5xx responses return `unknownOutcome: true, retryable: false, failureCategory: 'UNKNOWN_OUTCOME'` so uncertain sends are flagged for reconciliation rather than blindly resent.
- **Inbox & ERP Integration (`server/routes/whatsappAutomationRoutes.ts`):**
  - `POST /api/webhooks/waapi/:webhookToken` (timing-safe token verification, `STOP` opt-out, deduplication via `webhookEventId`, feeds existing `WhatsappConversation` & `WhatsappMessage`).
  - Admin controls: `GET /api/whatsapp/waapi/status`, `GET /api/whatsapp/waapi/qr`, `POST /api/whatsapp/waapi/reconnect`, `POST /api/whatsapp/waapi/test-send`, `POST /api/whatsapp/waapi/send-document`.
  - ERP UI (`src/modules/whatsapp/CustomerCommunicationView.tsx`): 3-channel provider health cards + WAAPI QR display, Reconnect, and internal Test Send.
