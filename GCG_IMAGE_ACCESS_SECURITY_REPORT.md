# Giriraj City Garments — Image Access Security Report

## Verified Security Controls

| Security Control | Implementation | Verification |
|---|---|---|
| **Server-Side B2 Credentials Only** | `B2_ACCESS_KEY_ID` & `B2_SECRET_ACCESS_KEY` read only in `server/services/backblazeB2Client.ts`; excluded from `getSanitizedB2Status()` and `GET /api/media/admin/b2-status` | **PASS** (`tests/backblazeB2Migration.test.ts` Test 3) |
| **Tampered / Path-Traversal Object Keys** | `validateB2ObjectKey` rejects `..`, leading `/`, trailing `/`, `//`, Windows drive prefixes, and control characters | **PASS** (`tests/backblazeB2Migration.test.ts` Test 3) |
| **MIME Spoofing & Payload Size Enforcement** | `detectImageMimeFromBytes` checks magic bytes (`JPG` `FF D8 FF`, `PNG` `89 50 4E 47`, `WEBP` `RIFF...WEBP`); `MAX_MEDIA_FILE_SIZE_BYTES = 15 MB` | **PASS** (`tests/backblazeB2Migration.test.ts` Test 3) |
| **Private Image Authorization** | `GET /api/media/:fileId` & `GET /api/media/:fileId/signed-url` enforce `verifyAuthToken`, `CUSTOMER` ownership (`meta.customerId === req.user.customerId`), and staff `canAccessBranch` | Implemented in `server/routes/mediaRoutes.ts` |
| **Short-Lived Signed URLs & Expiry** | `createB2PresignedGetUrl` signs `AWS4-HMAC-SHA256` URLs with configurable `B2_SIGNED_URL_TTL_SECONDS` (30–3600s, default 300s); expired URLs return HTTP `403` | **PASS** (`tests/backblazeB2Migration.test.ts` Test 2) |
| **Reference-Protected Deletion** | `deleteMediaFromStorage` returns HTTP `409` if referenced by `order_reference_media`, `product_media`, `categories`, or `collections` | Preserved in `mediaStorageService.ts` & `mediaRoutes.ts` |
| **No PII in Public Object Keys** | `buildB2ObjectKey` uses generated `fileId` (`MED-...`) instead of customer names or phone numbers | **PASS** (`tests/backblazeB2Migration.test.ts` Test 1–2) |
