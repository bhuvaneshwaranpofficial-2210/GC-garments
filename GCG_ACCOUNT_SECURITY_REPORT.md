# GIRIRAJ CITY GARMENTS — ACCOUNT SECURITY REPORT

## 1. Security Controls Implemented
- **Server-Side Token Verification:** Google ID tokens are verified exclusively on the backend using `google-auth-library` (`aud`, `iss`, `exp`, signature, `sub`, `email_verified === true`).
- **No Silent Account Merging:** If a Google login email matches an existing `CommerceCustomer` without a `(GOOGLE, sub)` row in `external_auth_accounts`, the API returns `needsLinking: true` rather than auto-logging in or merging accounts.
- **No Account Takeover on Link:** `POST /api/auth/google/link` requires an active customer session and returns `409 GOOGLE_ACCOUNT_IN_USE` if the Google `sub` is already bound to another `customerId`.
- **Single-Use Recovery Tokens:** `PasswordResetSession` stores only `SHA-256(recoveryToken)` and enforces atomic single-use consumption (`updateMany` with `consumedAt: null`) plus 10-minute expiration.
- **Session Revocation on Password Changes:** Password reset, set-password, and change-password all increment `CommerceCustomer.tokenVersion` and revoke all prior `AuthSession` rows for that customer.
- **Customer / Staff Isolation:** Customer cookies (`role: 'CUSTOMER'`, `customerId` populated) cannot access ERP staff routes (`403`), and staff cookies cannot access customer-only endpoints (`403`).
- **Secret Protection:** `MSG91_AUTH_KEY`, Google client secrets, raw OTPs, `passwordHash`, and recovery tokens are never returned in API responses or frontend bundles.
