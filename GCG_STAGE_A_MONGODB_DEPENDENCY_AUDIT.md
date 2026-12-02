# GIRIRAJ CITY GARMENTS — STAGE A: APPLICATION MONGODB DEPENDENCY AUDIT

**Audit Date:** 2026-12-02  
**Scope:** Complete backend (`server/`), scripts (`scripts/`), and test suite (`tests/`)

---

## 1. Quantitative Dependency Summary

A repository-wide static scan counted **280+ direct Mongoose/MongoDB symbol references** across **33 backend/script files**, plus test suites:

| File / Group | References | Migration Effort | Primary Role / Impact |
|---|---|---|---|
| `server/db.ts` | 3 (MongoClient, URI builder) | **Replace** | Replace with PrismaClient singleton (`server/prisma.ts`) + MariaDB pool config. |
| `server/models/*.ts` (22 files) | 40+ schemas/enums | **Replace** | Consolidated & replaced by `prisma/schema.prisma` + TypeScript domain DTO mappers. |
| `server/index.ts` | **70** (`OrderModel`, `CustomerModel`, `UserModel`, `BranchModel`, `TailorModel`, `MediaAssetModel`) | **High Rewrite** | Core app boot, health diagnostics, bill-number allocator, `/api/orders/*`, `/api/customers/*`, `/api/tailors/*`, `/api/sync`. |
| `server/routes/erpRoutes.ts` | **145** (`User`, `InventoryItem`, `StockMovement`, `Branch`, `Payment`, `Order`, `ProductionJob`, `CatalogProduct`, `OrderChecklistTask`, `ChecklistTemplate`, `OperationalAlert`, `Enquiry`, `SavedDesign`, `ProductReview`, `NotificationLog`, `SareeConversion`, `KurthiConversion`, `Tailoring*`) | **Very High Rewrite** | 65 REST endpoints spanning auth, inventory, payments, checkout, design studio, checklists, alerts, reviews, WhatsApp, conversions. |
| `server/services/mediaStorageService.ts` | **24** (BSON `Buffer`, `GridFSBucket`, `ObjectId`) | **Rewrite** | Replace BSON/GridFS reads/writes/deletes with atomic Hostinger persistent FS I/O + Prisma `media_assets` & dependency guards. |
| `server/routes/mediaRoutes.ts` | **14** (`MediaAssetModel`, `OrderModel`) | **Medium Rewrite** | Swap Mongoose queries & embedded `referenceImages` array mutations to Prisma relational queries (`OrderReferenceMedia`, `ProductMedia`). |
| `server/services/seoService.ts` | **8** (`CatalogProductModel`) | **Low Rewrite** | Swap `.find({ publicationStatus: 'PUBLISHED', isActive: true })` to Prisma `catalogProduct.findMany`. |
| `server/services/whatsappBusinessService.ts` | **6** (`NotificationLogModel`) | **Low Rewrite** | Swap `.findOne`/`.create` to Prisma `notificationLog`. |
| `server/services/tailoringPricingService.ts` | **5** (`Tailoring*Model`) | **Low Rewrite** | Swap 5 sequential `findOne`/`find` calls to Prisma (`in: [...]`). |
| `server/services/productionJobService.ts` | **2** (`ProductionJobModel` upsert `$setOnInsert`) | **Medium Rewrite** | Replace `findOneAndUpdate(..., { upsert: true, $setOnInsert })` with Prisma `upsert({ update: {}, create: ... })` inside a transaction. |
| `server/seedDatabase.ts`, `migrateLegacyOrders.ts`, `importCustomersFromExcel.ts` | 19 | **Archive / Rewrite** | Historical MongoDB scripts superseded by Stage C/D Mongo->MariaDB ETL migration & Prisma seeders. |
| `tests/*.test.ts` (20 test files) | `mongoose`, `OrderModel`, etc. | **High Rewrite** | Update integration tests to run against an isolated MariaDB test schema (`u728224207_City_garments_test` or local MariaDB test DB). |

---

## 2. MongoDB-Specific Features Requiring Special SQL Translation

Code inspection confirmed **0 `.aggregate()` pipelines** and **0 `.populate()` calls** in application routes, which simplifies translation considerably. However, **8 MongoDB-specific idioms** do NOT map 1:1 without careful SQL design:

