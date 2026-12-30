# GIRIRAJ CITY GARMENTS — PAGE-BY-PAGE AUDIT

**Date:** December 30, 2026  
**Criteria Audited per Page:** (1) Exists, (2) Renders cleanly, (3) Uses actual DB data, (4) Interactions work, (5) API calls valid, (6) Data saved correctly, (7) Permissions enforced, (8) Responsive, (9) Loading/Error states, (10) Connected to business workflow.

---

## A. Public Website & E-Commerce Pages

| # | Page / Route | Component File | 1.Exists | 2.Renders | 3.Real DB | 4.Actions | 5.APIs | 6.Persists | 7.Perms | 8.Responsive | 9.States | 10.Workflow | Overall Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| P01 | Homepage (`/`) | `src/public-site/HomePage.tsx` | Yes | Yes | Yes | Yes | Yes | N/A | Public | Yes | Yes | Yes | **COMPLETE** |
| P02 | Shop & Search (`/shop`, `/search`) | `src/public-site/ShopPage.tsx` | Yes | Yes | Yes | Yes | Yes | N/A | Public | Yes | Yes | Yes | **COMPLETE** |
| P03 | Collections Directory (`/collections`) | `src/public-site/CollectionsDirectoryPage.tsx` | Yes | Yes | Yes | Yes | Yes | N/A | Public | Yes | Yes | Yes | **COMPLETE** |
| P04 | Collection Detail / Category (`/collections/:slug`) | `CollectionDetailPage.tsx` / `ShopPage.tsx` | Yes | Yes | Yes | Yes | Yes | N/A | Public | Yes | Yes | Yes | **COMPLETE** *(Fixed Dec 30)* |
| P05 | Product Detail (`/products/:id`) | `src/public-site/ProductDetailPage.tsx` | Yes | Yes | Yes | Yes | Yes | Reviews Yes | Public/Auth | Yes | Yes | Yes | **COMPLETE** |
| P06 | Cart (`/cart`, Drawer) | `InfoPages.tsx` / `CartDrawer.tsx` | Yes | Yes | Partial | Yes | Merge | Local+Merge | Public/Auth | Yes | Yes | Yes | **PARTIALLY IMPLEMENTED** |
| P07 | Checkout (`/checkout/*`) | `src/public-site/CheckoutPage.tsx` | Yes | Yes | Yes | Yes | Yes | Draft/COD | Public/Auth | Yes | Yes | Payments Held | **COMPLETE (Payments Held)** |
| P08 | Wishlist (`/wishlist`) | `src/public-site/WishlistPage.tsx` | Yes | Yes | Catalog | Yes | Local | Local only | Public | Yes | Yes | Partial | **PARTIALLY IMPLEMENTED** |
| P09 | Order Tracking (`/track-order`) | `src/public-site/OrderTrackingPage.tsx` | Yes | Yes | Yes | Yes | Yes | Read-only | Public | Yes | Yes | Yes | **COMPLETE** |
| P10 | Custom Tailoring Online (`/custom-tailoring`) | `src/pages/Page1Customer.tsx` | Yes | Yes | Yes | Yes | Yes | Yes | Public/Auth | Yes | Yes | Partial | **PARTIALLY IMPLEMENTED** |
| P11 | Tailoring Appointment (`/custom-tailoring/appointment`) | `src/public-site/TailoringAppointmentPage.tsx` | Yes | Yes | Yes | Yes | Yes | Yes | Public | Yes | Yes | Yes | **COMPLETE** |
| P12 | Design Studio (`/design-studio/*`) | `src/public-site/DesignStudioPage.tsx` | Yes | Yes | Yes | Yes | Yes | Yes | Public/Auth | Yes | Yes | Partial | **PARTIALLY IMPLEMENTED** |
| P13 | Customer Account (`/account/*`, `/login`, `/register`) | `src/public-site/CustomerAccountPage.tsx` | Yes | Yes | Yes | Yes | Yes | Yes | Customer | Yes | Yes | Partial | **PARTIALLY IMPLEMENTED** |
| P14 | About Us (`/about`) | `src/public-site/InfoPages.tsx` | Yes | Yes | Static | Yes | N/A | N/A | Public | Yes | Yes | Yes | **COMPLETE** |
| P15 | Contact Us (`/contact`) | `src/public-site/InfoPages.tsx` | Yes | Yes | Yes | Yes | Yes | Yes | Public | Yes | Yes | Yes | **COMPLETE** |
| P16 | Bulk Enquiry (`/bulk-enquiry`) | `src/public-site/InfoPages.tsx` | Yes | Yes | Yes | Yes | Yes | Yes | Public | Yes | Yes | Yes | **COMPLETE** |
| P17 | FAQ (`/faq`) | `src/public-site/InfoPages.tsx` | Yes | Yes | Static | Yes | N/A | N/A | Public | Yes | Yes | Yes | **COMPLETE** |
| P18 | Policy Pages (`/policies/*`, `/privacy`, `/terms`) | `src/public-site/PolicyPage.tsx` | Yes | Yes | Static | Yes | N/A | N/A | Public | Yes | Yes | Yes | **COMPLETE** *(Fixed Dec 30)* |
| P19 | 404 Not Found (`/*`) | `src/public-site/InfoPages.tsx` | Yes | Yes | N/A | Yes | N/A | N/A | Public | Yes | Yes | Yes | **COMPLETE** |
| P20 | AI Style Assistant Widget | `src/public-site/PublicAssistantWidget.tsx` | Yes | Yes | Yes | Yes | Yes | Read-only | Public | Yes | Yes | Yes | **COMPLETE** |

