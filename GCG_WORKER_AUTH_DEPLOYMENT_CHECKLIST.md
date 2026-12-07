# GCG Worker Auth Deployment Checklist

**Current State:** `IMPLEMENTED` and `TESTED` locally. Production deployment has **not** been executed (`PRODUCTION_VERIFIED`: pending).

---

## 1. Pre-Deployment Configuration (`CONFIGURATION_PENDING`)
- [ ] Verify Hostinger SMTP environment variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) in the target production environment.
- [ ] Confirm mailbox accessibility for both bootstrap Super Admin emails:
  - `boganbhuvanesh2213@gmail.com`
  - `girirajcitygatments@gmail.com` *(exact spelling)*
- [ ] Confirm `JWT_SECRET` and database connection (`DATABASE_URL`) are configured in production.

## 2. Database & Seeding Rollout
- [ ] Apply Prisma schema/migrations (`npx prisma generate` / `npx prisma db push` or `migrate deploy` per release runbook).
- [ ] Run idempotent Super Admin bootstrap seed on production:
  ```bash
  npx tsx scripts/seedSuperAdmins.ts
  ```
- [ ] Trigger first-time admin activation email / token for any newly seeded Super Admin account and complete password setup via `/worker-auth/activate-admin`.

## 3. Post-Deployment Verification (`PRODUCTION_VERIFIED`)
- [ ] Verify `POST /api/worker-auth/login` accepts email + password and rejects username/employee ID login (`400`).
- [ ] Verify `POST /api/auth/login` continues to serve customer storefront authentication without regression.
- [ ] Verify worker self-registration sends verification email via Hostinger SMTP and places verified workers in `PENDING_APPROVAL`.
- [ ] Verify Super Admin can approve workers, assign tab-level permissions in **Worker Management**, and immediately revoke stale sessions on permission edits.
