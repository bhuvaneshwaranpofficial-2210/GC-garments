# Giriraj City Garments — Meta WhatsApp Cloud API Technical Audit

**Date:** 2026-12-07  
**Repository:** `E:\Garments`  
**Primary Provider Decision:** Meta WhatsApp Cloud API Direct (`WHATSAPP_PROVIDER=meta`)  
**Secondary Provider Preserved:** WATI API v3 (`WHATSAPP_PROVIDER=wati`)

---

## 1. Strategic Objective

Transition Giriraj City Garments from a paid third-party WhatsApp SaaS subscription (WATI) to direct ownership over its Meta WhatsApp Cloud API integration, team inbox (`/erp/whatsapp-inbox`), delivery tracking, customer consent (`WhatsappConsent`), and cost analytics—while retaining the tested WATI adapter as an optional switchable secondary provider.

---

## 2. Official Meta Cloud API & Graph API Findings

| Area | Legacy Assumption (Phase 12) | Current Official Meta Contract (Verified 2026-12-07) | Phase 14 Resolution |
| :--- | :--- | :--- | :--- |
| **Graph API Version** | Hardcoded `v19.0` inside `metaProvider.ts` | Current Meta Graph API release **`v27.0`** | Externalized to `META_GRAPH_API_VERSION` (validated `^v\d+\.\d+$`, default `v27.0`) |
| **Messaging Endpoint** | `POST /v19.0/{PHONE_NUMBER_ID}/messages` | `POST https://graph.facebook.com/{META_GRAPH_API_VERSION}/{PHONE_NUMBER_ID}/messages` | Updated both template and session/media/interactive sends |
| **Authorization Model** | `WHATSAPP_API_TOKEN` | Permanent **System User Access Token** (`META_WHATSAPP_ACCESS_TOKEN` preferred, `WHATSAPP_API_TOKEN` fallback) | Added Meta Direct env vars + startup diagnostics |
| **WABA & Phone Identity** | Phone Number ID only | **Phone Number ID** (`META_WHATSAPP_PHONE_NUMBER_ID`) + **WhatsApp Business Account ID** (`META_WHATSAPP_BUSINESS_ACCOUNT_ID`) | Both tracked cleanly in config and `/api/erp/whatsapp/status` telemetry |
| **Health Inspection** | Presence check only | Authenticated `GET /{version}/{PHONE_NUMBER_ID}?fields=display_phone_number,verified_name,quality_rating` | Implemented in `MetaCloudWhatsAppProvider.getProviderHealth()` & `testConnection()` |
| **Webhook Challenge (GET)** | Documented only | `GET /api/webhooks/meta` validating `hub.mode=subscribe` & `hub.verify_token` (`META_WEBHOOK_VERIFY_TOKEN`), echoing `hub.challenge` | Implemented timing-safe verification challenge handler |
| **Webhook Signature (POST)** | Shared generic route check | Dedicated `POST /api/webhooks/meta` preserving original `rawBody`, checking `X-Hub-Signature-256` HMAC-SHA256 using `META_APP_SECRET` + `crypto.timingSafeEqual` | Dedicated Meta endpoint independent from WATI URL-token webhook |
| **24-Hour Customer Service Window** | No inbox enforcement | Free-form text/image/document/interactive replies permitted **only** while an active 24h customer-initiated window is open; expired windows require **approved templates** | Enforced server-side in `whatsappInboxService.ts` (`409 SERVICE_WINDOW_EXPIRED`) |
| **Required Meta Permissions** | Generic bearer assumption | `whatsapp_business_messaging`, `whatsapp_business_management`, `business_management` on Meta System User token | Documented in owner onboarding checklist |
| **Error Classification** | Basic HTTP fallback | Official Cloud API codes (`190` OAuth/Auth, `10/200/294` Permission, `130429/80007/4` Rate Limit, `132000-132099` Template, `131047` 24h Window Expired, `131026/131030` Invalid Recipient) | Added numeric Meta error-code mapping in `metaProvider.ts` |

---

## 3. On-Premises API & Coexistence Observations

- Meta's On-Premises WhatsApp Business API client is phased out; **Cloud API** is the canonical direct integration path.
- If Giriraj City Garments' business phone number is currently connected to the **WhatsApp Business App** or **WATI**, onboarding must follow Meta's official migration/coexistence steps rather than abruptly deregistering or disconnecting the live phone number.
- Marketing automation remains **disabled by default**; legitimate transactional updates remain in **Utility** templates pending Meta approval.
