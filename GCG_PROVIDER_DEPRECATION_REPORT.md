# GIRIRAJ CITY GARMENTS — PROVIDER DEPRECATION REPORT

**Status:** `Implemented` · `Tested`  
**Date:** 2026-12-09

---

## 1. Approved Provider Architecture

| Channel | Approved Active Provider | Status |
|---|---|---|
| **WhatsApp Notifications & Campaigns** | **WAAPI** (`server/services/whatsapp/waapiProvider.ts`) | Active (`WHATSAPP_PROVIDER=waapi`) |
| **SMS OTP** | **MSG91 SMS** (`server/services/otpService.ts`) | Preserved Active |
| **Email OTP & Worker Auth Emails** | **Hostinger SMTP** (`nodemailer`) | Preserved Active |
| **MSG91 WhatsApp (`msg91Provider.ts`)** | **Deprecated** | Marked `@deprecated`; retained only for historical webhook/log/cost-record compatibility |

## 2. Changes Applied

1. `server/services/whatsapp/msg91Provider.ts`:
   - Added explicit `@deprecated` JSDoc header documenting that MSG91 is retained strictly for SMS OTP (`otpService.ts`) and historical WhatsApp audit records, while active WhatsApp delivery uses WAAPI (`waapiProvider.ts`).
   - Added `export const MSG91_WHATSAPP_DEPRECATED = true;` and `readonly deprecated = true as const;` on `Msg91WhatsAppProvider`.
2. `src/components/Header.tsx`:
   - Replaced legacy `MSG91 Bulk WhatsApp Campaigns...` module subtitle with `WAAPI WhatsApp Campaigns, Utility Notifications, Templates & Delivery Logs`.
3. **Preservation Guarantee:**
   - All `110` historical `notification_logs` rows, campaign records, webhook verification handlers, and MSG91 SMS OTP flows remain 100% intact.
   - Zero real customer messages were dispatched during this audit.
