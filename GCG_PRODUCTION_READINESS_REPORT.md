# Giriraj City Garments — Production Readiness Report (Final)

**Date:** December 30, 2026  
**Overall Readiness Decision:** **CONDITIONALLY READY FOR PRODUCTION DEPLOYMENT** (all core code, security, backup, E-Commerce, Commerce Admin, Kiosk, and ERP gaps resolved & verified; final launch requires deploying this working tree to Hostinger and owner decision on enabling COD vs keeping Checkout in Draft Preparation mode).

---

## Readiness Scorecard by Domain

| Domain | Status | Evidence |
|---|---|---|
| **Public Website & SEO** | **READY** | Homepage, Shop (with pagination & filters), Collections (including `/collections/blouse`), `/fabrics`, `/offers`, Product Detail, Policy pages, FAQ, Tracking, SSR SEO + live CMS Announcement Bar & Footer settings. |
| **Customer E-Commerce Journey** | **READY (Payment Policy Held)** | Full cart (DB-synced via `PUT /api/cart/sync`), Wishlist (DB-synced via `commerce_wishlists`), Server-validated Coupons, Checkout (Draft + COD ready), Expandable Order Details, Invoice print/download, Self-service Cancel & Return requests, Inline Address edit, SMS OTP & Google Sign-In UI. |
| **E-Commerce Admin Control Panel** | **READY** | Full Seller Central workspace: Overview, Catalogue (with variant→inventory sync), Collections, Editorial, Inventory, Inbound, Orders (all 12 statuses + Send to ERP), Fulfilment, Returns (SKU validated), Customers (pagination + Details drawer), **Coupons**, **Automations & Newsletter**, Website CMS (inline Category edit), Design & Tailoring Studio (Edit/Archive controls), Finance, Reports, SEO, **Store & COD Settings**. |
| **Custom Tailoring & Kiosk** | **READY** | 168 neck designs & recommendations intact, 3-stage intake & 15-stage production preserved, online fabric & optional measurement capture wired, Design Studio context transfer wired, Kiosk lock + 3-min PII auto-reset + explicit Fullscreen control + max-quantity bounds. |
| **Internal ERP & Shop Counter** | **READY** | Direct sidebar shortcuts (`ORDER_INTAKE`, `STITCHING_DEPT`, `DISPATCH_DEPT`, `INVENTORY`, `INCOMING_COMMERCE`), safe tailor soft-deactivation, consolidated Shop Counter + ERP billing in `AccountsView.tsx`, 3-fold cutting printouts & date-range list prints intact. |
| **Security & Access Control** | **READY** | PEN-01..PEN-06 resolved, CSRF Origin validation, CSV formula neutralization, enforced CSP, strict customer/branch isolation, 28/28 security & RBAC tests PASS. |
| **Database & Backups** | **READY (Staging Restore Pending Infra)** | 103 tables / 16,843 rows encrypted AES-256-GCM backup uploaded to Backblaze B2 & HEAD-verified (`438,051` bytes). `scripts/restore-mariadb-staging.ts` ready for staging DB. |
| **External Integrations** | **HELD / BLOCKED (As Directed)** | Online payments (`ONLINE_PAYMENTS_ENABLED=false`) & Delhivery (`DELHIVERY_ENABLED=false`) safely held; WAAPI, MSG91 SMS, Google OAuth, Web Push, and Gemini AI Editor cleanly gated until credentials are configured. |

---

## Pre-Go-Live Deployment Checklist (Hostinger)
1. **Commit & Push** the verified working tree to `origin/main` (upon owner approval) and deploy on Hostinger.
2. **Verify Production `.env` on Hostinger:**
   - `NODE_ENV=production`
   - `ENABLE_DEV_AUTH_BYPASS=false` (already verified `HTTP 401` on protected endpoints)
   - `ONLINE_PAYMENTS_ENABLED=false` (until Razorpay launch is authorized)
   - `DELHIVERY_ENABLED=false` (until live courier dispatch is authorized)
   - `B2_ENABLED=true` + `BACKUP_ENCRYPTION_KEY` set for automated backups
3. **Configure Hostinger Daily Cron:** `30 2 * * * cd /path/to/app && npm run backup:db -- --upload-b2`
4. **Owner Decision on Priority 0 Checkout:** Enable Cash on Delivery inside **Commerce Admin → Store & COD Settings** (`enabled: true`) if COD orders should go live immediately, or leave `enabled: false` to keep online checkout in Preparation Draft mode.
5. **Provision Staging DB (Recommended):** Set `STAGING_DATABASE_URL` and execute `npx tsx scripts/restore-mariadb-staging.ts --archive=<file> --confirm-staging-db=<staging_db>` to complete the live restore drill without touching production.
