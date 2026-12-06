# Giriraj City Garments — Stage 6 Prioritised Implementation Roadmap

**Audit Status:** Phase 0 Complete (Read-Only).  
**Rule:** **Await explicit owner approval before beginning Phase 6.1 implementation.** Zero source code, DB records, pricing, live deployments, or customer messages were touched during Phase 0.

---

## Master Execution Sequence (Phases 6.1 -> 6.4)

### Phase 6.1 — P0 Commerce Financial Integrity, Tailoring Lock, Policy SSR & Stage 5 Deployment Parity
**Goal:** Eliminate every blocking defect where live production returns `404`, checkout misprices/oversells or drops payments, tailoring leaks PII, or policies return `404`/`noindex`.

1. **Close Stage 5 Hostinger Release Blockers (`SEC-01`, `ECOM-01`):**
   - Execute fresh SQL backup of `u728224207_City_garments` + disposable restore verification; archive server `MEDIA_STORAGE_ROOT` (`3` live `ORDER_REFERENCE` uploads).
   - Verify/provision `COMMERCE_JWT_SECRET` (`>= 32` chars distinct from `JWT_SECRET`), `NODE_ENV=production`, `ALLOWED_ORIGINS`, `SMTP_*` on Hostinger `.env`.
   - Apply pending migrations sequentially on `u728224207_City_garments`: `20261207000001_wati_whatsapp_automation` -> `20261207000002_meta_native_inbox_and_cost`.
2. **Enforce `₹0 Custom Quote` Checkout Block (`ECOM-03`):**
   - Prevent `price <= 0` items from entering cart in `ProductCard.tsx` / `ProductQuickViewModal.tsx` and reject `price <= 0` in `verifyCartAndPin()`, `checkoutRoutes.ts`, `readyToWearRoutes.ts`, `paymentRoutes.ts` (`400`).
3. **Fix Variant, Price Adjustment, Stock Deduction & Ledger Persistence (`ECOM-02`):**
   - Send `{ productId, variantSku, size, color, quantity }` from `CheckoutPage.tsx`; atomically verify & reserve `ProductVariant.stock`, calculate `price + priceAdjustment`, write `CommerceOrderAddress`, `CommerceOrderStatusHistory`, and `CommerceRevenueLedger`.
4. **Fix Razorpay Order Creation, Retry Payment & Webhook Security (`ECOM-05`):**
   - Fix `d.amountPaise` -> `d.amount` in `CheckoutPage.tsx`, add `/api/payment/verify` handler in `CustomerAccountPage.tsx` Retry modal, verify Razorpay webhook against `req.rawBody` via `crypto.timingSafeEqual` with idempotent DB transitions, allow Razorpay origins in CSP headers.
5. **Unify Public Order Tracking (`ECOM-04`):**
   - Extend `/api/public/track` to look up `CommerceOrder.orderNumber` (`ONL-*`) & `CommerceShipment` alongside `Order.billNumber` (no unauthenticated full PII).
6. **Fix Custom Tailoring Garment Switch & Lock Phone PII (`ECOM-06`):**
   - Remove hardcoded `const isLongDress = true` in `TailoringPage.tsx:260` cleanly; gate `/api/public/tailoring/*?phone=` reads behind authenticated customer session.
7. **Fix `/policies/*` & `/terms` SSR `200 OK` (`SEO-01`):**
   - Register all 6 `/policies/*` routes + `/design-studio` in `seoService.ts` (`200 OK`, canonical, indexable) and redirect `/terms` -> `/policies/terms-and-conditions`.

---

### Phase 6.2 — P1 Catalogue Monetisation, Admin/Account Polish, Security Hardening & SEO/CWV
**Goal:** Prepare 44+ products for real commerce, reconcile admin/reporting bugs, strengthen auth/scheduler hygiene, and boost organic search health.

1. **Catalogue Commercial Onboarding & Dual-Sync (`ECOM-08`, `GROW-01`):**
   - Apply owner-supplied selling prices, MRPs, `cost_price`, `ProductVariant` stock matrix, and 8 category banners; unify `CatalogProduct`/`ProductVariant` stock updates with `CommerceInventoryItem`; fix `'Blouses'` default in `EcommerceManagementView.tsx`.
2. **Customer Account, Admin Settings, Tailoring Handoff & Reports (`ECOM-07`, `ECOM-10`, `AUTO-03`):**
   - Fix `EcommerceAdminSettingsPanel` `{ config }` unwrap + missing `DELETE` route; fix `CustomerAccountPage` duplicate tailoring list & `d.area.city` autofill; convert PDP Reviews & Design Studio to cookie auth (`credentials: 'include'`); add `DELIVERED` & shipment propagation on `IncomingCommerceWorkView`; repair `ReportsView` `THIS_QUARTER` & payment-date grouping.
