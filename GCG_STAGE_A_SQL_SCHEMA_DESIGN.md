# GIRIRAJ CITY GARMENTS — STAGE A: RELATIONAL MARIADB & PRISMA SCHEMA DESIGN

**Target Engine:** Hostinger MariaDB (`srv1189.hstgr.io:3306`, Database `u728224207_City_garments`, InnoDB, `utf8mb4_unicode_ci`)  
**Target ORM:** Prisma (`provider = "mysql"` — full MariaDB compatibility with explicit `@db.*` annotations)  
**Target Storage Quota:** `3,072 MB` (verified Hostinger limit — binary media stored on verified persistent filesystem, NOT in SQL)

---

## 1. Architectural Design Principles

1. **Preserve Business Identifiers as Natural / Immutable Keys:**
   - Existing `customerId` (`A001`, `G124`, `C0101`), `oldRNo` (`CG039`), `order.id` (`021226001`, `GG-2026-0101`, `ONL-...`, `TLR-...`), `productId` (`EC-001`), `fileId` (`MED-...`), `branchId` (`BR-001`), `userId` (`USR-ADMIN-01`), `tailor.id` (`TLR-001`), `paymentId` (`PAY-...`), and `jobId` (`B-021226001`) are preserved **verbatim** so zero QR codes, customer cards, printed receipts, or media URLs break.
2. **Strict Separation of Product Management & ERP Inventory:**
   - `products`, `product_variants`, `categories`, `collections` govern public/e-commerce storefront items.
   - `inventory_items` and `stock_movements` govern internal workshop materials (linings, canvas, threads, fabrics). Never merged.
3. **Immutable Order-Level Historical Measurement & Pricing Snapshots:**
   - `customer_measurements` stores the customer's reusable latest master measurements.
   - `measurement_snapshots` + `measurement_custom_fields` are **1:1 owned by each Order** so updating a customer profile never alters past orders, unless an authorized staff member submits an explicit amendment (`order_notes` / audit trail).
4. **Manual Garment Conversions Preserved Exact-As-Entered:**
   - `manual_conversions` stores master cutting conversion sheets (`order_id`, `conversion_type`, `garment_key`, `unit`, `worksheet_json`, `updated_by`) without replacing manual tailoring judgment with automated formulas.
5. **MariaDB-Specific SQL Compatibility Notes:**
   - MariaDB allows multiple `NULL` values in a `UNIQUE` index (ideal for `idempotency_key` when nullable!).
   - MariaDB **does not support PostgreSQL-style partial unique indexes** (`WHERE transaction_reference <> ''`). For `payments(provider, transaction_reference)`, store empty/unprovided `transaction_reference` as `NULL` (never `""`) so MariaDB `UNIQUE(provider, transaction_reference)` allows unlimited cash/manual payments with `NULL` reference while strictly rejecting duplicate non-null gateway references (`RAZORPAY`, `STRIPE`, `CASHFREE`)!

---

## 2. Normalized Entity-Relationship Overview (39 Tables)

| Domain | Tables |
|---|---|
| **Core Organization & Security** | `branches`, `roles`, `permissions`, `role_permissions`, `staff_users`, `user_branch_access`, `activity_logs` |
| **Customer Master** | `customers`, `customer_phones`, `customer_addresses`, `customer_measurements`, `customer_history` |
| **Orders, Snapshots & Conversions** | `orders`, `order_items`, `order_garment_specs`, `order_garment_materials`, `measurement_snapshots`, `measurement_custom_fields`, `order_notes`, `order_status_history`, `bottom_wear_records`, `manual_conversions` |
| **Storefront Catalog & Reviews** | `categories`, `collections`, `products`, `product_variants`, `product_gallery_images`, `product_reviews` |
| **Workshop Inventory (Separate)** | `inventory_items`, `stock_movements` |
| **Payments Ledger** | `payments` |
| **Production & Tailors** | `tailors`, `production_jobs`, `production_milestones`, `checklist_templates`, `checklist_template_tasks`, `order_checklist_tasks`, `operational_alerts` |
| **Tailoring Studio & Design Studio** | `tailoring_garments`, `tailoring_fabrics`, `tailoring_designs`, `tailoring_works`, `tailoring_settings`, `saved_designs`, `design_approval_history` |
| **CMS, Notifications & Media** | `site_contents`, `enquiries`, `notification_logs`, `media_assets`, `order_reference_media`, `product_media` |

---

## 3. Complete Draft Prisma Schema (`schema.prisma` — Reference Design Only, Not Executed)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL") // mysql://user:pass@srv1189.hstgr.io:3306/u728224207_City_garments
}

// ── 1. ORGANIZATION, RBAC & AUDIT ─────────────────────────────────────────────

model Branch {
  branchId    String   @id @map("branch_id") @db.VarChar(32)
  name        String   @db.VarChar(160)
  address     String   @default("") @db.Text
  phone       String   @default("") @db.VarChar(32)
  managerName String   @default("") @map("manager_name") @db.VarChar(120)
  status      BranchStatus @default(ACTIVE)
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  userBranches   UserBranchAccess[]
  orders         Order[]
  inventoryItems InventoryItem[]
  stockMovements StockMovement[]
  payments       Payment[]
  tailors        Tailor[]
  mediaAssets    MediaAsset[]

  @@index([status])
  @@map("branches")
}

enum BranchStatus {
  ACTIVE
  INACTIVE
  PLANNED
}

model Role {
  code        String   @id @db.VarChar(32) // SUPER_ADMIN, OWNER, BRANCH_MANAGER, FRONT_DESK, CUTTING, STITCHING, QC, DISPATCH, ACCOUNTS, INVENTORY, CUSTOMER
  displayName String   @map("display_name") @db.VarChar(80)
  description String   @default("") @db.VarChar(255)
  permissions RolePermission[]
  users       StaffUser[]

  @@map("roles")
}

model Permission {
  code        String @id @db.VarChar(32) // read, create, update, deleteArchive, approve, export, financial, allBranches, inventory, production, admin
  description String @default("") @db.VarChar(255)
  roles       RolePermission[]

  @@map("permissions")
}

model RolePermission {
  roleCode       String @map("role_code") @db.VarChar(32)
  permissionCode String @map("permission_code") @db.VarChar(32)

  role       Role       @relation(fields: [roleCode], references: [code], onDelete: Cascade)
  permission Permission @relation(fields: [permissionCode], references: [code], onDelete: Cascade)

  @@id([roleCode, permissionCode])
  @@map("role_permissions")
}

model StaffUser {
  userId       String    @id @map("user_id") @db.VarChar(48)
  username     String    @unique @db.VarChar(80)
  fullName     String    @map("full_name") @db.VarChar(160)
  email        String    @default("") @db.VarChar(160)
  phone        String    @default("") @db.VarChar(32)
  passwordHash String    @map("password_hash") @db.VarChar(255)
  roleCode     String    @map("role_code") @db.VarChar(32)
  customerId   String?   @map("customer_id") @db.VarChar(48) // Linked when roleCode == CUSTOMER
  isActive     Boolean   @default(true) @map("is_active")
  tokenVersion Int       @default(0) @map("token_version")
  lastLoginAt  DateTime? @map("last_login_at")
  createdAt    DateTime  @default(now()) @map("created_at")
  updatedAt    DateTime  @updatedAt @map("updated_at")

  role         Role               @relation(fields: [roleCode], references: [code])
  customer     Customer?          @relation(fields: [customerId], references: [customerId], onDelete: SetNull)
  branchAccess UserBranchAccess[]
  activityLogs ActivityLog[]

  @@index([phone])
  @@index([roleCode])
  @@index([customerId])
  @@map("staff_users")
}

