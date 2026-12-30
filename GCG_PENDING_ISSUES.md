# Giriraj City Garments — Pending Issues & External Blockers (Post-Completion)

**Date:** December 30, 2026  
**Scope:** Verified remaining gaps after Final Completion Execution

---

## 1. Business Decision / Configuration Required (Priority 0)
- **Live Checkout Payment Method (`https://girirajcitygarments.com/api/checkout/config`):**
  - Verified live response on Dec 30, 2026: `razorpayConfigured: false`, `codEnabled: false`, `minCodOrderValue: 500`, `maxCodOrderValue: 15000`, `paymentOnHold: true`.
  - **Policy respected:** Online payments (`ONLINE_PAYMENTS_ENABLED=false`) remain disabled per owner directive.
  - **Action required by store owner:** If Cash on Delivery (COD) is approved for launch, enable it inside **Commerce Admin → Store & COD Settings** (`PUT /api/commerce/admin/cod-config` with `{ enabled: true }`) so live customers can submit COD orders end-to-end. Until enabled, public checkout operates safely in **Checkout Preparation Draft** mode without charging or creating fake orders.

## 2. External Credentials / Infrastructure Blockers (`BLOCKED`)
| Item | Status | Exact Dependency Needed |
|---|---|---|
| **Online Payment Gateway (Razorpay)** | `BLOCKED` (Intentional Hold) | Owner authorization + `ONLINE_PAYMENTS_ENABLED=true`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`. |
| **Delhivery Live Shipping Booking** | `BLOCKED` (Intentional Hold) | Channel `"Giriraj City Garments"` & pickup `GIRIRAJ CITY GARMENTS B2C` verified (`HTTP 200` on PIN `641001`); keep `DELHIVERY_ENABLED=false` until owner authorizes live shipment creation. |
| **WAAPI WhatsApp Messaging** | `BLOCKED` | Live `WAAPI_API_TOKEN` and `WAAPI_INSTANCE_ID` in production environment. |
| **Google Sign-In OAuth** | `BLOCKED` | Production `GOOGLE_CLIENT_ID` / OAuth origin approval in Google Cloud Console. |
| **PWA Web Push Notifications** | `BLOCKED` | Generated VAPID public/private keypair (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`). |
| **AI Garment Image Editor** | `BLOCKED` | Valid `GEMINI_API_KEY` in server environment. |
| **Staging-Only MariaDB Restore Drill** | `BLOCKED` (Infra) | Provisioning of an isolated non-production MariaDB database (`STAGING_DATABASE_URL`). Restore script `scripts/restore-mariadb-staging.ts` is ready and refuses production DB targets. |
| **Hostinger Daily Backup Cron** | `PENDING OPS` | Schedule `npm run backup:db -- --upload-b2` in Hostinger hPanel Cron Jobs (daily at 02:30 IST). First manual encrypted B2 upload succeeded and passed `HEAD` verification (`438,051` bytes). |
| **Git Push & Hostinger Deployment** | `PENDING OWNER APPROVAL` | Current working tree contains all verified fixes and builds cleanly (`npm run build` exit 0); awaiting user instruction to commit and push to `origin/main` for Hostinger redeploy. |

## 3. Previously Open Engineering Issues — Now Resolved
- ~~PEN-01..PEN-05 & CSRF/CSV security findings~~ → **RESOLVED & TESTED**
- ~~Missing Coupon CRUD, server-side checkout coupon validation & `/offers`~~ → **RESOLVED & TESTED**
- ~~Client-only Wishlist & partial Cart DB sync~~ → **RESOLVED & TESTED**
- ~~Missing Customer Order details/invoice/cancel/return & inline Address edit~~ → **RESOLVED & TESTED**
- ~~Missing `/collections/blouse` & `/fabrics` public landing pages~~ → **RESOLVED & TESTED**
- ~~Missing Commerce Admin Coupons, Automations, Settings panels & Customer drawer/pagination~~ → **RESOLVED**
- ~~Missing ERP Sidebar shortcuts (`ORDER_INTAKE`, `STITCHING_DEPT`, `DISPATCH_DEPT`, `INVENTORY`, `INCOMING_COMMERCE`) & `onDeleteTailor` no-op~~ → **RESOLVED**
- ~~Obsolete Vitest assertions in `customerAuthCheckout.test.ts`, `stage03SeoAndHeaders.test.ts`, `phase3CustomTailoring.test.ts`~~ → **RESOLVED (13/13 suites, 75/75 tests PASS)**
