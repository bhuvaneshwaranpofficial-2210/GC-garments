# Giriraj City Garments — Component & Layout Consistency Report

**Date:** 2026-12-06  
**Objective:** Audit duplicate UI components, unify rectangular spacing & border radius rules, and fix zoomed-out hero distortion and input icon overlap.

---

## 1. Shared Component Architecture

- **Authoritative Shared UI Primitives (`src/components/ui/`):** `Button.tsx`, `FormControls.tsx`, `DataDisplay.tsx`, `Overlays.tsx`, `Toast.tsx`, `Skeleton.tsx`.
- **ERP Shared System:** `src/components/erp-ui/ErpDesignSystem.tsx` and `src/components/StatusBadge.tsx` (status badge radius `5px`, button/input radius `6px`, card/modal radius `8px`).
- **Storefront Components (`src/public-site/`):** Single authoritative copy for header (`PublicHeader.tsx`), footer (`PublicFooter.tsx`), storefront (`HomePage.tsx`), shop (`ShopPage.tsx`), cards (`ProductCard.tsx`), and checkout/account views.
- **Dead Token Files Removed:** `src/styles/design-system.css` and `src/styles/erpTheme.ts`.

---

## 2. Geometry & Spacing Standardization (`src/styles/tokens.css`)

| Token | Value | Applied To |
|---|---|---|
| `--button-radius` / `--button-height` | `6px` / `42px` | Public luxury buttons, shared UI `Button`, ERP action buttons |
| `--input-radius` / `--input-height` | `6px` / `42px` | Search inputs, login/checkout forms, ERP order/billing inputs |
| `--card-radius` / `--modal-radius` | `8px` / `8px` | Product cards, hero container, trust strip, dialogs/modals |
| `--badge-radius` | `5px` | Status badges across Storefront, Customer Portal, and ERP |

---

## 3. UI Bug Fixes Resolved

1. **Zoomed-Out Hero Stretching & Cropping (`src/public-site/HomePage.tsx`):**
   - **Root Cause:** The hero section previously used full-bleed `w-full` edge-to-edge sizing (`h-[550px]`), which stretched beyond `2500px` wide when zoomed out on wide monitors, creating an extreme ~5:1 aspect ratio that sliced portraits vertically while leaving the category cards and product grids centered inside `max-w-[1480px]`. Furthermore, hardcoded `Math.max(cmsSlides.length, 3)` rendered extra slide indicators when only 1 active slide existed.
   - **Fix:** Wrapped the hero banner and 4-column trust strip inside matching `max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8` containers with `rounded-[8px]` corners and `h-[360px] sm:h-[440px] lg:h-[520px]`. Set `slideCount = cmsSlides.length` so pagination arrows/dots only render when `slideCount > 1`.
2. **Shop Search Input Icon Overlap (`src/public-site/ShopPage.tsx`):**
   - **Fix:** Updated the shop filter search input class to `!pl-10 pr-3 py-2 ... rounded-[6px]`, adding `40px` left padding so `"Search styles, categories..."` never touches the `left-3` magnifying glass icon.
3. **Footer Wordmark Contrast (`src/public-site/luxuryTheme.css`):**
   - **Fix:** Removed `color: var(--gcg-text);` from `.font-luxury-serif` so `"GIRIRAJ"` stays crisp `#FFFFFF` in the `#0D0D0D` footer.
