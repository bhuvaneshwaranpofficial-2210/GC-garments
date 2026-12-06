# GIRIRAJ CITY GARMENTS — MASTER PENDING WORK REGISTER (STAGE 6)

**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation`  
**Stage 5 Baseline Tag:** `v5.0.0-rc1-20261206`  
**Verification State:** All completed Stage 6 code verified against `npx tsc --noEmit` (`0`), `npm run build` (`9.08s`), and `43/43` Vitest files (`257/257` tests) on isolated `u728224207_City_test`.

---

## 1. Master Register

| ID | Workstream | Pending Task | Reason | Priority | Dependency | Status |
|---|---|---|---|---|---|---|
| **PWR-01** | Production Release & DB | Take verified Hostinger production MariaDB dump (`u728224207_City_garments`) + disposable test restore + archive live `MEDIA_STORAGE_ROOT` uploads | Production backups must precede any schema or code cutover | P0 | Hostinger hPanel / SSH maintenance window | AWAITING OWNER INPUT |
| **PWR-02** | Production Release & Env | Provision & verify Hostinger production `.env` secrets (`NODE_ENV=production`, `JWT_SECRET`, distinct 32+ char `COMMERCE_JWT_SECRET`, `ALLOWED_ORIGINS`, `MEDIA_STORAGE_ROOT`, `SMTP_*`, `BACKUP_ENCRYPTION_KEY`) | Server refuses insecure boot if `COMMERCE_JWT_SECRET` equals/lacks length | P0 | Owner / DevOps SSH access (`DEC-09`, `DEC-18`) | BLOCKED |
| **PWR-03** | Production DB Migrations | Apply unapplied sequential migrations on `u728224207_City_garments` (`20261206000003_auth_sessions` -> `20261207000001_wati_whatsapp_automation` -> `20261207000002_meta_native_inbox_and_cost` -> `20261207000003_stage6_ecommerce_automation_seo`) | Migrations are verified on `u728224207_City_test` only; production DB is untouched | P0 | **PWR-01**, **PWR-02** | BLOCKED |
| **PWR-04** | Production Deployment | Deploy unified Stage 5 + Stage 6 build to Hostinger & verify live `https://girirajcitygarments.com/` endpoints (`/policies/*`, `/llms.txt`, `/api/public/track`, `/api/public/assistant/query`) | Production currently runs pre-Stage-5 code (`404` on Stage 5/6 routes) | P0 | **PWR-02**, **PWR-03** | BLOCKED |
| **PWR-05** | Catalog Commercial Data | Populate authoritative selling `price`, `mrp`, and `ProductVariant.stock` across Ready-to-Wear SKUs (currently `44/45` published SKUs are `₹0 Custom Quote`) | Cannot sell Ready-to-Wear online or invent commercial pricing unilaterally | P0 | Owner commercial pricing sign-off (`DEC-01`, `DEC-02`, `DEC-04`) | AWAITING OWNER INPUT |
| **PWR-06** | Legal & Compliance | Approve final legal wording for all `6` `/policies/*` pages (currently marked `[DRAFT PENDING OWNER APPROVAL]`) + remove draft markers | Legal policies require owner sign-off before public reliance | P0 | Owner legal review (`DEC-06`) | AWAITING OWNER INPUT |
| **PWR-07** | Payments Go-Live | Configure & verify live Razorpay credentials (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`), live COD bounds, and Razorpay Dashboard webhook URL | Live transactions cannot be tested or activated without merchant keys | P0 | Owner Razorpay merchant keys (`DEC-07`, `DEC-09`) | AWAITING OWNER INPUT |
| **PWR-08** | Store Identity / NAP | Provide verified boutique street address, studio phone, WhatsApp support line, GSTIN, and studio hours for Footer, `/contact`, policies, and JSON-LD | Authoritative store NAP must not be guessed | P0 | Owner input (`DEC-08`) | AWAITING OWNER INPUT |
| **PWR-09** | Legacy Data Hygiene | Resolve historical excess payment (`₹650`) on Order `#021226001` in `u728224207_City_garments` | Financial audit flagged `₹650` mismatch requiring accounting decision | P0 | Owner accounting instruction (`DEC-16`) | AWAITING OWNER INPUT |
| **PWR-10** | Meta Direct WhatsApp Onboarding | Complete Meta Business Portfolio verification, attach WABA billing, issue permanent System User token (`META_*` env vars), and configure webhook `https://girirajcitygarments.com/api/webhooks/meta` | External Meta Cloud API onboarding requires business owner credentials | P1 | **PWR-04** + Meta Business Manager (`DEC-11`, `DEC-12`, `DEC-13`) | AWAITING EXTERNAL PROVIDER |
| **PWR-11** | WhatsApp Templates & Safe Cutover | Submit & obtain Meta `APPROVED` status for the 11 utility templates + safely migrate/configure business number (never disconnecting an active number) before flipping `WHATSAPP_AUTOMATION_ENABLED=true` & `WHATSAPP_DRY_RUN=false` | Meta template review and phone coexistence/migration are external blockers | P1 | **PWR-10** (`DEC-14`, `DEC-15`) | AWAITING EXTERNAL PROVIDER |
| **PWR-12** | Catalog Merchandising & Costs | Populate `cost_price` (COGS) across all SKUs and upload bespoke category banner images (`8` categories with null `banner_media_id`) | Gross profit/margin analytics report `grossMarginAvailable: false` until `cost_price > 0` | P1 | Owner COGS & creative assets (`DEC-03`, `DEC-05`) | AWAITING OWNER INPUT |
| **PWR-13** | Security Hygiene (Frontend/Legacy) | Disable legacy OTP-bypass customer login path once email OTP adoption is verified, and retire legacy `giriraj_staff_auth_token` `localStorage` persistence cleanly | Session cookies already work (`credentials: 'include'`); residual legacy tokens should be retired carefully post-deploy | P1 | **PWR-04** | READY FOR IMPLEMENTATION |
| **PWR-14** | ERP Front Desk & Customers | Upgrade ERP Front Desk customer search (`OrderContext.tsx:2527–2534`) from 50 cached rows to full DB search across all `4,236+` customers + cross-customer duplicate phone warnings | Front Desk staff currently miss uncached older records during billing search | P1 | Independent of release | READY FOR IMPLEMENTATION |
| **PWR-15** | ERP Stitching, QC & Accounting | Prevent stitching completion from marking `READY_FOR_TRIAL` prior to QC pass, add UI controls for `REFUND` / overpayments in `AccountsView`, fix payment-date grouping in `ReportsView`, and migrate browser-only `localStorage` tailor wages to DB accounting | Partial accounts & QC workflow polish remaining beyond Stage 6 Wave 3 | P1 | Independent / **PWR-19** | READY FOR IMPLEMENTATION |
| **PWR-16** | Quality Gates & Tooling | Add dedicated ESLint (`npm run lint`) configuration & automated Playwright E2E browser test suite covering critical public checkout, tailoring, and ERP workflows against staging | Repository `package.json` currently uses `npx tsc --noEmit` + Vitest (`43/43`) without a dedicated ESLint or Playwright CI script | P1 | **PWR-04** (staging/prod parity) | NOT STARTED |
| **PWR-17** | Tailor Master & Route Exposure | Confirm reactivation/deactivation of legacy tailors `T-001`–`T-004` (`active: 0`) and approve public visibility/route policy for `/commerce/*` | Operational workforce & portal exposure decisions require owner review | P2 | Owner decision (`DEC-17`, `DEC-18`) | AWAITING OWNER INPUT |
| **PWR-18** | Product Slugs 301 Redirects | Add automatic HTTP `301` redirects from legacy `/products/:productId` URLs to canonical `/products/:slug` when populated, plus batch slug backfill for existing catalog rows | `CatalogProduct.slug` column & sitemap support exist; legacy ID -> slug 301 redirect waits for slug population | P2 | **PWR-05** & slug backfill | READY FOR IMPLEMENTATION |
| **PWR-19** | Storefront Fonts, Size Guides & Local SEO | Self-host WOFF2 fonts cleanly, build category size guide panels, and add authentic Tamil Nadu tailoring landing pages (`Tailoring` local SEO) | Asset & editorial copy refinement for conversion & Core Web Vitals | P2 | Verified NAP (**PWR-08**) | NOT STARTED |
| **PWR-20** | Customer Account & Inventory Polish | Add database-backed inventory transfer/reconciliation views linking warehouse `CommerceInventoryItem` and variant stock adjustments cleanly in Seller Central UI | Backend sync is atomic at checkout; standalone admin reconciliation dashboard can be expanded | P2 | **PWR-05**, **PWR-12** | DEFERRED |
| **PWR-21** | AI Provider Optional Enhancement | Optionally wire external Gemini structured-query fallback inside `aiAssistantService.ts` strictly as a JSON intent parser (preserving deterministic MariaDB grounding & zero mutation guarantee) | Currently 100% deterministic with zero external SaaS cost; optional enhancement for long-tail conversational phrasing | P3 | API key & cost cap approval | DEFERRED |

---

## 2. Priority Summary Counts

- **P0 (Critical Production / Financial / Compliance Blockers):** **9** (`PWR-01` .. `PWR-09`)
- **P1 (Important Operational / Security / Channel Onboarding):** **7** (`PWR-10` .. `PWR-16`)
- **P2 (Growth / SEO / Conversion / Route Governance):** **4** (`PWR-17` .. `PWR-20`)
- **P3 (Optional Enhancements):** **1** (`PWR-21`)
- **Total Open Items in Register:** **21**

---

## 3. Exact Unblocking Actions for Blocked & Awaiting Items

- **`PWR-01` .. `PWR-04` (Deployment & Migrations):** Schedule Hostinger maintenance window, execute encrypted DB dump + test restore + archive 3 `MEDIA_STORAGE_ROOT` files, set `.env` secrets (`COMMERCE_JWT_SECRET`, `BACKUP_ENCRYPTION_KEY`), run `npx prisma migrate deploy`, build `dist/`, restart service, and verify `/api/health`.
- **`PWR-05`, `PWR-06`, `PWR-07`, `PWR-08`, `PWR-09`, `PWR-12`, `PWR-17` (Owner Inputs):** Owner completes corresponding entries in [GCG_STAGE6_OWNER_DECISIONS_REQUIRED.md](file:///e:/Garments/GCG_STAGE6_OWNER_DECISIONS_REQUIRED.md) (`DEC-01` through `DEC-18`).
- **`PWR-10`, `PWR-11` (Meta External Provider):** Business owner completes Meta Business Verification, WABA payment setup, generates permanent System User token, confirms safe phone number onboarding/coexistence, and submits the 11 Utility templates for Meta review.