model UserBranchAccess {
  userId   String @map("user_id") @db.VarChar(48)
  branchId String @map("branch_id") @db.VarChar(32)

  user   StaffUser @relation(fields: [userId], references: [userId], onDelete: Cascade)
  branch Branch    @relation(fields: [branchId], references: [branchId], onDelete: Cascade)

  @@id([userId, branchId])
  @@map("user_branch_access")
}

model ActivityLog {
  id         BigInt   @id @default(autoincrement())
  actorId    String?  @map("actor_id") @db.VarChar(48)
  actorName  String   @map("actor_name") @db.VarChar(120)
  actorRole  String   @default("") @map("actor_role") @db.VarChar(32)
  branchId   String   @default("BR-001") @map("branch_id") @db.VarChar(32)
  entityType String   @map("entity_type") @db.VarChar(48)
  entityId   String   @map("entity_id") @db.VarChar(64)
  action     String   @db.VarChar(48)
  detailsJson Json?   @map("details_json")
  ipAddress  String?  @map("ip_address") @db.VarChar(64)
  createdAt  DateTime @default(now()) @map("created_at")

  actor StaffUser? @relation(fields: [actorId], references: [userId], onDelete: SetNull)

  @@index([entityType, entityId])
  @@index([branchId, createdAt])
  @@map("activity_logs")
}

// ── 2. CUSTOMERS, PHONES, ADDRESSES & MASTER MEASUREMENTS ─────────────────────

model Customer {
  customerId       String           @id @map("customer_id") @db.VarChar(48) // Initial-wise R.NO e.g. A001, G124, C0101
  oldRNo           String           @default("") @map("old_r_no") @db.VarChar(48)
  customerName     String           @map("customer_name") @db.VarChar(180)
  relationshipType RelationshipType @default(None) @map("relationship_type")
  husbandName      String           @default("") @map("husband_name") @db.VarChar(160)
  fatherName       String           @default("") @map("father_name") @db.VarChar(160)
  primaryPhone     String           @map("primary_phone") @db.VarChar(32) // Retained indexed denormalized slot + synced to customer_phones
  measurementUnit  MeasureUnit      @default(in) @map("measurement_unit")
  isArchived       Boolean          @default(false) @map("is_archived")
  createdAt        DateTime         @default(now()) @map("created_at")
  updatedAt        DateTime         @updatedAt @map("updated_at")

  phones             CustomerPhone[]
  addresses          CustomerAddress[]
  masterMeasurements CustomerMeasurement?
  history            CustomerHistory[]
  portalUsers        StaffUser[]
  orders             Order[]
  payments           Payment[]
  savedDesigns       SavedDesign[]
  productReviews     ProductReview[]

  @@index([oldRNo])
  @@index([customerName])
  @@index([primaryPhone])
  @@index([isArchived])
  @@map("customers")
}

enum RelationshipType {
  W_O @map("W/O")
  D_O @map("D/O")
  S_O @map("S/O")
  None
}

enum MeasureUnit {
  in
  cm
}

model CustomerPhone {
  id           BigInt  @id @default(autoincrement())
  customerId   String  @map("customer_id") @db.VarChar(48)
  slotType     PhoneSlot @map("slot_type") // PRIMARY, SECONDARY, ADDITIONAL_1..3
  slotOrder    Int     @default(1) @map("slot_order") @db.TinyInt
  rawPhone     String  @map("raw_phone") @db.VarChar(32)
  normalized10 String  @map("normalized_10") @db.VarChar(16)

  customer Customer @relation(fields: [customerId], references: [customerId], onDelete: Cascade)

  @@unique([customerId, normalized10])
  @@index([normalized10])
  @@map("customer_phones")
}

enum PhoneSlot {
  PRIMARY
  SECONDARY
  ADDITIONAL
}

model CustomerAddress {
  id           BigInt  @id @default(autoincrement())
  customerId   String  @map("customer_id") @db.VarChar(48)
  label        String  @default("DEFAULT") @db.VarChar(32)
  doorNo       String  @default("") @map("door_no") @db.VarChar(64)
  street       String  @default("") @db.VarChar(180)
  areaLocation String  @default("") @map("area_location") @db.VarChar(180)
  city         String  @default("") @db.VarChar(100)
  district     String  @default("") @db.VarChar(100)
  state        String  @default("") @db.VarChar(100)
  pinCode      String  @default("") @map("pin_code") @db.VarChar(16)
  fullAddress  String  @default("") @map("full_address") @db.Text
  isDefault    Boolean @default(true) @map("is_default")

  customer Customer @relation(fields: [customerId], references: [customerId], onDelete: Cascade)

  @@index([customerId, isDefault])
  @@map("customer_addresses")
}

model CustomerMeasurement {
  customerId            String      @id @map("customer_id") @db.VarChar(48)
  unit                  MeasureUnit @default(in)
  longDressJson         Json        @map("long_dress_json") // Latest reusable customer master measurements
  conversionTemplateJson Json?      @map("conversion_template_json")
  updatedAt             DateTime    @updatedAt @map("updated_at")

  customer Customer @relation(fields: [customerId], references: [customerId], onDelete: Cascade)

  @@map("customer_measurements")
}

model CustomerHistory {
  id         BigInt   @id @default(autoincrement())
  customerId String   @map("customer_id") @db.VarChar(48)
  action     String   @db.VarChar(24) // CREATED, UPDATED, ARCHIVED
  note       String   @default("") @db.Text
  createdAt  DateTime @default(now()) @map("created_at")

  customer Customer @relation(fields: [customerId], references: [customerId], onDelete: Cascade)

  @@index([customerId, createdAt])
  @@map("customer_history")
}

// ── 3. ORDERS, ITEMS, MEASUREMENT SNAPSHOTS & MANUAL CONVERSIONS ─────────────

