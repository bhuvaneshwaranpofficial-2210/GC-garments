# Giriraj City Garments — Image Binary Cleanup Report

## 1. MariaDB Binary Column Audit (`prisma/schema.prisma`)
- **Result**: `0` `Bytes` / `BLOB` / `LongBlob` / `MediumBlob` columns exist in `prisma/schema.prisma`.
- **Base64 Prevention**: `server/routes/erpRoutes.ts` explicitly rejects `data:image/` payloads in design documents (`lines 1147, 1212`) and catalog product URLs (`lines 2154, 2276`).
- **Conclusion**: MariaDB does not store image binaries; it stores metadata only in `media_assets` and relational links (`order_reference_media`, `product_media`).

## 2. Local Filesystem Binary Preservation (Pre-Migration Rule)
- **Source binaries in `.local_private_media/` (75 files) and `public/` (59 files) were NOT deleted**, honoring the strict preservation rule:
  > *"Do not delete source image binaries before verified migration."*
- `B2_LEGACY_FALLBACK_ENABLED=true` remains enabled by default so `getMediaBinaryFromStorage` continues serving local filesystem assets until live B2 migration + `--verify` (`mismatches === 0`) completes.
- **Post-Verification Cleanup Prerequisites**:
  1. Confirm full MariaDB + `.local_private_media/` backup.
  2. Run `npx tsx scripts/migrateMediaToB2.ts --verify` with `0` mismatches.
  3. Set `B2_LEGACY_FALLBACK_ENABLED=false` and verify all ERP/storefront images load from B2 before archiving `.local_private_media/` binaries.