3. **Security & Scheduler Hardening (`ECOM-10`, `AUTO-04`):**
   - Add `createRateLimiter` to `customerAuthRoutes`, `commerceAuthRoutes`, `paymentRoutes`; retire OTP-bypass legacy customer login; add atomic daily lock to `runAutomatedBackup` and bounded automated retry worker for transient `NotificationLog` failures.
4. **SEO, AEO, GEO & Core Web Vitals (`SEO-02`, `SEO-03`, `SEO-04`):**
   - Hydrate owner-verified NAP (`LocalBusiness` / `/contact` / Footer) uniformly; wire `SEO_PAGE_METADATA` cleanly; eliminate duplicate JSON-LD scripts; add `CatalogProduct.slug` (`301` redirect from IDs) + collection/merchant schemas; sync `robots.txt` + `sitemap.xml`; fix Hero LCP (`fetchpriority="high"`, explicit image dimensions, preloaded image shell, self-hosted WOFF2 fonts).

---

### Phase 6.3 — P1/P2 Conversion Automation, Lead Capture & Meta Direct Controlled Go-Live
**Goal:** Activate GCG's ₹0-BSP Meta WhatsApp Cloud API Direct stack and capture recoverable demand safely.

1. **Meta Business Onboarding & Controlled Sandbox Rollout (`AUTO-02`, Phase 14 Guide):**
   - Follow [GCG_META_PRODUCTION_ONBOARDING_GUIDE.md](file:///e:/Garments/GCG_META_PRODUCTION_ONBOARDING_GUIDE.md): verify Business Portfolio, WABA + billing card, permanent System User token (`whatsapp_business_messaging`, `whatsapp_business_management`, `business_management`), safe phone number/coexistence path, Meta webhook verification (`https://girirajcitygarments.com/api/webhooks/meta`), submit & approve **11 Utility templates**, test internal staff numbers in `/erp/whatsapp-inbox` before enabling customer automation.
2. **Tailoring Quotation -> Advance Payment Settlement (`ECOM-07`):**
   - Activate customer deposit payment on approved bespoke quotes cleanly via verified Razorpay integration.
3. **Server Cart Sync, Opt-In Abandoned Cart & Footer Newsletter (`ECOM-09`, `CX-02`, `AUTO-01`):**
   - Add authenticated server cart persistence, clean footer newsletter subscription persistence (`Double Opt-In / Unsubscribe`), post-delivery review prompts (`AUTO-03`), and attribution tagging (`GROW-03`).

---

### Phase 6.4 — P2/P3 Grounded AI Discovery, Guided Tailoring & Management Insights
**Goal:** Layer low-cost, zero-hallucination intelligence strictly atop verified MariaDB records.

1. **Natural-Language Hybrid Product Search (`AI-01`):**
   - Add structured attribute/fabric/occasion/price parser ahead of `/api/public/search` full-text + synonym search.
2. **Grounded Customer Discovery & Tailoring Guide (`AI-02`, `GROW-02`):**
   - Conversational storefront guide returning verified `CatalogProduct` cards, fabric/care notes, rule-based outfit pairing, and `/tailoring` deep-links (zero free-chat measurement collection or unverified commitments).
3. **ERP Productivity Helpers (`AI-03`, `AI-04`, `AI-05`):**
   - Inbox intent triage + optional staff reply drafts in `/erp/whatsapp-inbox`, merchandiser description/alt-text draft generator, and factual weekly owner margin & bottleneck digest once `cost_price > 0`.

---

## Required Owner Approvals Before Phase 6.1 Begins

Please confirm approval of this roadmap along with the critical commercial inputs needed for clean Phase 6.1 -> 6.3 execution:

- [ ] **Approve Phase 6.1 execution** (bugfixes in `CheckoutPage`, `shared.ts`, `paymentRoutes`, `OrderTrackingPage`, `TailoringPage`, `seoService.ts`, and Stage 5 Hostinger closure).
- [ ] **Confirm Stage 5 Hostinger Deployment Window** (`COMMERCE_JWT_SECRET`, backup/media archive, sequential DB migrations).
- [ ] **Supply Pricing, Variant Stock & Policies** (which of the `44` `₹0` SKUs get direct INR selling prices + `cost_price` + variant stock; approved copy for the `6` `/policies/*` pages; COD & advance deposit % rules).
- [ ] **Verify Store NAP Details** (official boutique address, phone/WhatsApp number, opening hours for SEO `LocalBusiness` & `/contact`).
- [ ] **Approve Meta Business Onboarding Path** (dedicated Cloud API test number vs verified Coexistence/migration without disconnecting live business WhatsApp).
