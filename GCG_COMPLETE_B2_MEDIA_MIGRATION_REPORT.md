# GIRIRAJ CITY GARMENTS — COMPLETE BACKBLAZE B2 MEDIA MIGRATION REPORT

**Status:** `Database verified` · `Tested` (Live B2 `HeadObject` verified `54/54`)  
**Date:** 2026-12-09  
**Bucket:** `gc-fashions` (`us-east-005`, `https://s3.us-east-005.backblazeb2.com`)

---

## 1. Live MariaDB `media_assets` Inventory

Direct query against Hostinger MariaDB (`srv1189.hstgr.io` / `u728224207_City_garments`):

| `storage_type` | `is_deleted` | Row Count | Classification |
|---|---:|---:|---|
| `BACKBLAZE_B2` | `0` (Active) | **54** | 100% of all active registered application media |
| `FILESYSTEM` | `1` (Soft-deleted) | **27** | Soft-deleted legacy seed rows from `2026-12-02` |
| **Total rows in `media_assets`** | — | **81** | 54 active (B2) + 27 soft-deleted (legacy) |

## 2. Live Backblaze B2 Verification (`--verify`)

Executed `npx tsx scripts/migrateMediaToB2.ts --verify` directly against Backblaze B2 bucket `gc-fashions`:

```json
{
  "totalB2Assets": 54,
  "verified": 54,
  "mismatches": 0
}
```

- **100% (`54/54`)** of active registered media objects exist in `gc-fashions` with exact `ContentLength` match and `0` mismatches.
- **0** active `FILESYSTEM` media assets remain unmigrated (`nonB2Count: 0`).

## 3. Local Repository & Private Storage Inventory (`--inventory`)

Executed `npx tsx scripts/migrateMediaToB2.ts --inventory`:
- Private media root: `E:\Garments\.local_private_media`
- Total local image files across `.local_private_media/` and `public/`: **134** (`77` unique SHA-256 hashes, `57` duplicates between `.local_private_media/` and `public/assets/fashion/`).
- Total bytes: `31,836,373` (`24,377,864` unique bytes).
- Category breakdown: `CATALOG_PRODUCT` (113), `CATEGORY_BANNER` (10), `ORDER_REFERENCE` (4), `HERO_BANNER` (4), `MEASUREMENT_REFERENCE` (2), `BRAND_ASSET` (1).

## 4. Safe Fallback & Cutover Posture

- `B2_ENABLED=true`, `configured=true`, `active=true`, `signedUrlTtlSeconds=300`, `freeStorageLimitBytes=10,737,418,240` (10 GB free-tier guardrail).
- `legacyFallbackEnabled` remains `true` intentionally until an offsite database + static-asset backup is archived and approved for full local-file retirement.
- All new uploads route through the centralized Backblaze B2 media service (`server/services/mediaStorageService.ts` + `server/services/backblazeB2Client.ts`).
- Original local files and soft-deleted historical metadata rows were **NOT** deleted.
