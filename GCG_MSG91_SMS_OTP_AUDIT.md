# GCG MSG91 SMS OTP Authentication Audit

**Repository:** `E:\Garments`  
**Scope:** Existing Customer Authentication, Session Management, Password Policy, and ERP Staff Isolation

---

## 1. Existing Customer Authentication Architecture

1. **Customer Auth Routes (`server/routes/customer/customerAuthRoutes.ts`)**
   - Uses `CommerceCustomer` (`commerce_customers`) as the authoritative e-commerce / customer portal identity, separate from `StaffUser` (`staff_users`).
   - Reuses `bcrypt` (`bcryptjs`) password hashing, `validateStrongPassword()`, `issueCustomerPersistentCookie()`, `sanitizeCustomer()`, `revokeAllActorSessions()`, and `revokeCurrentCookieSession()`.
   - Existing endpoints: `/api/auth/register`, `/api/auth/verify-email`, `/api/auth/resend-otp`, `/api/auth/login`, `/api/auth/verify-login-otp`, `/api/auth/forgot-password`, `/api/auth/reset-password`, `/api/auth/customer/logout`.
   - Legacy ERP portal endpoints in `server/routes/erpRoutes.ts` (`/api/auth/customer/register`, `/api/auth/customer/login`) use `StaffUser` with `roleCode: 'CUSTOMER'` and `generateNextCustomerId()`.

2. **Customer Account & Security (`server/routes/customer/customerAccountRoutes.ts`, `src/public-site/CustomerAccountPage.tsx`)**
   - Protected by `requireAuth` + `requireCustomerSession`.
   - Supports `/api/customer/profile`, `/api/customer/change-password` (increments `tokenVersion` + revokes all sessions), `/api/customer/orders`, `/api/customer/addresses`.
   - Previously lacked SMS OTP verification for registration, login, forgot password, and self-service mobile number change.

3. **Session & Security Isolation (`server/middleware/auth.ts`, `server/services/authSessionService.ts`)**
   - Issues HttpOnly cookies (`giriraj_session`, `gcg_customer_refresh`) and verifies `tokenVersion` in DB on every authenticated request.
   - `requireStaff` strictly blocks `CUSTOMER` tokens from ERP staff routes (`403`).

---

## 2. Reusable Components & Integration Strategy
- Reuse `CommerceCustomer`, `CommerceCustomerPhone`, `CommerceCustomerHistory`, `issueCustomerPersistentCookie()`, `validateStrongPassword()`, `revokeAllActorSessions()`, `createRateLimiter()`, and `CustomerAccountPage.tsx` without creating a duplicate session system.
- Integrate MSG91 OTP Widget API (`sendOtp`, `retryOtp`, `verifyOtp`) server-side only, keeping `MSG91_OTP_ENABLED=false` by default until DLT and widget ID (`SecureOTPWidgetV48D` -> actual dashboard Widget ID) are verified.
