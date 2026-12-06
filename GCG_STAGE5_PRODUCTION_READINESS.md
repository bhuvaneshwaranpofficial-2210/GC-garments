# GIRIRAJ CITY GARMENTS — STAGE 5 PRODUCTION READINESS CHECKLIST

> **Deployment Guardrail:** Per Non-Negotiable Rule #10, live production (`https://girirajcitygarments.com/`) has **NOT** been modified or deployed during Stage 5 engineering and verification. Deployment should proceed only upon explicit stakeholder sign-off.

---

## 1. Release Readiness Matrix

| Category | Check | Staging Status | Notes |
|---|---|---|---|
| **Build & Types** | `prisma generate && tsc && vite build` | **PASS** | `0` TS errors; built clean in `13.68s`. |
| **Regression Suite** | All 40 Vitest files (`231` tests, sequential) | **PASS** | `40/40` files & `231/231` tests passed; `12/12` Stage 5 tests re-verified post-final edit. |
| **Financial Safety** | Overpayment cap, `FOR UPDATE` lock, Idempotency-Key | **PASS** | Verified via integration test + live browser checks on `#021226001`. |
| **Pipeline Integrity** | Cutting / Stitching / QC / Dispatch / Reports / Jobs sync | **PASS** | Single stage truth (`pipelineStage.ts`) + `syncProductionJobProgressFromOrder`. |
| **QC & Security** | Unchecked QC defaults, Dispatch QC gate, `/api/erp/security/events` | **PASS** | `BigInt` crash fixed; QC blocks uninspected handover. |
| **Storefront & Mobile** | `390×844` hero, PDP PIN `600001`, Checkout config, route aliases | **PASS** | `/login`, `/register`, `/tailoring/appointment` redirect cleanly with 0 404s. |
| **Schema Safety** | Non-destructive MariaDB compatibility | **PASS** | Zero destructive migrations required; historical `#021226001` & `#061226001` preserved intact. |

---

## 2. Pending Owner / Business Decisions (Not Auto-Modified)
1. **Order `#021226001` Historical Refund/Adjustment:** Historical duplicate `₹650` payment (`₹1,300` paid on `₹650` bill) is intentionally left intact and clearly flagged under `/erp/accounts` -> `Reconciliation (1 Mismatch)`. Decide whether to issue a customer refund/credit note or retain an accounting note.
2. **Storefront Catalogue Pricing (`45/45` items at `price: 0`):** All items remain labeled `Custom Quote` (`Made to Order: 7–10 business days`) rather than inventing retail prices. Update prices individually in `/erp/products` (or Commerce Bulk Pricing Spreadsheet) when Ready-to-Wear SKUs are priced.
3. **Razorpay Keys & COD Toggle:** Staging runs in safe draft/COD mode (`/api/checkout/config` reports `razorpayConfigured: false`). Confirm live Razorpay credentials in Hostinger production `.env` before accepting online card/UPI checkouts.
4. **Tailors `T-001`..`T-004` Activation:** Left `active: false` as stored in MariaDB; reactivate from `/erp/tailors` if staff should return to active allocation.
5. **Commerce Workspace Routing on Production (`/commerce/*`):** Previously observed as `404` on live production; include updated `dist/` + `server/` bundle during the approved Hostinger deployment if Commerce Ops should be enabled on production.

---

## 3. Approved Production Rollout Runbook (Execute Only After Approval)
1. **Database Backup First:** Take a full snapshot dump of production `u728224207_City_garments` via Hostinger hPanel / `mysqldump` and verify archive checksum before uploading code.
2. **Verify Production `.env`:** Confirm `DATABASE_URL`, `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`, session secrets, and SMTP credentials are untouched.
3. **Build & Deploy Bundle:** Run `npm run build`, upload `server/`, `dist/`, `prisma/`, and `package.json` to Hostinger, run `npx prisma generate` (no destructive DB resets), and restart the Node.js process.
4. **Post-Deploy Smoke Verification:**
   - Check `/api/health`, `/api/checkout/config`, and `/products` PIN check (`600001`).
   - Verify `/login` -> `/account` & `/tailoring/appointment` -> `/custom-tailoring`.
   - Sign in as ERP admin -> verify `/erp/settings` Security Events (`200`), `/erp/accounts` Reconciliation, and `/erp/dashboard` counts.
