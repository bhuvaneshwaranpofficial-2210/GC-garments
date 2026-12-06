# Giriraj City Garments — Complete Platform Improvement Assessment & Master Roadmap

**Date:** 2026-12-05  
**Scope:** Independent Read-Only Assessment of Public E-Commerce Website, Internal ERP, Hostinger MariaDB/Prisma Backend, Security, SEO, and Operations *(zero application code modified in this phase)*

---

## 1. Executive Management Summary

### 1.1 What is already working well?
- **Authoritative MariaDB / Prisma Architecture:** 85 Prisma models (`prisma/schema.prisma`) cleanly isolate Walk-in ERP tables (`Customer`, `Order`, `Payment`, `ProductionMilestone`, `Tailor`, `Branch`, `StaffUser`, `ActivityLog`) from E-Commerce tables (`CommerceCustomer`, `CommerceCustomerAddress`, `CommerceOrder`, `CommerceOrderItem`, `CommercePayment`, `CatalogProduct`, `ErpCommerceHandoff`).
- **Strong Automated Verification:** **32/32 Vitest test suites (173/173 tests)** pass against isolated `TEST_DATABASE_URL`, covering cross-device sync (`tests/mysqlCrossDeviceSync.test.ts`), 15-stage production workflow (`tests/smartProductionWorkflow.test.ts`), QC rework, RBAC (`tests/security.test.ts`), session isolation (`tests/phase9SeparationAuth.test.ts`), PIN serviceability, `BigInt` address serialization, and Razorpay HMAC-SHA256 verification (`tests/customerAuthCheckout.test.ts`).
- **Core Storefront & ERP Flows Operational:** 8 ready-to-wear categories, vertical thumbnail gallery + floating zoom lightbox + clickable 5-star reviews + live PIN check (`src/public-site/ProductDetailPage.tsx`), Customer Auth + 6-digit Email OTP + `tokenVersion` session invalidation (`server/routes/customerAuthCheckoutRoutes.ts`), 3-step Storefront Checkout (`src/public-site/CheckoutPage.tsx`), and 3-step ERP New Order (`Page1Customer.tsx` → `Page2Measurements.tsx` → `Page3BillingPayment.tsx`).
- **Unified Brand Typography & Clean ERP Theme:** `EB Garamond` is deployed across 100% of the public website, ERP, and transactional email templates (`index.html`, `tailwind.config.js`, `src/styles/index.css`, `src/public-site/luxuryTheme.css`, `server/services/emailOtpService.ts`), with the ERP upgraded to a neutral Slate/Charcoal enterprise palette (`#0F172A`, `#1E293B`, `#F8FAFC`, `#E2E8F0`).

### 1.2 What are the biggest problems right now?
1. **Ready-to-Wear Catalog Pricing & Variants Unpopulated:** 44+ published products on `/shop` currently display `"Custom Quote"` (`price: 0`) with zero size/colour variants (`"No size tags configured yet"`), blocking direct ready-to-wear online purchases.
2. **External Gateways Blocked on `.env` Credentials:** `SMTP_*` and `RAZORPAY_*` keys are not configured in `.env` (and `nodemailer` / `razorpay` packages are not installed), so live OTP emails and live/test Razorpay payments cannot execute yet.
3. **Broken Homepage Media Asset:** `GET /api/media/MED-1796294562022-E17F165C` returns `404 Not Found` on `/`.
4. **ERP Page 03 GST & Payment Transaction Persistence Gap:** `src/pages/Page3BillingPayment.tsx` calculates GST (`0%`/`5%`/`12%`/`18%`) and captures `txnRef` in component state, but `BillingDetails` in `src/types/order.ts` does not yet persist `gstPercent`/`gstAmount` or record separate `Payment` transactions via `POST /api/orders/:id/payments`.
5. **Frontend Monolith & Bundle Size:** `src/context/OrderContext.tsx` is 2,964 lines, and Vite build chunks `PublicWebsite` (`521.74 kB`) and `index` (`539.46 kB`) exceed Vite's `500 kB` threshold.

