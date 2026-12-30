# Giriraj City Garments — Security Audit Report (Post-Remediation)

**Date:** December 30, 2026  
**Verification Basis:** Code review + live production probe (`https://girirajcitygarments.com`) + `tests/security.test.ts` (5/5), `tests/stage02Security.test.ts` (17/17), `tests/workerAuthAndPermissions.test.ts` (6/6), `tests/stage03SeoAndHeaders.test.ts` (10/10), `tests/finalCompletionFeatures.test.ts` (4/4).

---

## Security Findings Remediation Matrix

| ID | Finding | Remediation Implemented | Verification | Status |
|---|---|---|---|---|
| **SEC-01** | Public Commerce Admin registration exposure | Locked `POST /api/commerce/auth/register` to bootstrap or authenticated `COMMERCE_SUPER_ADMIN`/`SUPER_ADMIN`/`OWNER`; removed public Sign Up tab in `CommerceLoginView.tsx`. | Verified in code & `tests/stage02Security.test.ts` | **FIXED** |
| **SEC-02** | Customer registration response leaked sensitive fields | Stripped `passwordHash`, `tokenVersion`, and private fields from `POST /api/commerce/public/register`. | Verified in `tests/customerAuthCheckout.test.ts` | **FIXED** |
| **SEC-03** | Unauthenticated walk-in customer lookup | Added `requireStaff` to `POST /api/erp/walkin-intake/customer-lookup`. | Verified in code & build | **FIXED** |
| **SEC-04** | Legacy customer order IDOR / forged billing & open webhook | Secured `POST /api/customer/me/orders` and made legacy `POST /api/webhooks/whatsapp` fail closed (`503`) without `WHATSAPP_APP_SECRET`. | Verified in code & build | **FIXED** |
| **PEN-01** | Commerce Admin JWT lacked live DB revocation check | Added `verifyCommerceAdminActiveInDb()` checking `isActive` & `tokenVersion` in `server/middleware/commerceAuth.ts` across all Commerce middleware. | Verified in `tests/commerceOperations.test.ts` & `tests/erpCommerceSeparation.test.ts` | **FIXED** |
| **PEN-02** | Unverified linking of existing ERP customer accounts | Blocked `POST /api/auth/customer/register` from attaching a new password to an existing ERP customer with prior orders unless verified via `CustomerOtpSession` (`403 otpRequired: true`). | Verified in `server/routes/erpRoutes.ts` | **FIXED** |
| **PEN-03** | Unsigned public checkout draft & tailoring upload access | Added HMAC-SHA256 `draftToken` + HttpOnly cookie check on `/api/public/checkout/prepare` & `/draft/:draftId` and signed 15-min `/api/public/tailoring/upload-token` guard on `/api/public/tailoring/upload-photo`. | Verified in `tests/finalCompletionFeatures.test.ts` (403 without token, 200 with signed token) | **FIXED** |
| **PEN-04** | Missing branch scoping & granular permissions | Enforced `canAccessBranch` on `GET /api/customers/:customerId`, `GET/POST /api/tailors`, `GET /api/media/library`, `PATCH /api/media/:fileId`, and `requirePermission('delete')` on `DELETE /api/shop/orders/:id`. | Verified in `server/index.ts`, `mediaRoutes.ts`, `shopOrderRoutes.ts` | **FIXED** |
| **PEN-05** | Non-atomic shop bill-number allocation race | Wrapped bill-number increment inside `prisma.$transaction` with `FOR UPDATE` row locking in `server/routes/shopOrderRoutes.ts`. | Verified in `tests/shopOrderWorkflow.test.ts` | **FIXED** |
| **PEN-06** | Production environment security posture | Live probe of `https://girirajcitygarments.com`: `/api/erp/integrations/status` returns `HTTP 401` (dev auth bypass OFF), `/api/checkout/config` returns `razorpayConfigured: false`, `paymentOnHold: true`. | Live HTTP verification Dec 30, 2026 | **VERIFIED** |
| **CSRF-01** | Missing Origin validation on cookie mutations | Added CSRF Origin check middleware in `server/index.ts` for cookie-authenticated state-changing `/api/*` requests (excluding webhooks). | Verified across all 75 integration tests | **FIXED** |
| **CSV-01** | CSV formula injection in exported activity logs | Neutralized leading `=`, `+`, `-`, `@`, `\t`, `\r` cells with leading `'` in `server/routes/erpAnalyticsRoutes.ts`. | Verified in code & build | **FIXED** |
| **KIOSK-01** | Kiosk PII leak & unauthenticated exit | Blocked `CustomerSearchModal` & unauthenticated Staff Mode exit while `isKioskLocked`, added 3-min inactivity reset and explicit Fullscreen control. | Verified in `src/App.tsx`, `Page1Customer.tsx`, `Header.tsx` | **FIXED** |

---

## Security Headers Verification (`tests/stage03SeoAndHeaders.test.ts` — 10/10 PASS)
- `X-Powered-By`: Removed (`undefined`)
- `X-Content-Type-Options`: `nosniff`
- `Referrer-Policy`: `strict-origin-when-cross-origin`
- `X-Frame-Options`: `SAMEORIGIN`
- `Permissions-Policy`: Includes `camera=(self)`
- `Content-Security-Policy`: Enforced (`default-src 'self' ...`)
- SSR JSON-LD `<` characters escaped as `\u003c` to prevent script-breakout XSS.
