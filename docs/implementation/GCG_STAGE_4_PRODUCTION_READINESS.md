# Giriraj City Garments — Stage 4 Production Readiness Report

**Assessment Date:** 2026-12-06  
**Overall Readiness:** **CONDITIONAL READY FOR STAGING / PRODUCTION DEPLOYMENT** (code, build, persistent auth, DB optimizations, backup verification, and full UI checks pass; production environment secrets & optional gateway credentials remain external configuration steps tracked in `GCG_STAGE_4_PENDING_REQUIREMENTS.md`).

---

## 1. Stage 4 Production Readiness Checklist

| Category | Readiness Control | Status | Evidence |
|---|---|---|---|
| **Build & Bundle** | Vite production bundle + Prisma client + TypeScript compilation | **PASS** | `npm run build` exited `0` in `8.89s` (`2273 modules transformed`; main entry `index-*.js` 114.72 kB gzip) |
| **Persistent Auth** | 3-domain isolation (`CUSTOMER` / `ERP_STAFF` / `COMMERCE_ADMIN`), 20m JWT access + SHA-256 hashed refresh rotation + reuse revocation | **PASS** | `authSessionService.ts`, `auth.ts`, `commerceAuth.ts`, `sessionRoutes.ts`, verified in `stage4MasterSuite.test.ts` |
| **Database & Pool** | Hostinger MariaDB `11.8.9-MariaDB-log` pool settings (`idleTimeout: 30000`, `minimumIdle: 1`) & `utf8mb4_unicode_ci` collation alignment | **PASS** | Connected cleanly on live backend `:5000` and all MySQL test suites |
| **Customer Search & Master Sync** | Paginated server search (`limit=30`), bounded initial load (`limit=50`), `M314`–`M318` → `CM079`–`CM083` synced, Excel/CSV bulk importer | **PASS** | Verified in MariaDB sync output & CSV/XLSX analyzer tests |
| **Commerce & Checkout** | `/track-order` `!pl-12` & `/account` `!pl-11` clearance, inline bulk pricing spreadsheet, Razorpay retry-payment API, >24h abandoned cart recovery | **PASS** | Verified in live browser screenshots (zero HTTP 500s) & unit tests |
| **Workshop & Payroll** | Synchronous QR SVG on `StitchingJobCardPrint.tsx`, explicit `/staff/job/:orderId` milestone confirmation, deduplicated `NotificationLog` triggers, tailor wage sync & `.xlsx` export | **PASS** | Lazy `QrJobActionView` chunk built (2.57 kB gzip), `tailorWageRoutes.ts` verified |
| **Backups & Security Guards** | Private `.private_backups/` snapshot + media archive + SHA-256 `manifest.json` integrity verification before pruning + fail-closed `assertProductionAuthSafety()` | **PASS** | Integrity + tamper tests pass in `stage4MasterSuite.test.ts` |
| **External Prod Env Keys** | Distinct `COMMERCE_JWT_SECRET`, `RAZORPAY_KEY_ID/SECRET`, `WHATSAPP_API_TOKEN` | **ACTION REQUIRED** | Documented in `GCG_STAGE_4_PENDING_REQUIREMENTS.md` |

---

## 2. Production Deployment Cutover Sequence

1. Set a distinct ≥32-character `COMMERCE_JWT_SECRET` in production `.env` (different from `JWT_SECRET`) before starting with `NODE_ENV=production`, otherwise `assertProductionAuthSafety()` intentionally refuses startup.
2. Ensure `ALLOW_DEV_AUTH_BYPASS` is unset or `false`.
3. Configure `TRUSTED_SHOP_IPS` (shop counter static IP/prefix) in `.env` or ERP **Settings → Security → Active Sessions & Trusted Shop Counter IPs**.
4. Configure Razorpay (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) and Meta WhatsApp Cloud API (`WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`) credentials when ready to enable online retry checkout and WhatsApp dispatch.
5. Deploy `dist/` + `server/`, run `npx prisma migrate deploy`, start Node server, and click **Run Verified Backup Now** once in **Settings** to initialize the baseline verified snapshot.