model Order {
  id                  String      @id @db.VarChar(48) // Preserved exact Bill/Order ID: 021226001, GG-2026-0101, ONL-..., TLR-...
  serialNumber        String      @default("") @map("serial_number") @db.VarChar(48)
  branchId            String      @default("BR-001") @map("branch_id") @db.VarChar(32)
  idempotencyKey      String?     @unique @map("idempotency_key") @db.VarChar(120)
  orderSource         OrderSource @default(OFFLINE) @map("order_source")
  status              String      @default("NEW") @db.VarChar(32)
  orderStatus         String      @default("CONFIRMED") @map("order_status") @db.VarChar(32)
  productionStatus    String      @default("AWAITING_CUTTING") @map("production_status") @db.VarChar(32)
  fulfillmentStatus   String      @default("NOT_READY") @map("fulfillment_status") @db.VarChar(32)
  currentStep         Int         @default(1) @map("current_step") @db.TinyInt

  // Customer reference + immutable order-time billing snapshot (for receipts even if customer edits profile)
  customerId          String?     @map("customer_id") @db.VarChar(48)
  oldRNo              String      @default("") @map("old_r_no") @db.VarChar(48)
  billNumber          String      @map("bill_number") @db.VarChar(48)
  orderDateStr        String      @default("") @map("order_date_str") @db.VarChar(20)
  dueDateStr          String      @default("") @map("due_date_str") @db.VarChar(20)
  customerNameSnap    String      @map("customer_name_snap") @db.VarChar(180)
  customerPhoneSnap   String      @map("customer_phone_snap") @db.VarChar(32)
  customerAddressSnap String      @default("") @map("customer_address_snap") @db.Text
  customerEmailSnap   String      @default("") @map("customer_email_snap") @db.VarChar(160)
  customerSnapshotJson Json?      @map("customer_snapshot_json") // Full address breakdown, secondary/additionalPhones, relationship

  // Billing totals & priority
  subtotal            Decimal     @default(0) @db.Decimal(12, 2)
  stitchingCharges    Decimal     @default(0) @map("stitching_charges") @db.Decimal(12, 2)
  materialCharges     Decimal     @default(0) @map("material_charges") @db.Decimal(12, 2)
  designCharges       Decimal     @default(0) @map("design_charges") @db.Decimal(12, 2)
  otherCharges        Decimal     @default(0) @map("other_charges") @db.Decimal(12, 2)
  discount            Decimal     @default(0) @db.Decimal(12, 2)
  grandTotal          Decimal     @default(0) @map("grand_total") @db.Decimal(12, 2)
  advanceAmount       Decimal     @default(0) @map("advance_amount") @db.Decimal(12, 2)
  amountPaid          Decimal     @default(0) @map("amount_paid") @db.Decimal(12, 2)
  balanceAmount       Decimal     @default(0) @map("balance_amount") @db.Decimal(12, 2)
  paymentMethod       String      @default("Cash") @map("payment_method") @db.VarChar(32)
  paymentStatus       PayStatus   @default(UNPAID) @map("payment_status")
  priority            OrderPriority @default(Normal)
  prioritySurcharge   Decimal     @default(0) @map("priority_surcharge") @db.Decimal(10, 2)
  prioritySnapshotJson Json?      @map("priority_snapshot_json")
  deliveryNotes       String      @default("") @map("delivery_notes") @db.Text
  referralId          String      @default("") @map("referral_id") @db.VarChar(48)
  referredBy          String      @default("") @map("referred_by") @db.VarChar(120)
  referralNotes       String      @default("") @map("referral_notes") @db.Text

  // Department & snapshot blobs preserved without data loss
  cuttingIsNoted      Boolean     @default(false) @map("cutting_is_noted")
  cuttingDetailsJson  Json?       @map("cutting_details_json")
  stitchingDetailsJson Json?      @map("stitching_details_json")
  qcDetailsJson       Json?       @map("qc_details_json")
  dispatchDetailsJson Json?       @map("dispatch_details_json")
  capacityOverrideJson Json?      @map("capacity_override_json")
  customizationSnapJson Json?     @map("customization_snap_json")
  garmentQuantitiesJson Json?     @map("garment_quantities_json")

  createdAt           DateTime    @default(now()) @map("created_at")
  updatedAt           DateTime    @updatedAt @map("updated_at")

  branch              Branch      @relation(fields: [branchId], references: [branchId])
  customer            Customer?   @relation(fields: [customerId], references: [customerId], onDelete: SetNull)
  items               OrderItem[]
  garmentSpecs        OrderGarmentSpec[]
  measurementSnapshot MeasurementSnapshot?
  notes               OrderNote[]
  statusHistory       OrderStatusHistory[]
  bottomWearRecords   BottomWearRecord[]
  manualConversions   ManualConversion[]
  payments            Payment[]
  productionJobs      ProductionJob[]
  milestones          ProductionMilestone[]
  checklistTasks      OrderChecklistTask[]
  alerts              OperationalAlert[]
  referenceMediaLinks OrderReferenceMedia[]

  @@index([branchId, status])
  @@index([customerId])
  @@index([billNumber])
  @@index([customerPhoneSnap])
  @@index([orderSource, createdAt])
  @@index([orderDateStr])
  @@index([dueDateStr])
  @@map("orders")
}

enum OrderSource {
  ONLINE
  OFFLINE
}

enum PayStatus {
  PAID
  PARTIAL
  UNPAID
}

enum OrderPriority {
  Normal
  Urgent
  Express
}

model OrderItem {
  id          String  @id @db.VarChar(64)
  orderId     String  @map("order_id") @db.VarChar(48)
  productId   String? @map("product_id") @db.VarChar(48) // Populated for e-commerce / bespoke SKUs
  category    String  @default("") @db.VarChar(80)
  itemName    String  @map("item_name") @db.VarChar(180)
  description String  @default("") @db.Text
  quantity    Int     @default(1)
  rate        Decimal @default(0) @db.Decimal(12, 2)
  amount      Decimal @default(0) @db.Decimal(12, 2)

  order   Order           @relation(fields: [orderId], references: [id], onDelete: Cascade)
  product CatalogProduct? @relation(fields: [productId], references: [productId], onDelete: SetNull)

  @@index([orderId])
  @@map("order_items")
}

model OrderGarmentSpec {
  id                 String  @id @db.VarChar(64) // e.g. spec-101-1
  orderId            String  @map("order_id") @db.VarChar(48)
  garmentNumber      Int     @map("garment_number")
  category           String  @db.VarChar(80)
  title              String  @db.VarChar(180)
  sleeveType         String  @default("") @map("sleeve_type") @db.VarChar(120)
  garmentType        String  @default("") @map("garment_type") @db.VarChar(120)
  slit               String  @default("No") @db.VarChar(32)
  zip                String  @default("No") @db.VarChar(32)
  lining             String  @default("Yes") @db.VarChar(32)
  neckType           String  @default("Standard") @map("neck_type") @db.VarChar(64)
  frontNeckDesign    String  @default("") @map("front_neck_design") @db.VarChar(180)
  backNeckDesign     String  @default("") @map("back_neck_design") @db.VarChar(180)
  frontHookOrBack    String  @default("Front Hook") @map("front_hook_or_back") @db.VarChar(48)
  neckDepthNotes     String  @default("") @map("neck_depth_notes") @db.Text
  fitting            String  @default("M+") @db.VarChar(48)
  bottomStyle        String  @default("Salwar") @map("bottom_style") @db.VarChar(64)
  regionalStyle      String  @default("") @map("regional_style") @db.VarChar(64)
  cuttingStatus      String  @default("Pending") @map("cutting_status") @db.VarChar(32)
  stitchingDetailsJson Json? @map("stitching_details_json")
  customerInstructions String @default("") @map("customer_instructions") @db.Text
  tailorInstructions   String @default("") @map("tailor_instructions") @db.Text
  specialDesignNotes   String @default("") @map("special_design_notes") @db.Text

  order          Order                 @relation(fields: [orderId], references: [id], onDelete: Cascade)
  materials      OrderGarmentMaterial[]
  referenceMedia OrderReferenceMedia[]

  @@index([orderId, garmentNumber])
  @@map("order_garment_specs")
}