---

## B. E-Commerce Administration Control Panel Pages (`/commerce/*`)

| # | Page / Panel | Component File | 1–3 | 4–6 | 7.Perms | 8–10 | Overall Status |
|---|---|---|---|---|---|---|---|
| C01 | Commerce Login (`/commerce/login`) | `CommerceLoginView.tsx` | Yes | Yes | Hardened Dec 30 | Yes | **COMPLETE** *(Public signup removed)* |
| C02 | Commerce Workspace Overview | `CommerceWorkspaceView.tsx` | Yes | Yes | Commerce Auth | Yes | **COMPLETE** |
| C03 | Product Catalogue Manager | `EcommerceManagementView.tsx` | Yes | Yes | Commerce/ERP | Yes | **COMPLETE** |
| C04 | Bulk Pricing Spreadsheet | `BulkPricingSpreadsheetEditor.tsx` | Yes | Yes | Commerce/ERP | Yes | **COMPLETE** |
| C05 | Commerce Inventory & Inbound | `CommerceWorkspaceView.tsx` | Yes | Yes | Commerce Auth | Yes | **COMPLETE** *(Fixed Dec 30)* |
| C06 | Online Orders, Fulfillment & Returns | `CommerceWorkspaceView.tsx` | Yes | Yes | Commerce Auth | Yes | **COMPLETE** *(Fixed Dec 30)* |
| C07 | Collections & Editorial Manager | `CollectionsManagerPanel.tsx`, `EditorialManagerPanel.tsx` | Yes | Yes | CMS Admin | Yes | **COMPLETE** |
| C08 | Website CMS Studio & Storefront Control | `WebsiteManagementView.tsx`, `StorefrontControlPanel.tsx` | Yes | Yes | CMS Admin | Partial | **PARTIALLY IMPLEMENTED** *(Media upload fixed Dec 30; some CMS blocks not wired to HomePage)* |
| C09 | SEO Intelligence Panel | `SeoIntelligencePanel.tsx` | Yes | Yes | Commerce/ERP | Yes | **COMPLETE** *(Fixed Dec 30)* |
| C10 | Tailoring & Fabric Catalogue Admin | `TailoringCatalogueAdmin.tsx`, `FabricCatalogueAdminPanel.tsx` | Yes | Yes | Commerce/ERP | Partial | **PARTIALLY IMPLEMENTED** *(Upload fixed Dec 30; edit/archive pending on garments/designs/works)* |
| C11 | Finance, Settlements & Reports | `CommerceWorkspaceView.tsx` | Yes | Yes | Commerce Auth | Yes | **COMPLETE** |
| C12 | Media Picker Modal | `MediaPickerModal.tsx` | Yes | Yes | CMS Admin | Yes | **COMPLETE** *(Replace crash fixed Dec 30)* |

---

## C. Shop Counter ERP, Walk-In Kiosk & Internal ERP Pages (`/erp/*`, `/staff/*`)

