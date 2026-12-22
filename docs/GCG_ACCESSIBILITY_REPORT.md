# Giriraj City Garments — Accessibility (WCAG) Report

**Date:** 2026-12-22

## Improvements Implemented & Verified
1. **Keyboard Focus Visibility**: Added `.luxury-root :where(a, button, input, select, textarea, [tabindex]):focus-visible` with high-contrast gold ring (`2px solid #D6B66B`, `outline-offset: 2px`), strictly scoped to `.luxury-root`.
2. **Reduced Motion**: Both `luxuryTheme.css` (`@media (prefers-reduced-motion: reduce)`) and `HomepageHero.tsx` (auto-slide timer disabled) honor user motion preferences.
3. **Accessible Form Labels & Alerts**:
   - `ContactPage`: Explicit `htmlFor`/`id` bindings for Name, Mobile Number, Message; `role="alert"` on validation errors; `role="status"` on submission confirmation; `aria-hidden="true"` + `tabIndex={-1}` on honeypot.
   - `BulkEnquiryPage`: Explicit `htmlFor`/`id` bindings for all 5 fields + honeypot.
   - `PublicFooter`: Added `aria-label="Email address for Giriraj Atelier updates"` and `aria-label="Back to top"`.
4. **Navigation Landmarks & Active State**:
   - `PolicyPage`: Wrapped policy list in `<nav aria-label="Store Policies">` with `aria-current="page"`.
   - `FAQPage`: Added `role="group"`, `aria-label="Filter FAQs by topic"`, `aria-pressed` on topic buttons, and `aria-label="Search frequently asked questions"`.
5. **Automated Test Verification**: `tests/publicWebsiteQuality.test.ts` asserts all accessibility attributes and reduced-motion guards.
