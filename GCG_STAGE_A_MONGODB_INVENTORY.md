# GIRIRAJ CITY GARMENTS — STAGE A: COMPLETE MONGODB INVENTORY

**Audit Date:** 2026-12-02  
**Audit Type:** STRICTLY READ-ONLY Discovery (`giriraj_garments`)  
**Source Code Audited:** `e:\Garments\server\models\` (22 schema modules), `server\` services & routes  
**Live Atlas Audit:** Read-only inspection of `giriraj_garments` (Zero PII printed; zero mutations performed)

---

## 1. Executive Summary

- **Total Mongoose Model Files:** 22 files defining **26 Mongoose Models**
- **Total Materialized Collections in Live Atlas (`giriraj_garments`):** **27 collections** (25 application/entity collections + 2 GridFS collections: `media_gridfs.files` and `media_gridfs.chunks`)
- **Unmaterialized Model in Live Atlas (0 docs):** `site_contents` (`SiteContentModel` exists in `server/models/SiteContent.ts` and schema is active, not yet populated) -> **28 logical collections total**
- **Total Live Documents:** **4,388 documents** across 10 populated collections (plus 17/18 empty initialized collections)
- **Active Binary Storage Usage:** `media_assets` stores **68 binaries totaling 12,769,012 bytes (~12.18 MiB)** using inline BSON `Buffer` (`storageType: "BSON"`); `media_gridfs.*` currently holds **0 chunks / 0 bytes**.
- **MongoDB Transactions / Aggregations:** Application runtime code uses **0 `startSession()` transactions** and **0 `$lookup`/`.aggregate()` pipelines** (all queries use `.find()`, `.findOne()`, `.findOneAndUpdate()`, `.countDocuments()`, `.updateOne()`, `.updateMany()`, `.create()`). Two routes in `erpRoutes.ts` rely on MongoDB atomic positional `$inc` (`CatalogProduct.variants.$.stock` in `/public/checkout` and `User.tokenVersion` in `/auth/logout`), and `POST /api/customers/:customerId` / `DELETE` uses `$push` for bounded `history` arrays.

---

## 2. Complete Collection Inventory Matrix (Live Atlas `giriraj_garments`)

| # | MongoDB Collection | Mongoose Model (`server/models/`) | Live Count | Indexes | Observed Key Paths | Status |
|---|---|---|---|---|---|---|
| 1 | `customers` | `CustomerModel` (`Customer.ts`) | **4,227** | 6 | 24 | Populated (Master Register) |
| 2 | `media_assets` | `MediaAssetModel` (`MediaAsset.ts`) | **68** | 13 | 21 (+ `data` binary) | Populated (`66` Catalog, `2` Order Ref) |
| 3 | `catalogproducts` | `CatalogProductModel` (`CatalogProduct.ts`) | **45** | 6 | 29 | Populated |
| 4 | `operationalalerts` | `OperationalAlertModel` (`OperationalAlert.ts`) | **18** | 4 | 11 | Populated |
| 5 | `orderchecklisttasks` | `OrderChecklistTaskModel` (`OrderChecklistTask.ts`) | **14** | 5 | 16 | Populated |
| 6 | `orders` | `OrderModel` (`Order.ts`) | **12** | 14 | 275 (nested paths) | Populated (`12` Offline, `0` Online) |
| 7 | `tailors` | `TailorModel` (`Tailor.ts`) | **4** | 3 | 13 | Populated |
| 8 | `payments` | `PaymentModel` (`Payment.ts`) | **2** | 7 | 17 | Populated |
| 9 | `branches` | `BranchModel` (`Branch.ts`) | **1** | 3 | 10 | Populated (`BR-001`) |
| 10 | `users` | `UserModel` (`User.ts`) | **1** | 6 | 15 | Populated (`USR-ADMIN-01`) |
| 11 | `checklisttemplates` | `ChecklistTemplateModel` (`ChecklistTemplate.ts`) | 0 | 4 | — | Schema + Indexes ready |
| 12 | `enquiries` | `EnquiryModel` (`Enquiry.ts`) | 0 | 4 | — | Schema + Indexes ready |
| 13 | `inventory_items` | `InventoryItemModel` (`Inventory.ts`) | 0 | 6 | — | Schema + Indexes ready |
| 14 | `kurthi_conversions` | `KurthiConversionModel` (`KurthiConversion.ts`) | 0 | 3 | — | Schema + Indexes ready |
| 15 | `media_gridfs.chunks` | Native GridFS (`mediaStorageService.ts`) | 0 | 2 | — | GridFS >8MB chunk bucket |
| 16 | `media_gridfs.files` | Native GridFS (`mediaStorageService.ts`) | 0 | 2 | — | GridFS >8MB file metadata |
| 17 | `notificationlogs` | `NotificationLogModel` (`NotificationLog.ts`) | 0 | 7 | — | Schema + Indexes ready |
| 18 | `production_jobs` | `ProductionJobModel` (`ProductionJob.ts`) | 0 | 7 | — | Schema + Indexes ready |
| 19 | `productreviews` | `ProductReviewModel` (`ProductReview.ts`) | 0 | 6 | — | Schema + Indexes ready |
| 20 | `saree_conversions` | `SareeConversionModel` (`SareeConversion.ts`) | 0 | 3 | — | Schema + Indexes ready |
| 21 | `saveddesigns` | `SavedDesignModel` (`SavedDesign.ts`) | 0 | 4 | — | Schema + Indexes ready |
| 22 | `stock_movements` | `StockMovementModel` (`Inventory.ts`) | 0 | 4 | — | Schema + Indexes ready |
| 23 | `tailoringdesigns` | `TailoringDesignModel` (`TailoringCatalogue.ts`) | 0 | 2 | — | Schema + Indexes ready |
| 24 | `tailoringfabrics` | `TailoringFabricModel` (`TailoringCatalogue.ts`) | 0 | 2 | — | Schema + Indexes ready |
| 25 | `tailoringgarments` | `TailoringGarmentModel` (`TailoringCatalogue.ts`) | 0 | 2 | — | Schema + Indexes ready |
| 26 | `tailoringsettings` | `TailoringSettingsModel` (`TailoringCatalogue.ts`) | 0 | 2 | — | Schema + Indexes ready |
| 27 | `tailoringworks` | `TailoringWorkModel` (`TailoringCatalogue.ts`) | 0 | 2 | — | Schema + Indexes ready |
| *(28)* | *`site_contents`* | `SiteContentModel` (`SiteContent.ts`) | *Unmaterialized (0)* | *Code-defined* | — | Defined in code, no docs in Atlas yet |

---

## 3. Detailed Collection & Schema Analysis

### 3.1 `customers` (`CustomerModel`, 4,227 docs)
- **Indexes:** `_id_`, `customerId_1` (**UNIQUE**), `customerName_1`, `primaryPhone_1`, `isArchived_1`, `oldRNo_1`.
- **Scalar Fields:** `customerId` (`string`, req, e.g. initial-wise `A001`, `G124`, `C0101`), `oldRNo` (`string`, opt, legacy register no. e.g. `CG039`), `customerName` (`string`, req), `relationshipType` (`enum: 'W/O'|'D/O'|'S/O'|'None'`), `husbandName`, `fatherName`, `primaryPhone` (`string`, req), `secondaryPhone`, `doorNo`, `street`, `areaLocation`, `city`, `state`, `pinCode`, `fullAddress`, `measurementUnit` (`'in'|'cm'`), `isArchived` (`boolean`, default `false`), `createdAt`, `updatedAt`.
- **Embedded Arrays & Dynamic Maps:**
  - `additionalPhones: string[]` (up to 3 additional slots; total 5 unique phone slots per customer).
  - `longDressMeasurements: Mixed` (key-value map of saved master measurement values).
  - `conversionWorksheet: Mixed` (key-value map; note Front Desk/Cutting rules isolate order manual conversions from leaking stale worksheets).
  - `history: Array<{ action: 'CREATED'|'UPDATED'|'ARCHIVED', timestamp: Date, note: string }>`.
- **Business Validation:** Uniqueness across all 5 phone numbers per customer (10-digit normalized key); immutable `customerId`; customers with linked orders cannot be hard-deleted (`isArchived: true` archive fallback).

### 3.2 `orders` (`OrderModel`, 12 docs, `strict: false`)
- **Indexes (14):** `_id_`, `id_1` (**UNIQUE**), `serialNumber_1`, `status_1`, `customer.customerId_1`, `customer.customerName_1`, `customer.primaryPhone_1`, compound **TEXT index** (`customer.customerName`, `customer.primaryPhone`, `customer.customerId`, `id`), `orderSource_1`, `branchId_1`, `idempotencyKey_1` (**sparse**), `orderStatus_1`, `productionStatus_1`, `fulfillmentStatus_1`.
- **Scalar & Top-Level Fields:** `id` (`string`, req, unique, `DDMMYY###`, `GG-YYYY-####`, `ONL-...`, `TLR-...`), `serialNumber`, `branchId` (default `'BR-001'`; legacy docs may omit `branchId`), `idempotencyKey` (sparse), `orderSource` (`'ONLINE'|'OFFLINE'`, immutable), `status` (12-value enum), `orderStatus`, `productionStatus`, `fulfillmentStatus`, `currentStep` (`number`), `createdAt`, `updatedAt`.
- **Embedded Objects & Arrays (Live Observed Structure):**
  - `customer` (denormalized snapshot + link): `customerId`, `oldRNo`, `billNumber`, `date`, `customerName`, `relationshipType`, `fatherName`, `husbandName`, `primaryPhone`, `secondaryPhone`, `additionalPhones[]`, `email`, `doorNo`, `street`, `city`, `state`, `pinCode`, `fullAddress`, `areaLocation`.
  - `garmentQuantities[]`: `{ id, category, label, quantity, isCustom }` (plus Mongoose subdoc `_id`).
  - `measurements` (historical order snapshot — MUST remain isolated from subsequent `customers` edits unless explicitly amended with `amendmentNote`): `id`, `name`, `unit` (`in|cm`), `date`, 35 numeric-or-empty-string fields (`shoulder`, `chest`, `bust`, `upperBust`, `underBust`, `shLowerChest`, `shUpperHip`, `waist`, `hip`, `armhole`, `sleeveLength`, `sleeveRound`, `bicep`, `elbow`, `wrist`, `blouseLength`, `topLength`, `frontLength`, `backLength`, `frontNeckDepth`, `backNeckDepth`, `frontNeckWidth`, `backNeckWidth`, `lowerWaist`, `lowerHip`, `thigh`, `knee`, `calf`, `ankle`, `bottomLength`, `inseam`, `outseam`, `crotch`), `customFields[]` (`{ id, code, label, value, note }`), `notes`, and **`rawMeasurements`** (nested `{ [key]: { value: number, unit: string } }` observed in live docs due to `strict: false`!).
  - `garmentSpecs[]`: `{ id, garmentNumber, category, title, sleeveType, garmentType, slit, zip, lining, neckType, frontNeckDesign, backNeckDesign, frontHookOrBack, neckDepthNotes, fitting, bottomStyle, regionalStyle, cuttingStatus, materials[], referenceImages[], stitchingDetails{}, customerInstructions, tailorInstructions, specialDesignNotes }`.
  - `billing`: `{ items[], additionalCharges: { stitchingCharges, materialCharges, designCharges, otherCharges, discount }, subtotal, grandTotal, advanceAmount, amountPaid, balanceAmount, paymentMethod, paymentStatus, orderDate, dueDate, priority, prioritySurcharge, priorityTurnaroundDays, prioritySnapshot{}, deliveryNotes, referralId, referredBy, referralNotes }`.
  - `cuttingDetails` (`Mixed`): `{ status, isNoted, startedAt, completedAt, holdReason, actualQuantityCut, cuttingRemarks, assignedMaster, materialsCheck: { customerMaterial, shopMaterial, liningMaterial, twoByTwoMaterial, otherMaterials, remarks } }`.
  - `stitchingDetails`, `qcDetails`, `dispatchDetails`, `capacityOverride` (`Mixed`).
  - `bottomWearRecords` (`Mixed` array), `conversionRecords` (`Mixed` — manual master tailoring conversion sheets keyed by garment/tab; NEVER auto-calculated).
  - `referenceImages[]`: `[{ id, mediaId, url, title, notes, garmentType, originalFilename, mimeType, fileSize, checksum, uploadedAt, uploadedBy }]`.
  - `workflowHistory[]` (`Array<{ fromStatus, toStatus, stage, changedBy, role, timestamp, note }>`), `notificationHistory[]` (`Mixed[]`), `productionMilestones` (`Record<MilestoneId, { milestoneId, label, status, completedBy, completedAt, notes }>`).
  - **Live Orders Ref Stats:** All 12 live orders have `garmentSpecs`; 1 has `referenceImages[]` embedded alongside 2 `ORDER_REFERENCE` records in `media_assets`; 10 legacy orders had `orderSource: null` (defaulting logically to `'OFFLINE'`), 2 have `orderSource: 'OFFLINE'`.

