# GIRIRAJ CITY GARMENTS — STAGE 6 PRIORITISED IMPLEMENTATION ROADMAP

> **Boundary Reminder:** This roadmap defines the evidence-backed implementation blueprint following Stage 6 Phase 0 audit. **No Stage 6 implementation begins until owner sign-off is granted.** All changes preserve the existing ERP 3-step Front Desk UI, BLOUSE/KURTHI Cutting conversion layouts, 3-domain cookie isolation, and `v5.0.0-rc1-20261206` guarantees.

---

## P0 — Financial Integrity, Data Loss Prevention & Operational / Launch Blockers

### P0-1: Atomic Dispatch Balance Collection Ledger Fix (`recordDispatch` -> `Payment` Table)
- **Actual Business Problem:** Collecting balance payment during Dispatch Handover marks the order `PAID` on screen, yet `Payment` receipts, Accounts Collections KPIs, daily cash tally, and Excel exports miss the money and Reconciliation flags a mismatch on every dispatched balance order.
- **Existing Implementation:** `DispatchHandoverModal.tsx` captures balance payment and invokes `OrderContext.recordDispatch` (`src/context/OrderContext.tsx:2451-2487`), which edits `order.billing` in memory and calls `PUT /api/orders/:id`.
- **Root Cause:** `recordDispatch` never calls `api.recordPayment` (`POST /api/erp/orders/:id/collect-payment` backed by `paymentIntegrityService.ts`), leaving `Order.amountPaid` out of sync with `SUM(Payment.amount)`. Additionally, `DispatchHandoverModal.tsx:37` pre-checks `signatureAcknowledged = true`, bypassing real handover verification.
- **Proposed Change:** Submit balance collection inside `DispatchHandoverModal` via transactional `POST /api/erp/orders/:id/collect-payment` (with deterministic idempotency key per handover attempt) *before* marking order `DELIVERED`/`DISPATCHED`; default `signatureAcknowledged` to `false` and require manager override note if handed over with remaining balance `> 0`.
- **Affected Files & Modules:** `src/modules/dispatch/DispatchHandoverModal.tsx`, `src/context/OrderContext.tsx`, `server/routes/erpRoutes.ts`, `server/services/orderMutationService.ts`.
- **Database / API Dependencies:** `payments`, `orders`, `activity_logs` tables; `POST /api/erp/orders/:id/collect-payment`, `PUT /api/orders/:id`.
- **Data Migration Requirements:** None (existing historical Order `#021226001` stays preserved; reconciliation flags any past `TX_SUM_MISMATCH` rows visibly for accounting review).
- **Security Implications:** Enforces `financial` RBAC permission on collection and prevents unverified dispatch sign-off or `amountPaid` tampering via generic `PUT /api/orders/:id`.
- **Acceptance Criteria:** Dispatch handover with ₹500 balance creates both a verified `Payment` row and updated `Order` balance `₹0`; `Accounts -> Reconciliation` reports `0` new `TX_SUM_MISMATCH`; handover button stays disabled until staff explicitly confirms customer sign-off.
- **Testing Method:** Integration test in `tests/stage5Phase1Integrity.test.ts` verifying dispatch balance flow produces `Payment` + `Order` parity (`amountPaid === SUM(Payment.amount)`); React test verifying `signatureAcknowledged` defaults `false`.
- **Rollback Considerations:** Pure frontend/service orchestration change using existing `collect-payment` API; revertable without schema changes.
- **Dependencies & Owner Decisions:** None (unconditional bug fix; keep existing `#021226001` untouched).

---

### P0-2: Unify E-Commerce Checkout Variants, Pricing, Custom Quote Guard, Stock & Revenue Ledger
- **Actual Business Problem:** Online shoppers choosing a size/color variant lose their selection and variant price adjustment at checkout; `₹0` Custom Quote products can be added from product cards/Quick View into `₹0` checkout; successful orders neither reserve/decrement `ProductVariant.stock` nor write `CommerceOrderAddress` / `CommerceRevenueLedger`.
- **Existing Implementation:** `ProductDetailPage.tsx` & `ProductQuickViewModal.tsx` add variants to cart (`cartRoutes.ts`); `CheckoutPage.tsx:184-187, 690-768` sends `{ productId, quantity }`; `verifyCartAndPin` (`server/routes/customer/shared.ts:144-163`), `checkoutRoutes.ts:119-191`, and `paymentRoutes.ts:46-177` process orders.
- **Root Cause:** `CheckoutPage.tsx` strips `variantSku`/`size`/`color` fields before API requests; `verifyCartAndPin` hardcodes base `p.price` and `'Standard'` size; `ProductCard.tsx:113` & `ProductQuickViewModal.tsx:55` skip the `unitPrice <= 0` block implemented on `ProductDetailPage.tsx`; active checkout handlers fail to replicate `commerceRoutes.ts:184` stock/address/ledger transactions.
- **Proposed Change:** (a) Pass `{ productId, variantSku, size, color, quantity }` cleanly across cart validation, Razorpay create/verify, and COD checkout; (b) Update `verifyCartAndPin` to resolve exact `ProductVariant`, add `priceAdjustment`, validate `variant.stock >= qty` (`IN_STOCK`), and reject any `unitPrice <= 0` item (`Custom Quote`); (c) Block `Add to Bag` for `price <= 0` items on `ProductCard` & `ProductQuickViewModal`; (d) Inside `prisma.$transaction`, decrement stock cleanly, insert `CommerceOrderAddress`, `CommerceOrderStatusHistory`, and `CommerceRevenueLedger`.
- **Affected Files & Modules:** `src/public-site/CheckoutPage.tsx`, `src/public-site/ProductCard.tsx`, `src/public-site/ProductQuickViewModal.tsx`, `server/routes/customer/shared.ts`, `server/routes/customer/checkoutRoutes.ts`, `server/routes/customer/paymentRoutes.ts`, `server/routes/readyToWearRoutes.ts`.
- **Database / API Dependencies:** `products`, `product_variants`, `commerce_orders`, `commerce_order_items`, `commerce_order_addresses`, `commerce_order_status_history`, `commerce_revenue_ledger`, `commerce_inventory_items`.
- **Data Migration Requirements:** None (schema tables already exist). Populate variant stock counts before launching `IN_STOCK` SKUs.
- **Security Implications:** Eliminates client-side `₹0` or base-price manipulation and prevents overselling stock via transactional row updates.
- **Acceptance Criteria:** Attempting checkout with `price = 0` SKU returns HTTP `400`; ordering Variant SKU-M applies `price + priceAdjustment`, reserves/decrements variant stock, populates `CommerceOrderAddress`, and updates Commerce Dashboard gross revenue immediately.
- **Testing Method:** Expand `tests/customerAuthCheckout.test.ts` and `tests/phase2ReadyToWear.test.ts` with variant-pricing, insufficient-stock rejection, `price=0` rejection, and address/ledger assertion cases.
- **Rollback Considerations:** Additive logic inside existing route handlers; backward-compatible with stored cart items lacking `variantSku` (resolved safely to default/unique active variant or `400`).
- **Dependencies & Owner Decisions:** Requires owner confirmation of selling prices, MRP, cost prices (`44` items at `₹0`), variant stock matrices, and COD policy (`enabled`, min/max limits).

