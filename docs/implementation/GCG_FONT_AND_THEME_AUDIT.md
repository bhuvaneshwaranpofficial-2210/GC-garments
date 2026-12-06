# Giriraj City Garments — Font & Theme Consistency Audit

**Date:** 2026-12-06  
**Objective:** Guarantee a single typography family (`EB Garamond`), eliminate stale `DM Sans` / `DM Serif Display` / `Roboto` declarations, eliminate legacy Burgundy (`#571B2A` / `#3E111E`) and Forest Green public styling, and preserve ERP Slate/Charcoal separation.

---

## 1. Global Typography Consolidation (`EB Garamond`)

| Layer | File | Change Applied |
|---|---|---|
| HTML Entry | `index.html` | Loads Google Fonts `EB Garamond` (`wght 400..800`, italic `400`). |
| Master Tokens | `src/styles/tokens.css` | Sets `--font-primary`, `--font-heading`, `--font-body`, `--font-display`, `--gcg-font-serif`, and `--gcg-font-sans` to `"EB Garamond", Garamond, "Adobe Garamond Pro", Georgia, serif`. |
| Design Tokens TS | `src/styles/designTokens.ts` | Updated `GIRIRAJ_TOKENS.fonts.serif` and `sans` from `DM Serif Display` / `DM Sans` to `"EB Garamond", Garamond, "Adobe Garamond Pro", Georgia, serif`. |
| SSR SEO Shell | `server/services/seoService.ts` | Replaced `'DM Sans'` / `'DM Serif Display'` Google Fonts link and CSS declarations in `buildSsrBodyHtml` with `'EB Garamond', Garamond, Georgia, serif`. |
| Print Templates (4 files) | `src/components/print/DedicatedDressPrint.ts`<br>`src/components/print/GarmentWorksheets.tsx`<br>`src/components/print/PrintAllThree.ts`<br>`src/components/print/StitchingJobCardPrint.tsx` | Replaced remaining `'DM Sans'` and `Roboto` body font stacks with `'EB Garamond', Georgia, serif`. |

---

## 2. Theme Separation & Legacy Palette Cleanup

### Public Website & Customer Portal — Modern Luxury Palette (`src/styles/tokens.css`)
- `--gcg-black: #171717`
- `--gcg-deep-black: #0D0D0D`
- `--gcg-ivory: #F7F5EF`
- `--gcg-cream: #EEEAE1`
- `--gcg-champagne: #C8B88A`
- `--gcg-white: #FFFFFF`
- `--gcg-text: #242424`
- `--gcg-text-secondary: #777777`
- `--gcg-border: #E8E4DC`

### Legacy Server Defaults Replaced
- `server/services/seoService.ts`: Replaced `#571B2A`, `#3E111E`, and `#4A101E` Burgundy header/hero/accent colors in SSR HTML with `#0D0D0D`, `#171717`, `#F7F5EF`, and `#C8B88A`.
- `server/routes/cmsRoutes.ts`: Replaced `bgStyle: 'burgundy'` -> `bgStyle: 'black'` in `DEFAULT_HOMEPAGE_SECTIONS`, and updated `DEFAULT_ANNOUNCEMENTS` to `bgColor: '#0D0D0D'`, `textColor: '#C8B88A'`.

### Footer Brand Wordmark Contrast Fix
- In `src/public-site/luxuryTheme.css`, removed `color: var(--gcg-text);` from `.font-luxury-serif` so `text-white` on `<BrandLogo variant="reverse" />` inside `PublicFooter` renders crisp white (`#FFFFFF`) against `#0D0D0D` instead of dark charcoal.

### Internal ERP Workspace — Preserved Slate / Charcoal Theme
- `--erp-sidebar: #0F172A`, `--erp-brand: #1E293B`, `--erp-bg: #F8FAFC`, `--erp-border: #E2E8F0` preserved intact in `src/styles/tokens.css` and `src/styles/erp-theme.css`.
