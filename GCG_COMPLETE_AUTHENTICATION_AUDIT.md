# GIRIRAJ CITY GARMENTS — COMPLETE AUTHENTICATION AUDIT

**Repository:** `E:\Garments`  
**Scope:** Public Website + E-Commerce + Customer Portal (`CommerceCustomer`) vs. ERP Staff (`StaffUser`)

## 1. Existing Architecture Preserved
- **Customer Model:** `CommerceCustomer` (`commerce_customers`) with `customerId`, `customerName`, `primaryPhone` (unique), `email` (unique, nullable), `passwordHash` (nullable for Google/OTP-first users), `tokenVersion`, and `isActive`.
- **Session Architecture:** Signed JWT access cookie (`giriraj_session`, HttpOnly, SameSite=Lax) + rotating refresh cookie (`gcg_customer_refresh`) persisted via `server/services/authSessionService.ts` (`AuthSession`).
- **Staff Isolation:** ERP staff authentication (`StaffUser`, `requireStaff`, `domain: 'STAFF'`) remains completely separate. Customer sessions (`role: 'CUSTOMER'`, `customerId` set) are rejected with `403` on ERP endpoints, and staff sessions without `customerId` are rejected with `403` on customer-only endpoints.

## 2. Gaps Addressed in This Expansion
1. **Google / Gmail Sign-In:** Added `google-auth-library` server-side ID token verification (`server/services/googleAuthService.ts`) and `ExternalAuthAccount` (`external_auth_accounts`) table keyed by immutable `(provider, providerUserId)` (`sub`).
2. **Account Linking Without Silent Merge:** Matching emails across Google and existing email/password/mobile accounts prompt explicit linking (`needsLinking: true`) instead of silently merging or hijacking accounts.
3. **4-Screen Password Recovery:** Added `PasswordResetSession` (`password_reset_sessions`) issuing short-lived, SHA-256-hashed, single-use `recoveryToken` values after SMS or Email OTP verification.
4. **Passwordless / Google-First Accounts:** Added `POST /api/auth/set-password` for accounts where `passwordHash` is null, without requiring a current password, while preserving `POST /api/customer/change-password` for accounts with existing passwords.
5. **Unified Customer Login & Security UI:** Updated `src/public-site/CustomerAccountPage.tsx` and added `src/public-site/GoogleSignInButton.tsx` using the Cacao × Ember × Saffron design system.
