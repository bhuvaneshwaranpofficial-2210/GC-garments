# Giriraj City Garments — Meta Webhook Security Report

**Date:** 2026-12-07  
**Routes:** `GET /api/webhooks/meta`, `POST /api/webhooks/meta` (`server/routes/whatsappAutomationRoutes.ts`)  
**WATI Webhook Separation:** `POST /api/webhooks/wati/:webhookToken` preserved untouched on independent secret-URL auth.

---

## 1. Meta Webhook Authentication & Transport Security

| Mechanism | Verification Rule | Enforcement |
| :--- | :--- | :--- |
| **`GET /api/webhooks/meta`** | Checks `hub.mode === 'subscribe'`, non-empty `hub.challenge`, and timing-safe match of `hub.verify_token` against `META_WEBHOOK_VERIFY_TOKEN`. | Returns plain-text `hub.challenge` (`200`) on valid match; fails closed (`403`) when token mismatches or server token is unset. |
| **`POST /api/webhooks/meta`** | Reads untouched `req.rawBody` captured in Express `json({ verify })` middleware, computes HMAC-SHA256 over raw bytes using `META_APP_SECRET`, and verifies `X-Hub-Signature-256` via `crypto.timingSafeEqual`. | Rejects missing, malformed, or mismatched signatures with HTTP **`401`** before any DB mutation occurs. |
| **Rate Limiting** | Applies `createRateLimiter(120, 60 * 1000)` (`120` requests/min per IP) on `/webhooks/meta`. | Mitigates callback flood or signature-brute-force attacks (`429`). |

---

## 2. Durable Processing, Deduplication & Out-of-Order Guarantees

1. **Durable Commit Before Acknowledge:** `POST /api/webhooks/meta` persists status transitions, customer `STOP`/`UNSUBSCRIBE` opt-outs, and inbound `WhatsappMessage`/`WhatsappConversation` rows before returning `200 OK`.
2. **Webhook Replay Deduplication:**
   - Status events compute deterministic `webhookEventId = META_STATUS:{wamid}:{status}:{timestamp}`.
   - Inbound messages compute `webhookEventId = META_INBOUND:{wamid}`.
   - Repeated deliveries matching existing `NotificationLog.webhookEventId` or `WhatsappMessage.webhookEventId` are skipped cleanly (`deduplicatedCount` incremented).
3. **Out-of-Order Monotonic Status Guard:** Enforces rank order `READ (6) > DELIVERED (5) > SENT (4) > ACCEPTED (3) > PROCESSING (2) > QUEUED (1)`. A delayed `delivered` webhook arriving after `read` cannot downgrade `NotificationLog.status` or `WhatsappMessage.deliveryStatus`.
4. **Failure Error Persistence:** `failed` webhook statuses capture Meta `errors[].code` and `errors[].title`/`message` into `lastError` and `errorDetail`.
5. **Opt-Out Enforcement:** Inbound `STOP` / `UNSUBSCRIBE` triggers immediate `recordOptOut()` suppression inside `WhatsappConsent`.