1. **`OrderSchema` `strict: false` & Dynamic `Mixed` Sub-Objects:**
   - Live orders store arbitrary/evolving keys inside `measurements.rawMeasurements`, `garmentSpecs[].stitchingDetails`, `cuttingDetails`, `conversionRecords`, `bottomWearRecords`, `workflowHistory`, and `productionMilestones`.
   - **SQL Solution:** Model stable relational structure (`measurement_snapshots`, `measurement_custom_fields`, `order_garment_specs`, `order_status_history`, `production_milestones`, `manual_conversions`, `bottom_wear_records`) AND preserve raw flexible dictionaries (`raw_measurements_json`, `cutting_details_json`, `worksheet_json`) in MariaDB `JSON` columns so zero attributes are ever silently dropped!
2. **Atomic Positional Array Decrement (`$inc: { 'variants.$.stock': -qty }` in `erpRoutes.ts:687`):**
   - `POST /api/public/checkout` atomically decrements variant stock only if `stock >= qty`, and compensates (`$inc: +qty`) on error.
   - **SQL Solution:** Execute inside `prisma.$transaction(async (tx) => ...)` using guarded atomic update `UPDATE product_variants SET stock = stock - ? WHERE product_id = ? AND sku = ? AND stock >= ?` and checking `affectedRows === 1` (automatic rollback on failure — cleaner & safer than Mongo's compensating loop!).
3. **Partial Unique Index on `payments` (`{ provider: 1, transactionReference: 1 }, { partialFilterExpression: { transactionReference: { $gt: '' } } }`):**
   - MariaDB has no partial index `WHERE` predicate. Storing empty string `""` in a `UNIQUE(provider, transaction_reference)` index would fail on the second cash payment!
   - **SQL Solution:** Normalize `""` -> SQL `NULL` before every insert/update; MariaDB allows multiple `NULL`s in `UNIQUE(provider, transaction_reference)` while enforcing uniqueness on all non-null gateway references.
4. **MongoDB `upsert: true` + `setDefaultsOnInsert` + `new: true` (used in `POST /api/orders`, `PUT /api/tailors/:id`, `PUT /api/conversions`, `syncProductionJobsForOrder`):**
   - **SQL Solution:** Use explicit Prisma `$transaction` + `findUnique` / `upsert` (`create` vs `update`), plus normalized child replacement (`deleteMany` + `createMany` for order items/specs/notes when updating within a single ACID transaction).
5. **Bounded `$push` History Arrays & `$inc: { tokenVersion: 1 }`:**
   - Customer `history` `$push` maps to clean normalized `INSERT INTO customer_history`.
   - `UserModel.updateOne(..., { $inc: { tokenVersion: 1 } })` maps natively to `prisma.staffUser.update({ data: { tokenVersion: { increment: 1 } } })`.
6. **MongoDB `$regex` Case-Insensitive Search & Compound `text` Index (`orders`):**
   - Case-insensitive `RegExp(escapeRegex(q), 'i')` queries across `customers`, `orders`, `inventory_items`, `media_assets` map to MariaDB `utf8mb4_unicode_ci` case-insensitive `contains` (`LIKE '%...%'`) plus `FULLTEXT` indexes where needed.
7. **Sequential ID Allocators (`allocateNextOrderBillNumber`, `customerId`, `itemId`, `productId`):**
   - Current Mongoose code scans max IDs in memory (`find().select().lean()`) and checks `exists()` in a loop, which can race under concurrent requests.
   - **SQL Solution:** Wrap allocation + `INSERT` inside a MariaDB `SERIALIZABLE` / row-locked transaction (`SELECT ... FOR UPDATE` on a sequence/counter or `max` prefix query) with automatic retry on `P2002` duplicate key.
8. **MongoDB GridFS (`media_gridfs.files` & `.chunks`) & `ObjectId`:**
   - Only `MediaAsset.gridfsFileId` uses `ObjectId` at the schema level (`CatalogProduct` check also had `24-hex _id` fallback). Moving binaries to Hostinger persistent FS completely eliminates `GridFSBucket` and `ObjectId` dependencies!

---

## 3. Data-Access Refactoring Strategy (Zero Business Logic Regression)

Before touching routes in Stage C, introduce a clean repository/service boundary (`server/repositories/*`) or direct Prisma service helpers matching every response shape expected by the React frontend (`src/context/OrderContext.tsx`, `src/services/api.ts`, and public storefront pages), preserving:
- Exact JSON response contracts (so the React TypeScript frontend requires **minimal or zero breaking changes** during the DB swap!).
- Exact error codes (`400`, `401`, `403`, `404`, `409`, `503`) expected by our 39 existing Vitest security, SEO, media, and cross-device sync tests.
