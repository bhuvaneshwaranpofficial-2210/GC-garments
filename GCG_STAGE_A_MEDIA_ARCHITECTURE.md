# GIRIRAJ CITY GARMENTS — STAGE A: CENTRAL MEDIA LIBRARY & PERSISTENT STORAGE ARCHITECTURE

**Audit Date:** 2026-12-02  
**Current Media Inventory:** 68 binary assets in MongoDB `media_assets` (~12.18 MiB) + 68 static image files (~11.85 MiB) under `e:\Garments\public` (`assets/fashion` & `images`)  
**Target Storage Split:** Hostinger verified persistent filesystem (actual binary files) + MariaDB `media_assets` (metadata & relative keys)

---

## 1. Unified Central Media Architecture Principles

1. **Single Express Media API Shared by Website & ERP:**
   - All uploads, metadata updates, library browsing, and binary streaming route through `/api/media/*` (`server/routes/mediaRoutes.ts` backed by a rewritten `server/services/mediaStorageService.ts`).
   - Both the public storefront (categories, collections, hero banners, promo banners, Design Studio) and internal ERP (Front Desk order references, Cutting printouts, Catalog Product Management, Inventory references, Brand assets) reference immutable `/api/media/:fileId` URLs — **eliminating hardcoded image duplication** (such as the static arrays in `src/public-site/HomePage.tsx` and `src/public-site/PublicHeader.tsx`, and static `/images/long-dress/*.png` paths).
2. **No External Cloud Vendors:** Strictly no Cloudinary, AWS S3, or Firebase Storage. All binaries reside on verified persistent Hostinger storage; metadata resides in Hostinger MariaDB (`u728224207_City_garments`).
3. **Never Use `hbuilds/current` or `public_html`:**
   - Root path configured strictly via environment variable `MEDIA_STORAGE_ROOT` (e.g., `/home/u728224207/domains/girirajcitygarments.com/private_media` once validated across restart/deploy/rollback, or `/var/lib/gcg-private-media` on Hostinger KVM VPS if shared Web App fails canary checks).
   - Startup safety assertion refuses to boot/write if `MEDIA_STORAGE_ROOT` resolves inside `hbuilds` or `public_html`.

---

## 2. Persistent Filesystem Layout & Storage Keys

MariaDB stores **only relative forward-slash `file_key` values** — never machine-specific paths like `/home/u728224207/...` or Windows paths.

```text
${MEDIA_STORAGE_ROOT}/
  products/               (CATALOG_PRODUCT)
  categories/             (CATEGORY_BANNER)
  hero/                   (HERO_BANNER)
  collections/            (COLLECTION_COVER)
  promotions/             (PROMO_BANNER)
  editorial/              (EDITORIAL)
  brand/                  (BRAND_ASSET)
  customer_references/    (ORDER_REFERENCE)
  design_studio/          (DESIGN_STUDIO)
  attachments/            (ATTACHMENT, INVENTORY_REFERENCE)
```

- **Relative Key Convention:** `<folder>/<YYYY>/<MM>/<fileId>.<ext>` (e.g., `customer_references/2026/12/MED-1733140000-A1B2C3D4.webp`).
- **Collision-Resistant Internal Filenames:** `MED-${Date.now()}-${crypto.randomBytes(6).toString('hex').toUpperCase()}.${verifiedExt}`, ignoring user-supplied paths/extensions for disk naming while preserving sanitized `originalFilename` in MariaDB metadata.

---

## 3. MariaDB Metadata Design (`media_assets` & Link Tables)

`media_assets` stores all required attributes:
- **Identity & Storage:** `file_id` (PK `MED-...`), `file_key` (unique relative key), `original_filename`, `mime_type`, `file_size`, `checksum` (SHA-256 hex digest), `width`, `height`, `version` (monotonic integer for replacements).
- **Classification & Discovery:** `category` (`MediaCategory` enum covering products, hero, categories, collections, promos, editorial, brand, customer references, design studio, attachments), `title`, `alt_text`, `notes`, `tags_json`.
- **Ownership & Security:** `visibility` (`PUBLIC` vs `PRIVATE`), `branch_id`, `uploaded_by`, `uploaded_at`, `is_deleted`.
- **Relational Integrity:** `order_reference_media` (`order_id`, `garment_spec_id`, `media_id` with `ON DELETE RESTRICT`), `product_media` (`product_id`, `media_id` with `ON DELETE RESTRICT`), plus `categories.banner_media_id`, `collections.cover_media_id`, and `site_contents.media_file_ids_json`.