| # | Page / Module | Component File | URL Path | 1–6 | 7.Perms | 8–10 | Overall Status |
|---|---|---|---|---|---|---|---|
| E01 | Staff Login | `src/modules/auth/StaffLoginPage.tsx` | `/staff/login` | Yes | Public->Staff | Yes | **COMPLETE** |
| E02 | Shop Order Intake (4-Block + Stylus) | `src/pages/OrderIntakeQuickPage.tsx` | `/erp/order-intake` | Yes | Staff | Yes | **COMPLETE** |
| E03 | Shop Dashboard | `src/modules/orders/ShopDashboardView.tsx` | `/erp/shop-dashboard` | Yes | Staff | Yes | **COMPLETE** *(Fixed Dec 30)* |
| E04 | Shop Order Management (11-Stage) | `src/modules/orders/ShopOrdersView.tsx` | `/erp/shop-orders` | Yes | Staff | Yes | **COMPLETE** |
| E05 | Shop Cutting Admin & Detail | `CuttingDashboard.tsx` (`SHOP`) + `CuttingOrderDetailPage.tsx` | `/erp/shop-cutting` | Yes | Staff | Yes | **COMPLETE** *(Status save + filters + print fixed Dec 29–30)* |
| E06 | Shop Customers Directory | `src/modules/orders/ShopCustomersView.tsx` | `/erp/shop-customers` | Yes | Staff | Yes | **COMPLETE** |
| E07 | Shop Delivery & Final Billing | `src/modules/orders/ShopDeliveryView.tsx` | `/erp/shop-delivery` | Yes | Staff | Yes | **COMPLETE** |
| E08 | Shop Business Audit | `src/modules/orders/ShopAuditView.tsx` | `/erp/shop-audit` | Yes | Staff | Yes | **COMPLETE** |
| E09 | Walk-In Kiosk (Step 1) | `src/pages/Page1Customer.tsx` | `/erp/front-desk` | Yes | Staff/Locked Kiosk | Yes | **COMPLETE** *(Lock + idle reset fixed Dec 30)* |
| E10 | Measurement Stage (Step 2) | `src/pages/Page2Measurements.tsx` | `/erp/front-desk` | Yes | Staff | Yes | **COMPLETE** |
| E11 | Billing & Payment Stage (Step 3) | `src/pages/Page3BillingPayment.tsx` | `/erp/front-desk` | Yes | Staff | Yes | **COMPLETE** |
| E12 | Management Overview Dashboard | `ManagementOverviewDashboard.tsx` | `/erp/dashboard` | Yes | Staff | Yes | **COMPLETE** |
| E13 | Existing Order Book + QC + 15-Stage Modal | `OrdersManagementView.tsx`, `ProductionTimelineModal.tsx`, `OrderBillingLifecyclePanel.tsx` | `/erp/orders` | Yes | Staff | Yes | **COMPLETE** |
| E14 | Online Cutting Admin | `CuttingDashboard.tsx` (`ONLINE`) | `/erp/cutting` | Yes | Staff | Yes | **COMPLETE** |
| E15 | Stitching & Piece-Rate Wage Ledger | `StitchingDashboard.tsx`, `PieceRateWageLedger.tsx` | `/erp/stitching` | Yes | Staff | Nav Gap | **COMPLETE (Add to Sidebar)** |
| E16 | Tailor Master Directory | `TailorMasterView.tsx` | `/erp/tailors` | Yes | Staff | Minor (`onDeleteTailor` stub) | **PARTIALLY IMPLEMENTED** |
| E17 | Quality Control Dashboard | `QCDashboard.tsx`, `QCInspectionModal.tsx` | `/erp/qc` (and in Order Book) | Yes | Staff | Yes | **COMPLETE** |
| E18 | Dispatch Dashboard | `DispatchDashboard.tsx`, `DispatchHandoverModal.tsx` | `/erp/dispatch` | Yes | Staff | Nav Gap | **COMPLETE (Add to Sidebar)** |
| E19 | Inventory Management | `InventoryView.tsx` | `/erp/inventory` | Yes | Staff | Nav Gap | **COMPLETE (Add to Sidebar)** |
| E20 | Accounts & Finance | `AccountsView.tsx` | `/erp/accounts` | Yes | Financial | Main ERP only | **PARTIALLY IMPLEMENTED** |
| E21 | Reports & 8-Sheet Excel Export | `ReportsView.tsx` | `/erp/reports` | Yes | Financial | Main ERP only | **COMPLETE** |
| E22 | Customer Management (Main ERP) | `CustomerManagementView.tsx` | `/erp/customers` | Yes | Staff | Yes | **COMPLETE** |
| E23 | Online Orders & Incoming Commerce Work | `OnlineOrdersManagementView.tsx`, `IncomingCommerceWorkView.tsx` | `/erp/online-orders`, `/erp/incoming-commerce` | Yes | Staff | Nav Gap | **COMPLETE (Add to Sidebar)** |
| E24 | Customer Communication / WhatsApp | `CustomerCommunicationView.tsx` | `/erp/customer-communication` | Yes | Staff | WAAPI Blocked | **PARTIALLY IMPLEMENTED** |
| E25 | Worker Management & RBAC | `WorkerManagementView.tsx` | `/erp/worker-management` | Yes | Super Admin | Yes | **COMPLETE** |
| E26 | Settings, COD/PINs & Backups | `SettingsView.tsx`, `EcommerceAdminSettingsPanel.tsx` | `/erp/settings` | Yes | Admin | Yes | **COMPLETE** |
| E27 | QR Workshop Job Scanner | `QrJobActionView.tsx` | `/staff/job/:orderId` | Yes | Staff | Yes | **COMPLETE** |
| E28 | Unmounted Legacy/Standalone Views | `ProductionRegisterView.tsx`, `ShopProductionView.tsx`, `Page3Conversion.tsx`, `Page4Printing.tsx`, `ActivityLogsView.tsx`, `BranchManagementView.tsx`, `WhatsAppInboxView.tsx` | Unmounted | — | — | — | **NOT INTEGRATED** |
