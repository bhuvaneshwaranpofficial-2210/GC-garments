# Giriraj City Garments — Meta Business Onboarding Guide (Owner Action Plan)

**Date:** 2026-12-07  
**Target Domain:** `https://girirajcitygarments.com/`  
**Webhook Callback URL:** `https://girirajcitygarments.com/api/webhooks/meta`

> **CRITICAL PHONE NUMBER SAFETY NOTICE:**  
> **NEVER delete, force-deregister, or abruptly disconnect an active Giriraj City Garments WhatsApp Business phone number.** If your primary shop number is currently running on the **WhatsApp Business mobile app** or **WATI**, check Meta's official **WhatsApp Business App Coexistence** flow or WATI -> Direct WABA migration eligibility first, or onboard a dedicated Cloud API number for testing before cutting over customer traffic.

---

## Step-by-Step Owner Checklist (12 Steps)

1. **Meta Business Portfolio:** Confirm ownership access to Giriraj City Garments' Meta Business Portfolio (`business.facebook.com`) with Two-Factor Authentication enabled for all admins.
2. **Verify Giriraj City Garments Business Entity:** Complete Meta Business Verification using GST registration, shop registration, and domain verification (`girirajcitygarments.com`) so messaging tier limits scale cleanly.
3. **Create / Inspect WhatsApp Business Account (WABA):** Under Business Settings -> Accounts -> WhatsApp Accounts, create a Meta-hosted WABA (or migrate existing WABA cleanly without losing number registration) and add an **active valid Meta Billing Payment Method** (required to avoid failed message sends).
4. **Provision / Validate Production Phone Number:** Register either a fresh dedicated Cloud API number or follow Meta's official Coexistence/WABA migration workflow for your existing number; record its **Phone Number ID** (`META_WHATSAPP_PHONE_NUMBER_ID`) and **WABA ID** (`META_WHATSAPP_BUSINESS_ACCOUNT_ID`).
5. **Create Meta Developer App:** In `developers.facebook.com`, create a **Business** type app linked to the Giriraj City Garments Business Portfolio and add the **WhatsApp** product.
6. **Verify Cloud API Endpoint Setup:** Confirm Graph API version (`v27.0` configured as `META_GRAPH_API_VERSION=v27.0`) inside the Developer App WhatsApp -> API Setup panel.
7. **Create System User & Permanent Access Token:** Under Business Settings -> Users -> System Users, create a dedicated Admin System User (e.g., `gcg-erp-whatsapp-bot`) — **do not rely on 24-hour temporary developer tokens** — and generate a non-expiring token (`META_WHATSAPP_ACCESS_TOKEN`).
8. **Assign Required API Permissions:** Grant the System User asset access to your WABA + Developer App with:
   - `whatsapp_business_messaging`
   - `whatsapp_business_management`
   - `business_management`
9. **Review & Submit 11 Approved Message Templates:** Review wording for the **11 Utility templates** (`gcg_order_confirmation_v1`, `gcg_payment_receipt_v1`, `gcg_production_progress_v1`, `gcg_trial_ready_v1`, `gcg_ready_for_pickup_v1`, `gcg_order_dispatched_v1`, `gcg_order_delivered_v1`, `gcg_balance_reminder_v1`, `gcg_tailoring_appt_confirmed_v1`, `gcg_tailoring_appt_reminder_v1`, `gcg_tailoring_appt_cancelled_v1`), submit them in WhatsApp Manager, verify `APPROVED` status, and mark each approved inside ERP Settings.
10. **Configure Hostinger Environment Secrets (Values Kept Confidential):** Add `WHATSAPP_PROVIDER=meta`, `META_GRAPH_API_VERSION=v27.0`, `META_WHATSAPP_ACCESS_TOKEN`, `META_WHATSAPP_PHONE_NUMBER_ID`, `META_WHATSAPP_BUSINESS_ACCOUNT_ID`, `META_APP_SECRET` (from App Settings -> Basic), and a high-entropy `META_WEBHOOK_VERIFY_TOKEN` (`32+` random chars) to Hostinger `.env`, keeping `WHATSAPP_AUTOMATION_ENABLED=false` initially.
11. **Configure & Verify Production Webhook Callback:** Once the updated backend is deployed, go to Developer App -> WhatsApp -> Configuration -> Webhook:
    - **Callback URL:** `https://girirajcitygarments.com/api/webhooks/meta`
    - **Verify Token:** `<META_WEBHOOK_VERIFY_TOKEN>`
    - Click **Verify and Save** (`GET /api/webhooks/meta` echoes `hub.challenge`), then subscribe to webhook field **`messages`**.
12. **Internal Test Recipient Validation:** Add **1–2 internal staff WhatsApp numbers** as test recipients, test **Test Meta Connection** in ERP Settings, send an inbound message to verify `/erp/whatsapp-inbox` & 5-option menu, and confirm `DELIVERED`/`READ` callbacks before enabling `WHATSAPP_AUTOMATION_ENABLED=true` and `WHATSAPP_DRY_RUN=false`.
