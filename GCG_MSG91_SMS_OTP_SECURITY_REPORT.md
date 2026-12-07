# GCG MSG91 SMS OTP Security Report

## 1. Credential & OTP Confidentiality
- `MSG91_AUTH_KEY` and `MSG91_OTP_WIDGET_ID` are read strictly server-side from environment variables.
- Plaintext OTP codes are **never** stored in the database, logs, or API responses.
- `GET /api/auth/otp/config` returns only `{ ok, enabled, channel, otpLength, countryCode }`.

## 2. Anti-Abuse & Integrity Controls
- **Rate Limiting:** `otpLimiter` (IP-based rate limiter) + per-request 30-second resend cooldown + max 3 resends + max 5 verification attempts.
- **Expiry & Replay Prevention:** 5-minute TTL (`410 OTP_EXPIRED`) and atomic single-use `consumedAt` stamp.
- **Phone / Purpose / Actor Binding:** `requestToken` + `reqId` are bound to the exact `normalizedPhone`, `purpose`, and `actorCustomerId` (for `CHANGE_MOBILE`), preventing cross-number or cross-user reuse.
- **Account Enumeration Protection:** `FORGOT_PASSWORD` returns a generic response when no account exists.
- **Session & Password Security:** `FORGOT_PASSWORD` hashes with `bcrypt` (12 rounds), increments `tokenVersion`, revokes all existing customer sessions (`revokeAllActorSessions`), and clears cookies.
- **ERP Staff Isolation:** Customer OTP sessions receive `CUSTOMER` HttpOnly cookies and are rejected (`403`) on ERP staff routes (`requireStaff`).