---

### P0-3: Activate Razorpay Payment Verification (`amount` Key, Retry Handler & Webhook Capture)
- **Actual Business Problem:** Online payments show `Payment On Hold` locally, retry payment in Customer Account fails to verify/mark orders paid, and Razorpay async webhooks (`payment.captured`) do zero DB updates.
- **Existing Implementation:** `server/routes/customer/paymentRoutes.ts` (`POST /api/payment/create`, `/verify`, `/retry-payment`, `/webhook`), `CheckoutPage.tsx:709`, `CustomerAccountPage.tsx:56-101`.
- **Root Cause:** `.env` lacks `RAZORPAY_*` keys; `CheckoutPage.tsx:709` reads `d.amountPaise` while `/payment/create` returns `amount`; `CustomerAccountPage` opens Razorpay without a `handler` callback; `/payment/webhook` checks re-serialized JSON HMAC with `!==` and returns `{ received: true }` without updating `CommercePayment`/`CommerceOrder`.
- **Proposed Change:** (a) Align `CheckoutPage.tsx` on `d.amount` + return `amountPaise` alias; (b) Wire Razorpay `handler` in `CustomerAccountPage.tsx` `handleRetryPayment` to call `/api/payment/verify`; (c) Capture raw request buffer (`verify` hook in `express.json`) on `/api/payment/webhook` and `/api/erp/payments/webhook`, use `crypto.timingSafeEqual`, and make webhook idempotently mark `CommercePayment` & `CommerceOrder` `PAID`/`CONFIRMED`; (d) Update `server/index.ts` CSP allowlist with `https://checkout.razorpay.com` and `https://api.razorpay.com`.
- **Affected Files & Modules:** `server/routes/customer/paymentRoutes.ts`, `server/index.ts`, `src/public-site/CheckoutPage.tsx`, `src/public-site/CustomerAccountPage.tsx`.
- **Database / API Dependencies:** `commerce_orders`, `commerce_payments`, `commerce_payment_transactions`, `commerce_revenue_ledger`.
- **Data Migration Requirements:** None.
- **Security Implications:** Fixes timing-attack HMAC comparison (`timingSafeEqual`) and raw-body cryptographic signature verification before trusting webhook payloads.
- **Acceptance Criteria:** Test-mode Razorpay checkout & customer retry both transition order to `PAID` and write `CommercePayment` idempotently; duplicate/replayed Razorpay webhook returns `200` without double-crediting.
- **Testing Method:** Automated Supertest signature tests in `tests/customerAuthCheckout.test.ts` with signed mock raw payloads + Razorpay test-key sandbox verification.
- **Rollback Considerations:** Controlled via `RAZORPAY_*` environment flags; `/api/checkout/config` cleanly falls back to `paymentOnHold` if keys are removed.
- **Dependencies & Owner Decisions:** **Blocked on Owner Decision #3 & #4:** Owner must supply verified Razorpay live/sandbox keys and confirm COD rules.

---

### P0-4: Unify Online & Walk-In Order Tracking (`ONL-*`, `CWH-*`, `Orders`)
- **Actual Business Problem:** Every customer clicking **"Track Order"** after e-commerce checkout hits **"404 No order found"**.
- **Existing Implementation:** `OrderTrackingPage.tsx` calls `GET /api/public/track?q=` (`erpRoutes.ts:1722-1751`).
- **Root Cause:** `/api/public/track` queries only `prisma.order`, ignoring `prisma.commerceOrder` (`ONL-*`) and `prisma.erpCommerceHandoff` (`CWH-*`), and `OrderTrackingPage.tsx:31-55` expects different stage strings than `CommerceOrder.productionStatus`.
- **Proposed Change:** Extend `GET /api/public/track` to match `orderNumber` (`ONL-*`), `erpReference` (`CWH-*`), or walk-in `id`/`billNumber` + sanitized phone/email verification where appropriate, returning a unified timeline (`CONFIRMED -> MATERIAL_RECEIVED -> CUTTING -> STITCHING -> QC_PASSED -> DISPATCHED -> DELIVERED`) consumed by `OrderTrackingPage.tsx`.
- **Affected Files & Modules:** `server/routes/erpRoutes.ts` (or dedicated customer track route), `src/public-site/OrderTrackingPage.tsx`.
- **Database / API Dependencies:** `orders`, `commerce_orders`, `erp_commerce_handoffs`, `commerce_shipments`.
- **Data Migration Requirements:** None.
- **Security Implications:** Retain rate limiter on `/api/public/track` and mask full street address/phones on public lookup by order ID alone (or require phone last-4 / customer session for full details).
- **Acceptance Criteria:** Tracking `ONL-*`, `CWH-*`, and `061226001` all return HTTP `200` with accurate live milestone progress and courier info if shipped.
- **Testing Method:** Integration test against seeded `CommerceOrder` + `ErpCommerceHandoff` + `Order` records in Vitest.
- **Rollback Considerations:** Read-only GET endpoint enhancement; trivially reversible.
- **Dependencies & Owner Decisions:** None.

---

