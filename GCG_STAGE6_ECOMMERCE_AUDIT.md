# Giriraj City Garments — Stage 6 Phase 0 E-Commerce, Discovery, Tailoring, Checkout & Technical Audit

**Audit Mode:** Strictly Read-Only Phase 0 (zero code edits, zero DB writes, zero deployments, zero live messages/payments).  
**Live Website Probed:** `https://girirajcitygarments.com/` (`2026-12-07`)  
**Repository Baseline Inspected:** `E:\Garments` (branch `feat/wati-whatsapp-automation`, Stage 5 frozen release candidate `v5.0.0-rc1-20261206` at commit `7fbf5ff` + Phases 12–14 WhatsApp Direct/WATI/Inbox modules)

---

## 1. Environment Distinction: Live Production vs Local Repository

Live probes against `https://girirajcitygarments.com/` on `2026-12-07` confirm that Hostinger production still serves the **pre-Stage-5 codebase**, whereas `E:\Garments` already contains Stage 5 fixes and Stage 6 WhatsApp/Inbox modules awaiting Hostinger release & owner activation:

| Route / Endpoint | Live Production (`girirajcitygarments.com`) | Local Repository Status |
|---|---|---|
| `/` | `200 OK` (`10,424 B`) | Stage 5/6 enhanced storefront & SSR SEO |
| `/shop`, `/collections`, `/tailoring`, `/track-order`, `/cart`, `/checkout`, `/account`, `/about`, `/contact` | `200 OK` | Stage 5+ enhancements built into `dist/` |
| `/robots.txt`, `/sitemap.xml` | `200 OK` (`257 B` / `9,924 B`) | Dynamic route/product/collection updates built |
| `/api/health`, `/api/catalog`, `/api/public/homepage`, `/api/public/categories`, `/api/public/collections` | `200 OK` (`/collections` `18 B` empty) | Enhanced endpoints implemented locally |
| `/login`, `/register`, `/tailoring/appointments`, `/design-studio` | **`404 Not Found`** | Implemented locally in `dist/` (pending deploy) |
| `/policies/*` (all 6 policy URLs) | **`404 Not Found`** | Also `404` + `noindex` in `seoService.ts` locally (needs code fix) |
| `/llms.txt`, `/.well-known/mcp/server-card.json`, `/api/public/products`, `/api/checkout/config`, `/api/public/search`, `/api/public/merchant-feed.json` | **`404 Not Found`** | Implemented locally in `seoService.ts` / `commerceRoutes.ts` (pending deploy) |

---

## 2. Storefront, Catalogue, Tailoring, Checkout & Technical Findings

