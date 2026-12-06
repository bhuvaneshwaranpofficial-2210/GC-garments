# Giriraj City Garments — Duplicate Asset Report

**Date:** 2026-12-06  
**Objective:** Identify and eliminate duplicate static images, duplicate CSS/token definitions, duplicate Hero/Category configuration sources, and unreferenced database media uploads without impacting active or historical data.

---

## 1. Duplicate Static Images Removed (`public/assets/fashion/`)

Codebase scan across `src/`, `server/`, and `index.html` confirmed **0 references** to the following 5 obsolete static files:

1. `public/assets/fashion/hero/hero-fashion-group-desktop.webp`
2. `public/assets/fashion/hero/hero-fashion-group-raw.jpg`
3. `public/assets/fashion/hero/hero-fashion-group.jpg`
4. `public/assets/fashion/categories/category-indo-western.webp`
5. `public/assets/fashion/categories/category-western-wear.webp`

**Action Taken:** Deleted all 5 unreferenced files while retaining `hero-fashion-group-4k.webp` and the 8 `cat-*.webp` fallback portraits (leaving **54** files under `public/assets/fashion/`).

---

## 2. Duplicate Database Media Records (`MediaAsset` Audit & Soft-Archive)

Using `auditMediaReferences()` and `cleanupOrphanMediaAssets({ dryRun: false })`:

### Before Cleanup
- **Total active assets:** 77
- **Missing on disk (`HERO_BANNER`):** 3 (`MED-1796294538916-0557B0F5`, `MED-1796294532456-7D5CBA40`, `MED-1796294484620-91210AAC`)
- **Duplicate SHA-256 checksum groups:** 2
  - Group 1 (`b6affb8dec117203...`, 17,925 bytes): `MED-1796311526804-C5B9E624` (`CATALOG_PRODUCT`), `MED-1796294562022-E17F165C` (`Category: Saree`), `MED-1796294535600-66523D93` (`Category: Saree`), `MED-1796223730579-F3D3D366` (`ORDER_REFERENCE`)
  - Group 2 (`e29902dbfc99daff...`, 13,441,787 bytes): `MED-1796294538916-0557B0F5` & `MED-1796294532456-7D5CBA40` (unreferenced `HERO_BANNER` uploads)
- **Safe unreferenced non-historical orphans:** 27

### After Cleanup (`isDeleted: true` soft-archive + `MEDIA_CLEANUP_HISTORY` audit log)
- **Archived:** 27 non-historical unreferenced assets (including all 3 missing-on-disk hero banners and superseded uploads)
- **Preserved:** All 48 actively referenced assets + 2 historical customer `ORDER_REFERENCE` uploads
- **Remaining safe orphans:** **0**
- **Remaining missing-on-disk:** **0**

---

## 3. Duplicate Style Token Files & Dual Hero Configuration Sources

1. **Removed Obsolete Style Files:** Deleted unused `src/styles/design-system.css` and `src/styles/erpTheme.ts`.
2. **Removed Duplicate `:root` Blocks:** Deduplicated `src/styles/index.css` and `src/public-site/luxuryTheme.css` so both inherit strictly from `src/styles/tokens.css`.
3. **Eliminated Hero/Category Dual-Source Drift (`STOREFRONT_HOME` vs `CMS_HERO_SLIDES`):**
   - Updated `GET /api/public/homepage` (`server/routes/cmsRoutes.ts`) to merge `STOREFRONT_HOME` `/api/media/*` hero and category images onto CMS responses so `HomePage`, `PublicHeader`, and `StorefrontControlPanel` never disagree.
   - Updated `PUT /api/erp/admin/storefront-config` (`server/routes/erpRoutes.ts`) to sync Slide 0 into `CMS_HERO_SLIDES` on every save and invoke `deleteMediaFromStorage(oldFileId)` when replacing media.