### 1.3 What is missing?
- Real prices, MRP, stock counts, and size/colour `CatalogVariant` rows for ready-to-wear SKUs.
- Genuine Razorpay Test Mode E2E verification and live SMTP inbox delivery verification.
- Frontend trigger calling `POST /api/cart/merge` on login in `src/public-site/PublicWebsite.tsx` (backend route is built and tested) and a saved-address picker in `src/public-site/CheckoutPage.tsx` Step 1.
- Excel (`.xlsx`) / server-side PDF exports in `src/modules/reports/ReportsView.tsx` (currently CSV export + `window.print()`).
- Customer Lifetime Value (CLV) / repeat-customer segmentation in `src/modules/customer/CustomerManagementView.tsx`.

### 1.4 What should be simplified?
- **Split `OrderContext.tsx` (2,964 lines)** into focused contexts (`OrdersContext`, `CustomersContext`, `UiContext`) to stop full-tree ERP re-renders.
- **Unify `OrderSummaryBillingPanel.tsx` and `Page3BillingPayment.tsx`** around one shared billing calculation helper.
- **Compact the `320px` Mobile Sticky Product CTA Bar** on `src/public-site/ProductDetailPage.tsx` so `"ADD TO BAG"` does not wrap onto 3 lines on small screens.

### 1.5 What should be automated?
- Automated customer milestone email notifications when ERP updates `ErpCommerceHandoff.productionStatus` (`CUTTING_STARTED` → `READY_FOR_DISPATCH` → `DISPATCHED`).
- Daily `Asia/Kolkata` priority escalation (`P1`/`P2`/`P3`) + overdue alerts in `src/components/Header.tsx`.
- Automated daily MariaDB (`mysqldump`) + media storage backups on the production host.

### 1.6 Greatest Business Impact Improvements
1. Populate real catalog prices, sizes, colours & stock (unlocks immediate ready-to-wear online sales).
2. Activate SMTP + Razorpay Test Mode → Live Mode (unlocks live OTP onboarding & UPI/Card payments).
3. Persist GST & individual payment transactions from ERP Page 03 (financial & tax reconciliation accuracy).
4. Add saved-address picker + guest-cart merge on login (reduces checkout abandonment).
5. Automate ERP-to-customer milestone emails (cuts support enquiries).

### 1.7 Must Complete Before Launch (P0 Launch Blockers)
- Populate ready-to-wear prices, variants, and stock, and replace the missing `MED-1796294562022-E17F165C` homepage media record.
- Configure `SMTP_*` and `RAZORPAY_*` (Test Mode first, then owner-approved Live Mode) in `.env` and execute live E2E tests.
- Persist GST and payment transaction records from ERP `Page3BillingPayment.tsx` into `Order` / `Payment`.
- Verify HTTPS/TLS, `NODE_ENV=production` `Secure` cookies, strict `ALLOWED_ORIGINS`, and automated MariaDB backups on Hostinger.
- Fix `320px` mobile sticky CTA bar wrapping on `ProductDetailPage.tsx`.

### 1.8 Can Be Implemented Post-Launch
- WhatsApp Business Cloud API & SMS OTP onboarding.
- Route-level code splitting (`PublicWebsite` sub-routes) and `OrderContext.tsx` decomposition.
- CLV/repeat-customer segmentation, `.xlsx` report workbooks, abandoned-cart recovery, and SEO category content expansion.

