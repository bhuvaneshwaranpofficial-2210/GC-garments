# GCG MSG91 SMS OTP Test Results

**Repository:** `E:\Garments`  
**Database Scope:** Isolated `TEST_DATABASE_URL` (`MSG91_OTP_ENABLED=false` preserved in `.env`)

---

## 1. Test & Build Verification Summary

| Suite / Command | Scope | Result | Duration |
|---|---|---|---|
| `tests/msg91SmsOtpAuth.test.ts` | Send OTP, verify OTP (`type: 'success'`), incorrect OTP (`400`), expired OTP (`410`), resend via `retryOtp`, resend cooldown (`429`), invalid mobile (`400`), existing registration (`409`), new registration + HttpOnly cookie, login + HttpOnly cookie, unknown login (`404`), forgot password + session revocation, change mobile number + duplicate mobile (`409`), timeout (`504`), invalid authkey (`502`, no secret leak), cross-number/replay block, and staff isolation (`403`) | **1 / 1 passed** | `16.29s` |
| `tests/customerAuthCheckout.test.ts` | Existing E-Commerce Customer Auth, Email OTP, PIN Serviceability, Cart Sync & Razorpay/COD regression | **5 / 5 passed** | `19.49s` |
| `tests/stage02Security.test.ts` | Stage 02 P0 Security & Data Integrity | **17 / 17 passed** | `0.97s` |
| `tests/security.test.ts` | Core Security & RBAC regression | **5 / 5 passed** | `0.23s` |
| `npx tsc --noEmit` | Full TypeScript compilation | **PASS (`exit 0`)** | — |
| `npm run build` | `prisma generate && tsc && vite build` + server boot check | **PASS (`exit 0`, `2294` modules)** | `9.84s` |

---

## 2. Remaining Owner Actions Before Enabling Live Production SMS OTP
1. Verify in the MSG91 Dashboard whether `SecureOTPWidgetV48D` is the display name or exact `widgetId`, and set `MSG91_OTP_WIDGET_ID` in server env.
2. Confirm DLT template approval on the MSG91 SMS OTP widget.
3. Run a controlled internal SMS test on an authorised number, then set `MSG91_OTP_ENABLED=true`.
