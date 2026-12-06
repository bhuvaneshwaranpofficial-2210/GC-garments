# GIRIRAJ CITY GARMENTS — STAGE 6 PRODUCTION RELEASE CHECKLIST

**Repository:** `E:\Garments`  
**Candidate Branch:** `feat/wati-whatsapp-automation`  
**Rollback Tag:** `v5.0.0-rc1-20261206`  

---

## 1. Pre-Deployment Verification Gates (Completed Locally / Isolated Test DB)

- [x] Stage 6 migration created additively (`prisma/migrations/20261207000003_stage6_ecommerce_automation_seo/migration.sql`) and verified on isolated test DB `u728224207_City_test`.
- [x] `npx tsc --noEmit` exits `0`.
- [x] `npm run build` (`prisma generate && tsc && vite build`) exits `0` (`dist/` ready).
- [x] Full isolated Vitest suite passed `43/43` files (`257/257` tests) on `u728224207_City_test`.
- [x] WhatsApp automation kept safely disabled by default (`WHATSAPP_AUTOMATION_ENABLED=false`, `WHATSAPP_DRY_RUN=true`).

---

## 2. Hostinger Production Cutover Steps (Requires Explicit Owner Approval)

- [ ] **Owner Decisions Signed Off:** Review [GCG_STAGE6_OWNER_DECISIONS_REQUIRED.md](file:///e:/Garments/GCG_STAGE6_OWNER_DECISIONS_REQUIRED.md) (policy legal text, store NAP, SKU `cost_price`/pricing/stock, live Razorpay/WhatsApp keys, `BACKUP_ENCRYPTION_KEY`).
- [ ] **Fresh Production Backup:** Trigger and verify an encrypted snapshot (`POST /api/erp/backup/run`) before running DB migration on `u728224207_City_garments`.
- [ ] **Apply Additive Production Migration:** Run `npx prisma migrate deploy` targeting production `DATABASE_URL` (`u728224207_City_garments`).
- [ ] **Environment Configuration Check:**
  - Verify `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
  - Verify `BACKUP_ENCRYPTION_KEY` is configured and backed up securely off-server.
  - Keep `WHATSAPP_AUTOMATION_ENABLED=false` & `WHATSAPP_DRY_RUN=true` until Meta credentials & templates are validated live in staging.
- [ ] **Deploy Build & Restart Process:** Pull release commit, run `npm ci && npm run build`, restart Node service (`npm start`).
- [ ] **Post-Deploy Smoke Checks:**
  - `GET /api/health` -> `200 OK`
  - `GET /policies/return-and-refund-policy` -> `200 OK`
  - `GET /terms` -> `301` redirect to `/policies/terms-and-conditions`
  - `GET /sitemap.xml` -> includes collections, policies, and published `/products/*` slugs
  - `POST /api/public/assistant/query` -> grounded response with `mutatedDatabase: false`
