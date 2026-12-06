# Giriraj City Garments — Database Media Reference & Orphan Audit

**Date:** 2026-12-06  
**Service Implementation:** `server/services/mediaStorageService.ts` (`auditMediaReferences`, `cleanupOrphanMediaAssets`)  
**API Endpoints:** `GET /api/media/admin/audit`, `POST /api/media/admin/cleanup-orphans`

---

## 1. Cross-Schema Reference Scan Coverage

`auditMediaReferences()` validates every non-deleted `MediaAsset` against filesystem binaries in `E:\Garments\.local_private_media` and inspects all reference paths across:

1. `OrderReferenceMedia.mediaId`
2. `ProductMedia.mediaId`
3. `Category.bannerMediaId`
4. `Collection.coverMediaId`, `Collection.bannerMediaId`, `Collection.mobileCoverMediaId`
5. `ProductGalleryImage.mediaId` & `.url`
6. `CatalogProduct.mainImage` & `.imagesJson`
7. `SiteContent.mediaFileIdsJson` & `.dataJson` (`MED-*` token extraction, excluding audit history logs)
8. `TailoringGarment.imageUrl`, `TailoringFabric.imageUrl`, `TailoringDesign.imageUrl`, `TailoringWork.imageUrl`

---

## 2. Protection Policy for Historical & Customer Data

Protected categories (`ORDER_REFERENCE`, `DESIGN_STUDIO`, `ATTACHMENT`, `INVENTORY_REFERENCE`) are **never** classified as `safeOrphans` and are excluded from automated cleanup even when unlinked from current storefront pages.

---

## 3. Audit Results Summary

| Audit Check | Before Cleanup | After Soft-Archive Cleanup |
|---|---:|---:|
| Active `MediaAsset` count | 77 | 50 |
| Actively referenced assets | 48 | 48 |
| Broken active references (`brokenReferenceCount`) | 0 | 0 |
| Missing files on disk (`missingOnDiskCount`) | 3 | 0 |
| Protected historical unreferenced assets | 2 | 2 |
| Unreferenced non-historical `safeOrphans` | 27 | 0 |

Every soft-archived asset (`isDeleted: true`) was recorded in `SiteContent` key `MEDIA_CLEANUP_HISTORY` (`section: 'MEDIA_AUDIT'`).
