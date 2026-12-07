# GIRIRAJ CITY GARMENTS — GOOGLE SIGN-IN IMPLEMENTATION

**Service:** `server/services/googleAuthService.ts`  
**Frontend Component:** `src/public-site/GoogleSignInButton.tsx`  
**Library:** `google-auth-library` (`OAuth2Client.verifyIdToken`)

## 1. Server-Side ID Token Verification
Every Google credential received at `POST /api/auth/google` or `POST /api/auth/google/link` is verified server-side:
- Verifies Google cryptographic signature against `GOOGLE_CLIENT_ID`.
- Validates `aud === GOOGLE_CLIENT_ID`.
- Validates `iss` is `accounts.google.com` or `https://accounts.google.com`.
- Validates `exp` is in the future.
- Requires `sub` (immutable Google subject identifier) and `email_verified === true`.
- Returns `503 GOOGLE_AUTH_DISABLED` if `GOOGLE_AUTH_ENABLED !== 'true'` or `GOOGLE_CLIENT_ID` is empty.

## 2. Database Model (`ExternalAuthAccount`)
- Table: `external_auth_accounts` (`prisma/schema.prisma` + `prisma/migrations/20261207000005_complete_customer_auth/migration.sql`).
- Unique constraint: `@@unique([provider, providerUserId])`.
- Links `provider = 'GOOGLE'` and `providerUserId = payload.sub` to `CommerceCustomer.customerId`.

## 3. Endpoints
- `GET /api/auth/otp/config`: Exposes `googleEnabled` and public `googleClientId` only when enabled (never secrets).
- `POST /api/auth/google`:
  - Existing `(GOOGLE, sub)` link -> issues HttpOnly customer session cookie (`GOOGLE_LOGIN`).
  - Matching email without link -> returns `{ needsLinking: true, linkToken }` without auto-merging.
  - Brand-new user -> returns `{ needsMobileRegistration: true, googleRegistrationToken, profile }` (or creates passwordless account if `completeWithoutMobile: true`).
- `POST /api/auth/google/complete-registration`: Completes Google + MSG91 SMS OTP mobile verification in a single flow.
- `POST /api/auth/google/link`: Authenticated customer links a Google `sub` to their existing `customerId`; returns `409 Conflict` if that `sub` is already bound to another customer.
