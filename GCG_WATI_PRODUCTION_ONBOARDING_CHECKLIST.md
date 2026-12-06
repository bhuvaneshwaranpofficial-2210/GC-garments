# Giriraj City Garments — WATI Production Onboarding Checklist

**Date:** 2026-12-07  
**Repository:** `E:\Garments` (`feat/wati-whatsapp-automation`)  
**WATI Tenant:** `10308319`  
**Current Mode:** Safe Standby (`WHATSAPP_AUTOMATION_ENABLED=false`, `WHATSAPP_DRY_RUN=true`)

---

## 1. Pre-Onboarding Prerequisites (Must Complete Before Enabling Live Traffic)

- [ ] **Close Stage 5 Production Release Blockers:** Finalize Hostinger `.env` parity, verify historical media storage paths, and deploy approved backend/frontend build cleanly.
- [ ] **Merge & Apply WATI Migration to Production MariaDB:**
  - Confirm DB backup of `u728224207_City_garments` before schema changes.
  - Apply `20261207000001_wati_whatsapp_automation` (creates `notification_logs` and `whatsapp_consents`; currently applied ONLY to isolated test DB `u728224207_City_test`).
- [ ] **Configure Production WATI Environment Variables** (never commit or print real credentials):
  - `WHATSAPP_PROVIDER=wati`
  - `WATI_API_HOST=<tenant v3 endpoint, e.g. https://live-mt-server.wati.io/api/ext/v3>`
  - `WATI_CHANNEL_PHONE_NUMBER=<verified GCG WhatsApp Business number>`
  - `WATI_API_TOKEN=<WATI API Bearer Token>`
  - `WATI_WEBHOOK_URL_TOKEN=<cryptographically random string >= 32 chars>`
- [ ] **Verify Sandbox-Only First:** Keep `WHATSAPP_AUTOMATION_ENABLED=false` and `WHATSAPP_DRY_RUN=true` initially; run dry-run and sandbox internal number tests first (`WHATSAPP_DRY_RUN=false` ONLY with test phone numbers while `approved: false` blocks non-sandbox templates).

---

## 2. WATI Workspace & Webhook Onboarding Steps

- [ ] **Business WhatsApp Number:** Transition tenant `10308319` beyond `Wati Sandbox` (`14798024855`) to Giriraj City Garments' verified Meta WhatsApp Business number when moving from internal sandbox testing to customer rollout.
- [ ] **Update Webhook `6b15963eda45aa04dc15381e`:** Once production backend is live with `WATI_WEBHOOK_URL_TOKEN`, update webhook URL from `https://girirajcitygarments.com/` to:
  `https://girirajcitygarments.com/api/webhooks/wati/<WATI_WEBHOOK_URL_TOKEN>`
  Subscribe to:
  - `message`
  - `templateMessageSent_v2`
  - `sentMessageDELIVERED_v2`
  - `sentMessageREAD_v2`
  - `templateMessageFailed`
  - `sessionMessageFailed`
  (Keep legacy `sentMessageDELIVERED` / `sentMessageREAD` if desired; `normalizeWatiWebhookPayload()` supports both legacy, V2, and BSUID payloads.)
- [ ] **Owner Review & Meta Approval of 10 Templates:** Submit the 10 templates documented in [GCG_WATI_TEMPLATE_FINAL_APPROVAL.md](file:///e:/Garments/GCG_WATI_TEMPLATE_FINAL_APPROVAL.md) and confirm `APPROVED` status in WATI.
- [ ] **Sync Approval Flags in ERP Settings:** Mark verified `APPROVED` templates in ERP **WhatsApp Settings** (`/api/erp/whatsapp/config`), leaving any unapproved templates fail-closed.

---

## 3. Customer Consent & Operational Readiness

- [ ] **Verify Front Desk & Customer Portal Consent Flows:** Train Front Desk staff to capture explicit `transactionalOptIn` (default/required for order updates) and optional `marketingOptIn` only with customer agreement.
- [ ] **Confirm No Historical Consent Tampering:** Historical customers without an opt-in record remain safely suppressed (`NO_CONSENT_RECORDED`) until they opt in.
- [ ] **Rollback Switch:** To immediately halt all outbound WhatsApp traffic without redeploying, set `automationEnabled: false` in ERP **WhatsApp Settings** or `WHATSAPP_AUTOMATION_ENABLED=false` + `WHATSAPP_DRY_RUN=true` in Hostinger `.env`.
