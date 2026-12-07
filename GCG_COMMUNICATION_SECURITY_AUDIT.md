# GIRIRAJ CITY GARMENTS — COMMUNICATION SECURITY AUDIT

## 1. Verified Security Controls
- **No Frontend Secrets:** `WAAPI_API_TOKEN`, `WAAPI_WEBHOOK_TOKEN`, `MSG91_AUTH_KEY`, and `SMTP_PASSWORD` remain strictly server-side in `.env` and are never returned by `/api/communication/providers/health` or `/api/auth/otp/config`.
- **RBAC Enforcement:** Admin-only WAAPI QR/reconnect/test-send/send-document endpoints require `requireAuth` + `requirePermission('admin')`.
- **Webhook Authenticity & Replay Protection:** `POST /api/webhooks/waapi/:webhookToken` uses `crypto.timingSafeEqual` against `WAAPI_WEBHOOK_TOKEN` (>= 16 chars) and deduplicates via `webhookEventId` on `WhatsappMessage` & `NotificationLog`. *(Compensating control documented for WAAPI's lack of native HMAC payload signatures.)*
- **Private PDF Protection:** `/api/whatsapp/waapi/send-document` validates order existence and transmits PDFs via `mediaBase64` directly to WAAPI rather than exposing unauthenticated public PDF URLs.
- **No Cross-Provider Failover & Unknown-Outcome Guard:** `UNKNOWN_OUTCOME` sends are marked `retryable: false` and never auto-failover to another provider.