### 1.9 External Services & Credentials Required
| Service | Required `.env` Variables | Current Status |
|---|---|---|
| **Email SMTP (OTP & Order Emails)** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (+ `nodemailer`) | **Blocked — Missing in `.env`** |
| **Razorpay (UPI & Cards)** | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | **Blocked — Missing in `.env`** |
| **WhatsApp Business API (Future)** | `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | **Future / Disabled** |
| **SMS OTP Gateway (Future)** | `SMS_API_KEY`, `SMS_SENDER_ID` | **Future / Disabled (Email fallback active)** |

### 1.10 Recommended Next Development Sequence
1. **Sprint 1 (P0 Pre-Launch Data & Gateways):** Populate catalog pricing/variants, fix `404` homepage media, configure SMTP + Razorpay Test Mode, run live E2E verification.
2. **Sprint 2 (P0/P1 ERP Billing & Checkout Polish):** Persist Page 03 GST + payment transactions, wire Checkout saved-address picker + frontend `/api/cart/merge`, add ERP-to-customer milestone emails, fix `320px` CTA wrapping.
3. **Sprint 3 (P2 Performance & BI):** Route-level code splitting (`< 300 kB` chunks), split `OrderContext.tsx`, add CLV segmentation & `.xlsx` Business Reports.
4. **Sprint 4 (P3 Growth & Automation):** WhatsApp Cloud API, abandoned-cart recovery reminders, daily priority escalation digest, and AEO/GEO category content expansion.

---

## 2. Existing System Audit (File-Level Evidence)

| Area | Verified Implementation | Identified Weaknesses / Gaps |
|---|---|---|
| **Database (`prisma/schema.prisma`)** | 85 models on Hostinger MariaDB (`@prisma/adapter-mariadb`, Prisma v7.10.1). Strict table separation between ERP and E-Commerce. | `BillingDetails` lacks explicit `gstPercent`/`gstAmount` persistence for walk-in ERP Page 03; automated production backup schedule needs host verification. |
| **Backend (`server/routes/`, 11 files)** | Express 5 (`cmsRoutes.ts`, `commerceAuthRoutes.ts`, `commerceOpsRoutes.ts`, `commerceRoutes.ts`, `customerAuthCheckoutRoutes.ts`, `erpRoutes.ts`, `mediaRoutes.ts`, `productionWorkflowRoutes.ts`, `readyToWearRoutes.ts`, `seoGrowthRoutes.ts`, `tailoringWorkflowRoutes.ts`). | `nodemailer` and `razorpay` packages are not installed in `package.json`; `customerAuthCheckoutRoutes.ts` spans 9 domains and should be split post-launch. |
| **Public Storefront (`src/public-site/`)** | `HomePage.tsx`, `ShopPage.tsx`, `ProductDetailPage.tsx` (vertical gallery + zoom lightbox + 5-star reviews + live PIN check), `CustomerAccountPage.tsx`, 3-step `CheckoutPage.tsx`, `TailoringPage.tsx`, `DesignStudioPage.tsx`. | 44+ catalog items show `"Custom Quote"` with no size variants; homepage asset `MED-1796294562022-E17F165C` returns `404`; `PublicWebsite` bundle is `521.74 kB`. |
| **Internal ERP (`src/modules/`, `src/pages/`)** | 11-item SaaS sidebar, `ManagementOverviewDashboard.tsx` (8 live KPI cards), 3-step New Order (`Page1Customer.tsx`, `Page2Measurements.tsx`, `Page3BillingPayment.tsx`), `OrdersManagementView.tsx`, `CuttingDashboard.tsx`, `QCDashboard.tsx`, `DispatchDashboard.tsx`, `AccountsView.tsx`, `ReportsView.tsx`, `SettingsView.tsx`. | `OrderContext.tsx` (2,964 lines) triggers broad re-renders; `ReportsView.tsx` exports CSV/Print only; authenticated ERP screens need live staff-session browser E2E walkthrough. |
| **Automated Test Suite (`tests/`)** | 32/32 Vitest files passed (173/173 tests) against `TEST_DATABASE_URL`; `npx tsc --noEmit` & `npm run build` exited with code `0`. | Some external-service paths (live SMTP & live Razorpay UI modal) rely on env-guarded verification until credentials are added. |

---

## 3. ERP Module-by-Module Assessment

- **Dashboard (`ManagementOverviewDashboard.tsx`):** Clean 8-card KPI grid (`Total Customers`, `Today's Orders`, `Active Orders`, `In Production`, `Ready for QC`, `Ready for Delivery`, `Overdue Orders`, `Outstanding Balance`) driven by live state. *Opportunity:* Add date-range selector (`Today`/`7d`/`30d`), period-over-period delta badges, and branch performance comparison chart directly on the overview.
- **Customer Management (`CustomerManagementView.tsx`, `CustomerDetailPage.tsx`):** Preserves initial-wise IDs, phones, multi-version measurements, and history. *Opportunity:* Surface Repeat Customer badge, Total Spend / Lifetime Value (CLV), and `Inactive 90d+` retention filters.
- **New Orders (`Page1Customer.tsx`, `Page2Measurements.tsx`, `Page3BillingPayment.tsx`, `StepIndicator.tsx`, `BottomNav.tsx`):** Clean 3-step flow (`Customer & Order Details` → `Measurements` → `Billing & Payment`) with editable itemised billing, additional charges, discount, payment policies (`50% Advance`, `100% Full Payment`, `Custom`), and A4 printable bill preview. *Gap:* Persist `gstPercent`/`gstAmount` on `BillingDetails` and call `POST /api/orders/:id/payments` on partial receipts; deduplicate calculation logic with `OrderSummaryBillingPanel.tsx`.
- **Existing Order Book (`OrdersManagementView.tsx`, `OrderDetailModal.tsx`, `OrderDetailPage.tsx`):** Strong central workspace with filters, search, priority badges (`P1`/`P2`/`P3`), production progression, and QC integration. *Opportunity:* Add saved filter views (`Overdue P1`, `Ready for QC`) and quick-action drawer for payment balance collection.
- **Cutting Admin Panel (`CuttingDashboard.tsx`, `Page3Conversion.tsx`, `Page4Printing.tsx`):** Preserves FC/FH/SH/AH/BH/S1–S5/Neck Height 20/21 conversions and all three A4 printouts cleanly. *Opportunity:* Keyboard `Enter`/`Tab` rapid-entry focus ring across conversion inputs without changing printer layouts.
- **Production Workflow, QC & Rework (`productionWorkflowRoutes.ts`, `QCDashboard.tsx`, `ProductionJobsPanel.tsx`):** 15-stage milestone workflow enforced server-side with mandatory tailor name + branch note before stitching and non-destructive QC rework. *Opportunity:* Add daily scheduled `Asia/Kolkata` priority recalculation so approaching deadlines escalate automatically even if nobody opens the dashboard.
- **Front Desk (`DispatchDashboard.tsx`):** Consolidates trial/dispatch/delivery handover under `"Front Desk (Dispatch)"`. *Opportunity:* Trigger optional email/WhatsApp dispatch confirmation automatically when delivery handover is confirmed.
- **Employee & Branch Management (`TailorMasterView.tsx`, `BranchManagementView.tsx`):** Accurate automatic employee counts and branch isolation. *Opportunity:* Add tailor workload capacity chart (active pieces vs default capacity) and piece-rate productivity summary in Employee detail view.
- **Accounts & Finance (`AccountsView.tsx`):** Separates revenue, collections, cash/UPI/card breakdown, expenses, and outstanding balances from real database records. *Opportunity:* Reconcile Page 03 payment transactions automatically and add GST summary export for monthly filing.
- **Business Reports (`ReportsView.tsx`):** Genuine DB comparisons and CSV + Print (`window.print()`). *Opportunity:* Add multi-sheet Excel (`.xlsx`) export and scheduled email digest for owner reporting.
- **Activity Logs & Settings (`ActivityLogsView.tsx`, `SettingsView.tsx`, `EcommerceAdminSettingsPanel.tsx`):** Read-only audit trail + Admin PIN code CRUD + COD toggle + honest Integration Status checks. *Opportunity:* Add server-side pagination/export on Activity Logs for multi-year retention.

