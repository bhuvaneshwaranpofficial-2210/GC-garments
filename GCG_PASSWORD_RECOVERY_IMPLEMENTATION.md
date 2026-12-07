# GIRIRAJ CITY GARMENTS — PASSWORD RECOVERY & MANAGEMENT IMPLEMENTATION

**Service:** `server/services/passwordRecoveryService.ts`  
**Database Table:** `password_reset_sessions` (`PasswordResetSession`)

## 1. 4-Screen Forgot Password Workflow
1. **Screen 1 — Identify Account:** Customer enters registered Mobile (`SMS_OTP`) or Email (`EMAIL_OTP`).
2. **Screen 2 — Verify OTP:** `POST /api/auth/forgot-password/verify-otp` verifies the 6-digit SMS or Email OTP and issues a 10-minute, 32-byte random `recoveryToken` (stored as SHA-256 `tokenHash` in `password_reset_sessions`).
3. **Screen 3 — Set New Password:** Customer enters `newPassword` + `confirmPassword` with show/hide toggles and strength validation (supports 8–128 characters, including 64+ char passphrases, with 12+ chars recommended).
4. **Screen 4 — Complete Reset:** `POST /api/auth/reset-password/complete` atomically claims the `PasswordResetSession` (`consumedAt: null -> now`), hashes with `bcrypt` (cost 12), increments `tokenVersion`, revokes all active customer sessions (`revokeAllActorSessions`), and clears session cookies.

## 2. Set Password vs. Change Password
- **`POST /api/auth/set-password`** (authenticated customer): Allows Google-first or passwordless accounts (`passwordHash === null`) to set an initial password without supplying a current password. Rejects with `400 PASSWORD_ALREADY_SET` if a password already exists.
- **`POST /api/customer/change-password`** (authenticated customer): Requires valid `currentPassword`, rejects `400 NO_PASSWORD_SET` for passwordless accounts, validates `newPassword === confirmPassword` and complexity, updates `passwordHash`, increments `tokenVersion`, revokes other sessions, and re-issues the current session cookie.
