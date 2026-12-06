# GIRIRAJ CITY GARMENTS — STAGE 6 COMMERCE LAUNCH READINESS AUDIT

> **Strict Rule Followed:** Zero invented prices, size charts, stock quantities, delivery SLA promises, or business policies. Verified gaps below distinguish live production DB state from Stage 5 code (`v5.0.0-rc1-20261206`) and itemize every decision requiring owner sign-off.

---

## 1. Storefront Catalog & Product Completeness (Live DB Inspection)

Queried directly from `u728224207_City_garments` (`task-21202` & `task-21217`):

| Asset / Entity | Live DB State | Launch Impact & Verified Findings |
|---|---|---|
| **Categories (`8` Active)** | `Gagra Top`, `Skirt Top`, `Jean Top`, `Kurthi`, `Short Top`, `Long Top`, `Anarkali / Frock`, `Saree` | **All `8` categories have `banner_media_id: null`**. Admin default new product category in `EcommerceManagementView.tsx:81` uses `'Blouses'`, which is not one of the 8 collections. |
| **Products (`46` Total)** | `45` `PUBLISHED` (`1` `IN_STOCK`, `44` `MADE_TO_ORDER`); `1` `ARCHIVED` | **Pricing:** `44/45` published products have `price = 0` (**`Custom Quote`**); `1` `IN_STOCK` item is priced. **Cost Data:** `46/46` products have `cost_price = 0` or `null` (`0%` cost coverage -> gross margin cannot be computed yet). |
| **Gallery Images & Variants** | `45` `product_gallery_images`; **`1`** `product_variants` row (`commerce_inventory_items: 0`) | Only `1` product has a `ProductVariant` record in DB! Yet `ProductDetailPage.tsx` size guide, multi-variant selector, and `CommerceWorkspaceView` inventory tools assume variant/stock matrices exist. |
| **Media Storage Split** | `77` rows (`50` active, `27` soft-deleted) | `74` files present in local `.local_private_media` archive; `3` active private `ORDER_REFERENCE` files reside only on Hostinger server `MEDIA_STORAGE_ROOT`. |
| **Dual Catalog Admin Paths** | `erpRoutes` (`/api/catalog`) vs `commerceOpsRoutes` (`/api/commerce/*`) | `EcommerceManagementView` updates `CatalogProduct`/`ProductVariant` without syncing `CommerceInventoryItem`; `erpRoutes` `PATCH /catalog/:id` blocks `price <= 0` publish while `bulk-pricing` permits `price === 0` for `MADE_TO_ORDER`/`customQuote`. |

---

## 2. Critical Storefront & Checkout Launch Blockers (Verified Code Bugs)

| Severity | Defect & Exact Location | Operational Failure If Launched Unfixed |
|---|---|---|
| **P0** | **Variant, Size, Color & Price Adjustment Stripped at Checkout** (`CheckoutPage.tsx:184-187, 263, 690, 728, 768` & `server/routes/customer/shared.ts:144-163`) | `CheckoutPage` sends only `{ productId, quantity }`, discarding chosen `size`, `color`, and `variantSku`. `verifyCartAndPin` charges base `p.price` instead of `price + priceAdjustment`, defaults size to `'Standard'`, and **never checks `ProductVariant.stock`**. |
| **P0** | **`Custom Quote` (`price = 0`) Bag & Checkout Bypass** (`ProductCard.tsx:113-120`, `ProductQuickViewModal.tsx:55-63`, `shared.ts:147-163`, `readyToWearRoutes.ts:70`) | While `ProductDetailPage` hides `Add to Bag` on `₹0` items, cards and Quick View still allow adding `₹0` Custom Quote products to the cart, and checkout endpoints do not reject `price <= 0` items — enabling ₹0 COD orders or Razorpay `amountPaise <= 0` errors. |
| **P0** | **Order Tracking Returns `404` for Every Online Order** (`OrderTrackingPage.tsx:31-55`, `erpRoutes.ts:1722-1751`) | `/api/public/track?q=` searches **only ERP `prisma.order`** and completely ignores `prisma.commerceOrder` (`ONL-*`) and `prisma.erpCommerceHandoff` (`CWH-*`). Every online buyer clicking "Track Order" hits a `404`. |
| **P0** | **Checkout Omits Stock Deduction, `CommerceOrderAddress`, Status History & Revenue Ledger** (`checkoutRoutes.ts:119-191`, `paymentRoutes.ts:46-177`) | Orders persist delivery address only inside `specialInstructions` text; `CommerceOrderAddress`, `CommerceOrderStatusHistory`, `CommerceRevenueLedger`, and stock reservations (`ProductVariant.stock` / `CommerceInventoryItem`) remain empty, breaking `/api/commerce/admin/overview` revenue KPIs and risking overselling. |
| **P0** | **Razorpay Config, `amountPaise` Bug, Retry Handler & Stub Webhook** (`CheckoutPage.tsx:709`, `CustomerAccountPage.tsx:56-101`, `paymentRoutes.ts:31-38, 257-264`, `.env`) | Zero `RAZORPAY_*` keys configured locally; `CheckoutPage` reads `d.amountPaise` while server returns `amount`; Retry Payment modal has no `handler` calling `/api/payment/verify`; `/api/payment/webhook` checks re-serialized JSON HMAC and does nothing in DB; `Content-Security-Policy-Report-Only` omits Razorpay domains. |
| **P0** | **Custom Tailoring Broken + Unauthenticated PII Endpoints** (`TailoringPage.tsx:260`, `tailoringWorkflowRoutes.ts:38-44, 115-124, 223-241`) | `TailoringPage.tsx` hardcodes `const isLongDress = true` (forcing 13 Long Dress measurements onto Blouse/Kurti/Saree bookings) and renders static arrays instead of fetched `/api/public/tailoring/options`. Worse, `GET /api/public/tailoring/measurements|appointments|requests?phone=` leaks customer data to unauthenticated callers by phone number. |
| **P1** | **Customer Account & Admin Control Panel Bugs** (`EcommerceAdminSettingsPanel.tsx:38, 95`, `CustomerAccountPage.tsx:921, 1196-1299`, `ProductDetailPage.tsx:164`, `DesignStudioPage.tsx:104`) | Admin panel fails to unwrap `{ config }` (resetting COD enabled flag on reload) and calls non-existent `DELETE /serviceable-pincodes/:pinCode`. `CustomerAccountPage` renders tailoring requests twice and breaks pincode autofill (`d.area.city` vs top-level `d.city`). Reviews & Design Studio rely on missing `localStorage` tokens instead of `credentials: 'include'`. |
| **P1** | **HQ Handoff Stops at `DISPATCHED` & Disconnects Shipments** (`commerceRoutes.ts:31-41, 664`, `commerceOpsRoutes.ts:690-714`) | `IncomingCommerceWorkView` has no `DELIVERED` state, no foreign link to `CommerceShipment`, and shipment status updates in `commerceOpsRoutes` never update parent `CommerceOrder.status`. |

