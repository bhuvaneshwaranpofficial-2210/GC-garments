# Giriraj City Garments — Cache Invalidation & Media Replacement Report

**Date:** 2026-12-06  
**Problem Resolved:** Updated hero/category/product images previously failed to reflect reliably across views due to split CMS vs Storefront state, unversioned `/api/media/:fileId` URLs, and long browser caching (`max-age=86400`) without `If-None-Match` (`304`) validation.

---

## 1. Root Causes Identified

1. **Dual-Source Configuration Drift:** `PUT /api/erp/admin/storefront-config` updated `SiteContent['STOREFRONT_HOME']` while `GET /api/public/homepage` read `SiteContent['CMS_HERO_SLIDES']` without syncing Slide 0 or category overrides, and its cleanup code called non-existent `prisma.media.deleteMany(...)`.
2. **No In-Place Replacement / Version Query Parameter:** Uploading a replacement image left orphaned records behind or served the same `/api/media/:fileId` URL string, allowing downstream caches to hold old bytes.
3. **Aggressive Public Caching Without Revalidation:** `GET /api/media/:fileId` set `Cache-Control: public, max-age=86400` and ignored `If-None-Match`.

---

## 2. Architecture Changes Implemented

### A. Versioned Media URLs & In-Place Replacement (`server/services/mediaStorageService.ts`)
- **`toMediaDTO()`**: Exposes `version` and appends `?v=${version}` whenever `version > 1` (`/api/media/MED-...` -> `/api/media/MED-...?v=2`).
- **`replaceMediaBinaryInPlace(fileId, buffer, originalFilename, actor)`**:
  - Validates real JPG/PNG/WEBP magic bytes (`detectImageMimeFromBytes`).
  - Computes new SHA-256 checksum and increments `version` (`nextVersion`).
  - Writes binary atomically to `${folder}/${yyyy}/${mm}/${fileId}_v${nextVersion}.${ext}` via `writeMediaBinaryAtomic`.
  - Updates `MediaAsset` (`fileKey`, `fileSize`, `checksum`, `mimeType`, `version`) and deletes the superseded physical file on disk.
  - Appends an immutable audit entry (`previousVersion`, `newVersion`, `previousChecksum`, `newChecksum`, `replacedBy`, `replacedAt`) to `SiteContent['MEDIA_REPLACEMENT_HISTORY']`.

### B. Targeted ETag `304` & `must-revalidate` (`server/routes/mediaRoutes.ts`)
- Registered `POST /api/media/admin/:fileId/replace` (`requireAuth`, `requireStaff`, `requirePermission('update')`).
- Updated `GET /api/media/:fileId`:
  - Checks `req.headers['if-none-match'] === \`"${meta.checksum}"\`` and returns `304 Not Modified` on cache hit.
  - Sets `Cache-Control: public, max-age=300, must-revalidate` for public categories (preserving `private, max-age=3600` for private customer/order media).

### C. Storefront <-> CMS Single-Source Sync (`cmsRoutes.ts` & `erpRoutes.ts`)
- `GET /api/public/homepage` merges `STOREFRONT_HOME` `/api/media/*` hero and category overrides (with `?v=${version}` on `Category.bannerMedia`) into the CMS payload.
- `PUT /api/erp/admin/storefront-config` syncs Slide 0 into `CMS_HERO_SLIDES` and uses `deleteMediaFromStorage(oldFileId)` for clean orphan removal.
