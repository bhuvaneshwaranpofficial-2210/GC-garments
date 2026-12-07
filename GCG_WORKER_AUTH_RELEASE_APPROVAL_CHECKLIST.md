# GCG Worker Auth Release Approval Checklist

**Final Release Classification:** **`READY_WITH_LIMITATIONS`**

---

## 1. Completed & Verified Before Release Authorization
- [x] Email-only worker authentication enforced (`POST /api/worker-auth/login`); username & Employee ID login rejected (`400`).
- [x] Customer storefront authentication (`POST /api/auth/login`) isolated and verified (`40/40` tests pass).
- [x] Super Admin bootstrap script (`scripts/seedSuperAdmins.ts`) verified idempotent for `boganbhuvanesh2213@gmail.com` and `girirajcitygatments@gmail.com`.
- [x] Hostinger SMTP TLS hardened (Port 465 implicit TLS / Port 587 mandatory STARTTLS, TLSv1.2+).
- [x] URL activation/verification/reset tokens scrubbed from browser history on mount (`StaffLoginPage.tsx`).
- [x] Production JWT secret entropy (`>=32` chars, `>=12` distinct chars) and distinctness enforced (`assertProductionAuthSafety`).
- [x] Silent refresh (`resolveActorForDomain`) and `requireAuth` / `requirePermission` enforce live `isActive`, `tokenVersion`, `accountStatus`, `emailVerified`, and `tabPermissions`.
- [x] All 3 pending Prisma migrations verified additive and non-destructive.
- [x] `tsc --noEmit`, `51/51` Vitest tests, and `npm run build` passed.

## 2. Documented Limitations / Pending Authorized Production Steps
- [ ] **No separate staging environment** was provisioned or executed; verification ran locally against `TEST_DATABASE_URL` with mocked SMTP transport.
- [ ] **Live Hostinger SMTP mailbox delivery** to `boganbhuvanesh2213@gmail.com` and `girirajcitygatments@gmail.com` is `CONFIGURATION_PENDING` until production release authorization.
- [ ] **Production database backup**, `npx prisma migrate deploy`, and `npx tsx scripts/seedSuperAdmins.ts` are **NOT EXECUTED** and await explicit release authorization.
