# GIRIRAJ CITY GARMENTS — PUBLIC WEBSITE & CUSTOMER E-COMMERCE AUDIT

**Date:** December 30, 2026  
**Scope:** Public Website Pages, E-Commerce Catalogue, Product Detail Journey, Cart, Checkout, Customer Accounts, Order Tracking, and PWA (`src/public-site/*`, `src/utils/seoConfig.ts`, `server/routes/customer/*`, `server/routes/readyToWearRoutes.ts`, `public/*`).

---

## 1. Public Website Pages & Navigation

| Route | Component | Status | Evidence & Notes |
|---|---|---|---|
| `/` (`/home` -> `/`) | `HomePage.tsx` + `HomepageHero.tsx` | **COMPLETE** | Loads `/api/public/homepage`, `/api/public/storefront-config`, `/api/catalog`. Hero carousel, Trust Bar, Category Strip, Hanging Garment Rack, Runway, Collections, Editorials, Filterable All Products Grid, Bespoke Banner, Heritage Story, FAQ. |
| `/shop`, `/search` | `ShopPage.tsx` | **COMPLETE** | Multi-facet filters (category, price, color, fabric, occasion, embellishment, size, availability), sorting, natural language & synonym search (`/api/public/search`), quick view modal, recently viewed strip. |
| `/collections` | `CollectionsDirectoryPage.tsx` | **COMPLETE** | Lists 8 default collections + CMS curated collections (`GET /api/public/collections`). |
| `/collections/:slug` | `ShopPage.tsx` / `CollectionDetailPage.tsx` | **COMPLETE** | Fixed Dec 30: `CollectionsMegaMenu` and `PublicWebsite.tsx` now route standard category slugs (`gagra-top`, `kurthi`, `saree`, etc.) to filtered `ShopPage` instead of 404, while custom CMS collection slugs route to `CollectionDetailPage` and survive browser refresh (`seoConfig.ts:312-322`). |
| `/products/:id` | `ProductDetailPage.tsx` | **COMPLETE** | Multi-image gallery, 50%–300% zoom lightbox, variant size/color/SKU selection, live stock badge, PIN serviceability check, customer reviews, size guide modal, related products, sticky mobile CTA, Product JSON-LD. |
| `/custom-tailoring` | `Page1Customer.tsx` (`publicOnlineMode`) | **PARTIALLY IMPLEMENTED** | 5-step public intake (Details → Garments → Photos → Customization Studio → Review) saves to `POST /api/public/tailoring/requests`. Hardcodes `OWN_FABRIC` and `IN_STORE` measurement method (online measurement input & GCG fabric picker remain in legacy `TailoringPage.tsx`). |
| `/custom-tailoring/appointment` | `TailoringAppointmentPage.tsx` | **COMPLETE** | Persists appointments via `POST /api/public/tailoring/appointments`. |
| `/design-studio`, `/design-studio/my-designs` | `DesignStudioPage.tsx` | **PARTIALLY IMPLEMENTED** | Live quote (`POST /api/public/tailoring/quote`) and saves to `/api/designs`, but "Proceed to Tailoring" context is not passed into `Page1Customer`, and `/api/designs` is separate from `/api/public/tailoring/saved-designs`. |
| `/about`, `/contact`, `/bulk-enquiry`, `/faq` | `InfoPages.tsx` | **COMPLETE** | Contact & Bulk Enquiry persist to MariaDB via `POST /api/enquiries` with honeypot protection. FAQ includes search, topic pills, and `FAQPage` JSON-LD. |
| `/policies/*`, `/privacy`, `/terms` | `PolicyPage.tsx` | **COMPLETE** | All 6 policies live (Privacy, Terms, Shipping, Return & Refund, Cancellation, Custom Tailoring). Fixed Dec 30: `/privacy` & `/terms` mapped in `seoConfig.ts` and `seoService.ts`, and `CustomerAccountPage.tsx` links updated to canonical `/policies/*` paths. |
| `/track-order`, `/track` | `OrderTrackingPage.tsx` | **COMPLETE** | Queries `GET /api/public/track?q=` across `Order`, `CommerceOrder`, and `ShopOrder` with 7-stage visual timeline. |
| `/wishlist` | `WishlistPage.tsx` | **PARTIALLY IMPLEMENTED** | Functional client-side (`localStorage`), not yet synced to `commerce_wishlists` DB table across devices. |
| `/offers` | — | **NOT IMPLEMENTED** | No dedicated offers/deals page (promotional coupons not yet built). |

