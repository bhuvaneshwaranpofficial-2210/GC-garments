# GCG Security and Permission Audit

## 1. Live API & Middleware Security Checks
**Status:** Security tested

| Check | Endpoint / Suite | Observed Result | Status |
|---|---|---|---|
| Unauthenticated Orders API | `GET /api/orders` | `401 Unauthorized` (2ms) | **Security tested** |
| Unauthenticated Customers API | `GET /api/customers` | `401 Unauthorized` (2ms) | **Security tested** |
| Unauthenticated Finance Analytics | `GET /api/erp/analytics/finance` | `401 Unauthorized` (2ms) | **Security tested** |
| Public Health Endpoint | `GET /api/health` | `200 OK` (22ms), sanitized payload | **Security tested** |
| Favicon Endpoint | `GET /favicon.ico` | Fixed `500` -> `200 OK` | **Repaired & Verified** |
| Security Test Suites | `stage02Security.test.ts`, `stage03SeoAndHeaders.test.ts` | `10/10` passed in `stage03`; `16/17` passed in `stage02` | **Partially failing (pre-existing)** |

## 2. Findings
- **Pre-existing Test Mismatch (`tests/stage02Security.test.ts:83`):** `assertProductionAuthSafety()` enforces `>= 12` distinct characters on `JWT_SECRET`, so test input `'a'.repeat(32)` triggers the `JWT_SECRET` entropy error before reaching `COMMERCE_JWT_SECRET`.
- **Provider Architecture:** Verified WAAPI (`CustomerCommunicationView` title aligned to `WAAPI & WhatsApp`), MSG91 SMS OTP (`msg91SmsOtpService.ts`), Hostinger SMTP (`emailOtpService.ts`). Note: `server/services/whatsapp/msg91Provider.ts` still exists in the repo as a legacy campaign provider module (`Pending` cleanup if deprecated).
- **Staff Account Hygiene:** `staff_users` has `18` rows including duplicate `EMP-SA-02` (`girirajcitygatments@gmail.com` misspelled) and test accounts (`p1_admin`, `sync_*`).
