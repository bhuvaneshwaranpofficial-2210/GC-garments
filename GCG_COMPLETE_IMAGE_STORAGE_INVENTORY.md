# Giriraj City Garments — Complete Image Storage Inventory

## Storage Locations Inspected
1. **MariaDB Schema (`prisma/schema.prisma`)**:
   - `MediaAsset` (`media_assets`): Stores metadata (`fileId`, `fileKey`, `originalFilename`, `mimeType`, `fileSize`, `checksum`, `storageType`, `category`, `visibility`, `version`, `branchId`, `uploadedBy`, `legacyOrderId`, `legacyCustomerId`, `legacyProductId`, `isDeleted`).
   - **Zero `Bytes` / `BLOB` columns** exist in `prisma/schema.prisma`.
   - Relational link tables: `OrderReferenceMedia`, `ProductMedia`, `Category.bannerMediaId`, `Collection.coverMediaId`, `Collection.bannerMediaId`, `Collection.mobileCoverMediaId`, `ProductGalleryImage.mediaId`.
   - Legacy URL/JSON fields: `CatalogProduct.mainImage`, `CatalogProduct.imagesJson`, `TailoringGarment.imageUrl`, `TailoringFabric.imageUrl`, `TailoringDesign.imageUrl`, `TailoringWork.imageUrl`, `SiteContent.mediaFileIdsJson`.
2. **Local Persistent Media Root (`MEDIA_STORAGE_ROOT=.local_private_media`)**:
   - **75 files** across `categories/`, `customer_references/`, `hero/`, and `products/`.
3. **Public Static Media (`public/`)**:
   - **59 image files** across `public/images/` (2 measurement diagrams), `public/brand/` (1 logo), and `public/assets/fashion/` (8 category `.webp`, 3 hero `.jpg`/`.webp`, 45 product `.jpg`).
   - Ordinary CSS/JS/font assets are excluded.

## Totals
- **134 total image files** (`31,836,373 bytes`).
- **77 unique SHA-256 binaries** (`24,377,864 bytes`).
- Live MariaDB row-level `media_assets` query: `NOT_TESTED (offline sandbox — remote MariaDB srv1189.hstgr.io:3306 unreachable)`. Use `npx tsx scripts/migrateMediaToB2.ts --inventory` in a connected environment to cross-check DB rows.