model OrderGarmentMaterial {
  id             String @id @db.VarChar(64)
  garmentSpecId  String @map("garment_spec_id") @db.VarChar(64)
  category       String @default("") @db.VarChar(64)
  name           String @default("") @db.VarChar(120)
  quantity       String @default("") @db.VarChar(64)
  source         String @default("") @db.VarChar(48)
  receivedStatus String @default("") @map("received_status") @db.VarChar(32)
  notes          String @default("") @db.Text

  garmentSpec OrderGarmentSpec @relation(fields: [garmentSpecId], references: [id], onDelete: Cascade)

  @@index([garmentSpecId])
  @@map("order_garment_materials")
}

model MeasurementSnapshot {
  orderId        String      @id @map("order_id") @db.VarChar(48)
  sourceId       String      @default("") @map("source_id") @db.VarChar(64)
  name           String      @default("") @db.VarChar(160)
  unit           MeasureUnit @default(in)
  measuredDate   String      @default("") @map("measured_date") @db.VarChar(20)
  shoulder       Decimal?    @db.Decimal(6, 2)
  chest          Decimal?    @db.Decimal(6, 2)
  bust           Decimal?    @db.Decimal(6, 2)
  upperBust      Decimal?    @map("upper_bust") @db.Decimal(6, 2)
  underBust      Decimal?    @map("under_bust") @db.Decimal(6, 2)
  shLowerChest   Decimal?    @map("sh_lower_chest") @db.Decimal(6, 2)
  shUpperHip     Decimal?    @map("sh_upper_hip") @db.Decimal(6, 2)
  waist          Decimal?    @db.Decimal(6, 2)
  hip            Decimal?    @db.Decimal(6, 2)
  armhole        Decimal?    @db.Decimal(6, 2)
  sleeveLength   Decimal?    @map("sleeve_length") @db.Decimal(6, 2)
  sleeveRound    Decimal?    @map("sleeve_round") @db.Decimal(6, 2)
  bicep          Decimal?    @db.Decimal(6, 2)
  elbow          Decimal?    @db.Decimal(6, 2)
  wrist          Decimal?    @db.Decimal(6, 2)
  blouseLength   Decimal?    @map("blouse_length") @db.Decimal(6, 2)
  topLength      Decimal?    @map("top_length") @db.Decimal(6, 2)
  frontLength    Decimal?    @map("front_length") @db.Decimal(6, 2)
  backLength     Decimal?    @map("back_length") @db.Decimal(6, 2)
  frontNeckDepth Decimal?    @map("front_neck_depth") @db.Decimal(6, 2)
  backNeckDepth  Decimal?    @map("back_neck_depth") @db.Decimal(6, 2)
  frontNeckWidth Decimal?    @map("front_neck_width") @db.Decimal(6, 2)
  backNeckWidth  Decimal?    @map("back_neck_width") @db.Decimal(6, 2)
  lowerWaist     Decimal?    @map("lower_waist") @db.Decimal(6, 2)
  lowerHip       Decimal?    @map("lower_hip") @db.Decimal(6, 2)
  thigh          Decimal?    @db.Decimal(6, 2)
  knee           Decimal?    @db.Decimal(6, 2)
  calf           Decimal?    @db.Decimal(6, 2)
  ankle          Decimal?    @db.Decimal(6, 2)
  bottomLength   Decimal?    @map("bottom_length") @db.Decimal(6, 2)
  inseam         Decimal?    @db.Decimal(6, 2)
  outseam        Decimal?    @db.Decimal(6, 2)
  crotch         Decimal?    @db.Decimal(6, 2)
  notes          String      @default("") @db.Text
  rawMeasurementsJson Json?  @map("raw_measurements_json") // Preserves raw strings (e.g. "36+") or unit annotations
  createdAt      DateTime    @default(now()) @map("created_at")
  updatedAt      DateTime    @updatedAt @map("updated_at")

  order        Order                    @relation(fields: [orderId], references: [id], onDelete: Cascade)
  customFields MeasurementCustomField[]

  @@map("measurement_snapshots")
}

model MeasurementCustomField {
  id        BigInt  @id @default(autoincrement())
  orderId   String  @map("order_id") @db.VarChar(48)
  fieldKey  String  @map("field_key") @db.VarChar(48)
  code      String  @default("") @db.VarChar(24)
  label     String  @db.VarChar(120)
  valueStr  String  @default("") @map("value_str") @db.VarChar(48)
  note      String  @default("") @db.VarChar(255)

  snapshot MeasurementSnapshot @relation(fields: [orderId], references: [orderId], onDelete: Cascade)

  @@index([orderId])
  @@map("measurement_custom_fields")
}

model OrderNote {
  id        BigInt   @id @default(autoincrement())
  orderId   String   @map("order_id") @db.VarChar(48)
  noteType  String   @default("AMENDMENT") @map("note_type") @db.VarChar(32) // GENERAL, CUTTING, AMENDMENT, DISPATCH
  author    String   @default("STAFF") @db.VarChar(120)
  content   String   @db.Text
  createdAt DateTime @default(now()) @map("created_at")

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([orderId, createdAt])
  @@map("order_notes")
}

model OrderStatusHistory {
  id         BigInt   @id @default(autoincrement())
  orderId    String   @map("order_id") @db.VarChar(48)
  fromStatus String   @map("from_status") @db.VarChar(40)
  toStatus   String   @map("to_status") @db.VarChar(40)
  stage      String   @db.VarChar(24) // ORDER, PRODUCTION, FULFILLMENT
  changedBy  String   @map("changed_by") @db.VarChar(120)
  role       String   @default("") @db.VarChar(32)
  note       String   @default("") @db.Text
  changedAt  DateTime @default(now()) @map("changed_at")

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([orderId, changedAt])
  @@map("order_status_history")
}

model BottomWearRecord {
  id                       BigInt  @id @default(autoincrement())
  orderId                  String  @map("order_id") @db.VarChar(48)
  bottomType               String  @map("bottom_type") @db.VarChar(64)
  quantity                 Int     @default(1)
  identificationColor      String  @default("") @map("identification_color") @db.VarChar(48)
  measurementsJson         Json?   @map("measurements_json")
  convertedMeasurementsJson Json?  @map("converted_measurements_json")

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([orderId])
  @@map("bottom_wear_records")
}

// Unified manual conversion table replacing embedded orders.conversionRecords + saree_conversions + kurthi_conversions
model ManualConversion {
  id             BigInt      @id @default(autoincrement())
  orderId        String      @map("order_id") @db.VarChar(48)
  conversionType String      @map("conversion_type") @db.VarChar(32) // ORDER_WORKSHEET, SAREE, KURTHI
  garmentKey     String      @default("DEFAULT") @map("garment_key") @db.VarChar(64)
  customerId     String      @default("") @map("customer_id") @db.VarChar(48)
  customerName   String      @default("") @map("customer_name") @db.VarChar(180)
  billNumber     String      @default("") @map("bill_number") @db.VarChar(48)
  unit           MeasureUnit @default(in)
  worksheetJson  Json        @map("worksheet_json")
  updatedBy      String      @default("") @map("updated_by") @db.VarChar(120)
  createdAt      DateTime    @default(now()) @map("created_at")
  updatedAt      DateTime    @updatedAt @map("updated_at")

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@unique([orderId, conversionType, garmentKey])
  @@index([customerId])
  @@map("manual_conversions")
}

