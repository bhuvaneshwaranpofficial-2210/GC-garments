# GCG Worker Authentication Audit

**Status Summary:**
- `IMPLEMENTED`: Email-only worker authentication, 3-mode Worker Portal UI, Super Admin bootstrap seeding, and granular tab-level RBAC.
- `TESTED`: Automated Vitest suites (`tests/workerAuthAndPermissions.test.ts` — 5/5 passed, `tests/security.test.ts` — 5/5 passed), TypeScript (`npx tsc --noEmit`), and production build (`npm run build`).
- `CONFIGURATION_PENDING`: Production Hostinger SMTP delivery verification for live external mailboxes (`girirajcitygatments@gmail.com` / `boganbhuvanesh2213@gmail.com`).
- `PRODUCTION_VERIFIED`: Not yet deployed to production; local verification only.

---

## 1. Pre-Existing Authentication Architecture & Gaps Identified

| Area | Prior State | Audit Finding | Remediation Implemented |
|---|---|---|---|
| **Worker Login Identity** | Username / Employee ID + Password login alongside email | Allowed non-email login identifiers; conflicted with strict email-only policy | Enforced strict email-only authentication (`authenticateWorkerByEmail` in `server/services/workerAuthService.ts`) with case-insensitive normalized email matching |
| **Route Collision Risk** | `POST /api/auth/login` mounted in `customerAuthRoutes.ts` before `erpRoutes.ts` (`server/index.ts`) | Customer login router intercepted `{ email, password }` payloads before ERP staff auth | Added dedicated `POST /api/worker-auth/login` in `server/routes/workerAuthRoutes.ts` and updated `api.loginStaff` in `src/services/api.ts` |
| **Worker Onboarding** | Manual admin creation only | No self-registration, email verification, or admin approval queue | Added `POST /api/worker-auth/register`, `POST /api/worker-auth/verify-email`, and Super Admin approval/rejection workflow |
| **Password Recovery** | No self-service worker password reset | Workers could not reset forgotten passwords via verified email | Added `POST /api/worker-auth/forgot-password` and `POST /api/worker-auth/reset-password` backed by Hostinger SMTP (`sendSmtpMail`) |
| **Super Admin Bootstrap** | Ad-hoc / hardcoded initial accounts | Needed idempotent seeding of the two authorized Super Admin emails without overwriting passwords | Implemented `seedBootstrapSuperAdmins` (`scripts/seedSuperAdmins.ts`) for `boganbhuvanesh2213@gmail.com` and `girirajcitygatments@gmail.com` |
| **Authorization Granularity** | Coarse role checks (`allowedModules`) | Lacked per-tab action enforcement (`view`, `create`, `edit`, `delete`, `approve`, `export`) and live session invalidation on permission change | Added `tabPermissions` matrix, `requireSuperAdmin`, `requireTabPermission`, and `tokenVersion` bump on role/permission updates |

## 2. Separation of Customer vs. Worker Authentication

- **Customer Authentication**: Remains isolated on `server/routes/customer/customerAuthRoutes.ts` (`POST /api/auth/login`, `CommerceCustomer` model).
- **Worker Authentication**: Dedicated endpoints under `/api/worker-auth/*` and `/api/admin/*` (`StaffUser` model, `ERP_STAFF` persistent session domain).
- **Employee ID**: Preserved as an internal business identifier on `StaffUser` records; strictly rejected as a login credential.
