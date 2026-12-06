# GIRIRAJ CITY GARMENTS — STAGE 6 BUSINESS WORKFLOW MAP (WALK-IN ERP VS E-COMMERCE HQ)

> **Separation Principle:** Walk-in counter orders remain distinct in **Front Desk (`orders`)**, whereas public e-commerce orders originate in **Storefront (`commerce_orders`)** and flow centrally into **HQ E-Commerce Fulfilment / `CWH-*` Handoff**, sharing only single-truth Production, QC, Accounts, and Media rails where appropriate.

---

## 1. Walk-In Garments Workflow (Current vs Target Operational Flow)

### Current As-Is Friction Map
1. **Customer Registration & Intake (`Page1Customer.tsx`, `OrderContext.tsx`):**
   - Counter searches customer -> `CustomerSearchModal` searches only 50 cached customers (missed matches cause re-entry or 409 ID collisions; duplicate phone numbers are allowed across different customer IDs).
   - Selects `BLOUSE` or `KURTHI` (`cuttingOrderType` mandatory) + garment quantities + bottom wear (`Page1Customer.tsx` mutates `bottomWearRecords` directly).
   - Navigates to **Step 2 (`Page2Measurements.tsx`)**: enters unit (`in`/`cm`), measurements, and `T1`–`T7` / `S1`–`S5`. For unregistered customers, `T1–T7/S1–S5` live only in component state; slash fractions (`"5/13"`) are wiped to `''` upon DB reload via `toOrderDTO`.
   - Navigates to **Step 3 (`Page3BillingPayment.tsx`)**: billing rows reset if specs change (`syncGarmentSpecsFromQuantities`); advance payment triggers `persistOrderToDatabase` first and `api.recordPayment` second (non-atomic on network failure); `BottomNav` submit bypasses `isSubmitting` double-click guard.
2. **Cutting Workspace (`CuttingDashboard.tsx` -> `CuttingOrderDetailPage.tsx`):**
   - Cutting operator sees **two stacked queues** (`ProductionJobsPanel` category jobs + `savedOrders` piece queue).
   - Unclassified legacy orders (`null` type) correctly halt behind a classification modal.
   - Operator fills unlabeled `mid_box1..5` / `fc_box1..3` inputs and prints 3-part A4 workshop pack + A6 slip. **Critical Print Bug:** Printout 3 (`GarmentConversionPrint.ts`) still pulls pre-renumber measurement codes `16..21` instead of `18..23`, printing wrong labels and dropping `22 Front Neck` & `23 Back Neck`.
3. **Stitching (`StitchingDashboard.tsx` -> `StitchingAllocationModal.tsx` -> `PieceRateWageLedger.tsx`):**
   - Two competing queues again; tailor dropdown omits live piece load; `expectedDate` defaults to customer `dueDate` with 0 QC buffer.
   - Wages fragment into **browser-only `localStorage`** (`OrderContext`) vs **manual `"Sync Completed Jobs"`** (`tailorWageRoutes.ts` hardcoding `1` piece per job!). Paying one entry in client ledger wrongly marks *all* of a tailor's entries `Paid`.
