# GIRIRAJ CITY GARMENTS — AUTHENTICATION TEST RESULTS

## 1. Automated Test Execution Summary (Isolated `TEST_DATABASE_URL`)

| Suite | Tests | Result | Scope Covered |
|---|---:|---|---|
| `tests/completeCustomerAuth.test.ts` | 35 | **35 passed** | Google ID token validation (sig, `aud`, `exp`, `email_verified`), Google + mobile registration, sub login, email collision `needsLinking`, Google-only registration, disabled `503`, MSG91 SMS OTP normalization/register/login/wrong-OTP/cooldown/change-mobile, Email OTP, SMS & Email forgot-password `recoveryToken`, single-use & expiry, mismatch/weak/72-char password, old password rejection, `set-password`, `change-password`, `account-methods`, `google/link` + `409` conflict, customer/staff isolation (`403`), config secret check, logout revocation |
| `tests/customerAuthCheckout.test.ts` | 5 | **5 passed** | Email registration, Email + Password + Login OTP, PIN serviceability & COD/Razorpay, mobile fallback, addresses/orders/change-password |
| `tests/msg91SmsOtpAuth.test.ts` | 1 | **1 passed** | End-to-end MSG91 SMS OTP suite (register, login, forgot password, change mobile, security & staff isolation) |
| `tests/stage02Security.test.ts` | 17 | **17 passed** | P0 security & RBAC guards |
| `tests/security.test.ts` | 5 | **5 passed** | Core security & auth middleware checks |
| **Total** | **63** | **63 passed** | **0 failed** |

## 2. Typecheck & Production Build Verification
- `npx tsc --noEmit`: **Passed** (0 errors)
- `npm run build`: **Passed** (`prisma generate`, `tsc`, `vite build`, and server boot check exited with code 0)

> Note: Google token verification (`__setGoogleTokenVerifierForTests`) and MSG91 OTP HTTP transport (`__setMsg91OtpFetchForTests`) were mocked in test runs so all database persistence, session cookies, password hashing, and route guards ran end-to-end against `TEST_DATABASE_URL` without sending live SMS or requiring live Google OAuth credentials.
