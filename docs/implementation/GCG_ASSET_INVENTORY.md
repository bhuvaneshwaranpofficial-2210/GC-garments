# Giriraj City Garments — Authoritative Asset Inventory

**Date:** 2026-12-06  
**Scope:** Full repository static assets, stylesheets, typography configuration, and MariaDB `media_assets` + `.local_private_media` storage inventory.

---

## 1. Authoritative Stylesheets & Design Tokens (`src/`)

Only **4 CSS files** remain in `src/` (duplicate `src/styles/design-system.css` and `src/styles/erpTheme.ts` were removed):

| File | Role | Status |
|---|---|---|
| `src/styles/tokens.css` | **Single Authoritative Design Token Source** (Modern Luxury public palette, `EB Garamond` font variables, ERP Slate/Charcoal palette, Commerce dark palette, Rectangular spacing & geometry) | Active (Authoritative) |
| `src/styles/index.css` | Main application stylesheet importing `./tokens.css` and `./erp-theme.css`; global Tailwind v4 & form/table styling | Active |
| `src/styles/erp-theme.css` | ERP Slate/Charcoal utility helpers | Active |
| `src/public-site/luxuryTheme.css` | Storefront `.luxury-root`, `.font-luxury-serif`, `.btn-luxury-*`, `.input-luxury`, `.card-luxury` classes consuming `tokens.css` variables | Active |

---

## 2. Static Public Assets (`public/`)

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

---

## 3. Managed Media Storage (`media_assets` & `.local_private_media`)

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