// ── 4. STOREFRONT CATALOG (STRICTLY SEPARATED FROM WORKSHOP INVENTORY) ────────

model Category {
  id          String  @id @db.VarChar(48) // slug e.g. gagra-top
  name        String  @unique @db.VarChar(80)
  subtitle    String  @default("") @db.VarChar(160)
  description String  @default("") @db.Text
  bannerMediaId String? @map("banner_media_id") @db.VarChar(48)
  displayOrder Int    @default(0) @map("display_order")
  isActive    Boolean @default(true) @map("is_active")

  products    CatalogProduct[]
  bannerMedia MediaAsset? @relation("CategoryBanner", fields: [bannerMediaId], references: [fileId], onDelete: SetNull)

  @@map("categories")
}

model Collection {
  id           String  @id @db.VarChar(48)
  slug         String  @unique @db.VarChar(64)
  name         String  @db.VarChar(120)
  description  String  @default("") @db.Text
  coverMediaId String? @map("cover_media_id") @db.VarChar(48)
  displayOrder Int     @default(0) @map("display_order")
  isActive     Boolean @default(true) @map("is_active")

  products   CatalogProduct[]
  coverMedia MediaAsset? @relation("CollectionCover", fields: [coverMediaId], references: [fileId], onDelete: SetNull)

  @@map("collections")
}

model CatalogProduct {
  productId         String            @id @map("product_id") @db.VarChar(48)
  sku               String            @unique @db.VarChar(64)
  name              String            @db.VarChar(180)
  categoryName      String            @map("category_name") @db.VarChar(80)
  categoryId        String?           @map("category_id") @db.VarChar(48)
  collectionId      String?           @map("collection_id") @db.VarChar(48)
  price             Decimal           @db.Decimal(12, 2)
  mrp               Decimal?          @db.Decimal(12, 2)
  costPrice         Decimal           @default(0) @map("cost_price") @db.Decimal(12, 2)
  publicationStatus PublicationStatus @default(DRAFT) @map("publication_status")
  isActive          Boolean           @default(true) @map("is_active")
  availability      AvailabilityStatus @default(MADE_TO_ORDER)
  customizable      Boolean           @default(true)
  mainImage         String            @default("") @map("main_image") @db.VarChar(255)
  description       String            @default("") @db.Text
  fabricNote        String            @default("") @map("fabric_note") @db.Text
  fabric            String            @default("") @db.VarChar(80)
  occasion          String            @default("") @db.VarChar(80)
  embellishment     String            @default("") @db.VarChar(80)
  createdAt         DateTime          @default(now()) @map("created_at")
  updatedAt         DateTime          @updatedAt @map("updated_at")

  categoryRef    Category?             @relation(fields: [categoryId], references: [id], onDelete: SetNull)
  collectionRef  Collection?           @relation(fields: [collectionId], references: [id], onDelete: SetNull)
  variants       ProductVariant[]
  gallery        ProductGalleryImage[]
  reviews        ProductReview[]
  orderItems     OrderItem[]
  mediaLinks     ProductMedia[]

  @@index([categoryName])
  @@index([publicationStatus, isActive])
  @@map("products")
}

enum PublicationStatus {
  DRAFT
  PENDING_REVIEW
  PUBLISHED
  UNPUBLISHED
  ARCHIVED
}

enum AvailabilityStatus {
  IN_STOCK
  LOW_STOCK
  OUT_OF_STOCK
  MADE_TO_ORDER
}

model ProductVariant {
  id              BigInt             @id @default(autoincrement())
  productId       String             @map("product_id") @db.VarChar(48)
  sku             String             @db.VarChar(64)
  size            String             @db.VarChar(32)
  color           String             @default("Standard") @db.VarChar(48)
  stock           Int                @default(0)
  availability    AvailabilityStatus @default(IN_STOCK)
  priceAdjustment Decimal            @default(0) @map("price_adjustment") @db.Decimal(10, 2)

  product CatalogProduct @relation(fields: [productId], references: [productId], onDelete: Cascade)

  @@unique([productId, sku])
  @@index([sku])
  @@map("product_variants")
}

model ProductGalleryImage {
  id        BigInt  @id @default(autoincrement())
  productId String  @map("product_id") @db.VarChar(48)
  mediaId   String? @map("media_id") @db.VarChar(48)
  url       String  @db.VarChar(255)
  angle     String  @default("front") @db.VarChar(16) // front, back, side, detail
  isPrimary Boolean @default(false) @map("is_primary")
  sortOrder Int     @default(0) @map("sort_order")

  product CatalogProduct @relation(fields: [productId], references: [productId], onDelete: Cascade)

  @@index([productId, sortOrder])
  @@map("product_gallery_images")
}

model ProductReview {
  reviewId            String   @id @map("review_id") @db.VarChar(48)
  productId           String   @map("product_id") @db.VarChar(48)
  customerId          String   @map("customer_id") @db.VarChar(48)
  customerDisplayName String   @map("customer_display_name") @db.VarChar(160)
  rating              Int      @db.TinyInt
  title               String   @default("") @db.VarChar(180)
  comment             String   @db.Text
  verifiedPurchase    Boolean  @default(false) @map("verified_purchase")
  moderationStatus    String   @default("PENDING") @map("moderation_status") @db.VarChar(24)
  moderatedBy         String   @default("") @map("moderated_by") @db.VarChar(80)
  moderatedAt         DateTime? @map("moderated_at")
  createdAt           DateTime @default(now()) @map("created_at")
  updatedAt           DateTime @updatedAt @map("updated_at")

  product  CatalogProduct @relation(fields: [productId], references: [productId], onDelete: Cascade)
  customer Customer       @relation(fields: [customerId], references: [customerId], onDelete: Cascade)

  @@unique([productId, customerId])
  @@index([moderationStatus])
  @@map("product_reviews")
}

// ── 5. WORKSHOP INVENTORY, PAYMENTS, PRODUCTION & CHECKLISTS ──────────────────

model InventoryItem {
  itemId     String   @id @map("item_id") @db.VarChar(48)
  name       String   @db.VarChar(160)
  category   String   @db.VarChar(80)
  unit       String   @db.VarChar(32)
  quantity   Decimal  @default(0) @db.Decimal(12, 3)
  minStock   Decimal  @default(10) @map("min_stock") @db.Decimal(12, 3)
  branchId   String   @default("BR-001") @map("branch_id") @db.VarChar(32)
  isArchived Boolean  @default(false) @map("is_archived")
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")

  branch    Branch          @relation(fields: [branchId], references: [branchId])
  movements StockMovement[]

  @@index([branchId, category, isArchived])
  @@map("inventory_items")
}

