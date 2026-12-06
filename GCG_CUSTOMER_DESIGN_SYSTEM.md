# GIRIRAJ CITY GARMENTS — CUSTOMER DESIGN SYSTEM (PHASE 2)

**Stitch Project ID:** `projects/13977689577202610486` (`GCG Customer Experience — Modern Luxury Redesign`)  
**Stitch Design System Asset:** `assets/14043394759863920910` (`GCG Modern Luxury Customer Design System`)  
**Code Implementation:** Scoped inside `.luxury-root` (`src/public-site/luxuryTheme.css`) + `index.html` (`EB Garamond` + `DM Sans`) + `src/public-site/components/LuxuryUI.tsx`  
**ERP Isolation:** Zero changes to `src/styles/tokens.css`, ERP components, or ERP modules.

---

## 1. Approved Color Tokens

| Token | Hex | CSS Variable (`.luxury-root`) | Usage |
|---|---|---|---|
| Primary Black | `#171717` | `--gcg-black` | Primary CTAs, headings, active borders |
| Deep Black | `#0D0D0D` | `--gcg-deep-black` | Footer surface, primary hover state |
| Warm Ivory | `#F7F5EF` | `--gcg-ivory` | Global customer canvas background |
| Soft Cream | `#EEEAE1` | `--gcg-cream` | Secondary bands, Bento tiles, image placeholders |
| Champagne Gold | `#C8B88A` | `--gcg-champagne` | Subtle accent lines, eyebrow labels, focus ring |
| Pure White | `#FFFFFF` | `--gcg-white` | Elevated cards, inputs, modals, drawers |
| Hairline Border | `#E5E0D5` | `--gcg-border` | Card/panel dividers |
| Muted Charcoal | `#6E6A63` | `--gcg-text-secondary` | Captions, metadata (WCAG AA compliant on Ivory/White) |

---

## 2. Typography Pairing

- **Headings (`--gcg-font-serif`):** `"EB Garamond", Garamond, Georgia, serif` (`letter-spacing: -0.015em`) for `h1`, `h2`, `h3`, and `.font-luxury-serif`.
- **Body, UI & Pricing (`--gcg-font-sans`):** `"DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` with `font-variant-numeric: tabular-nums` for INR prices (`₹`), form fields, filters, tables, badges, and buttons.

---

## 3. Corner Radius & Surface Hierarchy

| Element Tier | Radius Token | Pixel Value |
|---|---|---|
| Small controls, inputs, selects, badges | `--gcg-radius-control` | `6px` |
| Primary & secondary buttons | `--gcg-radius-btn` | `8px` |
| Product & content cards | `--gcg-radius-card` | `10px` |
| Large Bento panels & containers | `--gcg-radius-panel` | `14px` |
| Modals & slide-over drawers | `--gcg-radius-modal` | `16px` |

- **Selective Glassmorphism (`.glass-luxury`):** Applied strictly to the sticky storefront header and subtle hero overlays (`rgba(247, 245, 239, 0.86)` + `backdrop-filter: blur(12px)`).
- **Motion:** Subtle `220ms cubic-bezier(0.22, 1, 0.36, 1)` transitions; disabled cleanly under `@media (prefers-reduced-motion: reduce)`.
