# GIRIRAJ CITY GARMENTS — MSG91 SMS OTP IMPLEMENTATION

**Status:** `IMPLEMENTED` · `TESTED` · `CONFIGURATION_PENDING` (verify live DLT template & balance on MSG91)

## 1. Scope & Files
- `server/services/msg91SmsOtpService.ts`: Exclusive SMS OTP provider supporting `MSG91_OTP_ENABLED` / `MSG91_SMS_OTP_ENABLED`, `MSG91_AUTH_KEY`, `MSG91_OTP_WIDGET_ID`, `MSG91_SENDER_ID`, and `getMsg91SmsHealth()`.
- `server/routes/customer/customerAuthRoutes.ts` & `customerAccountRoutes.ts`: `/api/auth/otp/{config,send,resend,verify}` and `/api/customer/change-mobile/{send-otp,verify-otp}`.
- `src/public-site/SmsOtpPanel.tsx`: Customer UI without internal provider branding.

## 2. Security Controls
- Server-only `MSG91_AUTH_KEY`; never exposed to browser or `/api/auth/otp/config`.
- Rate limiting, 30s resend cooldown, 5-minute OTP expiry, max 5 attempts, and enumeration-safe responses.
