# Giriraj City Garments — Master Asset & Design Consistency Audit Report

**Date:** 2026-12-06  
**Scope:** Consolidated single-document compilation of the 7 Asset Management, Duplicate Elimination, Typography/Theme, Component Geometry, Media Reference, Cache Invalidation, and Verification reports.  

**Source Reports Consolidated:**
1. [GCG_ASSET_INVENTORY.md](file:///e:/Garments/docs/implementation/GCG_ASSET_INVENTORY.md)
2. [GCG_DUPLICATE_ASSET_REPORT.md](file:///e:/Garments/docs/implementation/GCG_DUPLICATE_ASSET_REPORT.md)
3. [GCG_FONT_AND_THEME_AUDIT.md](file:///e:/Garments/docs/implementation/GCG_FONT_AND_THEME_AUDIT.md)
4. [GCG_COMPONENT_DUPLICATION_REPORT.md](file:///e:/Garments/docs/implementation/GCG_COMPONENT_DUPLICATION_REPORT.md)
5. [GCG_MEDIA_REFERENCE_AUDIT.md](file:///e:/Garments/docs/implementation/GCG_MEDIA_REFERENCE_AUDIT.md)
6. [GCG_CACHE_INVALIDATION_REPORT.md](file:///e:/Garments/docs/implementation/GCG_CACHE_INVALIDATION_REPORT.md)
7. [GCG_ASSET_CLEANUP_TEST_RESULTS.md](file:///e:/Garments/docs/implementation/GCG_ASSET_CLEANUP_TEST_RESULTS.md)

---

## Table of Contents
1. [Section 1 — Authoritative Asset Inventory](#section-1--authoritative-asset-inventory)
2. [Section 2 — Duplicate Asset Report](#section-2--duplicate-asset-report)
3. [Section 3 — Font & Theme Consistency Audit](#section-3--font--theme-consistency-audit)
4. [Section 4 — Component & Layout Consistency Report](#section-4--component--layout-consistency-report)
5. [Section 5 — Database Media Reference & Orphan Audit](#section-5--database-media-reference--orphan-audit)
6. [Section 6 — Cache Invalidation & Media Replacement Report](#section-6--cache-invalidation--media-replacement-report)
7. [Section 7 — Asset Consistency Verification & Test Results](#section-7--asset-consistency-verification--test-results)

---

## Section 1 — Authoritative Asset Inventory

**Source:** `GCG_ASSET_INVENTORY.md`  
**Scope:** Full repository static assets, stylesheets, typography configuration, and MariaDB `media_assets` + `.local_private_media` storage inventory.

### 1.1 Authoritative Stylesheets & Design Tokens (`src/`)

Only **4 CSS files** remain in `src/` (duplicate `src/styles/design-system.css` and `src/styles/erpTheme.ts` were removed):

| File | Role | Status |
|---|---|---|
| `src/styles/tokens.css` | **Single Authoritative Design Token Source** (Modern Luxury public palette, `EB Garamond` font variables, ERP Slate/Charcoal palette, Commerce dark palette, Rectangular spacing & geometry) | Active (Authoritative) |
| `src/styles/index.css` | Main application stylesheet importing `./tokens.css` and `./erp-theme.css`; global Tailwind v4 & form/table styling | Active |
| `src/styles/erp-theme.css` | ERP Slate/Charcoal utility helpers | Active |
| `src/public-site/luxuryTheme.css` | Storefront `.luxury-root`, `.font-luxury-serif`, `.btn-luxury-*`, `.input-luxury`, `.card-luxury` classes consuming `tokens.css` variables | Active |

### 1.2 Static Public Assets (`public/`)

**Total static files in `public/` after cleanup:** **56** (down from 61 after removing 5 verified unreferenced duplicates).

| Directory | File Count | Purpose |
|---|---:|---|
| `public/` | 1 | Root static asset |
| `public/brand/` | 1 | Primary brand logo (`giriraj-primary-logo.png`) |
| `public/assets/fashion/hero/` | 1 | Editorial hero fallback (`hero-fashion-group-4k.webp`) |
| `public/assets/fashion/categories/` | 8 | Active 8-category portrait fallback images (`cat-anarkali.webp`, `cat-gagra-top.webp`, `cat-jean-top.webp`, `cat-kurthi.webp`, `cat-long-top.webp`, `cat-saree.webp`, `cat-short-top.webp`, `cat-skirt-top.webp`) |
| `public/assets/fashion/products/anarkali/` | 4 | Anarkali / Frock catalog photography |
| `public/assets/fashion/products/gagra_top/` | 5 | Gagra Top catalog photography |
| `public/assets/fashion/products/jean/` | 6 | Jean Top catalog photography |
| `public/assets/fashion/products/kurthi/` | 5 | Kurthi catalog photography |
| `public/assets/fashion/products/long_top/` | 6 | Long Top catalog photography |
| `public/assets/fashion/products/sarees/` | 7 | Saree catalog photography |
| `public/assets/fashion/products/short_top/` | 7 | Short Top catalog photography |
| `public/assets/fashion/products/skirt_top/` | 5 | Skirt Top catalog photography |

### 1.3 Managed Media Storage (`media_assets` & `.local_private_media`)

**Storage Root:** `E:\Garments\.local_private_media`

| Metric | Before Cleanup | After Cleanup |
|---|---:|---:|
| Total non-deleted `MediaAsset` records | 77 | 50 |
| Actively referenced assets (across orders, products, categories, collections, tailoring studio, CMS) | 48 | 48 |
| Historical unreferenced uploads preserved (`ORDER_REFERENCE`, etc.) | 2 | 2 |
| Non-historical unreferenced orphans (`safeOrphans`) | 27 | 0 |
| Missing binaries on disk | 3 | 0 |
| Broken active references (`brokenReferenceCount`) | 0 | 0 |
| SHA-256 duplicate checksum groups | 2 | 1* |

*\*The single remaining checksum group pairs an active category asset (`MED-1796294562022-E17F165C`) with a protected historical `ORDER_REFERENCE` (`MED-1796223730579-F3D3D366`), which is intentionally preserved.*

---

## Section 2 — Duplicate Asset Report

**Source:** `GCG_DUPLICATE_ASSET_REPORT.md`  
**Objective:** Identify and eliminate duplicate static images, duplicate CSS/token definitions, duplicate Hero/Category configuration sources, and unreferenced database media uploads without impacting active or historical data.

### 2.1 Duplicate Static Images Removed (`public/assets/fashion/`)

Codebase scan across `src/`, `server/`, and `index.html` confirmed **0 references** to the following 5 obsolete static files:

1. `public/assets/fashion/hero/hero-fashion-group-desktop.webp`
2. `public/assets/fashion/hero/hero-fashion-group-raw.jpg`
3. `public/assets/fashion/hero/hero-fashion-group.jpg`
4. `public/assets/fashion/categories/category-indo-western.webp`
5. `public/assets/fashion/categories/category-western-wear.webp`

**Action Taken:** Deleted all 5 unreferenced files while retaining `hero-fashion-group-4k.webp` and the 8 `cat-*.webp` fallback portraits (leaving **54** files under `public/assets/fashion/`).

### 2.2 Duplicate Database Media Records (`MediaAsset` Audit & Soft-Archive)

Using `auditMediaReferences()` and `cleanupOrphanMediaAssets({ dryRun: false })`:

#### Before Cleanup
- **Total active assets:** 77
- **Missing on disk (`HERO_BANNER`):** 3 (`MED-1796294538916-0557B0F5`, `MED-1796294532456-7D5CBA40`, `MED-1796294484620-91210AAC`)
- **Duplicate SHA-256 checksum groups:** 2
  - Group 1 (`b6affb8dec117203...`, 17,925 bytes): `MED-1796311526804-C5B9E624` (`CATALOG_PRODUCT`), `MED-1796294562022-E17F165C` (`Category: Saree`), `MED-1796294535600-66523D93` (`Category: Saree`), `MED-1796223730579-F3D3D366` (`ORDER_REFERENCE`)
  - Group 2 (`e29902dbfc99daff...`, 13,441,787 bytes): `MED-1796294538916-0557B0F5` & `MED-1796294532456-7D5CBA40` (unreferenced `HERO_BANNER` uploads)
- **Safe unreferenced non-historical orphans:** 27

#### After Cleanup (`isDeleted: true` soft-archive + `MEDIA_CLEANUP_HISTORY` audit log)
- **Archived:** 27 non-historical unreferenced assets (including all 3 missing-on-disk hero banners and superseded uploads)
- **Preserved:** All 48 actively referenced assets + 2 historical customer `ORDER_REFERENCE` uploads
- **Remaining safe orphans:** **0**
- **Remaining missing-on-disk:** **0**

### 2.3 Duplicate Style Token Files & Dual Hero Configuration Sources

1. **Removed Obsolete Style Files:** Deleted unused `src/styles/design-system.css` and `src/styles/erpTheme.ts`.
2. **Removed Duplicate `:root` Blocks:** Deduplicated `src/styles/index.css` and `src/public-site/luxuryTheme.css` so both inherit strictly from `src/styles/tokens.css`.
3. **Eliminated Hero/Category Dual-Source Drift (`STOREFRONT_HOME` vs `CMS_HERO_SLIDES`):**
   - Updated `GET /api/public/homepage` (`server/routes/cmsRoutes.ts`) to merge `STOREFRONT_HOME` `/api/media/*` hero and category images onto CMS responses so `HomePage`, `PublicHeader`, and `StorefrontControlPanel` never disagree.
   - Updated `PUT /api/erp/admin/storefront-config` (`server/routes/erpRoutes.ts`) to sync Slide 0 into `CMS_HERO_SLIDES` on every save and invoke `deleteMediaFromStorage(oldFileId)` when replacing media.

---

## Section 3 — Font & Theme Consistency Audit

**Source:** `GCG_FONT_AND_THEME_AUDIT.md`  
**Objective:** Guarantee a single typography family (`EB Garamond`), eliminate stale `DM Sans` / `DM Serif Display` / `Roboto` declarations, eliminate legacy Burgundy (`#571B2A` / `#3E111E`) and Forest Green public styling, and preserve ERP Slate/Charcoal separation.

### 3.1 Global Typography Consolidation (`EB Garamond`)

| Layer | File | Change Applied |
|---|---|---|
| HTML Entry | `index.html` | Loads Google Fonts `EB Garamond` (`wght 400..800`, italic `400`). |
| Master Tokens | `src/styles/tokens.css` | Sets `--font-primary`, `--font-heading`, `--font-body`, `--font-display`, `--gcg-font-serif`, and `--gcg-font-sans` to `"EB Garamond", Garamond, "Adobe Garamond Pro", Georgia, serif`. |
| Design Tokens TS | `src/styles/designTokens.ts` | Updated `GIRIRAJ_TOKENS.fonts.serif` and `sans` from `DM Serif Display` / `DM Sans` to `"EB Garamond", Garamond, "Adobe Garamond Pro", Georgia, serif`. |
| SSR SEO Shell | `server/services/seoService.ts` | Replaced `'DM Sans'` / `'DM Serif Display'` Google Fonts link and CSS declarations in `buildSsrBodyHtml` with `'EB Garamond', Garamond, Georgia, serif`. |
| Print Templates (4 files) | `src/components/print/DedicatedDressPrint.ts`<br>`src/components/print/GarmentWorksheets.tsx`<br>`src/components/print/PrintAllThree.ts`<br>`src/components/print/StitchingJobCardPrint.tsx` | Replaced remaining `'DM Sans'` and `Roboto` body font stacks with `'EB Garamond', Georgia, serif`. |

### 3.2 Theme Separation & Legacy Palette Cleanup

#### Public Website & Customer Portal — Modern Luxury Palette (`src/styles/tokens.css`)
- `--gcg-black: #171717`
- `--gcg-deep-black: #0D0D0D`
- `--gcg-ivory: #F7F5EF`
- `--gcg-cream: #EEEAE1`
- `--gcg-champagne: #C8B88A`
- `--gcg-white: #FFFFFF`
- `--gcg-text: #242424`
- `--gcg-text-secondary: #777777`
- `--gcg-border: #E8E4DC`

#### Legacy Server Defaults Replaced
- `server/services/seoService.ts`: Replaced `#571B2A`, `#3E111E`, and `#4A101E` Burgundy header/hero/accent colors in SSR HTML with `#0D0D0D`, `#171717`, `#F7F5EF`, and `#C8B88A`.
- `server/routes/cmsRoutes.ts`: Replaced `bgStyle: 'burgundy'` -> `bgStyle: 'black'` in `DEFAULT_HOMEPAGE_SECTIONS`, and updated `DEFAULT_ANNOUNCEMENTS` to `bgColor: '#0D0D0D'`, `textColor: '#C8B88A'`.

#### Footer Brand Wordmark Contrast Fix
- In `src/public-site/luxuryTheme.css`, removed `color: var(--gcg-text);` from `.font-luxury-serif` so `text-white` on `<BrandLogo variant="reverse" />` inside `PublicFooter` renders crisp white (`#FFFFFF`) against `#0D0D0D` instead of dark charcoal.

#### Internal ERP Workspace — Preserved Slate / Charcoal Theme
- `--erp-sidebar: #0F172A`, `--erp-brand: #1E293B`, `--erp-bg: #F8FAFC`, `--erp-border: #E2E8F0` preserved intact in `src/styles/tokens.css` and `src/styles/erp-theme.css`.

---

## Section 4 — Component & Layout Consistency Report

**Source:** `GCG_COMPONENT_DUPLICATION_REPORT.md`  
**Objective:** Audit duplicate UI components, unify rectangular spacing & border radius rules, and fix zoomed-out hero distortion and input icon overlap.

### 4.1 Shared Component Architecture

- **Authoritative Shared UI Primitives (`src/components/ui/`):** `Button.tsx`, `FormControls.tsx`, `DataDisplay.tsx`, `Overlays.tsx`, `Toast.tsx`, `Skeleton.tsx`.
- **ERP Shared System:** `src/components/erp-ui/ErpDesignSystem.tsx` and `src/components/StatusBadge.tsx` (status badge radius `5px`, button/input radius `6px`, card/modal radius `8px`).
- **Storefront Components (`src/public-site/`):** Single authoritative copy for header (`PublicHeader.tsx`), footer (`PublicFooter.tsx`), storefront (`HomePage.tsx`), shop (`ShopPage.tsx`), cards (`ProductCard.tsx`), and checkout/account views.
- **Dead Token Files Removed:** `src/styles/design-system.css` and `src/styles/erpTheme.ts`.

### 4.2 Geometry & Spacing Standardization (`src/styles/tokens.css`)

| Token | Value | Applied To |
|---|---|---|
| `--button-radius` / `--button-height` | `6px` / `42px` | Public luxury buttons, shared UI `Button`, ERP action buttons |
| `--input-radius` / `--input-height` | `6px` / `42px` | Search inputs, login/checkout forms, ERP order/billing inputs |
| `--card-radius` / `--modal-radius` | `8px` / `8px` | Product cards, hero container, trust strip, dialogs/modals |
| `--badge-radius` | `5px` | Status badges across Storefront, Customer Portal, and ERP |

### 4.3 UI Bug Fixes Resolved

1. **Zoomed-Out Hero Stretching & Cropping (`src/public-site/HomePage.tsx`):**
   - **Root Cause:** The hero section previously used full-bleed `w-full` edge-to-edge sizing (`h-[550px]`), which stretched beyond `2500px` wide when zoomed out on wide monitors, creating an extreme ~5:1 aspect ratio that sliced portraits vertically while leaving the category cards and product grids centered inside `max-w-[1480px]`. Furthermore, hardcoded `Math.max(cmsSlides.length, 3)` rendered extra slide indicators when only 1 active slide existed.
   - **Fix:** Wrapped the hero banner and 4-column trust strip inside matching `max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8` containers with `rounded-[8px]` corners and `h-[360px] sm:h-[440px] lg:h-[520px]`. Set `slideCount = cmsSlides.length` so pagination arrows/dots only render when `slideCount > 1`.
2. **Shop Search Input Icon Overlap (`src/public-site/ShopPage.tsx`):**
   - **Fix:** Updated the shop filter search input class to `!pl-10 pr-3 py-2 ... rounded-[6px]`, adding `40px` left padding so `"Search styles, categories..."` never touches the `left-3` magnifying glass icon.
3. **Footer Wordmark Contrast (`src/public-site/luxuryTheme.css`):**
   - **Fix:** Removed `color: var(--gcg-text);` from `.font-luxury-serif` so `"GIRIRAJ"` stays crisp `#FFFFFF` in the `#0D0D0D` footer.

---

## Section 5 — Database Media Reference & Orphan Audit

**Source:** `GCG_MEDIA_REFERENCE_AUDIT.md`  
**Service Implementation:** `server/services/mediaStorageService.ts` (`auditMediaReferences`, `cleanupOrphanMediaAssets`)  
**API Endpoints:** `GET /api/media/admin/audit`, `POST /api/media/admin/cleanup-orphans`

### 5.1 Cross-Schema Reference Scan Coverage

`auditMediaReferences()` validates every non-deleted `MediaAsset` against filesystem binaries in `E:\Garments\.local_private_media` and inspects all reference paths across:

1. `OrderReferenceMedia.mediaId`
2. `ProductMedia.mediaId`
3. `Category.bannerMediaId`
4. `Collection.coverMediaId`, `Collection.bannerMediaId`, `Collection.mobileCoverMediaId`
5. `ProductGalleryImage.mediaId` & `.url`
6. `CatalogProduct.mainImage` & `.imagesJson`
7. `SiteContent.mediaFileIdsJson` & `.dataJson` (`MED-*` token extraction, excluding audit history logs)
8. `TailoringGarment.imageUrl`, `TailoringFabric.imageUrl`, `TailoringDesign.imageUrl`, `TailoringWork.imageUrl`

### 5.2 Protection Policy for Historical & Customer Data

Protected categories (`ORDER_REFERENCE`, `DESIGN_STUDIO`, `ATTACHMENT`, `INVENTORY_REFERENCE`) are **never** classified as `safeOrphans` and are excluded from automated cleanup even when unlinked from current storefront pages.

### 5.3 Audit Results Summary

| Audit Check | Before Cleanup | After Soft-Archive Cleanup |
|---|---:|---:|
| Active `MediaAsset` count | 77 | 50 |
| Actively referenced assets | 48 | 48 |
| Broken active references (`brokenReferenceCount`) | 0 | 0 |
| Missing files on disk (`missingOnDiskCount`) | 3 | 0 |
| Protected historical unreferenced assets | 2 | 2 |
| Unreferenced non-historical `safeOrphans` | 27 | 0 |

Every soft-archived asset (`isDeleted: true`) was recorded in `SiteContent` key `MEDIA_CLEANUP_HISTORY` (`section: 'MEDIA_AUDIT'`).

---

## Section 6 — Cache Invalidation & Media Replacement Report

**Source:** `GCG_CACHE_INVALIDATION_REPORT.md`  
**Problem Resolved:** Updated hero/category/product images previously failed to reflect reliably across views due to split CMS vs Storefront state, unversioned `/api/media/:fileId` URLs, and long browser caching (`max-age=86400`) without `If-None-Match` (`304`) validation.

### 6.1 Root Causes Identified

1. **Dual-Source Configuration Drift:** `PUT /api/erp/admin/storefront-config` updated `SiteContent['STOREFRONT_HOME']` while `GET /api/public/homepage` read `SiteContent['CMS_HERO_SLIDES']` without syncing Slide 0 or category overrides, and its cleanup code called non-existent `prisma.media.deleteMany(...)`.
2. **No In-Place Replacement / Version Query Parameter:** Uploading a replacement image left orphaned records behind or served the same `/api/media/:fileId` URL string, allowing downstream caches to hold old bytes.
3. **Aggressive Public Caching Without Revalidation:** `GET /api/media/:fileId` set `Cache-Control: public, max-age=86400` and ignored `If-None-Match`.

### 6.2 Architecture Changes Implemented

#### A. Versioned Media URLs & In-Place Replacement (`server/services/mediaStorageService.ts`)
- **`toMediaDTO()`**: Exposes `version` and appends `?v=${version}` whenever `version > 1` (`/api/media/MED-...` -> `/api/media/MED-...?v=2`).
- **`replaceMediaBinaryInPlace(fileId, buffer, originalFilename, actor)`**:
  - Validates real JPG/PNG/WEBP magic bytes (`detectImageMimeFromBytes`).
  - Computes new SHA-256 checksum and increments `version` (`nextVersion`).
  - Writes binary atomically to `${folder}/${yyyy}/${mm}/${fileId}_v${nextVersion}.${ext}` via `writeMediaBinaryAtomic`.
  - Updates `MediaAsset` (`fileKey`, `fileSize`, `checksum`, `mimeType`, `version`) and deletes the superseded physical file on disk.
  - Appends an immutable audit entry (`previousVersion`, `newVersion`, `previousChecksum`, `newChecksum`, `replacedBy`, `replacedAt`) to `SiteContent['MEDIA_REPLACEMENT_HISTORY']`.

#### B. Targeted ETag `304` & `must-revalidate` (`server/routes/mediaRoutes.ts`)
- Registered `POST /api/media/admin/:fileId/replace` (`requireAuth`, `requireStaff`, `requirePermission('update')`).
- Updated `GET /api/media/:fileId`:
  - Checks `req.headers['if-none-match'] === '"${meta.checksum}"'` and returns `304 Not Modified` on cache hit.
  - Sets `Cache-Control: public, max-age=300, must-revalidate` for public categories (preserving `private, max-age=3600` for private customer/order media).

#### C. Storefront <-> CMS Single-Source Sync (`cmsRoutes.ts` & `erpRoutes.ts`)
- `GET /api/public/homepage` merges `STOREFRONT_HOME` `/api/media/*` hero and category overrides (with `?v=${version}` on `Category.bannerMedia`) into the CMS payload.
- `PUT /api/erp/admin/storefront-config` syncs Slide 0 into `CMS_HERO_SLIDES` and uses `deleteMediaFromStorage(oldFileId)` for clean orphan removal.

---

## Section 7 — Asset Consistency Verification & Test Results

**Source:** `GCG_ASSET_CLEANUP_TEST_RESULTS.md`  
**Verification Scope:** TypeScript typecheck, full automated Vitest suite (including `tests/assetManagementConsistency.test.ts`), production Vite/TSC/Prisma build, and live headless Chromium verification across desktop (`1280x800`) and wide zoomed-out (`2560x1440`) viewports.

### 7.1 Automated Verification Commands

| Check | Command | Result | Details |
|---|---|---|---|
| TypeScript Check | `npx tsc --noEmit` | **Passed (exit 0)** | 0 errors across `src/`, `server/`, and `tests/`. |
| Regression Test Suite | `npx vitest run --no-file-parallelism` | **Passed (34 / 34 files, 182 / 182 tests)** | 0 failures, 0 skipped assertions. `tests/assetManagementConsistency.test.ts` (4/4 tests) verified `tokens.css`, `EB Garamond`, Modern Luxury + ERP Slate tokens, `HomePage.tsx` contained hero, removed static duplicates, in-place media replacement (`version: 2`, `?v=2`), ETag change, `304 Not Modified`, `MEDIA_REPLACEMENT_HISTORY`, and `GET /api/media/admin/audit`. |
| Production Build | `npm run build` | **Passed (exit 0)** | `prisma generate && tsc && vite build` completed in `7.74s` (`2217 modules transformed`). |

### 7.2 Live Browser Verification (`http://localhost:3000/`)

Executed via the Playwright-backed browser agent against the freshly restarted `npm run dev:all` server:

1. **Homepage Desktop (`1280x800`):**
   - Contained hero card (`rounded-[8px]` inside `max-w-[1480px]`): `1208.8px x 518.4px` (`x: 32px`), aligned symmetrically with all 8 category cards (`x: 32.8px` to `1241.6px`) and the 4-column trust strip.
   - Hero image loaded from `/api/media/MED-1796306099993-DE87662D` (`HTTP 200`, `image/png`, `2,559,084` bytes).
   - Single-slide mode hid unnecessary pagination arrows/dots.
   - Footer `"GIRIRAJ"` wordmark (`<BrandLogo variant="reverse" />`) rendered crisp `#FFFFFF` against `#0D0D0D`.
   - `0` console errors and `0` failed media/catalog network requests.

2. **Homepage Zoomed-Out Wide Viewport (`2560x1440`):**
   - Body width: `2554.4px`.
   - Hero banner width: `1416px` centered (`x: 569.2px`, symmetric `569.2px` margins on left and right, `height: 520px`, `rounded-[8px]`).
   - Category strip (`x: 569.2px`, `width: 1416px`) and trust strip (`x: 569.2px`, `width: 1416px`) align identically below the hero with zero edge-to-edge ribbon distortion.

3. **Shop Page Search Input (`http://localhost:3000/shop` at `1280x800`):**
   - Search input (`42px` height, `rounded-[6px]`, `!pl-10` = `40px` left padding) separates the magnifying glass icon (`left: 12px`, `16px` width) cleanly from `"Search styles, categories..."` placeholder text (`12px` clearance).
   - `0` failed image/API requests.

*(Note: After subsequent Sprint 3 updates, the full Vitest suite expanded to `35 / 35` files and `190 / 190` tests passing; see [GCG_TEST_RESULTS.md](file:///e:/Garments/docs/implementation/GCG_TEST_RESULTS.md) for the latest Sprint 3 build and browser QA results.)*