---

## 3. Mandatory Business Owner Inputs Required Before Commerce Go-Live

| # | Decision Area | Current Code / DB Default | Decision Required from Owner |
|---|---|---|---|
| **1** | **Pricing & Catalogue Split (`44` items at `₹0`)** | `44` published `MADE_TO_ORDER` SKUs priced at `0` (`Custom Quote`); `46/46` at `cost_price: 0`. | Provide selling prices + MRP + cost prices for every SKU meant for direct checkout, confirm which stay `Custom Quote`, and supply the 8 category banner images. |
| **2** | **Size Charts, Variants & Stock** | Static `S/M/L/XL` modal in PDP; only `1` `ProductVariant` row in DB. | Supply authoritative measurement tables per category (Blouse / Kurthi / Anarkali / Skirts) and actual ready-to-wear stock counts (`ProductVariant`). |
| **3** | **Razorpay Live Activation** | Keys absent locally; checkout shows `Payment On Hold` fallback. | Supply verified live/sandbox `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` and register webhook URL in Razorpay Dashboard. |
| **4** | **Cash on Delivery (COD) Policy** | `DEFAULT_COD_CONFIG.enabled = false` (`min: ₹500`, `max: ₹15,000`). | Confirm whether COD is enabled at launch, min/max rupee caps, PIN restrictions, and whether custom-tailored orders require advance payment (no full COD). |
| **5** | **PIN Serviceability & Delivery SLA** | `10` hardcoded cities (`6` TN: Chennai `600001`/`600017`, Erode `638001`, Coimbatore `641001`, Salem `636001`, Madurai `625001`; plus Bengaluru, Hyderabad, Mumbai, Delhi). | Define full serviceable PIN list (Tamil Nadu courier vs Pan-India) and official Made-to-Order + Ready-to-Ship turnaround days. |
| **6** | **Return, Exchange & Cancellation Policy** | Static text in `PolicyPage.tsx`; staff-only return endpoint (`commerceOpsRoutes`). | Approve final legal policy copy (return window, non-returnability of bespoke tailoring) and whether customers get a self-service cancel/return request UI. |
| **7** | **Messaging Provider (Meta vs WATI v3)** | Meta Cloud API `v19.0` service present (`WHATSAPP_*` unset); `0` WATI code; click-to-chat active. | Choose Meta WhatsApp Cloud API **or** WATI API v3 (`live-mt-server.wati.io/api/ext/v3`), supply credentials + approved template names, and choose auto vs manual triggers. |
| **8** | **`/commerce/*` Route Exposure** | Live production returns `404` on `/commerce/*`; present in `v5.0.0-rc1-20261206`. | Confirm exposing `/commerce/login` & `/commerce/dashboard` on the Stage 5 deployment. |