model StockMovement {
  movementId       String   @id @map("movement_id") @db.VarChar(64)
  itemId           String   @map("item_id") @db.VarChar(48)
  itemName         String   @map("item_name") @db.VarChar(160)
  type             String   @db.VarChar(24) // RECEIVED, ISSUED, ADJUSTMENT
  quantity         Decimal  @db.Decimal(12, 3)
  previousQuantity Decimal  @map("previous_quantity") @db.Decimal(12, 3)
  newQuantity      Decimal  @map("new_quantity") @db.Decimal(12, 3)
  branchId         String   @default("BR-001") @map("branch_id") @db.VarChar(32)
  recordedBy       String   @default("SYSTEM") @map("recorded_by") @db.VarChar(120)
  note             String   @default("") @db.Text
  createdAt        DateTime @default(now()) @map("created_at")

  item   InventoryItem @relation(fields: [itemId], references: [itemId], onDelete: Restrict)
  branch Branch        @relation(fields: [branchId], references: [branchId])

  @@index([itemId, createdAt])
  @@index([branchId, createdAt])
  @@map("stock_movements")
}

model Payment {
  paymentId            String    @id @map("payment_id") @db.VarChar(64)
  orderId              String    @map("order_id") @db.VarChar(48)
  customerId           String?   @map("customer_id") @db.VarChar(48)
  amount               Decimal   @db.Decimal(12, 2)
  paymentType          String    @default("PARTIAL") @map("payment_type") @db.VarChar(24)
  paymentMethod        String    @default("CASH") @map("payment_method") @db.VarChar(32)
  provider             String    @default("MANUAL") @db.VarChar(32)
  transactionReference String?   @map("transaction_reference") @db.VarChar(128) // NULL when unprovided -> unique(provider, transactionReference) works natively in MariaDB
  idempotencyKey       String?   @unique @map("idempotency_key") @db.VarChar(120)
  paymentDate          DateTime  @default(now()) @map("payment_date")
  paymentStatus        String    @default("VERIFIED") @map("payment_status") @db.VarChar(24)
  receivedBy           String    @default("STAFF") @map("received_by") @db.VarChar(120)
  branchId             String    @default("BR-001") @map("branch_id") @db.VarChar(32)
  notes                String    @default("") @db.Text
  createdAt            DateTime  @default(now()) @map("created_at")
  updatedAt            DateTime  @updatedAt @map("updated_at")

  order    Order     @relation(fields: [orderId], references: [id], onDelete: Restrict)
  customer Customer? @relation(fields: [customerId], references: [customerId], onDelete: SetNull)
  branch   Branch    @relation(fields: [branchId], references: [branchId])

  @@unique([provider, transactionReference])
  @@index([orderId])
  @@index([branchId, paymentDate])
  @@map("payments")
}

model Tailor {
  id               String   @id @db.VarChar(48) // TLR-001
  name             String   @db.VarChar(160)
  phone            String   @db.VarChar(32)
  specialization   String   @db.VarChar(160)
  experienceYears  Int      @default(5) @map("experience_years")
  defaultPieceRate Decimal  @default(250) @map("default_piece_rate") @db.Decimal(10, 2)
  availability     String   @default("Available") @db.VarChar(24)
  active           Boolean  @default(true)
  branchId         String   @default("BR-001") @map("branch_id") @db.VarChar(32)
  notes            String   @default("") @db.Text
  createdAt        DateTime @default(now()) @map("created_at")
  updatedAt        DateTime @updatedAt @map("updated_at")

  branch Branch @relation(fields: [branchId], references: [branchId])

  @@index([branchId, active])
  @@map("tailors")
}

model ProductionJob {
  jobId                  String   @id @map("job_id") @db.VarChar(64)
  orderId                String   @map("order_id") @db.VarChar(48)
  orderItemId            String   @map("order_item_id") @db.VarChar(64)
  customerId             String   @map("customer_id") @db.VarChar(48)
  customerName           String   @map("customer_name") @db.VarChar(180)
  garmentType            String   @map("garment_type") @db.VarChar(120)
  quantity               Int      @default(1)
  measurementSnapJson    Json     @map("measurement_snap_json")
  conversionInstJson     Json     @map("conversion_inst_json")
  bottomWearJson         Json?    @map("bottom_wear_json")
  assignedDepartment     String   @default("CUTTING") @map("assigned_department") @db.VarChar(24)
  assignedEmployee       String   @default("") @map("assigned_employee") @db.VarChar(120)
  priority               OrderPriority @default(Normal)
  dueDate                String   @default("") @map("due_date") @db.VarChar(20)
  productionStatus       String   @default("AWAITING_CUTTING") @map("production_status") @db.VarChar(32)
  fulfillmentStatus      String   @default("NOT_READY") @map("fulfillment_status") @db.VarChar(32)
  reworkHistoryJson      Json?    @map("rework_history_json")
  transitionHistoryJson  Json?    @map("transition_history_json")
  createdAt              DateTime @default(now()) @map("created_at")
  updatedAt              DateTime @updatedAt @map("updated_at")

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([orderId])
  @@index([assignedDepartment, productionStatus])
  @@map("production_jobs")
}

model ProductionMilestone {
  orderId     String    @map("order_id") @db.VarChar(48)
  milestoneId String    @map("milestone_id") @db.VarChar(48) // MS-MATERIAL-RECEIVED .. MS-DESPATCHED
  label       String    @db.VarChar(80)
  status      String    @default("PENDING") @db.VarChar(16)
  completedBy String    @default("") @map("completed_by") @db.VarChar(120)
  completedAt DateTime? @map("completed_at")
  notes       String    @default("") @db.Text

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@id([orderId, milestoneId])
  @@map("production_milestones")
}

model ChecklistTemplate {
  templateId            String   @id @map("template_id") @db.VarChar(48)
  name                  String   @db.VarChar(160)
  department            String   @db.VarChar(24)
  garmentCategoriesJson Json     @map("garment_categories_json")
  isActive              Boolean  @default(true) @map("is_active")
  version               Int      @default(1)
  createdAt             DateTime @default(now()) @map("created_at")
  updatedAt             DateTime @updatedAt @map("updated_at")

  tasks ChecklistTemplateTask[]

  @@index([department, isActive])
  @@map("checklist_templates")
}

model ChecklistTemplateTask {
  id         BigInt  @id @default(autoincrement())
  templateId String  @map("template_id") @db.VarChar(48)
  taskId     String  @map("task_id") @db.VarChar(48)
  title      String  @db.VarChar(180)
  mandatory  Boolean @default(true)
  orderIndex Int     @default(0) @map("order_index")

  template ChecklistTemplate @relation(fields: [templateId], references: [templateId], onDelete: Cascade)

  @@unique([templateId, taskId])
  @@map("checklist_template_tasks")
}

model OrderChecklistTask {
  orderId         String    @map("order_id") @db.VarChar(48)
  taskId          String    @map("task_id") @db.VarChar(48)
  department      String    @db.VarChar(24)
  title           String    @db.VarChar(180)
  mandatory       Boolean   @default(true)
  orderIndex      Int       @default(0) @map("order_index")
  status          String    @default("PENDING") @db.VarChar(16)
  completedBy     String    @default("") @map("completed_by") @db.VarChar(120)
  completedAt     DateTime? @map("completed_at")
  notes           String    @default("") @db.Text
  templateId      String    @default("") @map("template_id") @db.VarChar(48)
  templateVersion Int       @default(1) @map("template_version")
  createdAt       DateTime  @default(now()) @map("created_at")
  updatedAt       DateTime  @updatedAt @map("updated_at")

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@id([orderId, taskId])
  @@index([department, status])
  @@map("order_checklist_tasks")
}