---

## 4. Security, File Validation & Access Control

1. **Magic-Byte Inspection & Re-Validation:** Retain and reuse `detectImageMimeFromBytes()` on raw memory buffers (`multer.memoryStorage()`, 15 MB limit) — accepting strictly verified `image/jpeg`, `image/png`, and `image/webp`. Reject SVGs, HTML, PDFs disguised as images, PHP/JS scripts, and double-extension executables (`shell.php.jpg`).
2. **SHA-256 Integrity:** Compute SHA-256 prior to disk write; write atomically to `${fileKey}.tmp` and `fs.rename()` to final path; immediately re-stat size before committing MariaDB metadata (with compensating unlink on DB error).
3. **Directory & File Permissions + Traversal Prevention:**
   - Directories created with `0750`; image files written with `0640` (non-executable).
   - Strict `path.resolve(MEDIA_STORAGE_ROOT, fileKey)` verification confirming `resolved.startsWith(path.resolve(MEDIA_STORAGE_ROOT) + path.sep)` before every read/write/unlink.
   - No Apache/LiteSpeed static alias to `MEDIA_STORAGE_ROOT`; zero directory indexing (`Options -Indexes`).
4. **Access Authorization on `GET /api/media/:fileId`:**
   - `visibility === 'PUBLIC'` (`CATALOG_PRODUCT`, `HERO_BANNER`, `CATEGORY_BANNER`, `COLLECTION_COVER`, `PROMO_BANNER`, `EDITORIAL`, `BRAND_ASSET`): Served publicly with `X-Content-Type-Options: nosniff`, `ETag`, and `Cache-Control: public, max-age=86400`.
   - `visibility === 'PRIVATE'` (`ORDER_REFERENCE`, `DESIGN_STUDIO`, `ATTACHMENT`, `INVENTORY_REFERENCE`): Requires valid HttpOnly cookie auth; `CUSTOMER` role limited strictly to matching `customerId`; `STAFF` role checked via `canAccessBranch(user, media.branchId)` and `order_reference_media`; emits `Cache-Control: private, max-age=3600` (never cached publicly on Hostinger `hcdn`).

---

## 5. Replacement, Historical Order Protection & Deletion Rules

- **Safe Replacement:** Upload new file & insert/update new version (`version + 1` or new `MED-...` ID) first; link to product/order; only unlink old binary on disk if zero remaining records in `order_reference_media`, `product_media`, `categories`, `collections`, or `site_contents` reference that `file_id`.
- **Dependency & Historical Protection:**
  - `DELETE /api/media/:fileId` checks all reference tables (`order_reference_media`, `product_media`, `categories`, `collections`, `site_contents`).
  - If `order_reference_media` references the image, deletion is **hard-blocked** (`409 Conflict` — never delete images tied to historical orders; only unlinking from an active draft/unprocessed order is permitted if authorized).

---

## 6. Hardcoded Frontend Image Consolidation Plan

Audit of `e:\Garments\src\` identified duplicated hardcoded paths in:
- `src/public-site/HomePage.tsx` (8 category banner paths `/assets/fashion/categories/*.webp` + hero)
- `src/public-site/PublicHeader.tsx` (8 duplicate category mega-menu paths)
- `src/public-site/LongDressIllustration.tsx` (4 measurement guide `/images/...` illustrations)

**Target Central Media Library Flow:**
1. Import all 68 MongoDB `media_assets` binaries + any remaining static website images into `${MEDIA_STORAGE_ROOT}` with `MediaAsset` rows in MariaDB.
2. Populate `categories`, `collections`, and `site_contents` (HERO, CATEGORY, COLLECTION, PROMO_BANNER, EDITORIAL) with database `fileId`s (`/api/media/:fileId`).
3. Expose lightweight public bootstrap endpoints (`GET /api/public/site-content`, `GET /api/public/categories`, `GET /api/catalog`) and replace hardcoded `HomePage` / `PublicHeader` image URLs with DB-backed Media Library selections manageable directly inside the ERP Media Library module.