### P0-5: Fix Printout 3 Measurement Code Mapping (`18–23` vs `16–21`) & Raw Slash Measurements
- **Actual Business Problem:** Workshop Printout 3 mislabels Body Height & Bottom Height, prints Armhole as Neck Height, and **omits `22 Front Neck Height` & `23 Back Neck Height`**; additionally, slash measurements like `"5/13"` entered at Front Desk silently disappear to blank strings upon DB reload.
- **Existing Implementation:** `src/data/longDressMeasurements.ts`, `src/components/print/GarmentConversionPrint.ts:130-213`, `src/components/print/CustomerMeasurementPrint.tsx:388`, `src/modules/cutting/CuttingOrderDetailPage.tsx:2471`, `server/repositories/orderRepository.ts:60-99`.
- **Root Cause:** Adding `09` & `10` shifted Body Height (`18`), Bottom Height (`19`), Armhole (`20`), Front Neck (`22`), Back Neck (`23`), and Sleeves (`SL1-SL5`), but Printout 3 & summary cards still read legacy indices `16..21`. Meanwhile, `toOrderDTO` overwrites non-empty strings from `rawMeasurementsJson` with `''` from `null` decimal columns.
- **Proposed Change:** (a) Update `GarmentConversionPrint.ts`, `CustomerMeasurementPrint.tsx`, and `CuttingOrderDetailPage.tsx` summary card to reference exact canonical keys/codes (`18, 19, 20, 22, 23, T1-T7, SL1-SL5`) and retire stale `src/data/dressConversionRules.ts`; (b) In `orderRepository.ts` `toOrderDTO`, fall back to `rawMeas[key]` whenever decimal DB column is `null`; preserve slash strings in `selectRegisteredCustomerForOrder` (`OrderContext.tsx:2822`) and store `T1-T7`/`S1-S5` in `order.measurements` too so unregistered orders don't lose them.
- **Affected Files & Modules:** `src/components/print/GarmentConversionPrint.ts`, `src/components/print/CustomerMeasurementPrint.tsx`, `src/modules/cutting/CuttingOrderDetailPage.tsx`, `src/data/dressConversionRules.ts`, `server/repositories/orderRepository.ts`, `src/context/OrderContext.tsx`, `src/pages/Page2Measurements.tsx`.
- **Database / API Dependencies:** `orders`, `measurement_snapshots` (`raw_measurements_json`), `customer_measurements`.
- **Data Migration Requirements:** None (`rawMeasurementsJson` already preserves historical slash strings in MariaDB!).
- **Security Implications:** None.
- **Acceptance Criteria:** Order saved with `"5/13"` sleeve & `22=7.5`, `23=10` reloads intact in Front Desk & Cutting, and Printout 3 renders `18 Body Height`, `19 Bottom Height`, `20 Armhole`, `22 Front Neck`, `23 Back Neck`, and `SL1-SL5` accurately.
- **Testing Method:** Golden HTML snapshot tests in `tests/orderCuttingTypeRouting.test.ts` + Vitest round-trip test for slash measurement persistence in `u728224207_City_test`.
- **Rollback Considerations:** View/mapping fix only; existing DB rows unaffected.
- **Dependencies & Owner Decisions:** Confirm Cutting Master visual sign-off on updated Printout 3 sheet before live counter rollout.

---

### P0-6: Secure Public Tailoring PII Endpoints & Fix Custom Tailoring Page (`isLongDress = true`)
- **Actual Business Problem:** Anyone can query any customer's private measurements, appointments, or tailoring requests with only a phone number (`?phone=`), and `TailoringPage.tsx` forces 13 Long Dress fields onto Blouse/Kurti/Saree bookings while ignoring server tailoring options.
- **Existing Implementation:** `server/routes/tailoringWorkflowRoutes.ts:38-44, 115-124, 223-241`, `src/public-site/TailoringPage.tsx:51-59, 260`.
- **Root Cause:** Missing session/ownership guard on `GET/PATCH /api/public/tailoring/*?phone=` routes; hardcoded `const isLongDress = true` and unwired `/api/public/tailoring/options` controls in `TailoringPage.tsx`.
- **Proposed Change:** Require authenticated customer session (`req.user.customerId`) matching the record's phone/customerId (or verified OTP token) on all tailoring measurement/appointment/request reads/writes; wire garment-type-specific measurement sections & server pricing options in `TailoringPage.tsx`; remove duplicate tailoring request block in `CustomerAccountPage.tsx:1196-1299`.
- **Affected Files & Modules:** `server/routes/tailoringWorkflowRoutes.ts`, `src/public-site/TailoringPage.tsx`, `src/public-site/CustomerAccountPage.tsx`.
- **Database / API Dependencies:** `SiteContent` (`COMMERCE_TAILORING_REQUESTS`), `commerce_customers`, `customer_measurements`.
- **Data Migration Requirements:** None.
- **Security Implications:** Closes P0 unauthenticated customer PII exposure across phone-lookup routes.
- **Acceptance Criteria:** Unauthenticated `GET /api/public/tailoring/measurements?phone=...` returns `401`; logged-in customer sees only own measurements/requests; selecting `Blouse` hides inapplicable Long Dress bottom fields.
- **Testing Method:** Security & functional integration tests in `tests/phase3CustomTailoring.test.ts`.
- **Rollback Considerations:** Auth middleware + UI form fix; cleanly revertable.
- **Dependencies & Owner Decisions:** **Owner Decision #5:** Confirm custom tailoring launch fee/quote mode & supported garment categories online.

---

### P0-7: Fix Automated Backup Scheduler Multi-Fire Bug & Missing Financial/Auth Tables
- **Actual Business Problem:** Daily automated backup job lacks an idempotency lock, firing up to 5 times every morning (08:30–08:34 IST) and flushing prior snapshots out of the 7-backup retention window; backup JSON omits `payments`, `staff_users`, `auth_sessions`, `customer_measurements`, `activity_logs` and stores customer PII unencrypted.
- **Existing Implementation:** `server/services/prioritySchedulerService.ts:459-478`, `server/services/backupService.ts:145-160`.
- **Root Cause:** Scheduler uses `setInterval(60s)` without a daily lock key in `NotificationLog` or DB lock; `backupService.ts` hardcodes 8 Prisma models with `take: 10000`.
- **Proposed Change:** Add strict daily idempotency lock (`BACKUP_RUN:${istDate}`) inside `prioritySchedulerService.ts`; expand backup coverage cleanly (all critical tables or SQL-level export outside deploy dir, paginated without 10k truncation) and add optional AES-256-GCM backup encryption key (`BACKUP_ENCRYPTION_KEY`) before off-site sync; also automatically schedule `cleanupExpiredAuthSessions`.
- **Affected Files & Modules:** `server/services/prioritySchedulerService.ts`, `server/services/backupService.ts`, `server/services/authSessionService.ts`.
- **Database / API Dependencies:** `notification_logs`, all Prisma models.
- **Data Migration Requirements:** None.
- **Security Implications:** Protects customer PII backups at rest against offline exposure (first step of PQC at-rest hardening).
- **Acceptance Criteria:** Running scheduler loop across 5 consecutive 1-minute ticks at 08:30–08:34 triggers exactly `1` backup per day; verified backup manifest covers `payments`, `staff_users`, `orders`, `customers` completely without 10k cutoff.
- **Testing Method:** Unit test mocking IST clock ticks + extending `tests/stage4MasterSuite.test.ts` tamper/completeness check.
- **Rollback Considerations:** Keep backward-compatible unencrypted JSON fallback if `BACKUP_ENCRYPTION_KEY` is omitted during transition.
- **Dependencies & Owner Decisions:** Confirm Hostinger backup directory path & off-site download cadence.