---

## 4. E-Commerce & Custom Tailoring Assessment

- **Homepage (`HomePage.tsx`):** Fixed product click ID normalization (`productId`/`price`) and removed stale `localStorage` pre-hydration flicker. *Action Required:* Fix `MED-1796294562022-E17F165C` `404` and replace `"Custom Quote"` items with real ready-to-wear prices.
- **Product Catalogue & Search (`ShopPage.tsx`, `readyToWearRoutes.ts`, `seoGrowthRoutes.ts`):** 8 GCG categories (`Gagra Top`, `Skirt Top`, `Jean Top`, `Kurthi`, `Short Top`, `Long Top`, `Anarkali / Frock`, `Saree`), synonym-aware search, filters, sorting, and `costPrice` stripped publicly. *Action Required:* Populate `CatalogVariant` size/colour/stock rows so Size and Colour filters show real options.
- **Product Details (`ProductDetailPage.tsx`):** Vertical thumbnail gallery on left + large main image + floating zoom lightbox (`50%`–`300%`) + clickable 5-star review selector + live `POST /api/serviceability/check`. *Fix Needed:* Prevent `320px` sticky bottom CTA text wrapping.
- **Registration, Auth, OTP & Account (`CustomerAccountPage.tsx`, `customerAuthCheckoutRoutes.ts`, `emailOtpService.ts`):** Strong password checklist, bcrypt (`12` rounds), HMAC-hashed 6-digit OTP (`5 min` TTL, `60s` cooldown, `5` attempts), mobile email-OTP fallback, `tokenVersion` invalidation, multi-address book (`BigInt` serialized), change password, and order history.
- **Cart, PIN Serviceability & 3-Step Checkout (`CheckoutPage.tsx`):** Server-validated pricing, live PIN check (`600001` available / `999999` unavailable), 3-step progress bar, Razorpay `/api/payment/create` + HMAC `/api/payment/verify` + webhook, admin-gated COD. *Improvements:* Add saved-address selector in Step 1, trigger `POST /api/cart/merge` on login in `PublicWebsite.tsx`, and test with live Razorpay Test keys.
- **Custom Tailoring & ERP Integration (`TailoringPage.tsx`, `DesignStudioPage.tsx`, `tailoringWorkflowRoutes.ts`, `commerceRoutes.ts`):** Stages 03–03G preserved cleanly; `ErpCommerceHandoff` bridges confirmed online orders to ERP without polluting walk-in orders. *Opportunity:* Hook automatic customer email updates to `PATCH /api/erp/commerce-handoffs/:ref/production-status`.

