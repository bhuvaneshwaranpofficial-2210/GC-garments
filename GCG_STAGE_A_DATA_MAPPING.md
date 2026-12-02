# GIRIRAJ CITY GARMENTS — STAGE A: MONGODB TO MARIADB DATA MAPPING

**Source:** MongoDB Atlas `giriraj_garments` (27 live collections + `site_contents`)  
**Target:** Hostinger MariaDB `u728224207_City_garments` (39 normalized InnoDB tables)

---

## 1. Identifier Preservation & Normalization Rules

| Domain Entity | MongoDB Field | Target PK Column | Transformation / Preservation Rule |
|---|---|---|---|
| Branch | `branches.branchId` | `branches.branch_id` | Preserve verbatim (e.g., `BR-001`). |
| Staff / Portal User | `users.userId` | `staff_users.user_id` | Preserve verbatim (e.g., `USR-ADMIN-01`). Drop Mongo `_id`. |
| Customer / Initial-Wise R.NO | `customers.customerId` | `customers.customer_id` | Preserve verbatim (`A001`..`Z999`, `G124`, `C0101`, `CUST-101`). Never regenerate. |
| Legacy Register Number | `customers.oldRNo` / `orders.customer.oldRNo` | `customers.old_r_no` / `orders.old_r_no` | Preserve verbatim (`CG039`, `""` when absent). |
| Order / Bill ID | `orders.id` & `orders.customer.billNumber` | `orders.id` & `orders.bill_number` | Preserve verbatim (`021226001`, `GG-2026-0101`, `ONL-...`, `TLR-...`). Reject `/^[A-Z]\d{3,4}$/` customer placeholders during sanity check. |
| Order Garment Spec ID | `orders.garmentSpecs[].id` | `order_garment_specs.id` | Preserve verbatim (`spec-101-1`). If duplicate across orders in legacy test data, namespace `${orderId}::${spec.id}`. |
| Order Billing Item ID | `orders.billing.items[].id` | `order_items.id` | Preserve verbatim (fallback `${orderId}-item-${idx}` if missing/colliding). |
| Catalog Product & SKU | `catalogproducts.productId`, `sku` | `products.product_id`, `sku` | Preserve verbatim (`EC-001`, SKU uppercase). |
| Media Asset | `media_assets.fileId` | `media_assets.file_id` | Preserve verbatim (`MED-...`); keep URL `/api/media/${fileId}` 100% compatible! |
| Payment | `payments.paymentId` | `payments.payment_id` | Preserve verbatim (`PAY-...`). Convert `transactionReference: ""` -> `NULL`. |
| Tailor | `tailors.id` | `tailors.id` | Preserve verbatim (`TLR-001`). |
| Production Job | `production_jobs.jobId` | `production_jobs.job_id` | Preserve verbatim (`B-021226001`). |

---

## 2. Collection-by-Collection Field Mapping

### 2.1 `customers` -> `customers`, `customer_phones`, `customer_addresses`, `customer_measurements`, `customer_history`