---

### P0-8: Fix `/policies/*` HTTP `404` & `noindex` SSR Bug
- **Actual Business Problem:** Every footer policy link (`/policies/privacy-policy`, `terms-and-conditions`, `shipping-policy`, `return-and-refund-policy`, `cancellation-policy`, `custom-tailoring-policy`) returns HTTP `404` with `X-Robots-Tag: noindex, nofollow` on direct load/crawl, threatening search indexing and Razorpay/Google Merchant Trust verification.
- **Existing Implementation:** `server/services/seoService.ts:334-364, 781-817`, `src/utils/seoConfig.ts:369-400`, `src/public-site/PolicyPage.tsx`.
- **Root Cause:** SSR static route list registers only `/terms` and `/privacy-policy`, whereas frontend router & footer use `/policies/*`.
- **Proposed Change:** Register all 6 `/policies/*` slugs in `STATIC_PUBLIC_ROUTES` and `generateDynamicSitemapXml()`, add 301 redirects from `/terms` -> `/policies/terms-and-conditions` and `/privacy-policy` -> `/policies/privacy-policy`, and update `PolicyPage` canonical tags cleanly.
- **Affected Files & Modules:** `server/services/seoService.ts`, `src/utils/seoConfig.ts`, `public/robots.txt`.
- **Database / API Dependencies:** None (SSR route map + `/sitemap.xml`).
- **Data Migration Requirements:** None.
- **Security Implications:** None (public legal pages only).
- **Acceptance Criteria:** HTTP GET to all 6 `/policies/*` URLs returns `200 OK`, `index, follow` robots tag, and matching `<link rel="canonical">`; all 6 appear in `/sitemap.xml`.
- **Testing Method:** Expand `tests/stage03SeoAndHeaders.test.ts` & `tests/seoGrowthEngine.test.ts` to assert `200 OK` + canonical across all 6 `/policies/*` routes.
- **Rollback Considerations:** Route table addition only; zero risk.
- **Dependencies & Owner Decisions:** **Owner Decision #6:** Confirm final legal copy for return window & non-returnable custom tailoring.

---

## P1 — Core Business Workflow Improvements