model OperationalAlert {
  alertKey   String   @id @map("alert_key") @db.VarChar(80)
  orderId    String   @map("order_id") @db.VarChar(48)
  department String   @default("OPERATIONS") @db.VarChar(32)
  type       String   @default("OVERDUE_ORDER") @db.VarChar(32)
  title      String   @db.VarChar(180)
  reason     String   @default("") @db.Text
  isRead     Boolean  @default(false) @map("is_read")
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([isRead, orderId])
  @@map("operational_alerts")
}

// ── 6. TAILORING STUDIO CATALOGUE, SAVED DESIGNS, CMS & MEDIA LIBRARY ─────────

model TailoringGarment {
  garmentId      String   @id @map("garment_id") @db.VarChar(48)
  name           String   @db.VarChar(120)
  category       String   @db.VarChar(80)
  description    String   @default("") @db.Text
  imageUrl       String   @default("") @map("image_url") @db.VarChar(255)
  basePrice      Decimal  @default(0) @map("base_price") @db.Decimal(10, 2)
  turnaroundDays Int      @default(7) @map("turnaround_days")
  isActive       Boolean  @default(true) @map("is_active")
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")

  @@map("tailoring_garments")
}

model TailoringFabric {
  fabricId          String   @id @map("fabric_id") @db.VarChar(48)
  name              String   @db.VarChar(120)
  code              String   @default("") @db.VarChar(48)
  category          String   @default("Silk") @db.VarChar(64)
  imageUrl          String   @default("") @map("image_url") @db.VarChar(255)
  description       String   @default("") @db.Text
  colorsJson        Json?    @map("colors_json")
  pricePerMetre     Decimal  @default(0) @map("price_per_metre") @db.Decimal(10, 2)
  defaultMetres     Decimal  @default(2) @map("default_metres") @db.Decimal(6, 2)
  compatibleGarmentsJson Json? @map("compatible_garments_json")
  isActive          Boolean  @default(true) @map("is_active")
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")

  @@map("tailoring_fabrics")
}

model TailoringDesign {
  designId          String   @id @map("design_id") @db.VarChar(48)
  name              String   @db.VarChar(120)
  code              String   @default("") @db.VarChar(48)
  designCategory    String   @map("design_category") @db.VarChar(32)
  imageUrl          String   @default("") @map("image_url") @db.VarChar(255)
  description       String   @default("") @db.Text
  additionalPrice   Decimal  @default(0) @map("additional_price") @db.Decimal(10, 2)
  compatibleGarmentsJson Json? @map("compatible_garments_json")
  displayOrder      Int      @default(0) @map("display_order")
  isActive          Boolean  @default(true) @map("is_active")
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")

  @@map("tailoring_designs")
}

model TailoringWork {
  workId            String   @id @map("work_id") @db.VarChar(48)
  name              String   @db.VarChar(120)
  description       String   @default("") @db.Text
  imageUrl          String   @default("") @map("image_url") @db.VarChar(255)
  pricingMethod     String   @default("FIXED") @map("pricing_method") @db.VarChar(24)
  price             Decimal  @default(0) @db.Decimal(10, 2)
  compatibleGarmentsJson Json? @map("compatible_garments_json")
  isActive          Boolean  @default(true) @map("is_active")
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")

  @@map("tailoring_works")
}

model TailoringSettings {
  key               String  @id @default("GLOBAL") @db.VarChar(32)
  advancePercentage Int     @default(50) @map("advance_percentage")
  deliveryCharge    Decimal @default(0) @map("delivery_charge") @db.Decimal(10, 2)

  @@map("tailoring_settings")
}

model SavedDesign {
  designProjectId       String   @id @map("design_project_id") @db.VarChar(64)
  customerId            String   @map("customer_id") @db.VarChar(48)
  title                 String   @db.VarChar(180)
  garmentId             String   @map("garment_id") @db.VarChar(48)
  garmentName           String   @map("garment_name") @db.VarChar(120)
  garmentCategory       String   @map("garment_category") @db.VarChar(80)
  silhouetteView        String   @default("front") @map("silhouette_view") @db.VarChar(16)
  silhouetteStyle       String   @default("Classic") @map("silhouette_style") @db.VarChar(64)
  fabricId              String   @default("") @map("fabric_id") @db.VarChar(48)
  fabricName            String   @default("") @map("fabric_name") @db.VarChar(120)
  customerProvidedFabric Boolean @default(false) @map("customer_provided_fabric")
  colorName             String   @default("Burgundy") @map("color_name") @db.VarChar(64)
  colorHex              String   @default("#571B2A") @map("color_hex") @db.VarChar(16)
  frontNeckId           String   @default("") @map("front_neck_id") @db.VarChar(48)
  frontNeckName         String   @default("") @map("front_neck_name") @db.VarChar(120)
  backNeckId            String   @default("") @map("back_neck_id") @db.VarChar(48)
  backNeckName          String   @default("") @map("back_neck_name") @db.VarChar(120)
  sleeveId              String   @default("") @map("sleeve_id") @db.VarChar(48)
  sleeveName            String   @default("") @map("sleeve_name") @db.VarChar(120)
  sleeveLength          String   @default("Elbow") @map("sleeve_length") @db.VarChar(48)
  borderStyle           String   @default("None") @map("border_style") @db.VarChar(64)
  liningOption          String   @default("Cotton Lining") @map("lining_option") @db.VarChar(64)
  workIdsJson           Json?    @map("work_ids_json")
  workNamesJson         Json?    @map("work_names_json")
  designNotes           String   @default("") @map("design_notes") @db.Text
  previewConfigJson     Json?    @map("preview_config_json")
  quotationSnapJson     Json?    @map("quotation_snap_json")
  status                String   @default("DRAFT") @db.VarChar(32)
  version               Int      @default(1)
  createdAt             DateTime @default(now()) @map("created_at")
  updatedAt             DateTime @updatedAt @map("updated_at")

  customer        Customer              @relation(fields: [customerId], references: [customerId], onDelete: Restrict)
  approvalHistory DesignApprovalEntry[]

  @@index([customerId, status])
  @@map("saved_designs")
}

model DesignApprovalEntry {
  id              BigInt   @id @default(autoincrement())
  designProjectId String   @map("design_project_id") @db.VarChar(64)
  action          String   @db.VarChar(48)
  actor           String   @db.VarChar(120)
  note            String   @default("") @db.Text
  timestampIso    String   @map("timestamp_iso") @db.VarChar(40)

  design SavedDesign @relation(fields: [designProjectId], references: [designProjectId], onDelete: Cascade)

  @@index([designProjectId])
  @@map("design_approval_history")
}

