# Giriraj City Garments — Backblaze B2 Migration Plan

## Controlled 7-Step Sequence

1. **Step 1 — Backup**:
   - Export full MariaDB backup (`mysqldump` / Hostinger snapshot) and archive `.local_private_media/` + `public/images/` before any mutation.
   - Run `npx tsx scripts/migrateMediaToB2.ts --inventory` to record SHA-256 hashes and references.
2. **Step 2 — Backblaze B2 Integration**:
   - Configure `B2_ENABLED=true`, `B2_ACCOUNT_REGION`, `B2_ENDPOINT`, `B2_BUCKET_NAME=gcg-media`, `B2_ACCESS_KEY_ID`, `B2_SECRET_ACCESS_KEY`, and `B2_PUBLIC_BASE_URL` in server `.env` only.
   - Verified via `server/services/backblazeB2Client.ts` (`b2PutObject`, `b2HeadObject`, `b2GetObject`, `b2DeleteObject`, `b2ListObjects`, `createB2PresignedGetUrl`).
3. **Step 3 — Sample Migration**:
   - Run `npx tsx scripts/migrateMediaToB2.ts --sample` to migrate 1 representative asset per category, verify `HeadObject` size + `GetObject` SHA-256, and update MariaDB `media_assets` only after verification.
4. **Step 4 — Full Controlled Batch Migration**:
   - Run `npx tsx scripts/migrateMediaToB2.ts --migrate` with SHA-256 deduplication (`uploadedHashMap`) and per-object `HeadObject` + `GetObject` SHA-256 verification before updating `storageType='BACKBLAZE_B2'`.
5. **Step 5 — Application Integration**:
   - Centralized in `server/services/mediaStorageService.ts` and `server/routes/mediaRoutes.ts`. All new uploads write to B2 when `B2_ENABLED=true` and roll back B2 objects if MariaDB insert fails.
6. **Step 6 — Switch Image Reads**:
   - `getMediaBinaryFromStorage` and `getAuthorizedMediaAccessUrl` serve `BACKBLAZE_B2` objects directly or via short-lived signed URLs, retaining `B2_LEGACY_FALLBACK_ENABLED=true` until 100% verification.
7. **Step 7 — Post-Verification Binary Cleanup**:
   - Run `npx tsx scripts/migrateMediaToB2.ts --verify` first. Only after `mismatches === 0` and backup confirmation, disable `B2_LEGACY_FALLBACK_ENABLED=false` and archive/remove redundant filesystem binaries while preserving all MariaDB `media_assets` metadata and relations.
