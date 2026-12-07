# GIRIRAJ CITY GARMENTS — HOSTINGER MAIL SMTP IMPLEMENTATION

**Status:** `IMPLEMENTED` · `TESTED` · `CONFIGURATION_PENDING` (requires live Hostinger `SMTP_USER` & `SMTP_PASSWORD` in `.env`)

## 1. Implementation Summary (`server/services/emailOtpService.ts`)
- **Configuration:** Supports `SMTP_HOST` (`smtp.hostinger.com`), `SMTP_PORT` (`465`), `SMTP_USER`, `SMTP_PASSWORD` (and `SMTP_PASS`), `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME`, and `EMAIL_OTP_ENABLED`.
- **Health Check:** `getHostingerSmtpHealth(verifyConnection)` checks configuration & optional live SMTP `verify()` without exposing passwords.
- **Branded Transactional HTML (`buildLuxuryEmailHtml`):** Uses the Cacao × Ember × Saffron palette (`#2B211E`, `#B84F35`, `#C69B45`, `#F0EFEB`) with Cormorant Garamond + Manrope font stack and mobile-responsive container.
- **Security:** Hashed OTPs, 5-minute expiry, 60s resend cooldown, replay protection, and no plaintext OTPs in logs.