---

## 5. UI/UX, Typography, SEO/AEO/GEO & Security Gap Analysis

- **Typography & Visual Identity:** `EB Garamond` is loaded synchronously (`index.html`, `tailwind.config.js`, `src/styles/index.css`, `src/public-site/luxuryTheme.css`) across both the Burgundy/Ivory/Gold public website (`#571B2A`, `#3E111E`, `#F8F5EF`, `#B99A67`) and the neutral Slate/Charcoal ERP (`#0F172A`, `#1E293B`, `#F8FAFC`). *Decision Required:* Confirm permanent retention of Slate/Charcoal ERP colours (replacing Plum `#40233F`/`#70416F` per your earlier request).
- **SEO, AEO & GEO (`seoConfig.ts`, `seoService.ts`, `seoGrowthRoutes.ts`):** Canonical URLs, JSON-LD (`Organization`, `ClothingStore`, `Product`, `Offer`, `FAQPage`), synonym search, `robots.txt`, and dynamic sitemap exist. *Opportunity:* Add rich authentic category descriptions & fabric/care FAQs across all 8 categories once product pricing is live.
- **Security & Technical Debt:** `requireCustomerSession`, `bcryptjs`, HMAC OTPs, RBAC, and payment idempotency are verified. *Technical Debt:* Install `nodemailer`/`razorpay`, split `OrderContext.tsx` & `PublicWebsite` chunks (`< 500 kB`), enforce HTTPS `Secure` cookies & automated Hostinger MariaDB backups prior to production cutover.

---

## 6. Complete Pending-Work Inventory

| Module / Feature | Status Classification | File-Level Evidence |
|---|---|---|
| Customer Auth, Email OTP, `tokenVersion` Invalidation | **Tested / Blocked by External Credentials (Live SMTP)** | `server/routes/customerAuthCheckoutRoutes.ts`, `tests/customerAuthCheckout.test.ts` |
| Customer Profile, Multi-Address Book (`BigInt` serialized), Change Password, Order History | **Fully Verified** | `src/public-site/CustomerAccountPage.tsx`, `tests/customerAuthCheckout.test.ts` |
| PIN Code Serviceability & Admin PIN/COD UI | **Fully Verified** | `src/public-site/ProductDetailPage.tsx`, `CheckoutPage.tsx`, `EcommerceAdminSettingsPanel.tsx` |
| Razorpay Signature & Webhook Verification | **Tested (HMAC) / Blocked by External Credentials (Test Mode UI)** | `server/routes/customerAuthCheckoutRoutes.ts` |
| Guest Cart Merge (`POST /api/cart/merge`) | **Partially Implemented** | Backend verified; frontend login hook in `src/public-site/PublicWebsite.tsx` pending |
| Checkout Saved-Address Picker | **Not Started** | `src/public-site/CheckoutPage.tsx` does not yet display saved `/api/customer/addresses` |
| Ready-to-Wear Catalog Prices, Variants & Stock | **Requires Business Decision / Data Entry** | 44+ published items currently display `"Custom Quote"` / no size variants |
| Homepage Media `MED-1796294562022-E17F165C` | **Partially Implemented (Broken Reference)** | Returns `404` on `/` |
| ERP New Order Page 03 (`Page3BillingPayment.tsx`) | **Implemented & Build-Verified (Needs GST/Payment Persistence)** | `src/pages/Page3BillingPayment.tsx` |
| ERP 15-Stage Production, QC, Rework, Cross-Device Sync | **Fully Verified** | `tests/smartProductionWorkflow.test.ts`, `tests/mysqlCrossDeviceSync.test.ts` |
| Excel (`.xlsx`) Business Reports & CLV Segmentation | **Not Started** | `src/modules/reports/ReportsView.tsx`, `src/modules/customer/CustomerManagementView.tsx` |
| ERP → Customer Automated Milestone Emails | **Partially Implemented** | Email templates exist in `server/services/emailOtpService.ts`; handoff hook pending |
| WhatsApp Cloud API & SMS OTP | **Blocked by External Credentials (Future)** | Honest `NOT_CONFIGURED` via `GET /api/erp/integrations/status` |
| Bundle Code Splitting (`< 500 kB`) & `OrderContext` Split | **Not Started** | `PublicWebsite` (`521.74 kB`), `index` (`539.46 kB`), `OrderContext.tsx` (`2,964` lines) |