| Source Field | Target Table | Target Column | SQL Type | Null | Default | Key | Transformation / Validation |
|---|---|---|---|---|---|---|---|
| `customerId` | `customers` | `customer_id` | `VARCHAR(48)` | NO | — | **PK** | Trim uppercase; reject empty |
| `oldRNo` | `customers` | `old_r_no` | `VARCHAR(48)` | NO | `''` | IDX | Coerce `null/undefined` -> `''` |
| `customerName` | `customers` | `customer_name` | `VARCHAR(180)` | NO | — | IDX | Trim; required |
| `relationshipType` | `customers` | `relationship_type` | `ENUM('W/O','D/O','S/O','None')` | NO | `'None'` | — | Invalid values map to `'None'` |
| `husbandName`, `fatherName` | `customers` | `husband_name`, `father_name` | `VARCHAR(160)` | NO | `''` | — | Trim |
| `primaryPhone` | `customers` + `customer_phones` | `primary_phone`, `raw_phone`, `normalized_10` | `VARCHAR(32)` / `VARCHAR(16)` | NO | — | IDX | Insert slot `PRIMARY` (order `1`); normalize last 10 digits if >=10 |
| `secondaryPhone` | `customer_phones` | `raw_phone`, `normalized_10` | `VARCHAR(32)` / `VARCHAR(16)` | YES | — | UQ(cust,norm) | Insert slot `SECONDARY` (order `2`) when non-empty & distinct |
| `additionalPhones[]` | `customer_phones` | `raw_phone`, `normalized_10` | `VARCHAR(32)` / `VARCHAR(16)` | YES | — | UQ(cust,norm) | Deduplicate per customer (max 5 slots total per customer) |
| `doorNo, street, areaLocation, city, state, pinCode, fullAddress` | `customer_addresses` | matching columns | `VARCHAR` / `TEXT` | NO | `''` | FK `customer_id` | Insert 1 `is_default=true` row if any address field is non-empty |
| `longDressMeasurements`, `conversionWorksheet`, `measurementUnit` | `customer_measurements` | `long_dress_json`, `conversion_template_json`, `unit` | `JSON`, `ENUM('in','cm')` | YES / NO | `'in'` | **PK/FK** `customer_id` | Preserve JSON key-value map verbatim; `measurementUnit` default `'in'` |
| `isArchived` | `customers` | `is_archived` | `BOOLEAN` | NO | `false` | IDX | Coerce boolean |
| `history[]` | `customer_history` | `action`, `note`, `created_at` | `VARCHAR(24)`, `TEXT`, `DATETIME(3)` | NO | — | FK `customer_id` | 1 row per entry |

### 2.2 `orders` -> `orders`, `order_items`, `order_garment_specs`, `order_garment_materials`, `measurement_snapshots`, `measurement_custom_fields`, `bottom_wear_records`, `manual_conversions`, `order_status_history`, `production_milestones`, `order_reference_media`

