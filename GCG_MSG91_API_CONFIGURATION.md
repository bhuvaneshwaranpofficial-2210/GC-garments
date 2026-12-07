# GCG MSG91 API Configuration Guide

*(Environment variable **names only** — never commit or expose secret values in frontend code, logs, or documentation.)*

## 1. Required Server-Side Environment Variables
- `MSG91_AUTH_KEY` — MSG91 API authentication key sent in the `authkey` request header.
- `MSG91_WHATSAPP_INTEGRATION_ID` — Official WhatsApp Business phone number integrated in MSG91 (with country code, without `+`, e.g. `919XXXXXXXXX`).
- `MSG91_WHATSAPP_NAMESPACE` — Optional template namespace if required by the MSG91/Meta template setup.
- `MSG91_WEBHOOK_SECRET` — Shared secret / HMAC key used to authenticate incoming `POST /api/whatsapp/webhooks/msg91` delivery webhooks.

## 2. Official MSG91 Endpoints Used
- **Bulk / Single Outbound Template Message:**  
  `POST https://control.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk`
- **Template List & Synchronization:**  
  `GET https://control.msg91.com/api/v5/whatsapp/get-template-client/{integrated_number}`
- **GCG Webhook Receiver:**  
  `POST /api/whatsapp/webhooks/msg91` (verified via `x-msg91-webhook-secret`, `x-webhook-secret`, `authorization`, or `x-msg91-signature` HMAC-SHA256; responds `200 OK` within 8 seconds).

## 3. Security & Role Permissions
- `SUPER_ADMIN` / `OWNER`: Provider settings, connection test, template sync, large campaign approval, sending, cancellation, and cost reports.
- `BRANCH_MANAGER`: Create campaigns, preview recipients/costs, submit for approval, send within permissions.
- `FRONT_DESK`: Individual permitted service notifications only (`403 Forbidden` on bulk campaign creation).
