# GIRIRAJ CITY GARMENTS — CUSTOMER-SIDE UX & TECHNICAL AUDIT (PHASE 0)

**Repository:** `E:\Garments`  
**Git Branch:** `feat/wati-whatsapp-automation` (`371309b`, Stage 5 tag `v5.0.0-rc1-20261206` preserved)  
**Target Scope:** Customer-facing storefront (`src/public-site/**` + `index.html` font link) ONLY. Zero ERP or backend changes.

---

## 1. Customer-Facing Route Map (`src/public-site/PublicWebsite.tsx`, `src/utils/seoConfig.ts`)

| Route Pattern | Component | Purpose |
|---|---|---|
| `/` | `HomePage` | Luxury storefront homepage, hero, collections, new arrivals, tailoring promo, trust |
| `/shop` | `ShopPage` | Filterable & searchable product catalogue |
| `/collections` | `CollectionsDirectoryPage` | All 8 garment collections directory |
| `/collections/:slug` | `CollectionDetailPage` | Category/collection landing & filtered products |
| `/products/:idOrSlug` | `ProductDetailPage` | PDP with gallery, variant selector, stock/price, PIN check, size guide, reviews |
| `/cart` | `CartPage` + `CartDrawer` | Shopping bag & quick slide-over drawer |
| `/checkout` (+ `/checkout/:step`) | `CheckoutPage` + `PublicAddressForm` | Multi-step address, PIN serviceability, COD & Razorpay checkout |
| `/login`, `/register`, `/account/*` | `CustomerAccountPage` (+ `CustomerSecuritySessionsPanel`, `CustomerWhatsAppConsentPanel`) | Email OTP auth, profile, address book, online orders, tailoring requests, passwords |
| `/track-order` | `OrderTrackingPage` | Unified ERP + `ONL-*` non-PII milestone tracker |
| `/custom-tailoring` | `TailoringLandingPage` & `TailoringPage` | Bespoke garment customization, measurements (`LongDressMeasurementSection`), quote submission |
| `/tailoring/appointments` (+ `/tailoring-appointments`) | `TailoringAppointmentPage` | Studio fitting appointment booking |
| `/design-studio` (+ `/design-studio/*`) | `DesignStudioPage` + `GarmentPreviewCanvas` | Interactive silhouette/fabric/work customizer |
| `/wishlist` | `WishlistPage` | Saved wishlist grid |
| `/about`, `/contact`, `/bulk-enquiry`, `/faq` | `InfoPages` | Brand heritage, boutique contact, bulk orders, tailoring FAQ |
| `/policies/:slug` | `PolicyPage` | 6 policy pages (Privacy, Terms, Shipping, Return/Refund, Cancellation, Custom Tailoring) |
| Floating Widget | `PublicAssistantWidget` | Grounded AI shopping & policy assistant |

---

## 2. Identified UX, Visual, Typography, Responsive & Accessibility Findings

1. **Typography Token Conflict (High Impact):**
   - `src/styles/tokens.css` sets `--font-primary: "EB Garamond", ...` and aliases `--gcg-font-sans: var(--font-primary)` (`L21`), while `index.html` only loads `EB Garamond` and `Material Symbols Outlined` without a clean sans-serif font (`DM Sans`).
   - Result: Body text, prices (`₹`), form inputs, filter chips, and uppercase micro-labels render in `EB Garamond` instead of a clean legible sans-serif, reducing numeric clarity and UI contrast.
   - **Safe Fix (ERP-Isolated):** Load `DM Sans` in `index.html` and override `--gcg-font-sans` strictly inside `.luxury-root` (`src/public-site/luxuryTheme.css`) so ERP screens remain untouched.
2. **Inconsistent Per-Page Surfaces & Component Primitives:**
   - Buttons, inputs, cards, tabs, badges, alerts, and empty/loading states are styled inline with ad-hoc Tailwind utility combinations (`rounded-[4px]`, `rounded-xl`, `rounded-full`, `#FBF9F5`, `#FAFAF8`, `#E8E3DA`) across `HomePage`, `ShopPage`, `ProductDetailPage`, `CheckoutPage`, `TailoringPage`, and `CustomerAccountPage`.
   - **Fix:** Introduce `src/public-site/components/LuxuryUI.tsx` implementing a single reusable customer-side component kit with standardized radius (`6–8px` controls/buttons, `8–12px` cards, `12–16px` panels/modals), approved palette (`#171717`, `#0D0D0D`, `#F7F5EF`, `#EEEAE1`, `#C8B88A`, `#FFFFFF`), and consistent focus rings.
3. **Mobile & Tablet Ergonomics:**
   - Long horizontal filter/tab bars on `ShopPage` and `CustomerAccountPage` need crisp horizontal scroll pills / responsive grids without horizontal page overflow (`375px–768px`).
   - Sticky/glassmorphic header (`PublicHeader.tsx`) and Cart/Checkout summary layouts need refined spacing, 44px touch targets, and subtle frosted glass surfaces (`backdrop-filter: blur(12px)`).
4. **Shared Component Isolation:**
   - `src/styles/tokens.css` and `src/components/BrandLogo.tsx` are shared with ERP. We will **not** modify `src/styles/tokens.css`, `src/components/**`, `src/modules/**`, `src/pages/**`, or `server/**`.

---

## 3. Connected Integration Inventory

| Integration | Status in Session | Role |
|---|---|---|
| **Google Stitch MCP** (`stitch`) | Connected & active | Design System creation + Desktop/Mobile UI generation as visual source of truth |
| **Mobbin MCP** (`mobbin_mobbin`) | Connected & active | Luxury fashion & e-commerce pattern inspiration (not copying) |
| **Figma MCP** (`figma_figma`) | Connected (`bhuvi`, `specs_enabled: true`) | Spec inspection when Figma file URLs are supplied |
| **Playwright MCP** (`playwright`) | Connected & active (note: `chrome-devtools` MCP is not mounted in this session) | Live Chromium inspection across Desktop (`1440x900`), Tablet (`768x1024`), Mobile (`390x844`), console/network/overflow/screenshot checks |
| **GitHub MCP** (`github-mcp-server`) | Connected | Repo/history/remote inspection (`bhuvaneshwaranpofficial-2210/GC-garments`) |