model SiteContent {
  key            String   @id @db.VarChar(80)
  section        String   @db.VarChar(32) // HERO, ANNOUNCEMENT, CATEGORY, COLLECTION, PROMO_BANNER, EDITORIAL, FAQ, CONTACT, SEO_OVERRIDE
  title          String   @db.VarChar(200)
  subtitle       String   @default("") @db.Text
  body           String   @default("") @db.Text
  mediaFileIdsJson Json?  @map("media_file_ids_json")
  seoTitle       String   @default("") @map("seo_title") @db.VarChar(180)
  seoDescription String   @default("") @map("seo_description") @db.VarChar(320)
  dataJson       Json?    @map("data_json")
  isPublished    Boolean  @default(true) @map("is_published")
  updatedBy      String   @default("SYSTEM") @map("updated_by") @db.VarChar(80)
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")

  @@index([section, isPublished])
  @@map("site_contents")
}

model Enquiry {
  enquiryId         String   @id @map("enquiry_id") @db.VarChar(64)
  type              String   @default("CONTACT") @db.VarChar(24)
  name              String   @db.VarChar(160)
  organization      String   @default("") @db.VarChar(160)
  phone             String   @db.VarChar(32)
  email             String   @default("") @db.VarChar(160)
  estimatedQuantity String   @default("") @map("estimated_quantity") @db.VarChar(48)
  message           String   @default("") @db.Text
  status            String   @default("NEW") @db.VarChar(24)
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")

  @@index([type, status])
  @@map("enquiries")
}

model NotificationLog {
  notificationId    String   @id @map("notification_id") @db.VarChar(64)
  channel           String   @db.VarChar(16) // WHATSAPP, EMAIL
  eventType         String   @map("event_type") @db.VarChar(48)
  orderId           String   @default("") @map("order_id") @db.VarChar(48)
  customerId        String   @default("") @map("customer_id") @db.VarChar(48)
  recipient         String   @db.VarChar(64)
  templateName      String   @default("") @map("template_name") @db.VarChar(80)
  messageBody       String   @map("message_body") @db.Text
  idempotencyKey    String?  @unique @map("idempotency_key") @db.VarChar(120)
  status            String   @default("QUEUED") @db.VarChar(24)
  providerMessageId String   @default("") @map("provider_message_id") @db.VarChar(128)
  attempts          Int      @default(1)
  lastError         String   @default("") @map("last_error") @db.Text
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")

  @@index([orderId])
  @@index([status, createdAt])
  @@map("notification_logs")
}

// ── 7. CENTRAL MEDIA METADATA (RELATIONAL KEYS -> VERIFIED PERSISTENT FS) ─────

model MediaAsset {
  fileId           String          @id @map("file_id") @db.VarChar(64)
  fileKey          String          @unique @map("file_key") @db.VarChar(255) // Strictly relative path e.g. products/2026/12/MED-....webp
  originalFilename String          @map("original_filename") @db.VarChar(160)
  mimeType         String          @map("mime_type") @db.VarChar(32)
  fileSize         Int             @map("file_size")
  checksum         String          @db.Char(64) // SHA-256 hex digest
  width            Int?
  height           Int?
  category         MediaCategory   @default(ORDER_REFERENCE)
  title            String          @default("") @db.VarChar(200)
  altText          String          @default("") @map("alt_text") @db.VarChar(300)
  notes            String          @default("") @db.Text
  tagsJson         Json?           @map("tags_json")
  visibility       MediaVisibility @default(PRIVATE)
  version          Int             @default(1)
  branchId         String          @default("BR-001") @map("branch_id") @db.VarChar(32)
  uploadedBy       String          @default("SYSTEM") @map("uploaded_by") @db.VarChar(120)
  legacyOrderId    String          @default("") @map("legacy_order_id") @db.VarChar(48)
  legacyCustomerId String          @default("") @map("legacy_customer_id") @db.VarChar(48)
  legacyProductId  String          @default("") @map("legacy_product_id") @db.VarChar(48)
  isDeleted        Boolean         @default(false) @map("is_deleted")
  uploadedAt       DateTime        @default(now()) @map("uploaded_at")
  updatedAt        DateTime        @updatedAt @map("updated_at")

  branch              Branch                @relation(fields: [branchId], references: [branchId])
  orderLinks          OrderReferenceMedia[]
  productLinks        ProductMedia[]
  categoryBanners     Category[]            @relation("CategoryBanner")
  collectionCovers    Collection[]          @relation("CollectionCover")

  @@index([checksum])
  @@index([category, visibility, isDeleted])
  @@index([legacyOrderId])
  @@map("media_assets")
}

enum MediaCategory {
  ORDER_REFERENCE
  CATALOG_PRODUCT
  DESIGN_STUDIO
  ATTACHMENT
  HERO_BANNER
  CATEGORY_BANNER
  COLLECTION_COVER
  PROMO_BANNER
  EDITORIAL
  BRAND_ASSET
  INVENTORY_REFERENCE
}

enum MediaVisibility {
  PUBLIC
  PRIVATE
}

model OrderReferenceMedia {
  id            BigInt   @id @default(autoincrement())
  orderId       String   @map("order_id") @db.VarChar(48)
  garmentSpecId String?  @map("garment_spec_id") @db.VarChar(64)
  mediaId       String   @map("media_id") @db.VarChar(64)
  garmentType   String   @default("") @map("garment_type") @db.VarChar(80)
  title         String   @default("") @db.VarChar(200)
  notes         String   @default("") @db.Text
  createdAt     DateTime @default(now()) @map("created_at")

  order       Order             @relation(fields: [orderId], references: [id], onDelete: Cascade)
  garmentSpec OrderGarmentSpec? @relation(fields: [garmentSpecId], references: [id], onDelete: SetNull)
  media       MediaAsset        @relation(fields: [mediaId], references: [fileId], onDelete: Restrict) // Protects historical order images from deletion!

  @@unique([orderId, garmentSpecId, mediaId])
  @@index([mediaId])
  @@map("order_reference_media")
}

model ProductMedia {
  id        BigInt  @id @default(autoincrement())
  productId String  @map("product_id") @db.VarChar(48)
  mediaId   String  @map("media_id") @db.VarChar(64)
  angle     String  @default("front") @db.VarChar(16)
  isPrimary Boolean @default(false) @map("is_primary")
  sortOrder Int     @default(0) @map("sort_order")

  product CatalogProduct @relation(fields: [productId], references: [productId], onDelete: Cascade)
  media   MediaAsset     @relation(fields: [mediaId], references: [fileId], onDelete: Restrict)

  @@unique([productId, mediaId])
  @@index([mediaId])
  @@map("product_media")
}
```

---

## 4. Full-Text Search Indexes (Raw SQL Migration Addition)

Prisma supports `@@fulltext` in MySQL/MariaDB (`previewFeatures = ["fullTextIndex"]`) or post-migrate raw DDL for MariaDB InnoDB:
- `ALTER TABLE customers ADD FULLTEXT INDEX ft_customers_search (customer_id, old_r_no, customer_name, primary_phone);`
- `ALTER TABLE orders ADD FULLTEXT INDEX ft_orders_search (id, bill_number, customer_name_snap, customer_phone_snap);`
- `ALTER TABLE media_assets ADD FULLTEXT INDEX ft_media_search (title, alt_text, original_filename, file_id);`
