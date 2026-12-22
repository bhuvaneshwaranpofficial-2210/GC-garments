# Giriraj City Garments — Website Quality & Functionality Audit

**Date:** 2026-12-22  
**Scope:** Permitted public-facing pages ONLY (`HomepageHero`, `InfoPages` [About/Contact/Bulk/FAQ/404], `PolicyPage`, `PublicFooter`, `luxuryTheme.css`).

## 1. Strictly Protected Modules (OFF-LIMITS — ZERO CHANGES)
- **SHOP**: `ShopPage.tsx`, `ProductDetailPage.tsx`, `CartPage` (in `InfoPages.tsx`), `CartDrawer.tsx`, `CheckoutPage.tsx`, `WishlistPage.tsx`, `ProductCard.tsx`, shop APIs.
- **ORDER INTAKE**: `OrderIntakeQuickPage.tsx`, `Page1Customer.tsx`, `OrderIntakeThreeFoldPrint.ts`, `shopOrderRoutes.ts`, `walkinIntakeRoutes.ts`.
- **ADMIN PANEL & ERP**: `src/modules/*`, `CuttingDashboard.tsx`, `ShopOrdersView.tsx`, `EcommerceManagementView.tsx`, `SidebarNav.tsx`, `Header.tsx`, all admin/ERP routes and database schema.

## 2. Issues Identified in Permitted Public Pages
1. **Contact Page Developer Placeholder (`InfoPages.tsx`)**: Displayed literal placeholder text `"Giriraj City Garments (Update verified store address in settings)"` and unlinked phone/email text instead of clickable `tel:` / `mailto:` links matching `index.html` and `PublicFooter.tsx`.
2. **Form Accessibility & Validation (`InfoPages.tsx`)**: `ContactPage` and `BulkEnquiryPage` lacked explicit `htmlFor`/`id` label bindings, 10-digit phone validation feedback, and honeypot spam protection.
3. **Keyboard Focus & Reduced Motion (`luxuryTheme.css`, `HomepageHero.tsx`)**: Missing `.luxury-root :focus-visible` indicator and `HomepageHero` auto-advanced every 5s even when `prefers-reduced-motion: reduce` is enabled.
4. **Dead Button Hover States (`InfoPages.tsx`, `PublicFooter.tsx`)**: Several CTA buttons had identical default and hover colors (`bg-[#111111] hover:bg-[#111111]`, `bg-[#D6B66B] hover:bg-[#D6B66B]`).
5. **Footer & Policy Accessibility (`PublicFooter.tsx`, `PolicyPage.tsx`)**: Newsletter input lacked `aria-label`; no Back-to-Top control in footer; Policy sidebar lacked `<nav aria-label>` and `aria-current="page"`.
6. **FAQ Usability (`InfoPages.tsx`)**: Topic buttons lacked `aria-pressed`; adding a lightweight search filter improves mobile and desktop discoverability.

## 3. Safe Files Approved for Modification
- `src/public-site/luxuryTheme.css` (scoped strictly to `.luxury-root`)
- `src/public-site/HomepageHero.tsx`
- `src/public-site/InfoPages.tsx` (excluding `CartPage`)
- `src/public-site/PublicFooter.tsx`
- `src/public-site/PolicyPage.tsx`
