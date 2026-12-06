# GIRIRAJ CITY GARMENTS — STAGE 6 E-COMMERCE COMPLETION REPORT

**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation`  

---

## 1. Completed E-Commerce Workstreams

### Variant Pricing, Stock Guards & ₹0 Custom Quote Blocking
- **`server/routes/customer/shared.ts` (`verifyCartAndPin`, `applyOrderInventoryAndLedgerTx`):**
  - Resolves selected `ProductVariant` via `variantSku` or `(size, color)` and calculates server-authoritative unit pricing as `Number(product.price) + Number(variant.priceAdjustment)`.
  - Blocks `unitPrice <= 0` items with HTTP `400` (`code: 'CUSTOM_QUOTE_REQUIRED'`) so bespoke quote pieces cannot enter direct payment checkout.
  - Enforces `IN_STOCK` variant availability and atomic transactional stock decrement (`productVariant.updateMany` guarded by `stock >= quantity`), plus best-effort `CommerceInventoryItem` sync (`onHandQty` / `reservedQty`).
- **`server/routes/readyToWearRoutes.ts`:** Blocks `unitPrice <= 0` Custom Quote items in `validateCartItems()`.
- **Storefront UI (`src/public-site/ProductCard.tsx`, `ProductQuickViewModal.tsx`, `ProductDetailPage.tsx`, `CheckoutPage.tsx`):**
  - Blocks "Add to Bag" actions for `price <= 0` Custom Quote listings, includes `SKU: ${activeVariant.sku}` metadata in variant selection, parses variant fields cleanly at checkout, and captures marketing attribution parameters (`source`, `medium`, `campaign`, `landingPage`).
  - Removed legacy `localStorage` auth token fallbacks from `ProductDetailPage.tsx` and `DesignStudioPage.tsx` in favor of `credentials: 'include'` HTTP-only cookies.

### Server Cart Persistence & Recovery Automation (Workstream G)
- **`server/routes/customer/cartRoutes.ts`:**
  - `GET /api/cart`, `POST /api/cart/merge`, `POST /api/cart/items`, `PUT /api/cart/items/:id`, `DELETE /api/cart/items/:id` now validate live `CatalogProduct` + `ProductVariant` stock and `priceAdjustment`, block `₹0` items, and upsert `prisma.commerceCart` (`status: 'ACTIVE'` / `'CONVERTED'`).
- **`server/services/abandonedCartService.ts`:**
  - `runAbandonedCartRecoverySweep()` scans both `prisma.commerceCart` and legacy `SiteContent` `CUSTOMER_CART` rows, marks converted orders as `CONVERTED`, tracks `abandonedReminderSentAt` & `reminderCount`, and logs deduplicated notifications in `NotificationLog`.
  - Added `runPostDeliveryReviewInviteSweep()` querying `CommerceOrder` rows `>= 48h` post-`DELIVERED`, checking `canSendWhatsApp(..., 'MARKETING')` opt-out rules, and recording idempotent invites in `PostDeliveryReviewInvite`.

### Newsletter & Customer Account Fixes
- **`server/routes/customer/commerceAutomationRoutes.ts` + `src/public-site/PublicFooter.tsx`:**
  - Added `POST /api/public/newsletter/subscribe` and `GET /api/public/newsletter/unsubscribe/:token`, plus admin list/trigger endpoints under `/api/commerce/admin/...`.
  - Wired the storefront footer signup form to `POST /api/public/newsletter/subscribe` with loading and inline error handling.
- **`src/public-site/CustomerAccountPage.tsx`:**
  - Fixed pin-code autofill to read top-level `{ city, district, state }` (with `d.area?.*` fallback).
  - Removed duplicate second rendering of the tailoring requests list and passed `credentials: 'include'` on tailoring GET calls.

### Unified Public Order Tracking & Custom Tailoring Fixes
- **`server/routes/erpRoutes.ts` (`GET /api/public/track`):**
  - Resolves both ERP `Order` records and Online `CommerceOrder` (`ONL-*`) records, returning non-PII `status`, `paymentStatus`, `fulfillmentStatus`, sanitized `shipment` (`carrier`, `trackingNumber`), and `milestones` (`status`, `fromStatus`, `note`, `createdAt`) with zero customer phone/email/address leakage.
- **`server/routes/tailoringWorkflowRoutes.ts`:**
  - Locked phone-scoped tailoring GET endpoints (`/public/tailoring/measurements`, `/appointments`, `/requests`, `/requests/:requestId`) behind `requireAuth` and customer phone authorization to block IDOR enumeration.
  - Added `POST /public/tailoring/requests/:requestId/pay-advance` referencing configurable `TailoringSettings.advancePercentage`.
- **`src/public-site/TailoringPage.tsx`:**
  - Replaced hardcoded `const isLongDress = true;` with `/long|anarkali|gagra|skirt|frock|gown/i.test(String(garment || ''))`.
