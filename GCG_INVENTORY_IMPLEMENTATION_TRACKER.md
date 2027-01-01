# GCG Centralized Shop Inventory Management System — Implementation Tracker

**Date:** January 1, 2027  
**Target System:** Existing Giriraj City Garments ERP (`E:\Garments`)  
**Placement:** Moved & labeled **Shop Inventory** inside the **SHOP ORDERS** sidebar section (single centralized `INVENTORY` module; zero duplicates).  
**Pre-Migration Backup:** `E:\Garments\.private_backups\full\gcg-full-backup-2027-01-01T05-08-33-396Z.json.gz.enc` (`103` tables, `16,950` rows, SHA-256 `4a4516069d12688a0a3f11e10fd56da7819f17bfbd40c07501956fdd13f51602`).

---

## 1. Master Module Status Matrix

| # | Module / Requirement | Status | Evidence & Files |
|---|---|---|---|
| 1 | **Additive MariaDB / Prisma Schema** | **COMPLETE** | Extended `InventoryItem` & `StockMovement` + added 12 normalized tables (`InventoryCategory`, `InventoryLocation`, `InventoryLocationStock`, `InventoryReservation`, `InventoryTransfer`, `InventoryTransferItem`, `InventorySupplier`, `InventoryPurchaseOrder`, `InventoryPurchaseOrderItem`, `InventoryBom`, `InventoryBomItem`, `InventoryConsumption`, `InventoryAlert`) in `prisma/schema.prisma`. Synced with `npx prisma db push` (0 data loss). |
| 2 | **ERP Sidebar Placement (Shop Inventory)** | **COMPLETE** | Moved `INVENTORY` under **SHOP ORDERS** as **Shop Inventory** in `src/components/SidebarNav.tsx` (single entry, verified by automated test). |
| 3 | **1. Inventory Dashboard** | **COMPLETE** | `GET /api/inventory/dashboard` + 10 live KPI cards, Active Low Stock Alerts, and Recent Ledger Activity in `src/modules/inventory/InventoryView.tsx`. |
| 4 | **2. Inventory Master** | **COMPLETE** | `GET/POST/PUT/DELETE /api/inventory`, `/lookup` (barcode/SKU/QR), unique SKU & barcode validation (`409` on duplicate), `InventoryItemModal.tsx` with `MediaPickerModal` (Backblaze B2 multi-image gallery, primary selection, zoom preview). |
| 5 | **3. Categories & Subcategories** | **COMPLETE** | `GET/POST/PUT /api/inventory/categories` + 20 seeded default categories + dynamic custom categories & parent/subcategory hierarchy (`CategoriesPanel`). |
| 6 | **4. Fabric Management** | **COMPLETE** | Filtered Fabric Management tab supporting `Decimal(12,3)` metre quantities (e.g. `2.75 m`) and live availability. |
| 7 | **5. Accessories & Materials** | **COMPLETE** | Filtered Accessories & Materials tab for Thread, Buttons, Hooks, Zippers, Lace, Borders, Stones, Beads, Embroidery Materials, Packaging & Custom materials. |
| 8 | **6. Ready-Made Products & E-Commerce Sync** | **COMPLETE** | `POST /api/inventory/sync-ecommerce` links `CatalogProduct` & `ProductVariant` into centralized `InventoryItem`, and `syncLinkedEcommerceStockTx` updates `ProductVariant.stock` and `CommerceInventoryItem` (`onHandQty`, `reservedQty`) on every stock movement/reservation. |
| 9 | **7. Stock Movements Ledger** | **COMPLETE** | Transactional `recordStockOperation` (`SELECT ... FOR UPDATE` + `idempotencyKey` deduplication) supporting Receiving, Issuing, Adjustment, Transfer Out/In, Reservation, Release, Consumption, Return, Damaged, Wastage, Correction, Sale & Sale Cancel (`StockMovementsPanel`). |
| 10 | **8. Stock Reservations** | **COMPLETE** | `GET/POST /api/inventory/reservations` & `POST /reservations/:id/release` tracking `reservedQty` per item & location so `Available = On-hand - Reserved` (`ReservationsPanel`). |
| 11 | **9. Material Requirements (BOM)** | **COMPLETE** | `GET/POST /api/inventory/bom` & `POST /bom/calculate` with editable default Blouse & Kurthi templates. Strictly read-only estimation (`estimatedOnly: true`) — never deducts estimates as actual consumption (`BomPanel`). |
| 12 | **10. Material Consumption (Cutting / Stitching)** | **COMPLETE** | `GET/POST /api/inventory/consumption` recording actual Issued, Returned, and Wastage quantities linked to `orderId`, department, and staff (`ConsumptionPanel` + `OrderMaterialPanel` mounted in `CuttingOrderDetailPage.tsx` inside `no-print`). |
| 13 | **11–13. Purchasing, Suppliers & Purchase Orders** | **COMPLETE** | `GET/POST /api/inventory/suppliers`, `GET/POST /purchase-orders`, `/:poId/approve`, `/:poId/receive` supporting partial & complete receipts, accepted vs rejected qty, supplier invoice ref, and automatic ledger posting (`SuppliersPanel`, `PurchaseOrdersPanel`). |
| 14 | **14. Multi-Location Stock Transfers** | **COMPLETE** | 6 seeded locations (`Retail Shop`, `Main Warehouse`, `Tailoring Department`, `Cutting Department`, `Stitching Department`, `Dispatch`) + custom locations; `POST /transfers`, `/:id/approve` (`IN_TRANSIT`), `/:id/receive` — zero duplicate stock (`TransfersPanel`). |
| 15 | **15. Low Stock Alerts** | **COMPLETE** | Automatic deduplicated alert evaluation (`OUT_OF_STOCK`, `CRITICAL`, `LOW_STOCK`, auto-`RESOLVED`) inside stock transactions + `GET /alerts` & `/:id/acknowledge` (`AlertsPanel`). |
| 16 | **16. Inventory Reports (12+ Live DB Reports)** | **COMPLETE** | `GET /api/inventory/reports/:type` covering Stock Summary, Valuation, Low Stock, Movements, Location-wise, Consumption, Wastage, Purchases, Supplier Performance, Fast-Moving, Slow-Moving, and Dead Stock — all from live MariaDB tables + CSV export (`ReportsPanel`). |
| 17 | **17. Inventory Settings & Unit Conversions** | **COMPLETE** | `GET/PUT /api/inventory/settings`, `POST /convert-unit`, 12 default units (Piece, Metre, Centimetre, Kilogram, Gram, Litre, Roll, Bundle, Box, Packet, Set, Dozen) + live unit conversion calculator (`SettingsPanel`). |
| 18 | **Shop Billing Integration** | **COMPLETE** | `GET /api/shop/materials` merges centralized `InventoryItem` records (with barcode, SKU, rate, available stock); `PUT /api/shop/orders/:id/billing` deducts stock idempotently (`SHOP-BILL-<orderId>-<itemId>`) on finalized bills; `PATCH /api/shop/orders/:id` restores stock idempotently (`SHOP-CANCEL-<orderId>-<itemId>`) on `CANCELLED`. |
| 19 | **RBAC & Security** | **COMPLETE** | Backend middleware enforces `requireInventoryView`, `requireInventoryManage` (`SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `INVENTORY`), and `requireProductionConsume` (`CUTTING`, `STITCHING`, `QC`, `FRONT_DESK`). Verified `403` for unauthorized mutations. |

---

## 2. Verification Results

- **Automated Test Suite (`npx vitest run tests/inventorySystem.test.ts tests/shopOrderWorkflow.test.ts --testTimeout=30000`):**
  - `tests/shopOrderWorkflow.test.ts`: **5/5 PASSED**
  - `tests/inventorySystem.test.ts`: **9/9 PASSED** (Unit + Architecture + Live MariaDB API, RBAC `403`, unique SKU `409`, barcode lookup, idempotent movement deduplication, reservations + release, multi-location transfer `PENDING → IN_TRANSIT → RECEIVED`, read-only BOM estimate, actual consumption + return + wastage, supplier + PO partial receipt, dashboard KPIs & live valuation report; 100% isolated test data cleaned up in `afterAll`).
- **Production Build (`npm run build`):**
  - `prisma generate`: **PASS**
  - `tsc`: **PASS (0 errors)**
  - `vite build`: **PASS (`InventoryView` chunk `166.22 kB`, gzip `21.52 kB`)**
  - Express server boot check (`server/index.ts`): **PASS (exit code 0)**

---

## 3. Files Created / Modified

### Backend & Database
- `prisma/schema.prisma` (extended `InventoryItem`, `StockMovement` + added 12 normalized inventory models)
- `server/services/inventoryService.ts` (centralized transactional stock engine, alerts, unit conversions, Shop Billing & E-Commerce sync)
- `server/routes/inventoryRoutes.ts` (complete `/api/inventory/*` REST API + granular RBAC)
- `server/index.ts` (mounted `/api/inventory`)
- `server/routes/shopOrderRoutes.ts` (merged Shop Inventory into `/api/shop/materials`, idempotent finalized-bill deduction & cancellation restore)

### Frontend
- `src/components/SidebarNav.tsx` (placed **Shop Inventory** inside **SHOP ORDERS** section, single entry)
- `src/utils/rbac.ts` (updated module view access for shop/production/accounts roles)
- `src/App.tsx` (passed `staffRole` to `InventoryView`)
- `src/modules/inventory/inventoryApi.ts` (authenticated fetch helper)
- `src/modules/inventory/InventoryView.tsx` (17-section Shop Inventory workspace)
- `src/modules/inventory/InventoryItemModal.tsx` (Inventory Master CRUD + Backblaze B2 `MediaPickerModal` gallery)
- `src/modules/inventory/InventoryOperationsPanels.tsx` (Categories, Movements, Reservations, BOM, Consumption, Suppliers, Purchase Orders, Transfers, Alerts, Reports, Settings)
- `src/modules/inventory/OrderMaterialPanel.tsx` (Cutting/Stitching BOM + actual issue/return/wastage panel)
- `src/modules/cutting/CuttingOrderDetailPage.tsx` (embedded `OrderMaterialPanel` in `no-print` section)

### Tests & Documentation
- `tests/inventorySystem.test.ts` (14 total tests passing across `inventorySystem.test.ts` + `shopOrderWorkflow.test.ts`)
- `GCG_INVENTORY_IMPLEMENTATION_TRACKER.md`
