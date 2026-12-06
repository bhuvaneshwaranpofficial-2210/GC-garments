# Giriraj City Garments — Master Pending Implementation Report

**Generated:** 2026-12-07  
**Repository:** `E:\Garments` (Branch `feat/wati-whatsapp-automation`; frozen Stage 5 tag preserved at `v5.0.0-rc1-20261206` / `7fbf5ff`)  
**Production Domain:** `https://girirajcitygarments.com/`  

> **Baseline Already Built & Verified Locally (`42/42` test files, `249/249` tests passed on isolated `u728224207_City_test`, `npx tsc --noEmit` exit `0`, `npm run build` exit `0`):**  
> Core ERP modules, E-Commerce workspace separation (`CWH-*` handoff), Stage 5 auth/session hardening candidate, and Phases 12–14 (**Meta WhatsApp Cloud API Direct v27.0 + WATI API v3 secondary adapter + Native `/erp/whatsapp-inbox` + `WhatsappConsent` + Cost Dashboard**) are implemented locally and ready—still pending Hostinger deployment & the items itemized below.

---

## 1. P0 — Hostinger Deployment, Database & Production Parity

| # | Pending Item | Current State & Required Action | Reference |
|---|---|---|---|
| **1** | **Hostinger SQL Backup & Media Archive** | Dump `u728224207_City_garments`, verify disposable restore, and archive `3` live server-only `ORDER_REFERENCE` uploads in Hostinger `MEDIA_STORAGE_ROOT`. | [GCG_STAGE5_FINAL_PRODUCTION_DEPLOYMENT_REPORT.md](file:///e:/Garments/GCG_STAGE5_FINAL_PRODUCTION_DEPLOYMENT_REPORT.md) |
| **2** | **Hostinger `.env` Secret Parity** | Verify/provision `NODE_ENV=production`, `JWT_SECRET` (`>= 32` chars), distinct `COMMERCE_JWT_SECRET` (`>= 32` chars — boot aborts without it), `ALLOWED_ORIGINS`, persistent `MEDIA_STORAGE_ROOT`, `SMTP_*`. | [GCG_STAGE5_FINAL_PRODUCTION_DEPLOYMENT_REPORT.md](file:///e:/Garments/GCG_STAGE5_FINAL_PRODUCTION_DEPLOYMENT_REPORT.md) |
| **3** | **Production DB Migrations (Exact Sequence)** | Confirm `20261206000003_auth_sessions` -> apply `20261207000001_wati_whatsapp_automation` -> apply `20261207000002_meta_native_inbox_and_cost` (currently applied only to isolated `u728224207_City_test`). | [GCG_STAGE6_PHASE14_RELEASE_READINESS.md](file:///e:/Garments/GCG_STAGE6_PHASE14_RELEASE_READINESS.md) |
| **4** | **Deploy Unified Build to Hostinger** | Live `https://girirajcitygarments.com/` currently runs pre-Stage-5 code (`404` on `/login`, `/register`, `/tailoring/appointments`, `/design-studio`, `/llms.txt`, `/.well-known/mcp/server-card.json`, `/api/checkout/config`, `/api/public/search`, `/api/public/merchant-feed.json`). | [GCG_STAGE6_ECOMMERCE_AUDIT.md](file:///e:/Garments/GCG_STAGE6_ECOMMERCE_AUDIT.md) |

---

## 2. P0 — Storefront, Tailoring, Checkout & Policy Code Fixes (Phase 6.1)

| # | Pending Item | Exact Defect & Required Code Change | Reference |
|---|---|---|---|
| **5** | **Variant, Price Adjustment, Stock & Ledger Integrity (`ECOM-02`)** | `CheckoutPage.tsx` (`L184–187, L263, L690, L728, L768`) strips `size`, `color`, `variantSku`; `verifyCartAndPin()` (`shared.ts:144–163`) uses base `p.price` instead of `price + priceAdjustment`, ignores `ProductVariant.stock`, omits stock deduction, `CommerceOrderAddress`, `CommerceOrderStatusHistory`, and `CommerceRevenueLedger`. | [GCG_STAGE6_ECOMMERCE_AUDIT.md](file:///e:/Garments/GCG_STAGE6_ECOMMERCE_AUDIT.md) |
| **6** | **Block `₹0` Custom Quote Bag/Checkout Bypass (`ECOM-03`)** | `ProductCard.tsx` (`L113–120`) & `ProductQuickViewModal.tsx` (`L55–63`) allow adding `₹0` (`44/45` published SKUs) items to bag; server checkout endpoints must reject `price <= 0` with `400`. | [GCG_STAGE6_ECOMMERCE_AUDIT.md](file:///e:/Garments/GCG_STAGE6_ECOMMERCE_AUDIT.md) |
| **7** | **Razorpay Amount, Retry & Webhook Security (`ECOM-05`)** | Fix `d.amountPaise` -> `d.amount` (`CheckoutPage.tsx:709`), add `/api/payment/verify` handler to Retry modal (`CustomerAccountPage.tsx:56–101`), validate `/api/payment/webhook` (`paymentRoutes.ts:283–288`) against untouched `req.rawBody` with `crypto.timingSafeEqual` + idempotent DB transitions, allow Razorpay domains in CSP. | [GCG_STAGE6_ECOMMERCE_AUDIT.md](file:///e:/Garments/GCG_STAGE6_ECOMMERCE_AUDIT.md) |
| **8** | **Online Order Tracking (`ECOM-04`)** | `/api/public/track` (`erpRoutes.ts:1722–1751`) searches only ERP `prisma.order`, returning `404` on every `CommerceOrder` (`ONL-*`). Extend cleanly to `CommerceOrder.orderNumber` + `CommerceShipment` milestone summaries without unauthenticated full PII. | [GCG_STAGE6_ECOMMERCE_AUDIT.md](file:///e:/Garments/GCG_STAGE6_ECOMMERCE_AUDIT.md) |
| **9** | **Custom Tailoring Garment Switch & Phone PII Lock (`ECOM-06`)** | Remove hardcoded `const isLongDress = true` (`TailoringPage.tsx:260`) so Blouse/Kurthi/Saree load proper measurement fields; gate `/api/public/tailoring/measurements\|appointments\|requests?phone=` behind authenticated customer session. | [GCG_STAGE6_ECOMMERCE_AUDIT.md](file:///e:/Garments/GCG_STAGE6_ECOMMERCE_AUDIT.md) |
| **10** | **Policy & Design Studio SSR Fix (`SEO-01`)** | Register all `6` `/policies/*` routes (`privacy-policy`, `terms-and-conditions`, `shipping-policy`, `return-and-refund-policy`, `cancellation-policy`, `custom-tailoring-policy`) + `/design-studio` as `200 OK` indexable SSR routes in `seoService.ts`; redirect `/terms` -> `/policies/terms-and-conditions`. | [GCG_STAGE6_CUSTOMER_EXPERIENCE_AUDIT.md](file:///e:/Garments/GCG_STAGE6_CUSTOMER_EXPERIENCE_AUDIT.md) |

---

## 3. P1 — ERP Workflows, Storefront Admin, Security & SEO Hardening (Phase 6.2)

| # | Domain | Pending Engineering Fixes | Reference |
|---|---|---|---|
| **11** | **ERP Front Desk & Cutting** | Search all `4,236` DB customers instead of only `50` cached (`OrderContext.tsx:2527–2534`); add cross-customer duplicate phone detection; preserve slash measurements (`"5/13"`) in `toOrderDTO` (`orderRepository.ts:60–76`); fix `GarmentConversionPrint.ts` (`L130–213`) codes (`16–21` -> `18–23` + restore `22` Front Neck & `23` Back Neck on Printout 3); add Kurthi box labels (`mid_box1..5` / `fc_box1..3`). | [GCG_STAGE6_MASTER_CURRENT_STATE_AUDIT.md](file:///e:/Garments/GCG_STAGE6_MASTER_CURRENT_STATE_AUDIT.md) |
| **12** | **ERP Stitching, QC, Dispatch & Accounts** | Fix `OrderContext.recordDispatch` (`L2451–2487`) balance collection to call `/api/payments` (prevents `TX_SUM_MISMATCH`); uncheck `signatureAcknowledged` default (`DispatchHandoverModal.tsx:37`); prevent stitching completion from setting `READY_FOR_TRIAL` before QC; enforce server QC gate on `DELIVERED`; fix `AccountsView` KPI period/cancelled filter + add `REFUND`/overpayment UI; fix `ReportsView` `THIS_QUARTER` & payment-date grouping; replace browser-only `localStorage` tailor wages with accurate piece-level accounting. | [GCG_STAGE6_MASTER_CURRENT_STATE_AUDIT.md](file:///e:/Garments/GCG_STAGE6_MASTER_CURRENT_STATE_AUDIT.md) |
| **13** | **Storefront Admin, Account & HQ Handoff (`ECOM-07`, `08`, `10`)** | Fix `EcommerceAdminSettingsPanel` `{ config }` unwrap + missing `DELETE /serviceable-pincodes/:pinCode` route; fix `CustomerAccountPage` duplicate tailoring list & `d.area.city` autofill; convert PDP Reviews (`L164`) & `DesignStudioPage` (`L104`) to HTTP-only cookie auth (`credentials: 'include'`); add `DELIVERED` state & shipment propagation on `IncomingCommerceWorkView`; unify `ProductVariant` <-> `CommerceInventoryItem` sync & fix `'Blouses'` default category in `EcommerceManagementView`. | [GCG_STAGE6_ECOMMERCE_AUDIT.md](file:///e:/Garments/GCG_STAGE6_ECOMMERCE_AUDIT.md) |
| **14** | **Security & Scheduler Hygiene (`AUTO-04`, `ECOM-10`)** | Add `createRateLimiter` to `customerAuthRoutes`, `commerceAuthRoutes`, and `paymentRoutes`; disable OTP-bypass legacy customer login; stop storing `giriraj_staff_auth_token` in `localStorage`; add atomic daily lock to `runAutomatedBackup` (stops 5x `08:30–08:34` runs) + encrypt PII backups; add bounded automated retry worker for transient `NotificationLog` failures. | [GCG_STAGE6_AUTOMATION_OPPORTUNITY_REPORT.md](file:///e:/Garments/GCG_STAGE6_AUTOMATION_OPPORTUNITY_REPORT.md) |
| **15** | **SEO, AEO, GEO & Core Web Vitals (`SEO-02`–`04`)** | Wire `SEO_PAGE_METADATA` cleanly (`seoService.ts` + `seoConfig.ts`); sync owner-verified NAP (`LocalBusiness` JSON-LD, Footer, Header, `/contact`); eliminate duplicate JSON-LD script tags & enrich `aggregateRating`/`hasMerchantReturnPolicy`/`shippingDetails`; add `CatalogProduct.slug` (`301` redirects from IDs); align `robots.txt` + dynamic `sitemap.xml`; fix Hero LCP (`fetchpriority="high"`, image dimensions, preloaded hero shell, self-hosted WOFF2 fonts); build authentic Tamil Nadu tailoring pages & category size guides. | [GCG_STAGE6_CUSTOMER_EXPERIENCE_AUDIT.md](file:///e:/Garments/GCG_STAGE6_CUSTOMER_EXPERIENCE_AUDIT.md) |

---

## 4. P1/P2 — Conversion Automation & Meta Direct Go-Live (Phase 6.3)

| # | Pending Item | Scope & Safeguards | Reference |
|---|---|---|---|
| **16** | **Meta Direct Production Onboarding & Controlled Cutover (`AUTO-02`)** | Provision Hostinger `META_*` secrets, verify `https://girirajcitygarments.com/api/webhooks/meta` in Meta Developer App (`messages`), obtain Meta approval for the **11 Utility templates**, validate internal recipient numbers inside `/erp/whatsapp-inbox`, then switch `WHATSAPP_AUTOMATION_ENABLED=true` & `WHATSAPP_DRY_RUN=false`. Keep marketing automation off unless explicitly enabled with customer opt-in. | [GCG_META_PRODUCTION_ONBOARDING_GUIDE.md](file:///e:/Garments/GCG_META_PRODUCTION_ONBOARDING_GUIDE.md) |
| **17** | **Tailoring Quotation -> Advance Deposit Payment (`ECOM-07`)** | Connect staff-approved custom tailoring quotations to verified Razorpay advance deposit capture (`PAYMENT_ON_HOLD` -> verified `ADVANCE` -> audited ERP `CWH-*` handoff). | [GCG_STAGE6_ECOMMERCE_AUDIT.md](file:///e:/Garments/GCG_STAGE6_ECOMMERCE_AUDIT.md) |
| **18** | **Server Cart Persistence, Abandoned-Cart Recovery, Newsletter & Attribution (`ECOM-09`, `CX-02`, `AUTO-01`, `AUTO-03`, `GROW-03`)** | Persist authenticated shopper bags server-side; implement opt-in abandoned-cart reminders; wire `PublicFooter` newsletter form to persistent consent endpoint; send consented post-delivery review invitations (48h post-`DELIVERED`); capture lightweight channel/UTM attribution on leads & online orders. | [GCG_STAGE6_BUSINESS_GROWTH_STRATEGY.md](file:///e:/Garments/GCG_STAGE6_BUSINESS_GROWTH_STRATEGY.md) |

---

## 5. P2/P3 — Grounded AI & Management Insights (Phase 6.4 — Optional Growth Layer)

| # | Pending Item | Architecture & Hard Safety Boundary | Reference |
|---|---|---|---|
| **19** | **Hybrid Natural-Language Product Search (`AI-01`)** | Deterministic attribute/fabric/occasion/price parser over MariaDB `CatalogProduct` + synonyms (`₹0` extra SaaS cost; optional lightweight API structured query fallback). | [GCG_STAGE6_AI_INTEGRATION_ASSESSMENT.md](file:///e:/Garments/GCG_STAGE6_AI_INTEGRATION_ASSESSMENT.md) |
| **20** | **Grounded Shopping & Tailoring Assistant (`AI-02`)** | Uses strictly verified published catalog, policy & tailoring tables with direct `/products/*` & `/tailoring` links. **Never** confirms payments, modifies prices, promises unverified delivery dates, alters measurements without confirmation, changes production stages, approves QC, or marks orders delivered. | [GCG_STAGE6_AI_INTEGRATION_ASSESSMENT.md](file:///e:/Garments/GCG_STAGE6_AI_INTEGRATION_ASSESSMENT.md) |
| **21** | **Staff Inbox Triage, Draft Copy & Owner Analytics (`AI-03`–`05`)** | Enquiry intent tags + editable draft suggestions inside `/erp/whatsapp-inbox` (manual staff send only), admin product description/alt-text draft button, and factual weekly margin/bottleneck digests once `cost_price > 0`. | [GCG_STAGE6_AI_INTEGRATION_ASSESSMENT.md](file:///e:/Garments/GCG_STAGE6_AI_INTEGRATION_ASSESSMENT.md) |

---

## 6. Pending Business Owner Decisions & Inputs Required

1. **Hostinger Access & Deployment Window:** Confirm hPanel / SSH window for Stage 5 SQL backup, `MEDIA_STORAGE_ROOT` archive (`3` live files), `.env` verification (`COMMERCE_JWT_SECRET`), and sequential production migrations.
2. **Catalogue Commercial Data:** Selling prices, MRPs, `cost_price` (`46/46` currently `0`), `ProductVariant` stock (`44/45` published SKUs at `₹0 Custom Quote`, only `1` variant row in DB), and `8` category banner images (`banner_media_id: null`).
3. **Policies, Payments & Verified Store NAP:** Approved legal text for the `6` `/policies/*` pages, COD eligibility/PIN rules, tailoring advance deposit %, live/sandbox Razorpay keys (`RAZORPAY_*`), and verified boutique address + phone/WhatsApp + hours.
4. **Meta Business Account Participation:** Business Portfolio verification, WABA billing method, permanent System User token, safe phone number/coexistence path (**never disconnect an active WhatsApp number**), and template approval sign-off (`11` Utility templates).
5. **Legacy ERP Decisions:** Disposition of historical Order `#021226001` (`₹650` excess payment), reactivation of tailors `T-001`..`T-004` (`active: 0`), and `/commerce/*` route exposure timing.
