# GIRIRAJ CITY GARMENTS — VISUAL, RESPONSIVE & CONSOLE QA REPORT (PHASE 8)

**Date:** 2026-12-07  
**Environment:** Local Vite dev server (`http://localhost:3000`) proxying `/api` to local Express/MariaDB backend  
**Browser Engine:** Chromium via **Playwright MCP**

---

## 1. Integration Transparency

- **Google Stitch MCP:** Used as the visual design source of truth (`projects/13977689577202610486`, design system `assets/14043394759863920910`, 10 generated screens).
- **Mobbin MCP:** Invoked in Phase 1 (`search_sections`, `search_screens`); returned `"Mobbin MCP requires a paid plan"`. Documented honestly without fabricating inspiration references.
- **Figma Dev Mode MCP:** Authenticated (`whoami` confirmed user `bhuvi`); no Figma file URL was provided for this repository, so Stitch served as the primary design source of truth.
- **Browser QA Tooling:** `chrome-devtools` MCP is not mounted in this environment; live Chromium DOM, font, image, viewport, console, and screenshot verification was performed using the mounted **Playwright MCP** (`browser_run_code_unsafe`, `browser_navigate`, `browser_resize`, `browser_evaluate`, `browser_console_messages`, `browser_take_screenshot`).

---

## 2. Multi-Viewport Route Matrix (8 Routes × 3 Viewports = 24 Checks)

Viewports tested:
- **Desktop:** `1440 × 900`
- **Tablet:** `768 × 1024`
- **Mobile:** `390 × 844`

| Route | Desktop (`1440px`) Overflow | Tablet (`768px`) Overflow | Mobile (`390px`) Overflow | Broken Images | `.luxury-root` Font | `h1` Font |
|---|---|---|---|---|---|---|
| `/` | `false` (`1434 <= 1440`) | `false` (`762 <= 768`) | `false` (`385 <= 390`) | `0 / 73` | `DM Sans` | `EB Garamond` |
| `/shop` | `false` (`1434 <= 1440`) | `false` (`762 <= 768`) | `false` (`385 <= 390`) | `0 / 88` | `DM Sans` | `EB Garamond` |
| `/collections` | `false` (`1434 <= 1440`) | `false` (`762 <= 768`) | `false` (`385 <= 390`) | `0 / 8` | `DM Sans` | `EB Garamond` |
| `/custom-tailoring` | `false` (`1434 <= 1440`) | `false` (`762 <= 768`) | `false` (`385 <= 390`) | `0 / 2` | `DM Sans` | `EB Garamond` |
| `/track-order` | `false` (`1434 <= 1440`) | `false` (`762 <= 768`) | `false` (`385 <= 390`) | `0 / 0` | `DM Sans` | `EB Garamond` |
| `/account` | `false` (`1434 <= 1440`) | `false` (`762 <= 768`) | `false` (`385 <= 390`) | `0 / 0` | `DM Sans` | N/A (Auth Card) |
| `/cart` | `false` (`1434 <= 1440`) | `false` (`762 <= 768`) | `false` (`385 <= 390`) | `0 / 0` | `DM Sans` | `EB Garamond` |
| `/policies/return-and-refund-policy` | `false` (`1434 <= 1440`) | `false` (`762 <= 768`) | `false` (`385 <= 390`) | `0 / 0` | `DM Sans` | `EB Garamond` |

---

## 3. Defects Discovered & Fixed During Live QA

1. **React `fetchPriority` Prop Warning (`HomePage.tsx`):**
   - *Observed:* React 18 logged a console error for camelCase `fetchPriority` on the hero `<img>`.
   - *Fix:* Updated `HomePage.tsx` to pass `{...({ fetchpriority: 'high' } as any)}` cleanly.
2. **Typography Inheritance Override (`luxuryTheme.css`):**
   - *Observed:* Initial Playwright `getComputedStyle` check showed `.luxury-root` and body `<p>` elements inheriting `EB Garamond` from global `tokens.css` rather than `DM Sans`.
   - *Fix:* Scoped `font-family: var(--gcg-font-sans) !important;` on `.luxury-root` and `.luxury-root :where(p, span, a, li, label, td, th):not(.font-luxury-serif)` while keeping `EB Garamond` on `h1`–`h3` and `.font-luxury-serif`.
   - *Re-verified:* Playwright confirmed `luxuryRootFont: "DM Sans", ...`, `paragraphFont: "DM Sans", ...`, and `h1Font: "EB Garamond", ...` on `http://localhost:3000/`.

---

## 4. Expected Non-Blocking Console Notes

- Unauthenticated visitors on public routes trigger expected `401 (Unauthorized)` responses on `/api/auth/me` (session probe) and a `404` on one legacy media ID in local seed data (`MED-1796590064139-03748677`), with clean `onError` image fallbacks keeping `brokenImages: []`.
- Visual screenshots of Desktop Homepage (`qa-desktop-home.png`) and Mobile Homepage (`qa-mobile-home.png`) were inspected directly via `read_file` and confirmed warm ivory `#F7F5EF`, primary black `#171717`, champagne gold `#C8B88A`, `12px` category cards, `8px` CTA buttons, and zero overlapping or clipped text.
