# GCG MariaDB Architecture Audit

## 1. Live Database Verification (`12.3.4-MariaDB-log` via Prisma `v7.10.1`)
**Status:** Database verified

| Table / Model | Live Row Count | Integrity / Notes |
|---|---:|---|
| `customers` (`Customer`) | `4,236` | Preserved intact; indexed on `oldRNo`, `customerName`, `primaryPhone`, `isArchived` |
| `orders` (`Order`) | `2` | Preserved intact; indexed on `branchId+status`, `customerId`, `billNumber`, `cuttingOrderType` |
| `measurement_snapshots` | `2` | Order-level measurement persistence verified |
| `measurement_custom_fields` | `13` | Per-order `garment_height:*` & `skirt_length:*` persistence verified |
| `production_jobs` | `5` | `upsert` idempotency prevents `P2002` collisions on order edits |
| `payments` | `0` | Schema & ledger ready |
| `catalog_products` | `45` | E-commerce catalog separated from walk-in orders |
| `commerce_orders` | `1` | E-commerce orders separated from walk-in orders |
| `staff_users` | `18` | Includes duplicate/test rows noted in Technical Debt Register |
| `media_assets` | `81` | `54` `BACKBLAZE_B2`, `27` `FILESYSTEM` |

## 2. Schema & Collation Observations
- Observed MySQL/MariaDB collation `utf8mb4_unicode_ci` vs literal comparison error (`Code 1267`) if mixing raw collations; standard Prisma queries work cleanly.
- `server/index.ts` missing `import fs from 'fs'` fixed (`GET /favicon.ico` changed from `500` to `200`).