### P1-1: Server-Backed Front Desk `CustomerSearchModal`, Phone Uniqueness & `10`-Digit Validation
- **Actual Business Problem:** `CustomerSearchModal` cannot find ~98.8% of the `4,236` live customers (`OrderContext` loads only `50`), quick register allows 6-digit phones & duplicate customer phone numbers, and client-side next ID generation collides (`409`).
- **Existing Implementation:** `src/context/OrderContext.tsx:1182-1201, 2527-2667`, `src/components/CustomerSearchModal.tsx:18`, `src/pages/Page1Customer.tsx:71-76`, `server/index.ts:929-961`, `src/modules/customer/CustomerDetailPage.tsx`.
- **Root Cause:** `searchCustomers()` only filters the 50-row in-memory array; `validateUniqueCustomerPhones` checks only `seenInSelf`; `POST /api/customers` trusts client `customerId`; `CustomerDetailPage.tsx` uses wrong property names.
- **Proposed Change:** Query `/api/customers?search=...` directly from `CustomerSearchModal` (with 250ms debounce); enforce cross-customer `primaryPhone` duplicate check (returning existing customer prompt so staff don't create duplicates) & `10`-digit validation; always compute `customerId` atomically server-side when creating new customers; fix `CustomerDetailPage.tsx` DTO fields and add a 1-click **"Repeat Order"** CTA; fix `Page1Customer` immutable `bottomWearRecords` setter and `BottomNav` submit lock.
- **Affected Files & Modules:** `src/components/CustomerSearchModal.tsx`, `src/context/OrderContext.tsx`, `src/pages/Page1Customer.tsx`, `src/components/BottomNav.tsx`, `src/modules/customer/CustomerDetailPage.tsx`, `server/index.ts`, `server/repositories/customerRepository.ts`.
- **Database / API Dependencies:** `customers`, `customer_phones`, `GET /api/customers`, `POST /api/customers`.
- **Data Migration Requirements:** None (read-only audit confirmed `5,428` phone rows; keep existing historical rows intact and flag duplicate phones softly if any exist rather than failing existing records).
- **Security Implications:** Requires staff auth (`requireStaff`); eliminates 409 ID collisions and reduces customer record fragmentation.
- **Acceptance Criteria:** Searching any of the 4,236 customers (by name, ID, or phone) returns results in `< 300ms`; attempting to register a duplicate active `primaryPhone` prompts staff to select the existing profile instead.
- **Testing Method:** Integration tests in `tests/customerManagementMySQL.test.ts` for server search beyond row 50 + duplicate phone guard.
- **Rollback Considerations:** Pure API/UI lookup enhancement; preserves existing customer table schema.
- **Dependencies & Owner Decisions:** None.

### P1-2: Unify Piece-Level Tailor Wages in MariaDB & Capacity-Aware Assignment
- **Actual Business Problem:** Supervisors cannot see active piece load in `StitchingAllocationModal`; `expectedDate` defaults to `dueDate` leaving 0 QC buffer; wages split across `localStorage` (buggy bulk-pay & missing rework re-allocation) and manual category-level `"Sync Completed Jobs"` (`piecesCompleted: 1`).
- **Existing Implementation:** `src/modules/stitching/StitchingAllocationModal.tsx`, `StitchingDashboard.tsx`, `PieceRateWageLedger.tsx`, `src/context/OrderContext.tsx:2273-2382`, `server/routes/tailorWageRoutes.ts:114-181`.
- **Root Cause:** Dual storage (`localStorage` vs `SiteContent` JSON on category `ProductionJob`), wrong conditional hook placement in `StitchingAllocationModal.tsx:41`, and hardcoded `1` piece sync ignoring `garmentSpecs[].stitchingDetails`.
- **Proposed Change:** Add normalized Prisma `TailorWageEntry` & `TailorPayout` tables (or piece-level server ledger API) auto-populated on piece `READY_FOR_QC`, keyed by `(orderId, garmentIndex, allocationSeq)` (supporting rework re-allocation & actual piece rate); surface tailor live open-piece counts inside `StitchingAllocationModal` dropdown; default `expectedDate` to `dueDate - 2 days`; fix hook order (`L41`); sync payouts into `ErpExpense`; hide duplicate `ProductionJobsPanel` clutter on piece dashboards.
- **Affected Files & Modules:** `prisma/schema.prisma`, `server/routes/tailorWageRoutes.ts`, `src/modules/stitching/StitchingAllocationModal.tsx`, `PieceRateWageLedger.tsx`, `StitchingDashboard.tsx`, `CuttingDashboard.tsx`, `src/context/OrderContext.tsx`.
- **Database / API Dependencies:** New additive migration (`tailor_wage_entries`, `tailor_payouts`), `/api/erp/tailor-wages/*`, `/api/erp/analytics/production-capacity`.
- **Data Migration Requirements:** Additive schema migration only; backfill any existing `STAGE4_TAILOR_WAGE_LEDGER` entries cleanly on rollout.
- **Security Implications:** Removes authoritative financial wage ledger out of tamperable browser `localStorage` under `production` / `financial` RBAC.
- **Acceptance Criteria:** Assigning 3 blouse pieces at ₹300 and passing to QC generates ₹900 accrued wage cleanly without manual sync; paying 1 entry never marks other entries `Paid`; rework reallocation pays the new tailor separately.
- **Testing Method:** Automated integration tests in `tests/stage5WorkflowAndPipeline.test.ts` / new `tailorWageLedger.test.ts`.
- **Rollback Considerations:** Additive tables leave existing `SiteContent` & `Order` JSON untouched.
- **Dependencies & Owner Decisions:** **Owner Decision #2:** Reactivate active tailors (`T-001`..`T-004`, currently `active: 0`) via `/erp/tailors` when production resumes.

### P1-3: True `Stitching -> QC -> Trial -> Dispatch` Gate & Accounts/Reports Accuracy
- **Actual Business Problem:** Finishing stitching sets `READY_FOR_TRIAL` before QC inspects; `PUT /api/orders/:id` does not enforce `isOrderReadyForDispatch` server-side; `AccountsView` header ignores `period` & includes `CANCELLED` orders and lacks Refund/Override/TX-Receipt UI; `ReportsView` `THIS_QUARTER` returns all-time data and attributes payments to `orderDate` instead of `Payment.paymentDate`.
- **Existing Implementation:** `OrderContext.tsx:2273`, `server/services/orderMutationService.ts`, `src/modules/qc/QCInspectionModal.tsx`, `src/modules/accounts/AccountsView.tsx:60-62, 507-572`, `src/modules/reports/ReportsView.tsx:26-45, 196`.
- **Root Cause:** Status strings conflate QC and Trial; server mutation service checks classification but not `isOrderReadyForDispatch`; UI views ignore backend `paymentIntegrityService` (`REFUND`, `allowOverpayment`) and `financeBi` period endpoints.
- **Proposed Change:** Move stitching completion strictly to `READY_FOR_QC`, unlocking `READY_FOR_TRIAL` only after `QCInspectionModal` passes all 5 checks; enforce `isOrderReadyForDispatch` in `orderMutationService.ts`; wire `REFUND`, Manager Overpayment Override, and single-TX receipt print in `AccountsView`; fix `AccountsView` header KPIs & `ReportsView` `THIS_QUARTER` + `Payment.paymentDate` grouping + Cost-Missing Profit exclusion.
- **Affected Files & Modules:** `src/context/OrderContext.tsx`, `server/services/orderMutationService.ts`, `src/modules/qc/QCInspectionModal.tsx`, `src/modules/accounts/AccountsView.tsx`, `src/modules/reports/ReportsView.tsx`, `server/services/erpAnalyticsService.ts`.
- **Database / API Dependencies:** `orders`, `payments`, `erp_expenses`, `POST /api/erp/orders/:id/collect-payment`.
- **Data Migration Requirements:** None.
- **Security Implications:** Enforces server-side QC gate before `READY_FOR_DISPATCH`/`DELIVERED` and `financial`/`approve` RBAC on refunds/overrides.
- **Acceptance Criteria:** API `PUT /api/orders/:id` with `status: 'DELIVERED'` rejects un-QC'd pieces with `409`; `THIS_QUARTER` filters strictly current quarter; Accounts KPIs exclude `CANCELLED` orders and match selected period.
- **Testing Method:** Integration tests in `tests/stage5WorkflowAndPipeline.test.ts` & `tests/sprint3BusinessIntelligence.test.ts`.
- **Rollback Considerations:** Pure validation & UI query alignment; zero schema impact.
- **Dependencies & Owner Decisions:** Cost prices (`cost_price`) for catalog SKUs needed before Profit Margins activate cleanly.

### P1-4: Security Hardening (Eliminate `localStorage` Staff Tokens, Add Auth/Payment Rate Limits, Timing-Safe HMACs & CSP Enforce)
- **Actual Business Problem:** Staff JWT still written to `localStorage` alongside `HttpOnly` cookie; legacy `/api/auth/customer/register` skips OTP; `/api/auth/*`, `/api/commerce/auth/*`, and `/api/payment/*` lack rate limiting; Razorpay/OTP HMACs use `!==`; CSP runs report-only.
- **Existing Implementation:** `src/services/api.ts:4-26`, `server/middleware/auth.ts:267-289`, `server/routes/erpRoutes.ts:284-373`, `server/routes/customerAuthRoutes.ts`, `server/services/emailOtpService.ts:241`, `server/index.ts:92-129`.
- **Root Cause:** Transitional backwards-compat token storage kept in frontend; rate limiter wired only to older `/erpRoutes` paths; CSP policy incomplete for Razorpay.
- **Proposed Change:** Stop writing JWTs to `localStorage`/`sessionStorage` (`api.ts`, `ProductDetailPage`, `DesignStudioPage`, `SeoIntelligencePanel`) and rely strictly on `HttpOnly` cookies; retire legacy `/api/auth/customer/*` in favor of OTP-verified routes; apply sliding-window bounded rate limiting to all auth/OTP/payment endpoints; enforce `algorithms: ['HS256']` in `jwt.verify()`; replace `!==` digest compares with `crypto.timingSafeEqual`; switch CSP from `Report-Only` to enforcing after allowlisting Razorpay; purge PII file `src/data/initialCustomers.backup.ts` from source; move Express `25mb` JSON cap only to upload routes.
- **Affected Files & Modules:** `src/services/api.ts`, `src/public-site/ProductDetailPage.tsx`, `DesignStudioPage.tsx`, `server/middleware/auth.ts`, `server/middleware/commerceAuth.ts`, `server/routes/customer/customerAuthRoutes.ts`, `server/routes/commerceAuthRoutes.ts`, `server/services/emailOtpService.ts`, `server/index.ts`, `server/routes/erpRoutes.ts`, `src/data/initialCustomers.backup.ts`.
- **Database / API Dependencies:** `auth_sessions`, all auth & payment routes.
- **Data Migration Requirements:** None (`AuthSession` cookies already active in production with 235 rows!).
- **Security Implications:** Removes XSS token exfiltration, brute-force auth/OTP exposure, and timing side-channels.
- **Acceptance Criteria:** `localStorage` contains zero JWT keys post-login; >10 failed login attempts in window return HTTP `429`; enforcing CSP allows Razorpay modal without console violations.
- **Testing Method:** Automated security regression in `tests/stage02Security.test.ts` & `tests/phase9SeparationAuth.test.ts`.
- **Rollback Considerations:** Keep CSP report-only toggle env flag (`CSP_ENFORCE=true/false`) for safe rollout.
- **Dependencies & Owner Decisions:** Coordinate staff re-login note if older bookmarks used legacy `?portal=admin` token flows.

### P1-5: Fix Admin Settings Bugs & Storefront Customer Account UX
- **Actual Business Problem:** `EcommerceAdminSettingsPanel` resets COD to `false` on reload and fails to delete PIN codes; `CustomerAccountPage` breaks PIN autofill (`d.area.city` vs `d.city`), omits `commerceOrders` in Payments tab, and duplicates tailoring JSX.
- **Existing Implementation:** `src/components/EcommerceAdminSettingsPanel.tsx:38-41, 95`, `server/routes/customer/checkoutRoutes.ts:62-97`, `src/public-site/CustomerAccountPage.tsx:921-927, 1196-1299`.
- **Root Cause:** Contract mismatch between JSON wrapper `{ config }` and component state; missing `DELETE /api/commerce/admin/serviceable-pincodes/:pinCode`; property nesting typo in PIN autofill; copy-paste JSX block in `CustomerAccountPage`.
- **Proposed Change:** Unwrap `cd.config` cleanly, add `DELETE /serviceable-pincodes/:pinCode` endpoint (`checkoutRoutes.ts`), fix PIN autofill (`d.city`, `d.district`, `d.state`), deduplicate tailoring block & wire `commerceOrders` payments, and align default new product category in `EcommerceManagementView.tsx:81` with the 8 collections.
- **Affected Files & Modules:** `src/components/EcommerceAdminSettingsPanel.tsx`, `server/routes/customer/checkoutRoutes.ts`, `src/public-site/CustomerAccountPage.tsx`, `src/modules/ecommerce/EcommerceManagementView.tsx`.
- **Database / API Dependencies:** `site_contents` (`SERVICEABLE_PINCODES`, `COD_CONFIG`), `commerce_orders`, `commerce_payments`.
- **Data Migration Requirements:** None.
- **Security Implications:** `DELETE /serviceable-pincodes/:pinCode` gated behind `requireCommerceAuth` + `requireCommercePermission('website')`.
- **Acceptance Criteria:** Saving COD config & deleting a PIN persists across reload; entering PIN `600001` in address form fills `Chennai`, `Tamil Nadu`.
- **Testing Method:** API + component test coverage in `tests/stage5WorkflowAndPipeline.test.ts` / `tests/customerAuthCheckout.test.ts`.
- **Rollback Considerations:** Isolated UI/admin endpoint fixes.
- **Dependencies & Owner Decisions:** None.

---

## P2 — Customer Experience, Commerce Ops & Notification Automation

### P2-1: Unified Idempotent Lifecycle Notification Dispatcher (Email + Meta / WATI Adapter)
- **Actual Business Problem:** COD orders, payment receipts, online shipments, and online deliveries emit zero notifications; Stage 11 (`QC`) triggers `READY_FOR_DELIVERY` + `BALANCE_DUE` (even at `₹0` balance!); `DELIVER` sends `DISPATCHED` template; `productionNotificationService` never executes WhatsApp delivery; `prioritySchedulerService` checks wrong env var (`WHATSAPP_CLOUD_TOKEN`).
- **Existing Implementation:** `server/services/productionNotificationService.ts`, `whatsappBusinessService.ts`, `abandonedCartService.ts`, `prioritySchedulerService.ts:434`, `productionWorkflowRoutes.ts:195-207`, `src/components/OrderStageTickBar.tsx`.
- **Root Cause:** Disconnected call sites (`paymentIntegrityService`, `checkoutRoutes`, `commerceOpsRoutes`), premature QC-stage regex (`upperStage.includes('QC')`), missing `balanceDue > 0` check, dead `PAYMENT_RECEIPT` copy, and zero WhatsApp client execution inside `productionNotificationService`.
- **Proposed Change:** Create one unified `dispatchCustomerNotification()` interface backed by `NotificationLog` unique `idempotencyKey` + pluggable `WhatsAppProvider` (supporting existing Meta Cloud API OR **WATI API v3** adapter via env selection once approved); move customer ready alert strictly after `QC_APPROVAL` (`PACKING`/`READY`), separate `TRIAL_READY` & `ORDER_DELIVERED`, gate `BALANCE_DUE` on `balanceAmount > 0`, wire `PAYMENT_RECEIPT` into `paymentIntegrityService` & `OrderStageTickBar` logs, and fix `WHATSAPP_API_TOKEN` typo.
- **Affected Files & Modules:** `server/services/productionNotificationService.ts`, `whatsappBusinessService.ts`, `paymentIntegrityService.ts`, `prioritySchedulerService.ts`, `server/routes/productionWorkflowRoutes.ts`, `server/routes/customer/checkoutRoutes.ts`, `server/routes/commerceOpsRoutes.ts`.
- **Database / API Dependencies:** `notification_logs`, `orders`, `commerce_orders`, external SMTP & chosen WhatsApp provider API.
- **Data Migration Requirements:** None.
- **Security Implications:** Store WhatsApp/WATI Bearer token solely in `.env` server-side; verify incoming webhook signatures via `timingSafeEqual` over raw request body.
- **Acceptance Criteria:** Zero duplicate sends on retries; `BALANCE_DUE` never triggers when balance is `0`; `DELIVER` dispatches delivered template; test-mode WhatsApp adapter logs `SENT` with external `providerMessageId`.
- **Testing Method:** Mock HTTP provider + Vitest integration tests covering all 9 lifecycle events & idempotency dedupe.
- **Rollback Considerations:** Feature-flagged via provider env keys; degrades cleanly to SMTP + manual WhatsApp Web links.
- **Dependencies & Owner Decisions:** **Blocked on Owner Decision #1 & #7:** Owner must choose **Meta WhatsApp Cloud API vs WATI API v3** (`live-mt-server.wati.io/api/ext/v3`), supply token/endpoint, and approve template wording.

### P2-2: Unified Catalogue-Inventory Sync & CWH Handoff-to-Delivered Bridge
- **Actual Business Problem:** `EcommerceManagementView` edits omit `CommerceInventoryItem`; `ErpCommerceHandoff` stops at `DISPATCHED` without syncing `CommerceShipment` delivery or linking cleanly to ERP piece production.
- **Existing Implementation:** `server/routes/erpRoutes.ts`, `commerceOpsRoutes.ts:690-714`, `commerceRoutes.ts:31-41, 664`, `src/modules/erp/IncomingCommerceWorkView.tsx`.
- **Root Cause:** Incremental feature additions created parallel stock (`ProductVariant.stock` vs `CommerceInventoryItem`) and fulfillment (`ErpCommerceHandoff.productionStatus` vs `CommerceShipment.status`) tables without cross-sync.
- **Proposed Change:** Sync `CommerceInventoryItem` automatically on `erpRoutes` product save; add `DELIVERED` transition + courier tracking link inside `IncomingCommerceWorkView` and sync `CommerceShipment` `SHIPPED`/`DELIVERED` back to `CommerceOrder.status`.
- **Affected Files & Modules:** `server/routes/erpRoutes.ts`, `server/routes/commerceRoutes.ts`, `commerceOpsRoutes.ts`, `src/modules/erp/IncomingCommerceWorkView.tsx`.
- **Database / API Dependencies:** `product_variants`, `commerce_inventory_items`, `erp_commerce_handoffs`, `commerce_shipments`, `commerce_orders`.
- **Data Migration Requirements:** One-time SQL sync aligning existing `ProductVariant` rows with `CommerceInventoryItem`.
- **Security Implications:** Preserves strict ERP vs Commerce RBAC boundary across `CWH-*` API.
- **Acceptance Criteria:** Marking a shipment `DELIVERED` in Commerce Ops updates parent `CommerceOrder` & Tracking page cleanly.
- **Testing Method:** Expand `tests/commerceOperations.test.ts` and `tests/erpCommerceSeparation.test.ts`.
- **Rollback Considerations:** Reversible route handlers; existing tables intact.
- **Dependencies & Owner Decisions:** Confirm `/commerce/*` public availability & warehouse fulfillment SOP.

### P2-3: SEO Wiring (`SEO_PAGE_METADATA`), Single Clean JSON-LD & Mobile Hero LCP Fix
- **Actual Business Problem:** Admin SEO title edits never render live; duplicate `Product`/`FAQPage` JSON-LD emits across `<head>`; Home hero waits for uncached API calls; category tiles omit dimensions; footer newsletter is a fake no-op toggle.
- **Existing Implementation:** `seoGrowthRoutes.ts:452`, `seoService.ts`, `seoConfig.ts`, `HomePage.tsx:150-198, 282-298, 405`, `PublicFooter.tsx:26-31`, `index.html:21, 28-84`.
- **Root Cause:** Disconnected `SiteContent` read in `seoService`; additive script tags in React; `cache: 'no-store'` blocking LCP image; missing newsletter backend route.
- **Proposed Change:** Read `SEO_PAGE_METADATA` cleanly in SSR & client SEO with live audit scoring; deduplicate JSON-LD tags and enrich `Product` with reviews/return/shipping fields; render default preloaded `hero-fashion-group-4k.webp` (`fetchpriority="high"`) without pulse skeleton flash; add explicit `width`/`height` on category cards; wire newsletter subscription to `enquiries` / subscriber API; align official NAP (`LocalBusiness` phone/address) once confirmed.
- **Affected Files & Modules:** `server/services/seoService.ts`, `server/routes/seoGrowthRoutes.ts`, `src/utils/seoConfig.ts`, `src/public-site/HomePage.tsx`, `ProductDetailPage.tsx`, `PublicFooter.tsx`, `index.html`.
- **Database / API Dependencies:** `site_contents` (`SEO_PAGE_METADATA`), `enquiries`, `product_reviews`.
- **Data Migration Requirements:** None.
- **Security Implications:** Apply rate limiting & email validation on newsletter endpoint.
- **Acceptance Criteria:** Admin SEO metadata edit reflects immediately on curl HTML `<title>`; `Product` route outputs exactly `1` `Product` JSON-LD node; Home hero paints immediately on first render without API pulse delay.
- **Testing Method:** `tests/seoGrowthEngine.test.ts` + Lighthouse mobile audit (`>= 90` Performance / `100` SEO).
- **Rollback Considerations:** Pure frontend/SSR rendering optimization; zero schema impact.
- **Dependencies & Owner Decisions:** Owner must supply verified studio street address, public phone/WhatsApp, opening hours, and the `8` category banner images.

---

## P3 — Growth, Advanced Analytics & Post-Quantum / Enterprise Hardening

### P3-1: Keyword Product Slugs, Enriched Category Landing Pages & Local Service Content
- **Actual Business Problem:** Product URLs expose internal SKU IDs (`/products/EC-001`) instead of descriptive keywords; synthetic 1,000-keyword library lacks dedicated Tamil Nadu tailoring & collection landing content.
- **Existing Implementation:** `prisma/schema.prisma` (`CatalogProduct`), `seoService.ts:797-852`, `scripts/seo/generateSeoLibrary.ts`.
- **Root Cause:** `CatalogProduct` lacks a `slug` column; no CMS/editorial landing route exists beyond the 6 core info pages.
- **Proposed Change:** Add unique `slug` field to `CatalogProduct` with 301 redirects from legacy `/products/:productId`, add `<image:image>` sitemap extensions and dynamic `Collection` slugs to `/sitemap.xml`, and create authentic local service + fabric-care guide pages for Chennai, Coimbatore, Madurai, Erode & Salem.
- **Affected Files & Modules:** `prisma/schema.prisma`, `server/services/seoService.ts`, `src/public-site/PublicWebsite.tsx`, `src/utils/seoConfig.ts`.
- **Database / API Dependencies:** Additive `slug` column migration + unique index on `products`.
- **Data Migration Requirements:** Deterministic backfill script generating unique slugs from `product.name` + keeping `productId` 301 lookup fallback forever.
- **Security Implications:** None.
- **Acceptance Criteria:** `/products/<slug>` returns `200 OK` & canonical; old `/products/<productId>` issues `301` redirect cleanly.
- **Testing Method:** Route + sitemap regression tests in `tests/seoGrowthEngine.test.ts`.
- **Rollback Considerations:** Additive nullable-then-backfilled `slug` column; old IDs keep resolving.
- **Dependencies & Owner Decisions:** Owner editorial review of store story, craft notes, and regional service copy.

### P3-2: Cryptographic Agility & Post-Quantum Migration Program
- **Actual Business Problem:** Edge HTTPS relies on host default TLS without confirmed PQ hybrid key exchange; MariaDB cross-host connections lack pinned TLS; JWT lacks `kid` rotation & `algorithms` pin; long-lived customer PII backups sit unencrypted.
- **Existing Implementation:** `server/middleware/auth.ts`, `commerceAuth.ts`, `server/prisma.ts`, `server/services/backupService.ts`, `server/index.ts`.
- **Root Cause:** Standard pre-launch setup prioritized functional separation before infrastructure TLS/PQC hardening.
- **Proposed Change:** Enable Cloudflare/Hostinger TLS 1.3 hybrid `X25519MLKEM768` at edge + HSTS preload; enable TLS on `server/prisma.ts` MariaDB pool; upgrade JWT helpers to `kid`-versioned keys (`64+` byte entropy / `HS512` / explicit `algorithms` verify allowlist) ready for future FIPS 204 `ML-DSA`; encrypt all off-site DB/media backups with AES-256-GCM wrapped by versioned KEKs ready for FIPS 203 `ML-KEM-1024`.
- **Affected Files & Modules:** `server/middleware/auth.ts`, `commerceAuth.ts`, `server/prisma.ts`, `server/services/backupService.ts`, Hostinger/CDN TLS config.
- **Database / API Dependencies:** MariaDB SSL certificate config; backup manifest version metadata.
- **Data Migration Requirements:** None (`kid` rotation runs dual-verify seamlessly during 20m JWT transition).
- **Security Implications:** Directly neutralizes HNDL (Harvest-Now-Decrypt-Later) exposure on live customer sessions and archived backups without custom crypto.
- **Acceptance Criteria:** SSL Labs / CDN check confirms TLS 1.3 + `X25519MLKEM768` hybrid negotiation; MariaDB connection reports encrypted cipher; backup archive unreadable without KEK.
- **Testing Method:** Auth unit tests for dual-`kid` rotation + backup decrypt/restore dry-run on `u728224207_City_test`.
- **Rollback Considerations:** Dual-key verification prevents session outages; MariaDB SSL configurable via `DATABASE_SSL` flag.
- **Dependencies & Owner Decisions:** Confirm Hostinger / Cloudflare DNS & Edge TLS plan access.

---

## Practical 30 / 60 / 90-Day Rollout Sequence

| Horizon | Target Scope | Prerequisites / Owner Inputs Needed |
|---|---|---|
| **Days 1–30 (Stabilisation & Launch Readiness)** | 1. Deploy Stage 5 (`v5.0.0-rc1-20261206`) once Hostinger `.env` (`COMMERCE_JWT_SECRET`) & Hostinger media archive are completed + run live smoke tests.<br>2. Ship **P0 fixes**: Dispatch `collect-payment` ledger fix (`P0-1`), Printout 3 codes `18-23` & slash measurement persistence (`P0-5`), E-commerce variant/stock/address/custom-quote checkout fix (`P0-2`), Unified Order Tracking (`P0-4`), Razorpay verification/webhook (`P0-3`), Tailoring PII lock + `isLongDress` fix (`P0-6`), Backup scheduler lock (`P0-7`), `/policies/*` SSR `200` fix (`P0-8`).<br>3. Ship **P1-1** (live `CustomerSearchModal` + duplicate phone check) & **P1-5** (Admin COD settings & pincode delete). | • Hostinger hPanel / SSH access<br>• Razorpay keys + COD & PIN policy<br>• Catalogue selling prices (`44` `₹0` items), MRP, variant stock<br>• Legal policy approval |
| **Days 31–60 (Operational Excellence & Automation)** | 1. Ship **P1-2** (DB-backed piece-level Tailor Wage ledger + live capacity dropdown + due-2d buffer + remove `localStorage` wages).<br>2. Ship **P1-3** (True `Stitching -> QC -> Trial -> Dispatch` gate + server QC check + Accounts `REFUND`/override/receipt UI + `THIS_QUARTER` & `Payment.paymentDate` reports).<br>3. Ship **P1-4** (Remove `localStorage` staff tokens, rate limits across auth/OTP/payment, `timingSafeEqual`, enforce CSP).<br>4. Ship **P2-1** (Unified idempotent Email + Meta/WATI WhatsApp notification engine) & **P2-2** (Stock & Handoff-to-Delivered sync). | • Reactivate active tailors (`T-001`..`T-004`)<br>• Cost prices (`cost_price`) for profitability KPIs<br>• Choose **Meta Cloud API vs WATI v3** + templates<br>• Official store NAP details + 8 category banners |
| **Days 61–90 (Growth, AEO/GEO & PQC Hardening)** | 1. Ship **P2-3** (Wire `SEO_PAGE_METADATA`, clean JSON-LD, Home hero LCP `<1.8s` fix, working newsletter capture).<br>2. Ship **P3-1** (`CatalogProduct.slug` + 301s, `<image:image>` sitemap, Tamil Nadu city/bridal landing pages & craft guides).<br>3. Ship **P3-2** (Edge PQ Hybrid TLS `X25519MLKEM768`, MariaDB TLS, `kid`-rotated `HS512`/AES-256-GCM encrypted backups). | • Editorial sign-off on regional tailoring pages & studio imagery<br>• CDN/Edge DNS access for PQ TLS & HSTS preload |
