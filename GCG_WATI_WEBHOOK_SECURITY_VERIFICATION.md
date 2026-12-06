# Giriraj City Garments — WATI Webhook Security Verification

**Date:** 2026-12-07  
**WATI Tenant:** `10308319` (`Wati Sandbox`, channel `14798024855`)  
**Existing WATI Webhook Inspected:** `6b15963eda45aa04dc15381e` (`https://girirajcitygarments.com/`, status `Enabled`, event types `["message","sentMessageDELIVERED","sentMessageREAD"]`)

---

## 1. Ground-Truth Finding: Ordinary WATI Webhook Capability vs Astra Gateway

Inspection of WATI MCP schemas (`wati_get_webhook`, `wati_subscribe`, `wati_update_webhook`) and live webhook `6b15963eda45aa04dc15381e` confirmed:

1. Ordinary WATI WhatsApp webhooks only configure `{ url, event_types, status }` (`Enabled` / `Disabled`).
2. Ordinary WATI WhatsApp webhooks do **not** configure a shared secret and do **not** emit a documented `x-hub-signature-256` HMAC header or timestamp header. (Secret HMAC signatures returned once at registration apply to WATI Astra Gateway webhooks, not ordinary channel webhooks.)
3. Relying on an invented `x-hub-signature-256` header for `/api/webhooks/wati` would therefore reject genuine WATI delivery and status callbacks with HTTP `401`.

**Decision:** Replace the unsupported HMAC assumption on the WATI provider with a fail-closed high-entropy **Secret URL Token** endpoint, while leaving `MetaCloudWhatsAppProvider`'s own `x-hub-signature-256` HMAC verification untouched for Meta Cloud fallback.

---

## 2. Implemented WATI Webhook Security Controls

| Control | Implementation Details | Source File |
| :--- | :--- | :--- |
| **Secret URL Token Route** | Accepts callbacks at `POST /api/webhooks/wati/:webhookToken`; bare `POST /api/webhooks/wati` is fail-closed (`401`). | `server/routes/whatsappAutomationRoutes.ts` |
| **Minimum Entropy Gate** | Rejects all requests (`401`) unless `WATI_WEBHOOK_URL_TOKEN` is configured and at least **32 characters** long. | `server/services/whatsapp/watiProvider.ts` (`verifyWebhook`), `whatsappConfig.ts` |
| **Constant-Time Verification** | Compares SHA-256 digests of `WATI_WEBHOOK_URL_TOKEN` and URL `:webhookToken` via `crypto.timingSafeEqual`. | `server/services/whatsapp/watiProvider.ts` |
| **Per-IP Rate Limiting** | Applies `createRateLimiter(120, 60 * 1000)` to WATI webhook routes to mitigate brute-force/flooding. | `server/routes/whatsappAutomationRoutes.ts`, `server/middleware/auth.ts` |
| **Log & Error Redaction** | Redacts `/webhooks/wati/<token>` to `/webhooks/wati/[REDACTED]` in server error logs; error responses never echo configured secrets. | `server/middleware/errorHandler.ts` |
| **Safe Admin Diagnostics** | `/api/erp/whatsapp/status` (restricted to `SUPER_ADMIN`/`OWNER`) returns `webhookAuthMechanism: 'SECRET_URL_TOKEN'` and boolean `webhookSecretConfigured` — zero secret values exposed. | `server/routes/whatsappAutomationRoutes.ts` |
| **Replay & Status Integrity** | Deduplicates callbacks by `webhookEventId`, preserves raw payload snapshot in `providerPayloadJson`, and enforces monotonic status rank (`READ > DELIVERED > SENT > ACCEPTED`). | `server/routes/whatsappAutomationRoutes.ts` |

---

## 3. Verified Security Test Cases (`tests/watiWhatsAppAutomation.test.ts`)

Verified against isolated `u728224207_City_test` inside the 41/41 Vitest run:

- Bare `POST /api/webhooks/wati` without token -> returns **HTTP `401`**.
- Invalid token `POST /api/webhooks/wati/wrong_token_value_...` -> returns **HTTP `401`** and response body does not contain configured `WATI_WEBHOOK_URL_TOKEN`.
- Short / unconfigured server token (`WATI_WEBHOOK_URL_TOKEN='too-short'`) -> fails closed with **HTTP `401`**.
- Valid `POST /api/webhooks/wati/<token>` -> returns **HTTP `200`**, correlates via `whatsappMessageId` or `localMessageId`, updates `DELIVERED` / `READ` / `SENT`, and handles inbound `STOP` opt-out.
- Duplicate `webhookEventId` replay -> returns **HTTP `200`** with `{ deduplicated: true }` without double-mutating state.
- Out-of-order `sentMessageDELIVERED` after `sentMessageREAD_bsuid` -> `NotificationLog.status` stays `READ`.
- Failure event (`templateMessageFailed`) -> persists `failedCode` & `failedDetail` (`lastError` and `providerPayloadJson`).
- Non-admin & unauthenticated requests to `/api/erp/whatsapp/status` -> rejected (`401` / `403`); authorized `SUPER_ADMIN` response never leaks `WATI_API_TOKEN` or `WATI_WEBHOOK_URL_TOKEN`.

---

## 4. Production Deployment Note for Existing WATI Webhook

- Existing webhook `6b15963eda45aa04dc15381e` currently points to `https://girirajcitygarments.com/` (root URL) with `["message","sentMessageDELIVERED","sentMessageREAD"]`.
- **Phase 13 preserved `6b15963eda45aa04dc15381e` untouched.**
- During controlled cutover, after generating a high-entropy `>= 32` character `WATI_WEBHOOK_URL_TOKEN` in production `.env` and deploying the release, the owner/operator must update webhook `6b15963eda45aa04dc15381e` in WATI to:
  `https://girirajcitygarments.com/api/webhooks/wati/<WATI_WEBHOOK_URL_TOKEN>`
  and include `templateMessageSent_v2`, `sentMessageDELIVERED_v2`, `sentMessageREAD_v2`, `templateMessageFailed`, and `sessionMessageFailed` alongside `message`.
