# GIRIRAJ CITY GARMENTS — PUBLIC WEBSITE VISUAL SCALE & DEPENDENCY PATCH AUDIT

**Date:** 7 December 2026  
**Branch:** `feat/wati-whatsapp-automation`  
**Scope:** Dependency Security Patches (8 Advisories) + Public Website, Ecommerce Storefront & Customer Portal Visual Scale / Density Optimisation (`ERP` excluded)  
**Design System Preserved:** Cacao × Ember × Saffron Morphism (`Cormorant Garamond` + `Manrope`)

---

## 1. Dependency Vulnerability Patches (All 8 Advisories Resolved)

Added npm `overrides` in `package.json` and configured `build.target: 'es2022'` in `vite.config.ts` so Vite 6 + `esbuild@0.28.2` builds cleanly without downgrading `esbuild`:

| Package | Vulnerable Version | Advisories Addressed | Patched Version (`npm ls`) | Verification |
|---|---|---|---|---|
| `mysql2` | `3.24.4` (under `prisma@7.10.1`) | `GHSA-jxvc-9hcf-fw42` (Critical), `GHSA-mxg9-wm8p-75g7` (High), `GHSA-f763-mv98-7rv9` (High), `GHSA-mccj-fxgw-vqw2` (Moderate), `GHSA-cc6q-ch5m-cffx` (Moderate) | `3.26.1` (`deduped`) | `npm ls mysql2 --all`, `npm audit`, `npm run build` |
| `esbuild` | `0.25.12` (under `vite@6.4.6`) | `GHSA-gv7w-rqvm-qjhr` (High, withdrawn) | `0.28.2` (`deduped`) | `vite build` (`es2022` target) |
| `uuid` | `8.3.2` (under `exceljs@4.4.0`) | `CVE-2026-41907` (High) | `11.1.1` | `ExcelJS` `writeBuffer` + `load` smoke test passed |
| `glob` | `7.2.3` (under `exceljs@4.4.0 -> archiver/unzipper/rimraf`) | `CVE-2026-144291` (Moderate) | `14.0.8` | `ExcelJS` `writeBuffer` + `load` smoke test passed |

- **`npm audit` after patching:** `0` advisories on `mysql2`, `esbuild`, `uuid`, and `glob` (only the 3 upstream `prisma -> @prisma/config -> effect` dev-tooling advisories remain).

---

## 2. Browser Audit Matrix (18 Public Routes × 6 Viewports = 108 Checks)

Audited at 100% browser zoom (`deviceScaleFactor: 1`) on `http://localhost:3000`:
- **Viewports:** `360×800`, `390×844`, `430×932`, `768×1024`, `1366×768`, `1920×1080`
- **Routes Inspected:** `/`, `/shop`, `/collections`, `/collections/saree`, `/products/EC-TEST-001`, `/cart`, `/checkout`, `/wishlist`, `/account`, `/custom-tailoring`, `/tailoring/appointment`, `/design-studio`, `/track-order`, `/about`, `/contact`, `/bulk-orders`, `/faq`, `/privacy-policy`
- **Horizontal Overflow (`scrollWidth > innerWidth + 1`):** `0 / 108`
- **Broken Images (`naturalWidth === 0`):** `0 / 108`

### Before vs. After Key Proportions

| Metric (100% Zoom) | Before | After | Change |
|---|---:|---:|---|
| Desktop Header Height (`1366×768`, unscrolled) | `164px` | `130px` | `-34px (-20.7%)` |
| Mobile Header Height (`390×844`) | `98px` | `84px` | `-14px (-14.3%)` |
| Desktop Footer Height (`1366×768`) | `492px` | `415px` | `-77px (-15.7%)` |
| Home Hero Height (`1366×768`) | `520px` | `430px` | `-90px (-17.3%)` |
| Home Hero Height (`390×844`) | `359px` | `317px` | `-42px (-11.7%)` |
| Home `<h1>` Font Size (`1366×768` / `390×844`) | `60px` / `34px` | `46px` / `30px` | Aligned to `42–54px` / `30–38px` target |
| Shop / Collections / Studio `<h1>` (`1366×768` / `390×844`) | `48px` / `34–36px` | `38px` / `26px` | Aligned to `34–42px` / `26–32px` target |
| Product Detail `<h1>` (`1366×768` / `390×844`) | `36px` / `30px` | `34px` / `24px` | Balanced 2-col composition |
| Shop Card (`390×844`) | `168×328` | `169×309` | `aspect-[4/5]` + tighter padding |

