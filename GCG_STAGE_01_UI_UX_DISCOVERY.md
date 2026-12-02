# GIRIRAJ CITY GARMENTS — STAGE 01: UI/UX & WORKFLOW DISCOVERY
**Mode:** Read-Only Discovery Audit  
**Visual Breakpoint Inspection (`1440px`, `1280px`, `768px`, `390px`):** `NOT EXECUTED` (automated browser screenshot inspection was not run in this read-only pass; findings below are strictly code-verified from JSX/CSS inspection).

---

## 1. Brand & Design System Audit (Code-Verified)
- **Public Palette (`src/public-site/luxuryTheme.css`):** Burgundy `#571B2A`, Deep Burgundy `#3E111E`, Ivory `#F8F5EF`, Gold `#B99A67`, White `#FFFFFF`, Text `#292625`, Secondary `#625C57`, Border `#DED5CA`.
- **Typography:** `DM Serif Display` + `DM Sans` loaded non-blocking in `index.html`.
- **ERP Separation:** ERP retains its distinct plum/lavender identity (`#70416F` / `#F5F1F7`).
- **Confirmed UI/UX Inconsistencies:**
  1. **P2 — Mixed Button & Border-Radius Language:** `InfoPages.tsx` uses `rounded-3xl` cards and `rounded-full` pill buttons (`BulkEnquiryPage`, `AboutPage`, `ContactPage`, `CartPage`), while `PublicHeader.tsx`, `PublicFooter.tsx`, `FAQPage`, and `NotFoundPage` use sharp editorial borders (`rounded-none` / `rounded-sm`).
  2. **P2 — Placeholder Contact Details (`InfoPages.tsx:169-185`):** `ContactPage` displays literal placeholder text `"Giriraj City Garments (Update verified store address in settings)"`, `"Available during studio working hours"`, and `"Contact via enquiry form"`.
  3. **P2 — Footer Policy Links Point to `/about` (`PublicFooter.tsx:126-136`):** `Privacy Policy`, `Terms & Conditions`, and `Refund Policy` are `<button>` elements that all navigate to `AboutPage` instead of dedicated policy sections/pages.
  4. **P2 — Mega-Menu & Mobile Drawer Links Use `<button>` Instead of `<a href>` (`PublicHeader.tsx:215-299`):** Top-level desktop nav links are crawlable `<a href>`, but mega-menu category links and mobile drawer items still use `<button>`.
  5. **P2 — Missing Breadcrumb UI Component on Interior Public Pages:** `BreadcrumbList` JSON-LD is emitted in `<head>`, but visible `<nav aria-label="Breadcrumb">` UI is not consistently rendered on `ShopPage`, `ProductDetailPage`, `TailoringPage`, `DesignStudioPage`, and `FAQPage`.

---

## 2. Customer Workflow Discovery (Code-Verified)
- **Shopping (`Home` → `Shop` / `Collections` → `ProductDetail` → `Cart` → `Checkout`):**
  - Cart and wishlist persist in `localStorage` (`gcg_public_cart_v1`, `gcg_public_wishlist_v1`).
  - **Gap:** Search query and sort filters in `ShopPage.tsx` do not sync to URL query params (`?q=&sort=`).
- **Custom Design Studio (`DesignStudioPage.tsx`):**
  - Preserves garment, silhouette, fabric, colour, front/back neck, sleeve, length, border, lining, embellishments, Front/Back/Side preview, save/edit, and handoff to `TailoringPage`.
- **Guided Tailoring (`TailoringPage.tsx`):**
  - Full guided flow with measurement profiles, quotation, advance payment, and order tracking handoff.
- **Order Tracking (`OrderTrackingPage.tsx`) & Account (`CustomerAccountPage.tsx`):**
  - Order tracking works by order/bill number; `/account/orders/:orderId` does not yet auto-expand the specific order details on load.
