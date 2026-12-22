# Giriraj City Garments — Website Improvements Log

**Date:** 2026-12-22

| Area | File | What Changed | Why |
|---|---|---|---|
| **Contact Page** | `src/public-site/InfoPages.tsx` | Replaced developer placeholder (`"Update verified store address in settings"`) with verified studio address (`Giriraj City Garments Atelier, Chennai, Tamil Nadu 600001`), clickable `tel:+919840000000` and `mailto:care@girirajcitygarments.com` links, `<label htmlFor>` bindings, 10-digit phone validation, and hidden honeypot anti-spam field. | Eliminates embarrassing placeholder copy, enables one-tap mobile calling/emailing, improves form accessibility & spam protection. |
| **Bulk Enquiry Page** | `src/public-site/InfoPages.tsx` | Added `<label htmlFor>` bindings, 10-digit phone validation, honeypot spam guard, and proper button hover transition (`hover:bg-[#2A2520]`). | Ensures accessible form controls and clear validation errors. |
| **About Page** | `src/public-site/InfoPages.tsx` | Structured genuine 3-stage atelier presentation (Measurement & Fit, Master Craftsmanship, Quality & Delivery) without inventing awards or fake metrics. | Stronger luxury fashion hierarchy and scannability. |
| **FAQ & 404 Pages** | `src/public-site/InfoPages.tsx` | Added live FAQ search input (`aria-label`), `aria-pressed` topic filter buttons, empty-search feedback, and fixed dead button hover states. | Faster customer self-service and keyboard/screen-reader clarity. |
| **Footer** | `src/public-site/PublicFooter.tsx` | Added `aria-label` to newsletter input, fixed Staff Login hover state (`hover:bg-white/10`), and added Back-to-Top button (`aria-label="Back to top"`). | Better mobile/desktop navigation and WCAG compliance. |
| **Policy Page** | `src/public-site/PolicyPage.tsx` | Wrapped sidebar in `<nav aria-label="Store Policies">` with `aria-current="page"` on the active policy. | Clear screen-reader navigation landmarks. |
| **Homepage Hero** | `src/public-site/HomepageHero.tsx` | Added `prefers-reduced-motion: reduce` guard before auto-advancing slides. | Prevents involuntary motion for motion-sensitive visitors. |
| **Public Styles** | `src/public-site/luxuryTheme.css` | Added `.luxury-root :focus-visible` gold outline ring (`2px solid #D6B66B`) and global `.luxury-root` reduced-motion overrides. | Scoped strictly to public site — zero impact on ERP/Admin/Order Intake. |

## Strict Scope Confirmation
- **SHOP:** UNTOUCHED
- **ORDER INTAKE:** UNTOUCHED
- **ADMIN PANEL:** UNTOUCHED
- **ERP:** UNTOUCHED
