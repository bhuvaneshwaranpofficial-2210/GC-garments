# Giriraj City Garments — MariaDB Media Metadata Architecture

## Existing Schema Reuse (`prisma/schema.prisma`)
MariaDB already separates media metadata from business records without binary `BLOB` columns:

- **`MediaAsset` (`media_assets`)**:
  - `fileId` (`@id`, `VarChar(64)`): Unique media identifier (`MED-...`).
  - `fileKey` (`@unique`, `VarChar(255)`): Relative filesystem key or Backblaze B2 object key.
  - `storageType` (`VarChar(16)`): `'FILESYSTEM'` (legacy) or `'BACKBLAZE_B2'` (migrated/new B2 uploads).
  - `originalFilename`, `mimeType`, `fileSize`, `checksum` (`Char(64)` SHA-256), `width`, `height`.
  - `category` (`MediaCategory` enum), `visibility` (`PUBLIC` | `PRIVATE`), `version`, `branchId`, `uploadedBy`.
  - `legacyOrderId`, `legacyCustomerId`, `legacyProductId`, `isDeleted`, `uploadedAt`, `updatedAt`.
- **Preserved Foreign Keys & Relationships**:
  - `OrderReferenceMedia` (`order_reference_media`) → `Order`, `OrderGarmentSpec`, `MediaAsset` (`onDelete: Restrict`).
  - `ProductMedia` (`product_media`) → `CatalogProduct`, `MediaAsset` (`onDelete: Restrict`).
  - `Category.bannerMediaId`, `Collection.coverMediaId`, `Collection.bannerMediaId`, `Collection.mobileCoverMediaId` → `MediaAsset` (`onDelete: SetNull`).

## Atomic Upload & Rollback Guarantee (`server/services/mediaStorageService.ts`)
1. Authorize request and validate magic bytes (`JPG` / `PNG` / `WEBP`) and `<= 15 MB`.
2. Upload binary to Backblaze B2 (`b2PutObject`) and verify (`b2HeadObject`).
3. Insert `MediaAsset` metadata row in MariaDB (`storageType: 'BACKBLAZE_B2'`).
4. If MariaDB insert fails, `b2DeleteObject` rolls back the B2 object so no orphaned object or broken metadata link is created.