| Source Field | Target Table | Target Column | SQL Type | Null | Default | Key | Transformation / Validation |
|---|---|---|---|---|---|---|---|
| `id` | `orders` | `id` | `VARCHAR(48)` | NO | — | **PK** | Trim; skip/quarantine placeholder `A001` IDs |
| `serialNumber` | `orders` | `serial_number` | `VARCHAR(48)` | NO | `''` | — | Coerce `null` -> `''` |
| `branchId` | `orders` | `branch_id` | `VARCHAR(32)` | NO | `'BR-001'` | FK `branches` | Missing/`null`/`''` -> `'BR-001'` (preserves legacy access) |
| `idempotencyKey` | `orders` | `idempotency_key` | `VARCHAR(120)` | YES | `NULL` | UQ | `""` -> `NULL` (allows unlimited orders without key) |
| `orderSource` | `orders` | `order_source` | `ENUM('ONLINE','OFFLINE')` | NO | `'OFFLINE'` | IDX | `null` (10 legacy docs) -> `'OFFLINE'` |
| `status`, `orderStatus`, `productionStatus`, `fulfillmentStatus`, `currentStep` | `orders` | matching columns | `VARCHAR(32)`, `TINYINT` | NO | `'NEW'` etc. | IDX | Coerce legacy/invalid via `mapLegacyOrderStatus` |
| `customer.customerId` | `orders` | `customer_id` | `VARCHAR(48)` | YES | `NULL` | FK `customers` (SET NULL) | If orphan (`WEB-...` guest missing from `customers`), auto-create placeholder/customer row before FK OR store in `customer_snapshot_json` with `customer_id=NULL` |
| `customer.{billNumber,oldRNo,date,customerName,primaryPhone,fullAddress,email,...}` | `orders` | `bill_number`, `old_r_no`, `order_date_str`, `*_snap`, `customer_snapshot_json` | `VARCHAR`/`TEXT`/`JSON` | NO | `''` | IDX | Immutable order-time billing snapshot preserved even if master customer changes |
| `garmentQuantities[]` | `orders` | `garment_quantities_json` | `JSON` | YES | `NULL` | — | Validated JSON array |
| `billing.{subtotal,additionalCharges.*,grandTotal,advanceAmount,amountPaid,balanceAmount,paymentMethod,paymentStatus,orderDate,dueDate,priority,prioritySurcharge,prioritySnapshot,deliveryNotes,referral*}` | `orders` | matching decimal/varchar/json columns | `DECIMAL(12,2)` / `ENUM` / `JSON` | NO | `0` | — | Coerce `NaN`/`undefined` -> `0`; normalize enum `'UNPAID'|'PARTIAL'|'PAID'` |
| `billing.items[]` | `order_items` | `id`, `order_id`, `product_id`, `category`, `item_name`, `description`, `quantity`, `rate`, `amount` | `VARCHAR`/`DECIMAL(12,2)` | NO | `0` | PK + FK `order_id` | Link `product_id` if present & valid in `products` |
| `cuttingDetails`, `stitchingDetails`, `qcDetails`, `dispatchDetails`, `capacityOverride`, `customizationSnapshot` | `orders` | `cutting_is_noted`, `*_json` | `BOOLEAN` + `JSON` | YES | `NULL` | — | Extract `cuttingDetails.isNoted` boolean for fast queue filtering + preserve full JSON |
| `measurements` (all 33 scalar dimensions + `rawMeasurements` + `notes`) | `measurement_snapshots` | `order_id` + 33 `DECIMAL(6,2)` cols + `raw_measurements_json` | `DECIMAL(6,2)` / `JSON` | YES | `NULL` | **PK/FK** `orders.id` | **`""` or non-numeric strings -> `NULL` in DECIMAL col AND exact original preserved in `raw_measurements_json`!** |
| `measurements.customFields[]` | `measurement_custom_fields` | `order_id`, `field_key`, `code`, `label`, `value_str`, `note` | `VARCHAR` | NO | `''` | FK `order_id` | Store `String(value)` in `value_str` so values like `"36 in"` or `16.5` convert losslessly |
| `garmentSpecs[]` | `order_garment_specs` | `id`, `order_id`, `garment_number`, `category`, `title`, specs + `cutting_status` + `stitching_details_json` | `VARCHAR`/`TEXT`/`JSON` | NO | `'Standard'` etc. | PK + FK `order_id` | Extract `stitchingDetails` sub-object into `stitching_details_json` |
| `garmentSpecs[].materials[]` | `order_garment_materials` | matching columns | `VARCHAR` | NO | `''` | PK + FK `garment_spec_id` | Preserves garment material checklist |
| `bottomWearRecords[]` | `bottom_wear_records` | `order_id`, `bottom_type`, `quantity`, `identification_color`, `measurements_json`, `converted_measurements_json` | `VARCHAR`/`INT`/`JSON` | NO | `1` | FK `order_id` | 1 row per entry |
| `conversionRecords` (embedded map) | `manual_conversions` | `conversion_type='ORDER_WORKSHEET'`, `garment_key`, `worksheet_json` | `VARCHAR`/`JSON` | NO | — | UQ(order,type,key) | Store 1 row per non-empty garment key without altering values |
| `saree_conversions` / `kurthi_conversions` | `manual_conversions` | `conversion_type='SAREE'|'KURTHI'`, `garment_key='DEFAULT'`, `unit`, `worksheet_json`, `updated_by` | `VARCHAR`/`JSON` | NO | — | UQ(order,type,key) | Unified without merging Saree vs Kurthi `conversion_type` |
| `workflowHistory[]` | `order_status_history` | `from_status`, `to_status`, `stage`, `changed_by`, `role`, `note`, `changed_at` | `VARCHAR`/`DATETIME(3)` | NO | — | FK `order_id` | Parse ISO `timestamp` string -> `DATETIME(3)` |
| `productionMilestones` (map of 7 keys) | `production_milestones` | `order_id`, `milestone_id`, `label`, `status`, `completed_by`, `completed_at`, `notes` | `VARCHAR`/`DATETIME(3)` | YES | `'PENDING'` | **PK**(order,ms) | Expand object entries to rows |
| `referenceImages[]` & `garmentSpecs[].referenceImages[]` | `order_reference_media` | `order_id`, `garment_spec_id`, `media_id`, `garment_type`, `title`, `notes` | `VARCHAR`/`TEXT` | YES | `''` | FK `order_id`, FK `media_assets.file_id` | Resolve `mediaId \|\| id` against `media_assets` |

### 2.3 Remaining 18 Operational, Media, Catalog, Inventory & Auth Collections