### 3.3 `media_assets` & `media_gridfs.*` (`MediaAssetModel`, 68 docs + 0 GridFS)
- **Indexes (13):** `_id_`, `fileId_1` (**UNIQUE**), `checksum_1`, `gridfsFileId_1`, `uploadedAt_1`, `branchId_1`, `orderId_1`, `garmentItemId_1`, `customerId_1`, `category_1`, `isDeleted_1`, compound `(orderId, garmentItemId, isDeleted)`, compound `(customerId, category, isDeleted)`.
- **Live Distribution:**
  - `CATALOG_PRODUCT` (`storageType: "BSON"`): **66 assets**, **12,423,585 bytes (~11.85 MiB)**.
  - `ORDER_REFERENCE` (`storageType: "BSON"`): **2 assets**, **345,427 bytes (~337 KiB)**.
  - **Total Binary Payload:** **12,769,012 bytes (~12.18 MiB)**.
- **Schema Fields:** `fileId` (`MED-...`, unique), `originalFilename`, `mimeType` (`image/jpeg|image/png|image/webp`), `fileSize`, `checksum` (SHA-256), `storageType` (`BSON|GRIDFS`), `data` (`Buffer`, `select: false`), `gridfsFileId` (`ObjectId`), `uploadedAt`, `uploadedBy`, `branchId`, `orderId`, `garmentItemId`, `garmentType`, `customerId`, `category` (11 enum values), `title`, `altText`, `notes`, `tags[]`, `usageRefs[]`, `width`, `height`, `isDeleted`.

