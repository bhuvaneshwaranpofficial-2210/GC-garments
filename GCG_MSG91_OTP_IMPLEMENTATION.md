# GIRIRAJ CITY GARMENTS — MSG91 OTP IMPLEMENTATION

**Service:** `server/services/msg91SmsOtpService.ts` & `server/services/emailOtpService.ts`  
**Routes:** `server/routes/customer/customerAuthRoutes.ts` & `server/routes/customer/customerAccountRoutes.ts`  
**Frontend:** `src/public-site/SmsOtpPanel.tsx` & `src/public-site/CustomerAccountPage.tsx`

## 1. SMS OTP Capabilities
- **Indian Mobile Normalization:** Accepts 10-digit, `+91`, or spaced numbers and normalizes to `91XXXXXXXXXX` / local 10-digit for `CommerceCustomer.primaryPhone`.
- **Purposes Supported:** `LOGIN`, `REGISTER`, `FORGOT_PASSWORD`, `VERIFY_MOBILE`, and `CHANGE_MOBILE` (authenticated).
- **Controls Enforced:**
  - Server-side rate limiting (`otpLimiter`).
  - Resend cooldown (`429` if requested before cooldown expires).
  - OTP verification attempt limits & expiry.
  - Duplicate mobile protection (`409 Conflict`) on registration and change-mobile.

## 2. Email OTP Capabilities
- Preserved existing Email + Password + Email OTP login, registration verification (`/api/auth/verify-email`), resend (`/api/auth/resend-otp`), and forgot-password (`/api/auth/forgot-password`).
- Integrated both SMS OTP and Email OTP into `/api/auth/forgot-password/verify-otp` to issue single-use recovery tokens.

## 3. Credential Hygiene
- `MSG91_AUTH_KEY` and `MSG91_OTP_WIDGET_ID` remain backend-only in `.env` and are never returned by `/api/auth/otp/config` or logged to client bundles.
- `MSG91_OTP_ENABLED` remains `false` by default until production activation.
