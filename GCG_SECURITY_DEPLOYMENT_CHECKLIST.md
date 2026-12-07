# GCG Security Deployment Checklist

**Final Security Classification:** **`SECURITY_ASSESSED_WITH_REMAINING_RISKS`**

---

## Completed Locally
- [x] `VULN-001` through `VULN-005` fixed and retested (`50/50` Vitest tests, `35/35` Newman assertions).
- [x] Complete API inventory generated (`GCG_API_ENDPOINT_INVENTORY.md` — 369 route handlers).
- [x] Reusable `security/postman/`, `security/zap/`, `security/k6/`, and `.github/workflows/security-checks.yml` created.
- [x] `npx tsc --noEmit` and `npm run build` passed.

## Remaining Before / During Authorized Production Release
- [ ] Install OWASP ZAP locally or on staging (`winget install --id zaproxy.zap -e` or Docker) and execute `zap.bat -cmd -autorun security/zap/zap.yaml` against isolated staging.
- [ ] Run k6 `load.js`, `stress.js`, `spike.js`, and `soak.js` against isolated staging.
- [ ] Verify production `PRISMA_POOL_LIMIT`, Hostinger/CDN edge DDoS protection, and `REDIS` backing if scaling beyond 1 Node instance.
- [ ] Follow `GCG_WORKER_AUTH_PRODUCTION_RUNBOOK_VERIFIED.md` for authorized production backup, `prisma migrate deploy`, and `seedSuperAdmins.ts`.