### 3.4 `catalogproducts` (`CatalogProductModel`, 45 docs)
- **Indexes (6):** `_id_`, `productId_1` (**UNIQUE**), `sku_1` (**UNIQUE**), `category_1`, `publicationStatus_1`, `isActive_1`.
- **Fields:** `productId`, `sku`, `name`, `category`, `price`, `mrp`, `costPrice`, `publicationStatus` (`DRAFT|PENDING_REVIEW|PUBLISHED|UNPUBLISHED|ARCHIVED`), `isActive`, `availability`, `customizable`, `images[]`, `imageGallery[]` (`{ url, angle, isPrimary, size, mimeType }`), `mainImage`, `variants[]` (`{ sku, size, color, stock, availability, priceAdjustment }`), `description`, `fabricNote`, `fabric`, `occasion`, `embellishment`.
- **Business Rule:** Strictly separated from ERP workshop `inventory_items`. Uses atomic conditional stock decrement on `variants.$.stock` in `POST /api/public/checkout`.

### 3.5 Operational, Financial, Production & Auth Collections
- **`branches` (1 doc):** `branchId` (unique, `'BR-001'`), `name`, `address`, `phone`, `managerName`, `status` (`ACTIVE|INACTIVE|PLANNED`).
- **`users` (1 doc):** `userId` (unique), `username` (unique), `fullName`, `email`, `phone`, `passwordHash` (excluded in safe projections), `role` (11-role enum), `branchIds: string[]`, `customerId`, `isActive`, `tokenVersion` (revocation counter incremented on `/auth/logout`), `lastLoginAt`. Permissions matrix currently defined in TypeScript constant `ROLE_PERMISSIONS` (`server/middleware/auth.ts`).
- **`tailors` (4 docs):** `id` (`TLR-...`, unique), `name`, `phone`, `specialization`, `experienceYears`, `defaultPieceRate`, `availability`, `active`, `branchId`, `notes`. Historical order linkage checked before deletion (soft-deactivates if referenced).
- **`payments` (2 docs):** `paymentId` (unique), `orderId`, `customerId`, `amount`, `paymentType`, `paymentMethod`, `provider`, `transactionReference`, `idempotencyKey` (unique sparse), `paymentDate`, `paymentStatus`, `receivedBy`, `branchId`, `notes`. Special **partial unique index** `(provider, transactionReference)` where `transactionReference > ""`.
- **`orderchecklisttasks` (14 docs):** `taskId`, `orderId`, `department`, `title`, `mandatory`, `orderIndex`, `status`, `completedBy`, `completedAt`, `notes`, `templateId`, `templateVersion`. Unique compound index `(orderId, taskId)`.
- **`operationalalerts` (18 docs):** `alertKey` (unique), `orderId`, `department`, `type`, `title`, `reason`, `isRead`.
- **`checklisttemplates` (0 docs):** `templateId` (unique), `name`, `department`, `garmentCategories[]`, `isActive`, `version`, `tasks[]`.
- **`production_jobs` (0 docs):** `jobId` (unique), `orderId`, `orderItemId`, `customerId`, `customerName`, `garmentType`, `quantity`, `measurementSnapshot`, `conversionInstructions`, `bottomWearDetails`, `assignedDepartment`, `assignedEmployee`, `priority`, `dueDate`, `productionStatus`, `fulfillmentStatus`, `reworkHistory[]`, `transitionHistory[]`.
- **`inventory_items` & `stock_movements` (0 docs each):** Strictly workshop material stock & immutable ledger of `RECEIVED | ISSUED | ADJUSTMENT` movements (`previousQuantity`, `newQuantity`, `recordedBy`, `note`).
- **`saree_conversions` & `kurthi_conversions` (0 docs each):** `orderId` (unique), `customerId`, `customerName`, `billNumber`, `unit`, `worksheet` (`Mixed`), `updatedBy`.
- **`saveddesigns` (0 docs):** `designProjectId` (unique), `customerId`, `title`, `garmentId`, `garmentName`, `garmentCategory`, `silhouette`, `fabricId`, `fabricName`, `customerProvidedFabric`, `colorName`, `colorHex`, `frontNeckId/Name`, `backNeckId/Name`, `sleeveId/Name`, `sleeveLength`, `borderStyle`, `liningOption`, `workIds[]`, `workNames[]`, `designNotes`, `previewConfig`, `quotationSnapshot`, `status`, `approvalHistory[]`, `version`.
- **`tailoringgarments`, `tailoringfabrics`, `tailoringdesigns`, `tailoringworks`, `tailoringsettings` (0 docs each):** Tailoring studio configurator catalog & global pricing rules.
- **`enquiries`, `productreviews`, `notificationlogs` (0 docs each):** Customer enquiries, moderated product reviews (unique `(productId, customerId)`), and WhatsApp/Email delivery audit logs (`idempotencyKey` unique sparse).
- **`site_contents` (code-defined, 0 docs):** Keyed CMS blocks (`HERO`, `ANNOUNCEMENT`, `CATEGORY`, `COLLECTION`, `PROMO_BANNER`, `EDITORIAL`, `FAQ`, `CONTACT`, `SEO_OVERRIDE`) referencing `mediaFileIds[]`.

---

## 4. Relationship & Data Integrity Observations for SQL Migration

1. **Logical Foreign Keys Without DB Enforcement:** MongoDB currently holds string identifiers (`order.customer.customerId` -> `customers.customerId`, `payment.orderId` -> `orders.id`, `media_assets.orderId` -> `orders.id`) without referential constraints. During SQL import, orphan checks must inspect historical IDs (e.g., online guest `WEB-...` customerIds that may not exist in `customers`!) before adding strict `FOREIGN KEY` constraints.
2. **Legacy Data Hygiene Already Observed in Atlas:**
   - 10 of 12 `orders` have `orderSource: null` -> map safely to `'OFFLINE'` during ETL.
   - `orders` documents created before branch enforcement lack `branchId` -> map `NULL`/`""` -> `'BR-001'`.
   - `orders.measurements` can hold empty strings `""` for unmeasured numeric fields due to `Schema.Types.Mixed` -> transform `""` -> `SQL NULL` (`DECIMAL(6,2) NULL`).
   - `orders` relies on `strict: false` for runtime keys such as `measurements.rawMeasurements` and `garmentSpecs[].stitchingDetails` -> explicitly model these in relational tables/columns so zero live data is dropped!
