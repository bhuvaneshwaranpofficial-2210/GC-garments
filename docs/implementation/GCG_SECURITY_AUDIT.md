# Giriraj City Garments — Security & Production Readiness Audit

**Date:** 2026-12-05

## 1. Authentication & Session Security
- **Password Hashing:** `bcryptjs` (salt rounds: `12` on customer registration, password reset, and change-password) with strong password policy (`>= 8` chars, `>= 2` digits, `>= 1` lowercase, `>= 1` special char).
- **OTP Security:** 6-digit HMAC-SHA256 hashed OTP (`emailOtpService.ts`), `5 min` TTL, `60s` resend cooldown, `5` attempt limit, single-use invalidation. Never logged or exposed in production responses (`otpForTestOnly` only when `NODE_ENV === 'test'`).
- **Session Isolation & Invalidation:**
  - Separate cookies: `giriraj_session` (ERP / Customer) and `gcg_commerce_session` (Commerce Admin) with `HttpOnly`, `SameSite=Lax`.
  - `requireCustomerSession` enforces live `CommerceCustomer.isActive` and `tokenVersion` parity on every `/api/customer/*` and `/api/cart*` request, immediately invalidating old sessions after `reset-password` or `change-password`.
- **Ownership Enforcement:** Every `/api/customer/addresses/:id`, `/api/customer/orders`, and `/api/cart*` endpoint scopes queries and mutations strictly to `req.user.customerId`.

## 2. Payment & Checkout Security
- **Server-Side Pricing:** `verifyCartAndPin` in `customerAuthCheckoutRoutes.ts` recomputes all line totals and payable amounts exclusively from `CatalogProduct` + `CatalogVariant` in MariaDB; client-submitted prices are never trusted.
- **Razorpay Verification:** `POST /api/payment/verify` and `POST /api/payment/webhook` verify HMAC-SHA256 signatures before creating `CONFIRMED`/`PAID` `CommerceOrder` + `CommercePayment` records, with `idempotencyKey` deduplication.
- **COD Control:** Disabled by default (`COMMERCE_COD_CONFIG.enabled = false`), returning `403` unless explicitly enabled by admin.

## 3. Environment & Production Readiness
- **Configured in `.env`:** `DATABASE_URL`, `TEST_DATABASE_URL`, `MEDIA_STORAGE_ROOT`, `PORT`, `NODE_ENV`, `JWT_SECRET`, `ALLOWED_ORIGINS`, `PRISMA_POOL_LIMIT`.
- **External Credentials Needed Before Live Cutover:**
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
  - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
  - `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `SMS_API_KEY`, `SMS_SENDER_ID` (future channels)
