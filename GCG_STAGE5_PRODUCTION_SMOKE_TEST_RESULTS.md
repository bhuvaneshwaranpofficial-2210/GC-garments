# GIRIRAJ CITY GARMENTS — STAGE 5 PRODUCTION SMOKE TEST RESULTS

> **Execution Scope & Safety Status:** Automated local integration suites ran strictly against isolated `u728224207_City_test` (**40/40 files, 232/232 tests passed**). Live `https://girirajcitygarments.com/` checks were strictly **read-only HTTP GET baseline probes** because Hostinger deployment is halted at the Hostinger access gate (awaiting hPanel/SSH access to provision `COMMERCE_JWT_SECRET`, archive Hostinger `MEDIA_STORAGE_ROOT`, and deploy `v5.0.0-rc1-20261206`). **Zero live orders, payments, or customer accounts were modified.**

---

## 1. Read-Only Live Baseline (`https://girirajcitygarments.com/`, Executed `2026-12-06T18:18:30Z`)

| Target | Observed Live Status | Header / Payload Evidence | Diagnosis |
|---|---|---|---|
| `GET /api/health` | **200 OK** | `{"status":"ok","timestamp":"2026-12-06T18:18:30.246Z"}`, `x-frame-options: SAMEORIGIN`, `cache-control: no-store...private` | Live Express process & MariaDB backend running pre-Stage-5 code (`77707be`). |
| `GET /api/public/homepage` | **200 OK** | Valid JSON returning `navigation`, `announcements`, `settings` (`Giriraj City Garments`) | Live CMS/public API healthy. |
| `GET /sitemap.xml` & `GET /robots.txt` | **200 OK** | Valid dynamic XML sitemap (`lastmod: 2026-12-06`) & `robots.txt` blocking `/erp/`, `/staff/`, `/api/` | Dynamic SEO routes active. |
| `GET /` & `GET /shop` | **200 OK** | `text/html; charset=utf-8` (`cache-control: public, max-age=300`) | Public storefront live on prior bundle. |
| `GET /api/checkout/config` | **404 Not Found** | `Cannot GET /api/checkout/config` | **Expected pre-deploy delta:** Stage 5 route awaits deployment of `v5.0.0-rc1-20261206`. |
| `GET /login`, `/register`, `/tailoring/appointment` | **404 Not Found** | Legacy path status `404` | **Expected pre-deploy delta:** Stage 5 SPA redirects (`/account`, `/custom-tailoring`) await deployment of `v5.0.0-rc1-20261206`. |

---

## 2. Verified Release-Candidate Test Matrix (Isolated `u728224207_City_test`, `task-21125`)

All tests verified cleanly on commit `7fbf5ff` (`v5.0.0-rc1-20261206`) in `186.38s`:

| Smoke Category | Verified Test Suite(s) | Result |
|---|---|---|
| **Security & 32-char JWT Guards** | `stage02Security.test.ts` (17 tests), `phase9SeparationAuth.test.ts` (4 tests), `api.test.ts` (7 tests) | **PASS** (rejects `< 32`-char or shared secrets, enforces 3-domain cookie isolation, blocks CORS bypass) |
| **Financial Safety & Reconciliation** | `stage5Phase1Integrity.test.ts`, `sprint3BusinessIntelligence.test.ts` (8 tests) | **PASS** (transactional `FOR UPDATE` locks, overpay rejection, reconciliation flags, settled-order lock; `#021226001` verified untouched in DB `amount_paid: 1300 / grand_total: 650`) |
| **Workflow, Cutting, QC & Dispatch Gate** | `orderCuttingTypeRouting.test.ts` (7 tests), `stage5WorkflowAndPipeline.test.ts` (8 tests), `smartProductionWorkflow.test.ts` (2 tests) | **PASS** (`BLOUSE`/`KURTHI` intake & routing, unclassified null gate, `ProductionJob` sync, unchecked QC defaults, Dispatch QC pass gate, optimistic version conflicts) |
| **Media & Assets** | `assetManagementConsistency.test.ts` (4 tests), `websiteManagement.test.ts` (6 tests), `media.test.ts` (4 tests) | **PASS** (filesystem storage outside deploy dir, ETag `304`, magic-byte check) |
| **Storefront, Checkout & SEO** | `customerAuthCheckout.test.ts`, `phase2ReadyToWear.test.ts` (4 tests), `phase3CustomTailoring.test.ts`, `seoGrowthEngine.test.ts`, `stage03SeoAndHeaders.test.ts` (10 tests) | **PASS** (`/api/checkout/config`, PIN serviceability, Made-to-Order ETA, public redirects) |
| **Security Events BigInt Fix** | `stage5Phase1Integrity.test.ts` (`/api/erp/security/events`) | **PASS** (`200 OK`, zero BigInt JSON crash) |

---

## 3. Mandatory Post-Deploy Live Production Smoke Checklist (Pending Hostinger Deployment)

To run immediately after deploying `v5.0.0-rc1-20261206` to Hostinger (using authorized staff/admin read-only views only — no synthetic live charges or order advances):
1. Verify `GET /api/health` (`200`), `GET /api/checkout/config` (`200`), `GET /login` (`-> /account`), `GET /register` (`-> /account`), `GET /tailoring/appointment` (`-> /custom-tailoring`).
2. Verify `/shop`, `/products/<id>` image gallery fallback, PIN serviceability (`600001`), customer `/account`, `/track-order`, and responsive overflow (`0px`) at `390x844` and `1440x900`.
3. Verify authorized ERP modules (`/erp/dashboard`, `/erp/frontdesk`, `/erp/orders`, `/erp/customers`, `/erp/cutting`, `/erp/stitching`, `/erp/qc`, `/erp/dispatch`, `/erp/accounts`, `/erp/reports`, `/erp/tailors`, `/erp/settings`, `/erp/settings` Security Events API `200 OK`).
4. Verify live Reconciliation shows historical Order `#021226001` (`₹650` excess preserved & flagged) and zero failed API/console errors.
5. Verify existing Hostinger `MEDIA_STORAGE_ROOT` assets (especially the `3` live `ORDER_REFERENCE` uploads) load with `200`/`304` after restart.