---

## 2. Cart, Checkout & Payment Hold Verification

- **Cart (`CartDrawer.tsx`, `InfoPages.tsx` `CartPage`):** Add, quantity update, remove, clear, notes, subtotal calculation, and login merge (`POST /api/cart/merge`) work cleanly. Ongoing post-login cart mutations remain `localStorage`-first (not calling `POST/PUT/DELETE /api/cart/items` on every click).
- **Checkout (`CheckoutPage.tsx`, `server/routes/customer/checkoutRoutes.ts`, `readyToWearRoutes.ts`):**
  - Step 1 validates customer details, saved addresses (`GET /api/customer/addresses`), and 6-digit PIN serviceability (`POST /api/serviceability/check`).
  - **No-Online-Payment Hold Enforced (Dec 30):** `ONLINE_PAYMENTS_ENABLED` / `PAYMENTS_ENABLED` defaults to `false`. `GET /api/checkout/config` returns `{ razorpayConfigured: false, onlinePaymentsEnabled: false, paymentOnHold: true }`. All Razorpay endpoints (`/api/payment/create`, `/api/payment/verify`, `/api/payment/webhook`, `/retry-payment`, `/create-advance-order`, `/pay-advance`) reject requests with `503 ONLINE_PAYMENTS_DISABLED` even if keys are present.
  - **Checkout Draft (`PAYMENT_ON_HOLD`):** `POST /api/public/checkout/prepare` persists resumable drafts cleanly.
  - **COD (`POST /api/checkout/create-order`):** Disabled by default (`DEFAULT_COD_CONFIG.enabled = false`). Fixed Dec 30: `CheckoutPage.tsx` now sends `credentials: 'include'` and clears cart via `onClearCart()` on COD success, and backend COD min/max threshold persistence (`minOrderValue`/`maxOrderValue`) is fixed.
- **Pricing / Coupons / Tax:** Server-side `POST /api/public/cart/validate` verifies prices & stock atomically from MariaDB. Coupon code redemption (`CommerceCoupon`) and dynamic shipping/GST calculator lines are not yet implemented.

---

## 3. Customer Accounts (`CustomerAccountPage.tsx`)

- **Complete:** Email + strong-password registration with Email OTP verification, login with 90-day rotating refresh cookies (production `requireAuth` bug fixed Dec 30!), multi-step forgot/reset password, change password, multi-device session revocation (`CustomerSecuritySessionsPanel`), verified mobile number change via SMS OTP, WhatsApp consent preferences (`CustomerWhatsAppConsentPanel`), saved addresses (list/add/set default/delete), order history (`GET /api/customer/orders`), and tailoring quotation approval/revision/rejection.
- **Partial / Pending:** Order detail expansion (line items & invoice download inside `/account/orders/:orderId`), self-service cancellation & return request UI, editing an existing saved address in place, SMS OTP on login/register screen, and Google Sign-In (`GOOGLE_CLIENT_ID` unset).

---

## 4. PWA Verification

- `public/manifest.webmanifest` (192px, 512px, maskable 512px, 3 shortcuts) and `public/icons/*` verified present and served (`HTTP 200`).
- `public/sw.js` (`gcg-pwa-static-v2`) safely excludes `/api/*`, `/erp*`, `/staff*`, `/commerce-admin*` and serves `public/offline.html` on offline navigation failure.
- `PWAInstallPrompt.tsx` + `usePWAInstall.ts` handle install prompt, iOS guide, snooze, and update notification cleanly.
- Web Push (`pwaPushRoutes.ts`) is **BLOCKED** pending VAPID keys and a server push dispatcher.
