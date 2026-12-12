# Giriraj City Garments — Backblaze B2 Storage Architecture

## Responsibility Separation
- **MariaDB**: Permanent operational database for all business records (customers, orders, measurements, billing, payments, employees, permissions, production, audit logs) and all media metadata (`media_assets`, `order_reference_media`, `product_media`).
- **Backblaze B2 (`gcg-media`)**: Centralized S3-compatible object storage for all GCG image binaries (`server/services/backblazeB2Client.ts`).

## Environment Configuration (Server-Side Only)
Added to `.env.example`:
- `B2_ENABLED=false`
- `B2_ACCOUNT_REGION=`
- `B2_ENDPOINT=`
- `B2_BUCKET_NAME=gcg-media`
- `B2_ACCESS_KEY_ID=`
- `B2_SECRET_ACCESS_KEY=`
- `B2_PUBLIC_BASE_URL=`
- `B2_SIGNED_URL_TTL_SECONDS=300`
- `B2_FREE_STORAGE_LIMIT_BYTES=10737418240`
- `B2_LEGACY_FALLBACK_ENABLED=true`

## Object Key Hierarchy (`buildB2ObjectKey`)
- `products/{subCategory}/{fileId}.{ext}` (`CATALOG_PRODUCT`)
- `measurement-reference/{subCategory}/{fileId}.{ext}` (`MEASUREMENT_REFERENCE`)
- `orders/{orderId}/{garmentItemId}/{fileId}.{ext}` (`ORDER_REFERENCE`)
- `customers/{customerId}/{fileId}.{ext}` (`CUSTOMER_UPLOAD` / `ATTACHMENT`)
- `approved-marketing/{folder}/{fileId}.{ext}` (`HERO_BANNER`, `CATEGORY_BANNER`, `COLLECTION_COVER`, `PROMO_BANNER`, `EDITORIAL`, `BRAND_ASSET`)
- `internal/{folder}/{fileId}.{ext}` (`DESIGN_STUDIO`, `INVENTORY_REFERENCE`)

## Cost & Storage Monitoring (`server/services/b2StorageMonitorService.ts`)
- Tracks total object count, stored bytes, B2 vs filesystem breakdown, process upload/download/delete/signed-URL counters, and estimated monthly cost above the 10 GB free allowance (`$0.006/GB-month`).
- Emits `OK` (`< 80%`), `WARNING` (`>= 80%`), and `ALERT` (`>= 100%`) via `GET /api/media/admin/b2-status` (`SUPER_ADMIN` / `OWNER` only) without ever enabling paid upgrades automatically.
