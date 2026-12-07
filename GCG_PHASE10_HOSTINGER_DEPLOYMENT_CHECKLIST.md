# GIRIRAJ CITY GARMENTS — HOSTINGER DEPLOYMENT READINESS CHECKLIST

**Date:** 2026-12-07  
**Branch:** `feat/wati-whatsapp-automation`  
**Preserved Stage 5 Tag:** `v5.0.0-rc1-20261206`

---

## 1. Pre-Deployment Checklist (Owner Action Required)

1. **GitHub Branch & Commit Verification:**
   - Confirm local commits on `feat/wati-whatsapp-automation` (including customer redesign `e90c132` and Phase 10 maintenance commit) are pushed by the owner to `origin/feat/wati-whatsapp-automation` (or merged to the target release branch).
   - Confirm tag `v5.0.0-rc1-20261206` remains intact.
2. **Hostinger Deployment Configuration:**
   - Point Hostinger Node.js App / Git deployment to the repository branch approved by the owner.
3. **Production Environment Variable Presence (Local `.env` Audit — No Values Printed):**
   - `DATABASE_URL`: Present
   - `JWT_SECRET`: Present
   - `COMMERCE_JWT_SECRET`: Present
   - `MEDIA_STORAGE_ROOT`: Present (must point outside `/hbuilds/` and `/public_html/` in production)
   - `PORT`: Present
   - `NODE_ENV`: Present (`production` on Hostinger)
   - `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`: **Not set locally** (checkout operates in Checkout Preparation Draft / COD mode until Razorpay live keys are configured on Hostinger).
4. **Build Command:** `npm run build` (`prisma generate && tsc && vite build` + ESM server boot check).
5. **Start Command:** `npm start` (`tsx server/index.ts`).
6. **Health Endpoint Check:** `GET https://girirajcitygarments.com/api/health` → expect `200 { "status": "ok" }`.
7. **Public Route Checks:** Verify `/`, `/shop`, `/collections`, `/custom-tailoring`, `/track-order`, `/account`, `/cart`, `/policies/return-and-refund-policy` return `200` with zero console `401` errors on `/`.
8. **Customer Login & Session Checks:** Verify `/account` sign-in, OTP/profile load, and logout (`POST /api/auth/customer/logout`).
9. **Media URL Verification:** Verify `/api/media/*` and `/assets/fashion/*` images load with `200` and `naturalWidth > 0`.
10. **Checkout Configuration Check:** Confirm whether Razorpay keys are active or COD/Draft mode is intended.
11. **Rollback Procedure:** If any regression occurs post-deploy, redeploy tag `v5.0.0-rc1-20261206` (or the previous known-good commit) on Hostinger and run `npm run build && npm start`.
