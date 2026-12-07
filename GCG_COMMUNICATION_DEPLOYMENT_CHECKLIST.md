# GIRIRAJ CITY GARMENTS — COMMUNICATION ARCHITECTURE DEPLOYMENT CHECKLIST

**Target Production Domain:** `https://girirajcitygarments.com/`  
**Architecture:** MSG91 (SMS OTP) + WAAPI QR (WhatsApp) + Hostinger Mail SMTP (Email OTP)  
**Constraint:** Do NOT commit `.env` or print live secrets in logs, documentation, or client bundles.

---

## 1. Environment Variables Checklist (`.env` on Production Server)

### A. MSG91 — SMS OTP (`MSG91` exclusively)
- `MSG91_AUTH_KEY` — Production MSG91 Auth Key (`CONFIGURATION_PENDING` / verify on server)
- `MSG91_OTP_ENABLED=true` (and/or `MSG91_SMS_OTP_ENABLED=true`)
- `MSG91_OTP_TEMPLATE_ID` — Approved DLT SMS OTP Template ID
- `MSG91_OTP_WIDGET_ID` — `366c67684b64313739363039` (if widget verification is used)
- `MSG91_SENDER_ID` — Approved 6-character DLT Sender ID

### B. WAAPI QR — WhatsApp (`WAAPI_QR` exclusively)
- `WHATSAPP_PROVIDER=waapi`
- `WAAPI_ENABLED=true`
- `WAAPI_API_TOKEN` — Bearer token from WAAPI dashboard
- `WAAPI_INSTANCE_ID` — Target WAAPI instance ID
- `WAAPI_WEBHOOK_TOKEN` — High-entropy random secret (minimum 16 characters; recommended 32+ hex/base64 chars)
- `WHATSAPP_AUTOMATION_ENABLED=true` (when ready for live automated order notifications)
- `WHATSAPP_DRY_RUN=false` (set `true` during initial smoke checks if you want dry-run suppression first)

### C. Hostinger Mail — Email OTP (`HOSTINGER_SMTP` exclusively)
- `EMAIL_OTP_ENABLED=true`
- `SMTP_HOST=smtp.hostinger.com`
- `SMTP_PORT=465`
- `SMTP_USER` — Full Hostinger mailbox address (e.g., `noreply@girirajcitygarments.com`)
- `SMTP_PASSWORD` — Mailbox password (server also accepts `SMTP_PASS`)
- `SMTP_FROM_EMAIL` — Sender email matching `SMTP_USER`
- `SMTP_FROM_NAME=Giriraj City Garments`

---

## 2. Pre-Activation Steps

1. **Build & Database Client Generation**
   - Run `npm run build` on the target release artifact to confirm `prisma generate`, `tsc`, `vite build`, and server boot succeed.
   - Ensure Prisma schema is in sync with the production database before starting the server.

2. **WAAPI Webhook Registration**
   - In the WAAPI dashboard for `WAAPI_INSTANCE_ID`, configure the webhook URL to:
     `https://girirajcitygarments.com/api/webhooks/waapi/<WAAPI_WEBHOOK_TOKEN>`
   - Enable webhook events for incoming messages (`message`) and message delivery/ack updates (`message_ack`).
   - Confirm unauthenticated requests without the exact `<WAAPI_WEBHOOK_TOKEN>` return HTTP `401`.

3. **WAAPI QR Pairing**
   - Sign in as an Admin in the ERP -> **Customer Communication** (`src/modules/whatsapp/CustomerCommunicationView.tsx`).
   - Click **Refresh / Show QR** (`GET /api/whatsapp/waapi/qr`) and scan the QR code with the official Giriraj City Garments WhatsApp Business device.
   - Confirm `GET /api/whatsapp/waapi/status` reports `state: "CONNECTED"`.

4. **Hostinger SMTP Mailbox Verification**
   - Confirm SPF, DKIM, and DMARC DNS records are active for `girirajcitygarments.com` in Hostinger DNS.
   - Verify port `465` (SMTPS / SSL) outbound connectivity from the application server to `smtp.hostinger.com`.

5. **Unified Health Check**
   - As an authenticated Staff/Admin user, query `GET /api/communication/providers/health`.
   - Confirm:
     - `architecture`: `{ sms: "MSG91", whatsapp: "WAAPI_QR", email: "HOSTINGER_SMTP" }`
     - `sms.ok === true`
     - `whatsapp.ok === true`
     - `email.ok === true`

---

## 3. Smoke Verification (Controlled Internal Numbers/Addresses Only)

1. **SMS OTP**: Trigger customer registration/login OTP to an internal test mobile number; verify SMS arrival and 6-digit verification.
2. **Email OTP**: Trigger email OTP to an internal test email; verify Cacao × Ember × Saffron HTML rendering and single-use verification.
3. **WAAPI Text & PDF**: Send an internal test message via `POST /api/whatsapp/waapi/test-send` to an internal test number; confirm delivery and `/erp/whatsapp-inbox` inbound reply + `STOP` opt-out handling.
4. **Order Stage Notifications**: Create a test order and advance a stage; verify `NotificationLog` records `provider: "WAAPI"` and `status: "SENT"` (with idempotency preventing duplicates).

---

## 4. Operational & Rollback Safeguards

- **No Cross-Provider Failover**: Each channel is strictly isolated (`MSG91` -> SMS OTP, `WAAPI` -> WhatsApp, `HOSTINGER_SMTP` -> Email OTP). Do not enable fallback routing across providers.
- **`UNKNOWN_OUTCOME` Handling**: Timeout or `5xx` responses from WAAPI mark `failureCategory: "UNKNOWN_OUTCOME"` with `retryable: false` to prevent duplicate customer WhatsApp messages; reconcile manually in `NotificationLog` before resending.
- **Emergency Mute**:
  - To pause automated WhatsApp order notifications without taking the app offline, set `WHATSAPP_AUTOMATION_ENABLED=false` (or `WHATSAPP_DRY_RUN=true`) and restart/reload.
  - To disable WAAPI entirely, set `WAAPI_ENABLED=false`.
  - To disable Email OTP, set `EMAIL_OTP_ENABLED=false`.