### ECOM-01 — Live Production Deployment Lag & Missing Storefront Entry Routes
- **Finding ID:** `ECOM-01`
- **Page/module:** Hostinger production runtime (`https://girirajcitygarments.com/` -> `/login`, `/register`, `/tailoring/appointments`, `/design-studio`, `/api/checkout/config`, `/api/public/search`)
- **Current behaviour:** Live site returns HTTP `404` for Stage 5 customer auth, appointment booking, Design Studio, search API, and dynamic checkout configuration while serving `E:\Garments` pre-Stage-5 bundle.
- **Expected behaviour:** Live production serves unified Stage 5+ release cleanly (`200 OK`), backed by Hostinger `.env` secrets (`COMMERCE_JWT_SECRET`, `MEDIA_STORAGE_ROOT` archive) and SQL backup.
- **Evidence:** Direct HTTPS probe `2026-12-07` (`task-21878`, `task-21882`); [GCG_STAGE5_FINAL_PRODUCTION_DEPLOYMENT_REPORT.md](file:///e:/Garments/GCG_STAGE5_FINAL_PRODUCTION_DEPLOYMENT_REPORT.md).
- **Business impact:** Customers clicking Sign In, Register, Appointments, or Design Studio on live domain encounter broken `404` responses, halting conversion before funnel entry.
- **Technical impact:** Production runtime schema (`u728224207_City_garments`) lacks pending migrations (`20261207000001`, `20261207000002`), creating deployment drift against `E:\Garments`.
- **Priority:** `P0`
- **Recommended solution:** Close Stage 5 blockers (`B-1` Hostinger `.env`, `B-3` SQL backup & `MEDIA_STORAGE_ROOT` archive, `B-4` clean Hostinger deploy & restart) alongside Phase 6.1 fixes before opening live customer traffic.
- **Dependencies:** Hostinger hPanel / SSH access, verified DB backup.
- **Estimated complexity:** Medium.

### ECOM-02 — Checkout Strips Variant, Size, Color, Stock & Financial Ledgers
- **Finding ID:** `ECOM-02`
- **Page/module:** `src/public-site/CheckoutPage.tsx` (`L184–187, L263, L690, L728, L768`), `server/routes/customer/shared.ts` (`verifyCartAndPin`, `L144–163`), `server/routes/customer/checkoutRoutes.ts` (`L119–191`), `server/routes/customer/paymentRoutes.ts` (`L46–177`)
- **Current behaviour:** `CheckoutPage` sends only `{ productId, quantity }`, stripping chosen `size`, `color`, and `variantSku`. Server calculates base `CatalogProduct.price` instead of `price + priceAdjustment`, defaults size to `'Standard'`, skips `ProductVariant.stock` checks, never deducts stock or creates `CommerceOrderAddress`, `CommerceOrderStatusHistory`, or `CommerceRevenueLedger`, storing address only inside `specialInstructions`.
- **Expected behaviour:** Checkout validates SKU/variant existence, checks real `ProductVariant.stock` / `CommerceInventoryItem` atomically in a DB transaction, charges authoritative `price + priceAdjustment`, deducts/reserves stock, and persists `CommerceOrderAddress`, `CommerceOrderStatusHistory`, and `CommerceRevenueLedger`.
- **Evidence:** Code audit recorded in [GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md](file:///e:/Garments/GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md) & `Select-String` verification on `checkoutRoutes.ts` / `paymentRoutes.ts`.
- **Business impact:** Incorrect pricing on variant garments, overselling out-of-stock SKUs, broken Seller Central revenue reports, and missing structured shipping addresses for courier labels.
- **Technical impact:** Financial ledger & inventory divergence between storefront orders and Commerce Ops backend.
- **Priority:** `P0`
- **Recommended solution:** Extend cart payload validation to pass `variantSku`/`size`/`color`, perform atomic transactional stock validation & deduction (`SELECT ... FOR UPDATE`), compute `price + priceAdjustment`, and write `CommerceOrderAddress`, `CommerceOrderStatusHistory`, and `CommerceRevenueLedger`.
- **Dependencies:** Owner-supplied variant stock counts (`ProductVariant` rows).
- **Estimated complexity:** High.

### ECOM-03 — Custom Quote (`₹0`) Products Can Enter Bag & Reach Checkout
- **Finding ID:** `ECOM-03`
- **Page/module:** `src/public-site/ProductCard.tsx` (`L113–120`), `src/public-site/ProductQuickViewModal.tsx` (`L55–63`), `server/routes/customer/shared.ts` (`L147–163`), `server/routes/customer/readyToWearRoutes.ts` (`L70`)
- **Current behaviour:** `44/45` published products in `u728224207_City_garments` have `price = 0` (`Custom Quote`). While PDP hides `Add to Bag`, Product Cards and Quick View allow adding `₹0` items to bag, and server validation permits `price <= 0` items through checkout creation.
- **Expected behaviour:** Products with `price <= 0` (`Custom Quote` / bespoke quote-only items) are strictly blocked from Add-to-Bag, Cart, COD checkout, and Razorpay order creation, showing an explicit `"Request Custom Quote / Book Fitting"` CTA instead.
- **Evidence:** [GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md](file:///e:/Garments/GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md); DB audit (`44/45` published SKUs at `₹0`).
- **Business impact:** Customers can place `₹0` orders or hit Razorpay `amountPaise <= 0` API rejections, destroying trust and creating manual cleanup burden.
- **Technical impact:** Invalid zero-value financial orders in `CommerceOrder`.
- **Priority:** `P0`
- **Recommended solution:** Enforce `price > 0` in UI cards/modals AND reject `price <= 0` line items with HTTP `400` in `verifyCartAndPin()`, `checkoutRoutes.ts`, `readyToWearRoutes.ts`, and `paymentRoutes.ts`.
- **Dependencies:** None (pure defensive guard; owner pricing table unlocks direct buy on priced SKUs).
- **Estimated complexity:** Low.

### ECOM-04 — Public Order Tracking (`/api/public/track`) Fails (`404`) for All E-Commerce Orders
- **Finding ID:** `ECOM-04`
- **Page/module:** `src/public-site/OrderTrackingPage.tsx` (`L31–55`), `server/routes/erpRoutes.ts` (`L1722–1751`)
- **Current behaviour:** `GET /api/public/track?q=` searches **only** `prisma.order` (walk-in ERP orders) and ignores `prisma.commerceOrder` (`ONL-*`) and `prisma.erpCommerceHandoff` (`CWH-*`).
- **Expected behaviour:** Public tracking resolves both ERP orders (`Order.billNumber`) AND E-Commerce orders (`CommerceOrder.orderNumber`) cleanly with safe redacted milestone summaries (never exposing full customer PII/phone/address unauthenticated).
- **Evidence:** [GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md](file:///e:/Garments/GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md) & Phase 13 customer-facing order number audit.
- **Business impact:** 100% of online shoppers clicking "Track Order" receive a false `404` not-found error, driving unnecessary support calls.
- **Technical impact:** Split tracking lookup between ERP and Commerce tables.
- **Priority:** `P0`
- **Recommended solution:** Extend `/api/public/track` (or add unified service) to query `Order.billNumber` AND `CommerceOrder.orderNumber` + linked `CommerceShipment` milestone summary while returning zero unauthenticated address/phone PII.
- **Dependencies:** None.
- **Estimated complexity:** Medium.

### ECOM-05 — Razorpay Integration Mismatch (`amountPaise`), Retry Handler & Webhook No-Op Stub
- **Finding ID:** `ECOM-05`
- **Page/module:** `src/public-site/CheckoutPage.tsx` (`L709`), `src/public-site/CustomerAccountPage.tsx` (`L56–101`), `server/routes/customer/paymentRoutes.ts` (`L31–38, L257–288`)
- **Current behaviour:** `CheckoutPage` reads `d.amountPaise` while `/api/payment/create-order` returns `amount`; Retry Payment modal in `CustomerAccountPage` lacks a `handler` callback calling `/api/payment/verify`; `/api/payment/webhook` checks HMAC over re-serialized `JSON.stringify(req.body)` using non-constant-time `!==` and performs zero database state updates; `Content-Security-Policy-Report-Only` omits Razorpay domains; zero `RAZORPAY_*` keys are configured in `.env`.
- **Expected behaviour:** Frontend & retry flows pass exact Razorpay order `amount`, attach verified `/api/payment/verify` handlers, validate webhooks against untouched `req.rawBody` using `crypto.timingSafeEqual`, transition payment/order state idempotently on `payment.captured` / `payment.failed`, and allow Razorpay scripts/frames in CSP.
- **Evidence:** Direct `Select-String` on `CheckoutPage.tsx:709` (`amount: d.amountPaise`) and `paymentRoutes.ts:283-288`; [GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md](file:///e:/Garments/GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md).
- **Business impact:** Live online card/UPI payments fail modal initialization, captured retry payments remain marked unpaid, and webhook reconciliation silently drops failed-payment recovery.
- **Technical impact:** Financial integrity gap, timing side-channel / raw-body mismatch on Razorpay HMAC verification, CSP console warnings/blocks once enforced.
- **Priority:** `P0`
- **Recommended solution:** Fix `d.amount`, attach `/api/payment/verify` handler to retry modal, validate Razorpay webhook via `req.rawBody` + `crypto.timingSafeEqual`, implement idempotent `payment.captured`/`payment.failed` persistence, whitelist `checkout.razorpay.com` in CSP, and provision owner `RAZORPAY_*` keys when ready.
- **Dependencies:** Owner Razorpay account credentials & dashboard webhook registration.
- **Estimated complexity:** High.

### ECOM-06 — Custom Tailoring Forces Long Dress Measurements on All Garments & Leaks PII Unauthenticated
- **Finding ID:** `ECOM-06`
- **Page/module:** `src/public-site/TailoringPage.tsx` (`L260`), `server/routes/tailoringWorkflowRoutes.ts` (`L38–44, L115–124, L223–241`)
- **Current behaviour:** `TailoringPage.tsx:260` hardcodes `const isLongDress = true;`, forcing 13 Long Dress measurements onto Blouse, Kurthi, and Saree requests instead of fetching garment-specific options from `/api/public/tailoring/options`. Furthermore, `GET /api/public/tailoring/measurements|appointments|requests?phone=` allows unauthenticated lookup of customer data by phone number alone.
- **Expected behaviour:** Tailoring flow dynamically loads garment-specific measurements (`Blouse` vs `Kurthi` vs `Long Dress`) synced cleanly with ERP `garmentSpecs`, and all customer tailoring/measurement/appointment lookups require an authenticated customer session (`gcg_commerce_session`) or OTP verification.
- **Evidence:** Direct `Select-String` verification on `src/public-site/TailoringPage.tsx:260,352,691,763,885,924`; [GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md](file:///e:/Garments/GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md).
- **Business impact:** Customers booking a blouse or kurthi face wrong measurement fields (abandonment + inaccurate atelier specs); unauthenticated phone enumeration exposes customer measurement & appointment PII.
- **Technical impact:** Schema/workflow mismatch with ERP cutting sheets; high-severity privacy exposure.
- **Priority:** `P0`
- **Recommended solution:** Replace hardcoded `isLongDress = true` with selected garment category logic matching `/api/public/tailoring/options` and ERP `pipelineStage` specs; gate `/api/public/tailoring/*` read/profile routes behind customer session auth (`createRequireCustomerSession`).
- **Dependencies:** None (existing `customerAuthRoutes` / OTP session middleware already exists).
- **Estimated complexity:** Medium.

### ECOM-07 — Custom Tailoring Quotation -> Advance Payment -> ERP Handover Bridge Incomplete Live
- **Finding ID:** `ECOM-07`
- **Page/module:** `src/public-site/CustomerAccountPage.tsx`, `server/routes/tailoringWorkflowRoutes.ts`, `src/modules/erp/IncomingCommerceWorkView.tsx`, `server/routes/commerceRoutes.ts`
- **Current behaviour:** Customer tailoring quotations exist in local Stage 5 code (`PAYMENT_ON_HOLD`), and ERP transfer (`CWH-*`) works manually in tests, but end-to-end public payment for approved tailoring quotes (`ADVANCE` deposit) is still `PAYMENT_ON_HOLD` without live Razorpay settlement, and `IncomingCommerceWorkView` stops at `DISPATCHED` without a `DELIVERED` state or shipment linkage (`commerceOpsRoutes.ts:690-714`).
- **Expected behaviour:** Once a staff-reviewed quotation is approved by the customer, customer pays the authorized advance deposit cleanly via Razorpay/verified channel, triggering manual/audited ERP handover and full `DISPATCHED -> DELIVERED` lifecycle sync back to `CommerceOrder`.
- **Evidence:** [GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md](file:///e:/Garments/GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md); `vitest` suites `tests/phase3CustomTailoring.test.ts` & `tests/commerceOperations.test.ts`.
- **Business impact:** Custom tailoring online funnel pauses before digital deposit capture, delaying atelier intake and manual follow-up.
- **Technical impact:** Disconnected shipment status updates between `CommerceShipment` and parent `CommerceOrder`.
- **Priority:** `P1`
- **Recommended solution:** Connect quotation approval to verified advance payment capture (post-ECOM-05), add `DELIVERED` transition in `IncomingCommerceWorkView`, and propagate `CommerceShipment` statuses to `CommerceOrder.status`.
- **Dependencies:** `ECOM-05` (Razorpay fix) + owner advance deposit % policy.
- **Estimated complexity:** High.

### ECOM-08 — Catalogue Gaps: 8 Unbannered Categories, `44/45` Unpriced Items, `1` Variant & Dual Admin Paths
- **Finding ID:** `ECOM-08`
- **Page/module:** `CatalogProduct`, `Category` (`banner_media_id`), `ProductVariant`, `EcommerceManagementView.tsx` (`L81`), `CommerceWorkspaceView`
- **Current behaviour:** All 8 active garment categories (`Gagra Top`, `Skirt Top`, `Jean Top`, `Kurthi`, `Short Top`, `Long Top`, `Anarkali / Frock`, `Saree`) have `banner_media_id: null`; `44/45` published SKUs are `₹0 Custom Quote`; `46/46` have `cost_price: 0`; only `1` `ProductVariant` row exists across `46` products (`commerce_inventory_items: 0`); `EcommerceManagementView` defaults new products to `'Blouses'` (outside the 8 categories) and doesn't sync `CommerceInventoryItem`.
- **Expected behaviour:** All 8 categories carry verified banner assets, ready-to-buy SKUs have selling price + MRP + `cost_price` + variant stock matrices, and catalog edits synchronize inventory cleanly across one authoritative model.
- **Evidence:** Live DB audit summarized in [GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md](file:///e:/Garments/GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md).
- **Business impact:** Storefront cannot sell 97.8% of published garments online (`₹0`), cannot compute product profitability (`0%` cost coverage), and confuses merchandisers with dual inventory tables.
- **Technical impact:** Split source of truth between `CatalogProduct`/`ProductVariant` and `CommerceInventoryItem`.
- **Priority:** `P1`
- **Recommended solution:** Collect owner pricing/MRP/cost/variant data + 8 category banners, fix default category in `EcommerceManagementView.tsx`, and unify stock sync between `ProductVariant` and `CommerceInventoryItem`.
- **Dependencies:** Business owner catalogue pricing & photography/banners.
- **Estimated complexity:** Medium.

### ECOM-09 — Client-Only Cart (`localStorage`) Without Abandoned-Cart Recovery
- **Finding ID:** `ECOM-09`
- **Page/module:** `src/public-site/CartDrawer.tsx`, `src/public-site/PublicWebsite.tsx`, backend `commerce` cart preparation
- **Current behaviour:** Cart items persist only in browser `localStorage`; there is no server-persisted abandoned-cart event table or opt-in recovery workflow when a logged-in customer drops off after adding items or starting checkout.
- **Expected behaviour:** Authenticated customers sync cart items server-side (and `CheckoutPreparation` tracks timestamps), enabling cross-device continuity and strictly opted-in recovery nudges.
- **Evidence:** `src/public-site/CartDrawer.tsx` + `prisma/schema.prisma` inspection (no `AbandonedCart` model).
- **Business impact:** Customers switching mobile -> desktop lose bag contents; GCG cannot measure cart abandonment rate or recover high-intent buyers.
- **Technical impact:** Requires lightweight `CommerceCart` or `CartSession` state + `whatsappConsentService` opt-in check.
- **Priority:** `P2`
- **Recommended solution:** Persist authenticated customer cart snapshots server-side, track abandon timestamps > 2 hours without placed order, and trigger opt-in-only WhatsApp/email reminders once owner activates templates.
- **Dependencies:** Customer session auth (`ECOM-01`), approved Meta Utility/Marketing decision & opt-in (`WhatsAppConsent`).
- **Estimated complexity:** Medium.

### ECOM-10 — Customer Account, Admin Settings & Staff Token Hygiene Defects
- **Finding ID:** `ECOM-10`
- **Page/module:** `CustomerAccountPage.tsx` (`L921, L1196–1299`), `EcommerceAdminSettingsPanel.tsx` (`L38, L95`), `ProductDetailPage.tsx` (`L164`), `DesignStudioPage.tsx` (`L104`)
- **Current behaviour:** `EcommerceAdminSettingsPanel` reads root keys instead of `{ config }` (resetting COD state on reload) and calls non-existent `DELETE /serviceable-pincodes/:pinCode`; `CustomerAccountPage` duplicates tailoring request rendering and breaks pincode autofill (`d.area.city` vs top-level `d.city`); Product Reviews & Design Studio still read `localStorage` tokens instead of `credentials: 'include'` HTTP-only cookies; legacy `/api/auth/customer/*` bypasses OTP; rate limiters absent on `customerAuthRoutes` / `commerceAuthRoutes` / `paymentRoutes`; `prioritySchedulerService` automated backup fires up to 5x/morning (08:30–08:34) dumping 8/87 plaintext tables.
- **Expected behaviour:** All admin/customer controls unwrap API responses cleanly, rely on HTTP-only session cookies, enforce rate limiting on auth & payment routes, deprecate passwordless OTP-bypass auth, and run single daily encrypted backups cleanly.
- **Evidence:** [GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md](file:///e:/Garments/GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md) & [GCG_STAGE6_MASTER_CURRENT_STATE_AUDIT.md](file:///e:/Garments/GCG_STAGE6_MASTER_CURRENT_STATE_AUDIT.md).
- **Business impact:** Admin settings revert unexpectedly, customers hit broken PIN autofill & failed design saves, and auth/backup reliability is weakened.
- **Technical impact:** Auth session inconsistency and excessive backup churn.
- **Priority:** `P1`
- **Recommended solution:** Fix UI DTO unwrapping, migrate cookie auth on PDP Reviews & Design Studio, add `createRateLimiter` to customer/commerce auth & payment endpoints, disable unverified legacy customer login, and add daily lock to backup scheduler.
- **Dependencies:** None.
- **Estimated complexity:** Medium.

### SEC-01 — Stage 5 Hostinger `.env` & Media Archive Closure Gate + Pending Migration Order
- **Finding ID:** `SEC-01`
- **Page/module:** Hostinger runtime environment, `u728224207_City_garments`, `MEDIA_STORAGE_ROOT`
- **Current behaviour:** Local tests pass (`42/42` files, `249/249` tests on `u728224207_City_test`), but Hostinger production still requires verification/creation of `COMMERCE_JWT_SECRET` (`>= 32` chars, distinct from `JWT_SECRET`), archiving `3` live server-only `ORDER_REFERENCE` media uploads, and sequential application of WhatsApp migrations (`20261207000001`, `20261207000002`).
- **Expected behaviour:** Full backup + verified Hostinger `.env` + sequential migrations + isolated release smoke verification complete with zero secret leakage.
- **Evidence:** [GCG_STAGE5_FINAL_PRODUCTION_DEPLOYMENT_REPORT.md](file:///e:/Garments/GCG_STAGE5_FINAL_PRODUCTION_DEPLOYMENT_REPORT.md), [GCG_STAGE6_PHASE14_RELEASE_READINESS.md](file:///e:/Garments/GCG_STAGE6_PHASE14_RELEASE_READINESS.md).
- **Business impact:** Premature restart without `COMMERCE_JWT_SECRET` aborts server boot (`assertProductionAuthSafety`); deploying unmigrated WhatsApp routes causes 500s on `/api/erp/whatsapp/*`.
- **Technical impact:** Hard deployment sequencing dependency across Stage 5 and Stage 6.
- **Priority:** `P0`
- **Recommended solution:** Execute exact deployment & migration runbook (`20261206000003` -> `20261207000001` -> `20261207000002`) only after Hostinger backup & `.env` verification.
- **Dependencies:** Owner Hostinger hPanel / SSH access.
- **Estimated complexity:** Low (operational execution).