---

## 7. Top 20 Master Improvement Recommendations (Ranked by Business Impact)

| # | Feature | Current Status | Problem | Recommendation | Business Benefit | Priority | Dependencies | Complexity | Estimated Effort | Verification |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **Ready-to-Wear Catalog Pricing, Sizes & Stock** | 44+ items at `₹0` / `"Custom Quote"` | Customers cannot buy ready-to-wear online | Populate `price`, `mrp`, and `CatalogVariant` (size/colour/stock) | Unlocks immediate online revenue | **P0** | Pricing sheet | Low | 0.5 day | Browse `/shop`, filter, checkout |
| 2 | **Live SMTP Email OTP & Order Emails** | `SMTP_NOT_CONFIGURED` | No real OTP or order emails sent | Install `nodemailer`, configure `SMTP_*` in `.env`, test delivery | Enables real customer signup & alerts | **P0** | SMTP credentials | Low | 0.5 day | Real inbox test for OTP/reset/order |
| 3 | **Razorpay Test → Live E2E** | HMAC tested; `503` without keys | UPI/Card checkout cannot execute | Add Razorpay Test keys, load `checkout.js`, test order + webhook | Enables live online payment collection | **P0** | Razorpay account | Medium | 1 day | Test Mode payment → ERP Online Orders |
| 4 | **ERP Page 03 GST & Payment Persistence** | GST in local UI state only | Ledger drift between Page 03 & Accounts | Persist `gstPercent`/`gstAmount` & post partial payments to `Payment` | Accurate accounting & tax records | **P0** | `order.ts`, `OrderContext` | Medium | 1 day | Vitest + `AccountsView` reconciliation |
| 5 | **Fix Broken Homepage Media (`404`)** | `MED-1796294562022-E17F165C` `404` | Broken image request on `/` | Replace/re-link media ID in Website Management CMS | Zero-error homepage & SEO hygiene | **P0** | CMS Media Studio | Low | 0.25 day | Browser network tab shows 0 `404`s |
| 6 | **Production Security & Backups** | Dev `.env` active | Prod needs `Secure` cookies & DB backups | Enable HTTPS, `NODE_ENV=production`, daily `mysqldump` + media sync | Prevents data loss & session theft | **P0** | Hostinger access | Medium | 1 day | Verify `Secure` cookie + restore drill |
| 7 | **Checkout Saved-Address Picker** | API exists; unused in Checkout | Returning buyers re-type address | Show saved addresses in `CheckoutPage.tsx` Step 1 with 1-click select | Reduces checkout abandonment | **P1** | `CheckoutPage.tsx` | Low | 0.5 day | Save address in `/account` → select in `/checkout` |
| 8 | **Frontend Guest Cart Merge** | `POST /api/cart/merge` tested | Guest cart not auto-synced on login | Call `/api/cart/merge` on login in `PublicWebsite.tsx` | Seamless cross-device cart | **P1** | `PublicWebsite.tsx` | Low | 0.5 day | Guest add → sign in → check 2nd device |
| 9 | **ERP → Customer Milestone Emails** | Templates exist; not hooked | Customers don't get production updates | Send idempotent email on `production-status` PATCH | Cuts support calls & builds trust | **P1** | Live SMTP | Low | 0.5 day | Update handoff status → verify email |
| 10 | **Fix `320px` Product CTA Wrapping** | Wraps 3 lines at `320px` | Cramped mobile Add-to-Bag bar | Add `whitespace-nowrap` & compact mobile padding | Better small-phone conversion | **P1** | `ProductDetailPage.tsx` | Low | 0.25 day | Browser QA at `320x700` |
| 11 | **Route-Level Code Splitting** | 2 chunks `> 500 kB` | Slower mobile first load | Lazy-load `DesignStudio`, `Tailoring`, `Checkout`, `Account` | Faster LCP & mobile SEO | **P2** | `PublicWebsite.tsx` | Medium | 1 day | `npm run build` chunks `< 300 kB` |
| 12 | **Unify ERP Billing Helper** | 2 billing UIs (`Panel` + `Page3`) | Risk of diverging billing math | Extract shared pure billing calculator in `src/utils/` | Consistent totals everywhere | **P2** | `src/utils/` | Medium | 1 day | Unit tests on subtotal/GST/balance |
| 13 | **Split `OrderContext.tsx`** | 2,964-line monolith | Unnecessary ERP re-renders | Split into `OrdersContext`, `CustomersContext`, `UiContext` | Snappier ERP with large order books | **P2** | `src/context/` | High | 2–3 days | All 32 Vitest suites pass |
| 14 | **CLV & Repeat-Customer Filters** | Basic customer counts only | Can't identify VIP/lapsed buyers | Add CLV, order count & `VIP`/`Repeat`/`Inactive 90d+` filters | Higher repeat retention & ROI | **P2** | `CustomerManagementView` | Medium | 1 day | Verify CLV equals DB order sums |
| 15 | **Excel (`.xlsx`) Business Reports** | CSV & Print only | Accountants need multi-sheet Excel | Add `.xlsx` export (Orders, Collections, Expenses, Branches) | Saves hours of manual accounting | **P2** | `ReportsView.tsx` | Medium | 1 day | Export & validate sheet totals |
| 16 | **Daily Priority Escalation & Bell Feed** | Computed on load/edit | Overdue orders can be missed | Daily `Asia/Kolkata` priority check + `Header.tsx` P1 alert dropdown | Fewer late deliveries | **P2** | `Header.tsx`, `productionWorkflowService` | Medium | 1 day | Verify overdue order escalates to `P1` |
| 17 | **Split `customerAuthCheckoutRoutes.ts`** | 928 lines in 1 file | Harder to audit & maintain | Split into `customerAuth`, `customerAccount`, `cartCheckout` routers | Cleaner security reviews | **P2** | `server/routes/` | Low | 0.5 day | `customerAuthCheckout.test.ts` passes |
| 18 | **WhatsApp Business Cloud API** | Manual `wa.me` links only | No automated WhatsApp updates | Integrate Meta Cloud API templates when approved | High customer engagement in India | **P3** | Meta Business tokens | High | 2–3 days | Sandbox template delivery test |
| 19 | **Abandoned Cart Recovery** | Drafts saved; no reminder | Lost high-intent checkouts | 24h idempotent reminder email for saved drafts / server carts | Recovers abandoned online orders | **P3** | Live SMTP + scheduler | Medium | 1.5 days | Verify single reminder after 24h |
| 20 | **SEO Category & Guide Content (AEO/GEO)** | Technical SEO ready | Thin category copy | Add genuine sizing/care/fabric FAQs & rich copy across 8 categories | Grows organic search traffic | **P3** | GCG content approval | Low | 1–2 days | Structured data & Lighthouse SEO check |

---

## 8. Business Decisions Needed Before Next Implementation Sprint

1. **ERP Colour Palette Confirmation:** Earlier you asked to remove the Plum/Purple palette (`#70416F`/`#40233F`), so the ERP currently uses **Slate/Charcoal (`#0F172A`, `#1E293B`, `#F8FAFC`)**, whereas the assessment template referenced Plum. Please confirm whether to **keep Slate/Charcoal** permanently.
2. **Default GST & Ready-to-Wear Pricing:** Confirm the default walk-in GST policy (`0%` / `5%` / `12%`) and when ready-to-wear prices/variants will be populated.
3. **Gateway Credentials & Approval:** Provide **SMTP** and **Razorpay Test Mode** credentials when ready to activate live email OTP and Test Mode online payments, and confirm which sprints (e.g., **Sprint 1 & Sprint 2**) to execute next.
