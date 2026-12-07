# GCG Worker Sign-Up & Email Login Implementation

**Status:** `IMPLEMENTED` & `TESTED` (local test database & Vitest suite); `CONFIGURATION_PENDING` for live production SMTP verification.

---

## 1. Backend Implementation

### 1.1 Service Layer (`server/services/workerAuthService.ts`)
- `authenticateWorkerByEmail(email, password)`:
  - Normalizes and validates email format; rejects non-email / username / employee ID attempts (`400`).
  - Performs case-insensitive email lookup against `StaffUser`.
  - Enforces lifecycle gates: `PENDING_EMAIL_VERIFICATION` (`403 EMAIL_NOT_VERIFIED`), `PENDING_APPROVAL` (`403 PENDING_APPROVAL`), `SUSPENDED` / `REJECTED` / inactive (`403 ACCOUNT_SUSPENDED`).
  - Returns `AuthPayload` including `userId`, `email`, `role`, `allowedModules`, `tabPermissions`, and `tokenVersion`.
- `registerWorkerAccount(input)`:
  - Captures full name, normalized email, phone, department, and validated strong password (`validateStrongPassword`).
  - Enforces unique email (`409` on duplicate).
  - Ignores any client-supplied privileged `roleCode` (never grants `SUPER_ADMIN` or elevated roles on public sign-up).
  - Sets initial status to `PENDING_EMAIL_VERIFICATION`, hashes verification token (stores cryptographic hash only), and sends verification email via `sendSmtpMail`.
- `verifyWorkerEmailToken(token)`:
  - Validates single-use hashed token and transitions account to `PENDING_APPROVAL`.
- `requestWorkerPasswordReset(email)` & `resetWorkerPassword(token, newPassword)`:
  - Generates time-limited hashed reset token, dispatches email via Hostinger SMTP (`sendSmtpMail`), invalidates token after single use, updates password hash, and preserves existing role & permissions.
- `activateAdminAccount(token, newPassword)`:
  - First-time activation flow for seeded Super Admin accounts without hardcoded passwords.

### 1.2 Email Delivery (`server/services/emailOtpService.ts`)
- Exported `sendSmtpMail({ to, subject, html, eventType })` wrapping `dispatchTransactionalEmail` for Hostinger SMTP delivery and test transport injection (`__setSmtpTransportForTests`).

### 1.3 API Routes (`server/routes/workerAuthRoutes.ts`)
Mounted in `server/index.ts`:
- `POST /api/worker-auth/login` — Email-only worker sign-in; signs JWT (`signAuthToken`) and issues `ERP_STAFF` persistent session (`issuePersistentSession`).
- `POST /api/worker-auth/register` — Public worker self-registration.
- `POST /api/worker-auth/verify-email` — Email verification token consumption.
- `POST /api/worker-auth/forgot-password` — Password reset email request.
- `POST /api/worker-auth/reset-password` — Single-use password reset completion.
- `POST /api/worker-auth/activate-admin` — Time-limited Super Admin first-time activation.
- `GET /api/worker-auth/tab-access/:tabKey/:action` — Tab/action authorization probe.

## 2. Frontend Implementation

### 2.1 API Client (`src/services/api.ts`)
- `loginStaff(email, password, rememberMe)` posts to `${API_BASE}/worker-auth/login`.
- Added `registerWorker`, `verifyWorkerEmail`, `forgotWorkerPassword`, `resetWorkerPassword`, and `activateAdminAccount`.

### 2.2 3-Mode Worker Portal (`src/components/StaffLoginPage.tsx`)
Organized into three modes in the GCG ERP design system:
1. **Sign In** — Email address + Password only (no username/employee ID field).
2. **Worker Sign Up** — Full name, Email, Phone, Department, Password, Confirm Password, plus email verification token entry/link handling.
3. **Forgot Password** — Email request and reset token + new password completion.