### Screenshot Evidence
- **Before:** `C:/Users/bogan/.gemini/antigravity/brain/f5068cf7-6ae9-4244-afa2-f053eee2a5bb/visual_scale_audit/before/` (`home__1366x768.png`, `shop__1366x768.png`, `product-detail__1366x768.png`, `checkout__1366x768.png`, `account__1366x768.png`, `custom-tailoring__1366x768.png`, and `390x844` pairs)
- **After:** `C:/Users/bogan/.gemini/antigravity/brain/f5068cf7-6ae9-4244-afa2-f053eee2a5bb/visual_scale_audit/after/` (same route × viewport pairs + `home__360x800.png`)

---

## 3. Summary of Scoped Visual Scale & Density Changes

- **`src/public-site/luxuryTheme.css`:** Added scoped `.luxury-root` container tokens (`--gcg-container-standard: 1240px`, `--gcg-container-wide: 1360px`, `--gcg-container-reading: 820px`), `.luxury-container-wide`, `.luxury-container-reading`, fluid `clamp()` typography tokens, and compact `40px` button/input heights.
- **Header & Footer (`AnnouncementBar.tsx`, `PublicHeader.tsx`, `PublicFooter.tsx`):** Slimmed announcement bar (`h-7`), desktop brand row (`h-[60px]` unscrolled / `h-[50px]` scrolled), nav row (`h-10` / `h-9`), mobile brand grid (`grid-cols-[60px_1fr_84px] h-[54px]` preventing wordmark wrap on 360px–390px), and footer padding (`pt-10 pb-7`).
- **Storefront & Cards (`HomePage.tsx`, `ProductCard.tsx`, `ShopPage.tsx`, `CollectionsDirectoryPage.tsx`, `CollectionDetailPage.tsx`, `WishlistPage.tsx`):** Standardized `aspect-[4/5]` product cards with compact `p-2.5` padding, `xl:grid-cols-5` wide grids, narrower `xl:col-span-2` shop filter sidebar, and tightened section vertical rhythm (`py-9 sm:py-11`).
- **Product Detail, Cart & Checkout (`ProductDetailPage.tsx`, `CartDrawer.tsx`, `CheckoutPage.tsx`):** Balanced 6/6 desktop split with `max-h-[520px]` gallery cap, compact cart drawer rows, and `max-w-[1160px]` checkout layout.
- **Portal, Tailoring & Info/Policy (`CustomerAccountPage.tsx`, `OrderTrackingPage.tsx`, `TailoringLandingPage.tsx`, `TailoringPage.tsx`, `TailoringAppointmentPage.tsx`, `DesignStudioPage.tsx`, `InfoPages.tsx`, `PolicyPage.tsx`):** Applied reading widths (`max-w-[820px]`) for About/FAQ prose, `text-[26px]–[38px]` page headings, and consistent vertical padding.

---

## 4. Verification Results

- `npx tsc --noEmit`: **passed** (`exit 0`)
- `npm run build` (`prisma generate && tsc && vite build` + server boot check): **passed** (`exit 0`)
- Public-site Vitest suites (`7 files, 32 tests`): **32 / 32 passed**
  - `tests/publicWebsiteRedesign.test.ts` (4/4)
  - `tests/publicCheckout.test.ts` (4/4)
  - `tests/designSystem.test.ts` (7/7)
  - `tests/designSystemAndRedesign.test.ts` (2/2)
  - `tests/seoGrowthEngine.test.ts` (7/7)
  - `tests/premiumVisualExperience.test.ts` (3/3)
  - `tests/sprint1And2.test.ts` (5/5)
- Security Vitest suites (`2 files, 22 tests`, run after Part A overrides): **22 / 22 passed** (`tests/security.test.ts`, `tests/stage02Security.test.ts`)