4. **QC, Trial & Dispatch (`QCDashboard.tsx` -> `QCInspectionModal.tsx` -> `DispatchDashboard.tsx` -> `DispatchHandoverModal.tsx`):**
   - Stitching completion sets `order.status = 'READY_FOR_TRIAL'` before QC runs!
   - QC Pass updates `order.garmentSpecs[].qcDetails` without updating 15-stage `PROD_WF_*` state; QC Rework has no photo evidence or wage holdback link.
   - At Handover, `DispatchHandoverModal` **pre-checks customer verification (`true`)** and calls `OrderContext.recordDispatch`, which writes `amountPaid` onto `Order` without inserting a `Payment` row (`TX_SUM_MISMATCH`!).
   - Dispatch `Send WhatsApp` opens manual browser link instead of logged API message (`OrderStageTickBar` doesn't log to `notificationHistoryJson`).

### Recommended Proposed Walk-In Flow (Preserving 3-Step Counter UI & Human Approvals)
```
[Counter Search (Live Server Search + Exact Phone Dedupe)]
   └──► [Step 1: Intake (BLOUSE/KURTHI + Garment Qtys + Immutable BottomWear)]
          └──► [Step 2: Measurements (Preserve Raw Fractions + Ad-Hoc T1-T7/S1-S5)]
                 └──► [Step 3: Billing & Atomic Advance (Lock Double-Click + Linked Payment)]
                        └──► [Cutting Queue (Single Unified View + Fixed 18-23 Printout 3)]
                               └──► [Stitching (Capacity-Aware Tailor Select + Auto Trial/QC Buffer Date)]
                                      └──► [QC 5-Point Inspection (Human Pass/Rework -> Photo on Defect)]
                                             └──► [Trial Ready (ONLY after QC Pass) -> Trial Approval]
                                                    └──► [Dispatch & Balance (Human Sign-Off Checkbox + Transactional collect-payment)]
                                                           └──► [Delivery Complete + Logged Receipt / Notification]
```
*Mandatory Human Approval Gates (Never Automated):* Reclassification of order garment type; QC 5-point Pass/Rework decision; Balance collection / Refund / Overpayment override; Customer trial & dispatch handover confirmation.

---

## 2. Public E-Commerce & HQ Centralized Fulfilment Workflow

### Current As-Is Friction Map
1. **Discovery (`HomePage` -> `ShopPage`/`Collections` -> `ProductDetailPage`):**
   - Visitors browse `45` published products across `8` categories (`44` `MADE_TO_ORDER` at `₹0` Custom Quote, `1` `IN_STOCK` priced SKU; all `8` categories have `banner_media_id: null`).
   - `ProductCard` & `ProductQuickViewModal` still let shoppers add `₹0` Custom Quote items to bag.
2. **Bag & Checkout (`CartDrawer` -> `CheckoutPage` -> `/api/checkout/*` or `/api/payment/*`):**
   - `CheckoutPage` strips `variantSku`, `size`, `color`, and variant price adjustment before sending payload to server. `verifyCartAndPin` charges base `p.price`, ignores `ProductVariant.stock`, stores delivery address only inside `specialInstructions` (leaving `CommerceOrderAddress` blank), and omits `CommerceRevenueLedger` + stock deduction.
   - Razorpay keys aren't set; `paymentRoutes.ts` vs `CheckoutPage.tsx` mismatches `amount` vs `amountPaise`; Razorpay webhook `/api/payment/webhook` is an empty stub; `/api/public/track` returns **404** on every `ONL-*` commerce order!
3. **Custom Tailoring Split-Brain:**
   - `TailoringPage.tsx` hardcodes `isLongDress = true` (forcing 13 Long Dress fields onto Blouse/Kurti/Saree requests) and ignores fetched `/api/public/tailoring/options`.
   - Three unlinked stores exist (`erpRoutes` `TLR-*`, `tailoringWorkflowRoutes` `TRQ-*` with unauthenticated phone lookup, `DesignStudioPage` `SAVED_DESIGN` broken on missing `localStorage` token).
4. **HQ Centralised Management (`CommerceWorkspaceView` -> `IncomingCommerceWorkView`):**
   - `Commerce` Admin confirms `ONL-*` -> manual `SEND TO ERP` -> `CWH-*` handoff in `IncomingCommerceWorkView` -> stops at `DISPATCHED` without linking to `CommerceShipment` delivery (`DELIVERED`) or ERP piece production jobs.

### Recommended Proposed E-Commerce + HQ Flow
```
[Storefront (Cached Hero LCP + Verified Catalog/Pricing/Stock)]
   ├──► [Ready-to-Wear / Priced MTO]: Variant Size/Color/Price Preserved in Cart ->
   │       [Checkout (PIN + COD Policy + Fixed Razorpay / Ledger / Stock Reserve)] ->
   │       [Commerce Order (ONL-*)] -> [Unified Order Tracking (/track-order)]
   │
   └──► [Custom Quote (₹0) / Bespoke Tailoring]: Blocked from ₹0 Bag Checkout ->
           [Garment-Specific Fit & Options Quote Request (Auth-Protected)] ->
           [HQ Pricing Review -> Customer Payment Link / Booking Confirmation]

[HQ Central Fulfilment]: [Commerce Order Confirmed] -> [CWH Handoff + Sync'd Shipment] ->
   [Production Milestones] -> [QC Pass] -> [Shipped -> Delivered] -> [Logged Email/WA Receipt]
```

---

## 3. Lifecycle Notification Map (Domain 8 Audit)

| Lifecycle Stage | Current Live Behavior | Critical Gap Found | Target Behavior (After Owner Provider Decision) |
|---|---|---|---|
| **Order Confirmation** | SMTP email on Razorpay verify only; manual WA button at Front Desk; none for COD/Tailoring. | Online COD & Tailoring orders silent. | Idempotent Email (+ optional WA) on COD, Razorpay & Tailoring confirmation. |
| **Payment Receipt** | Dead template in `productionNotificationService.ts`; `paymentIntegrityService` never triggers it. | Dispatch & Accounts payments produce no automatic digital receipt. | Auto-send receipt + PDF/link on verified `Payment` insert (Accounts, Dispatch, Online retry). |
| **Cutting Status** | Handoff `PATCH` sends email (`ONL-*`); ERP relies on manual WA link. | `productionNotificationService` never calls `sendServerWhatsAppNotification`; `OrderStageTickBar` doesn't log WA opens. | Unified `dispatchNotification()` respecting configured Email/WA channel + logging every manual/auto send to `NotificationLog`. |
| **Stitching Status** | Handoff `PATCH` sends email; ERP internal JSON queue only. | Tailoring SLA/reallocation changes silent to customer. | Optional milestone update + internal tailor alert on allocation/overdue. |
| **QC Completion** | Stage 11 (`QC`) fires `READY_FOR_DELIVERY` prematurely (`productionWorkflowRoutes.ts:198`). | Fires before `QC_APPROVAL` (12) and `PACKING` (13). | Fire `QC_PASSED` internal/ready alert only after `QC_APPROVAL` human pass. |
| **Trial Readiness** | Code checks `upperStage.includes('TRIAL')`, but no trial stage exists in master 15 stages. | Dead trigger; stitching sets `READY_FOR_TRIAL` before QC! | Separate explicit `TRIAL_READY` gate strictly **after QC Pass** when trial is required. |
| **Balance Due** | Fires on `QC`/`READY` **without checking `balanceDue > 0`**! | Sends `Balance Pending: ₹0` to settled customers. | Gate strictly on `balanceAmount > 0` after QC Approval. |
| **Dispatch** | Handoff & 15-stage fire Email; `/commerce/ops/fulfilment` sends nothing. | Online shipments (`CommerceShipment`) silent on courier dispatch. | Fire Email/WA with courier tracking number on `SHIPPED` / `HANDOVER`. |
| **Delivery** | 15-stage matches `DELIVER` and sends **`DISPATCHED`** email (`L201`); Handoff lacks `DELIVERED`. | Wrong template sent on ERP delivery; online delivery silent. | Distinct `ORDER_DELIVERED` template + feedback/review link. |