| MongoDB Collection | Target MariaDB Table(s) | Key Transformation & Validation Rules |
|---|---|---|
| `branches` (1) | `branches` | Direct 1:1 map (`branchId -> branch_id`, enum `status`). |
| `users` (1) | `staff_users` + `user_branch_access` | `role -> role_code` (FK `roles.code`); expand `branchIds[]` into `user_branch_access` rows; preserve `bcrypt` `passwordHash` and `tokenVersion` verbatim; empty `customerId: ""` -> `NULL` when `role !== 'CUSTOMER'`. |
| `tailors` (4) | `tailors` | Direct 1:1 map; default unset `branchId` -> `'BR-001'`; `defaultPieceRate -> DECIMAL(10,2)`. |
| `payments` (2) | `payments` | Preserve `paymentId`, `amount -> DECIMAL(12,2)`; **`""` in `transactionReference` or `idempotencyKey` MUST become `NULL`** so MariaDB unique constraints behave identically to MongoDB partial/sparse indexes. Order FK uses `ON DELETE RESTRICT` to protect audit ledger. |
| `catalogproducts` (45) | `products`, `product_variants`, `product_gallery_images`, `product_media` + `categories` | Map `category` string to `category_name` + normalized slug `categories.id`; expand `variants[]` to `product_variants`; expand `imageGallery[]` & `images[]` into `product_gallery_images` and link `/api/media/:fileId` URLs into `product_media` (`ON DELETE RESTRICT`). |
| `productreviews` (0) | `product_reviews` | Direct 1:1 map + compound `UNIQUE(product_id, customer_id)` + `CHECK (rating BETWEEN 1 AND 5)` enforced in app + DB. |
| `inventory_items` (0) | `inventory_items` | Direct 1:1 map (`quantity`, `minStock` -> `DECIMAL(12,3)`). Kept completely separate from `products`. |
| `stock_movements` (0) | `stock_movements` | Direct 1:1 map (`ON DELETE RESTRICT` on `item_id` so ledger history is immutable). |
| `media_assets` (68) + `media_gridfs.*` (0) | `media_assets` (+ persistent filesystem binary) | Decode BSON `data` or stream GridFS file -> validate magic bytes + verify SHA-256 checksum matches `checksum` -> write atomically to `${MEDIA_STORAGE_ROOT}/${fileKey}` -> store relative `file_key` (e.g. `catalog_product/2026/12/MED-....webp`); set `visibility = 'PUBLIC'` for `PUBLIC_MEDIA_CATEGORIES` and `'PRIVATE'` otherwise; keep legacy references `legacy_order_id`, `legacy_customer_id`, `legacy_product_id` and link `order_reference_media` / `product_media`. |
| `checklisttemplates` (0) | `checklist_templates` + `checklist_template_tasks` | Map `garmentCategories[]` -> `garment_categories_json`; expand `tasks[]` into normalized child rows. |
| `orderchecklisttasks` (14) | `order_checklist_tasks` | Direct 1:1 map with composite PK `(order_id, task_id)`. Check for any orphan `orderId` prior to FK creation. |
| `operationalalerts` (18) | `operational_alerts` | Direct 1:1 map keyed by `alert_key` with FK `order_id`. Verify existing 18 alert rows reference valid live orders in `orders` before adding `ON DELETE CASCADE` FK! |
| `production_jobs` (0) | `production_jobs` | Preserve `jobId`, `measurementSnapshot` -> JSON, `conversionInstructions` -> JSON, `reworkHistory`/`transitionHistory` -> JSON, FK `order_id`. |
| `saveddesigns` (0) | `saved_designs` + `design_approval_history` | Flatten `silhouette.view/style`; normalize `approvalHistory[]` into child table. |
| `tailoringgarments`, `tailoringfabrics`, `tailoringdesigns`, `tailoringworks`, `tailoringsettings` (0) | `tailoring_garments`, `tailoring_fabrics`, `tailoring_designs`, `tailoring_works`, `tailoring_settings` | Direct 1:1 tables (`DECIMAL(10,2)` for prices, JSON for color/compatibility arrays). |
| `enquiries` (0) | `enquiries` | Direct 1:1 map. |
| `notificationlogs` (0) | `notification_logs` | Direct 1:1 map (`idempotency_key: ""` -> `NULL`). |
| `site_contents` (code-defined, 0) | `site_contents` | Direct 1:1 map keyed by `key` + `section`, with `media_file_ids_json` linked to Central Media Library IDs. |
