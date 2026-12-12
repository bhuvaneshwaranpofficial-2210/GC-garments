# Giriraj City Garments — Backblaze B2 Image Migration Inventory

Generated from `npx tsx scripts/migrateMediaToB2.ts --inventory` across `.local_private_media/` and `public/`.

## 1. Inventory Summary

| Metric | Value |
|---|---|
| Total Discovered Image Files | **134** |
| Unique Content Files (SHA-256) | **77** |
| Duplicate Content Files (SHA-256 matches) | **57** |
| Total Raw Size | **31,836,373 bytes** (~30.36 MB) |
| Deduplicated Unique Size | **24,377,864 bytes** (~23.25 MB) |
| Deduplication Savings | **7,458,509 bytes** (23.4%) |
| MariaDB Binary BLOB Columns (`Bytes` / `LongBlob`) | **0** (MariaDB already stores metadata only in `media_assets`) |
| Server-Side Base64 Image Storage | **Blocked** (`erpRoutes.ts` rejects `data:image/` payloads in design documents and product URLs) |
| Migration Status (Local Sandbox) | **READY — PENDING B2 CREDENTIALS & LIVE DB** |

## 2. Category Breakdown

| Media Category | File Count | Total Bytes | Target B2 Prefix |
|---|---:|---:|---|
| `CATALOG_PRODUCT` | 113 | 21,757,410 | `products/{subCategory}/` |
| `HERO_BANNER` | 4 | 4,943,311 | `approved-marketing/hero/` |
| `ORDER_REFERENCE` | 4 | 2,991,931 | `orders/{orderId}/{garmentItemId}/` |
| `MEASUREMENT_REFERENCE` | 2 | 1,694,607 | `measurement-reference/diagrams/` |
| `CATEGORY_BANNER` | 10 | 417,252 | `approved-marketing/categories/` |
| `BRAND_ASSET` | 1 | 31,862 | `approved-marketing/brand/` |

## 3. Exact Content-Hash Duplicate Findings (SHA-256)
- **57 duplicate files** were detected by SHA-256 content hashing:
  1. `sha256: b6affb8dec117203fb1662b0dc9d84b95dbb7b1833e0826d1012928cc19877c0` (`17,925 bytes`) appears **4 times** in `.local_private_media/`:
     - `categories/2026/12/MED-1796294535600-66523D93.jpg`
     - `categories/2026/12/MED-1796294562022-E17F165C.jpg`
     - `customer_references/2026/12/MED-1796223730579-F3D3D366.jpg`
     - `products/2026/12/MED-1796311526804-C5B9E624.jpg`
  2. **54 exact matches** between `.local_private_media/products/2026/12/MED-*.webp|jpg` and `public/assets/fashion/**` (category cards, hero banner, and product galleries).
- `scripts/migrateMediaToB2.ts` deduplicates uploads by SHA-256 (`uploadedHashMap`) so identical binary content is uploaded once and verified without redundant B2 storage consumption.

## 4. Measurement Reference Assets (`public/images/`)
- `measurement-reference-diagram.png` (`875,480 bytes`, `image/png`) → `measurement-reference/diagrams/measurement-reference-diagram.png`
- `neck-height-guide.png` (`819,127 bytes`, `image/png`) → `measurement-reference/diagrams/neck-height-guide.png`
