# GIRIRAJ CITY GARMENTS — FINAL ROUTE INVENTORY

**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation`  
**Verified Sources:** `src/App.tsx`, `src/public-site/PublicWebsite.tsx`, `src/utils/seoConfig.ts`, `src/utils/rbac.ts`  
**Date:** 7 December 2026

---

## 1. Public Website Routes (9)

| Route Path | Component | Access | Browser Verified |
|---|---|---|---|
| `/` (alias `/home` redirects `/`) | `HomePage` | Public | Yes (`6` viewports) |
| `/about` | `AboutPage` (`InfoPages.tsx`) | Public | Yes (`6` viewports) |
| `/contact` | `ContactPage` (`InfoPages.tsx`) | Public | Yes (`6` viewports) |
| `/bulk-enquiry` | `BulkEnquiryPage` (`InfoPages.tsx`) | Public | Yes (`6` viewports) |
| `/faq` | `FAQPage` (`InfoPages.tsx`) | Public | Yes (`6` viewports) |
| `/custom-tailoring` | `TailoringLandingPage` | Public | Yes (`6` viewports) |
| `/custom-tailoring/:step` (`/blouse`, `/kurthi`, `/long-dress`, `/salwar`, `/saree-falls`, `/start`) | `TailoringPage` | Public | Yes (`/blouse` × `6` viewports) |
| `/tailoring/appointment` | `TailoringAppointmentPage` | Public | Yes (`6` viewports) |
| `/design-studio` (+ `/design-studio/my-designs`, `/design-studio/designs/:id`) | `DesignStudioPage` | Public | Yes (`6` viewports) |
| `/policies/:slug` (`privacy-policy`, `terms-and-conditions`, `shipping-policy`, `return-and-refund-policy`, `cancellation-policy`, `custom-tailoring-policy`) | `PolicyPage` | Public | Yes (`privacy-policy`, `shipping-policy` × `6` viewports) |
| `*` (Fallback) | `NotFoundPage` (`InfoPages.tsx`) | Public | Yes (`6` viewports) |

---

## 2. Ecommerce Routes (7)

| Route Path | Component | Access | Browser Verified |
|---|---|---|---|
| `/shop` | `ShopPage` | Public | Yes (`6` viewports + category filter) |
| `/search` | `ShopPage` (search focus) | Public | Yes (`6` viewports + header overlay) |
| `/collections` | `CollectionsDirectoryPage` | Public | Yes (`6` viewports) |
| `/collections/:slug` (`saree`, `kurthi`, `gagra-top`, `skirt-top`, `jean-top`, `short-top`, `long-top`, `anarkali-frock`, or DB slug) | `ShopPage` / `CollectionDetailPage` | Public | Yes (`saree`, `kurthi`, `gagra-top`, `anarkali-frock` × `6` viewports) |
| `/products/:productId` | `ProductDetailPage` | Public | Yes (`EC-TEST-001` × `6` viewports + Add to Cart) |
| `/cart` | `CartPage` + `CartDrawer` | Public | Yes (`6` viewports + drawer) |
| `/wishlist` | `WishlistPage` | Public | Yes (`6` viewports) |
| `/checkout` (+ `/checkout/review`, `/checkout/confirmation`) | `CheckoutPage` | Public (PIN + cart) | Yes (`6` viewports + PIN `600001`) |
| `/track-order` (+ `/track-order/:orderId`) | `OrderTrackingPage` | Public | Yes (`6` viewports) |

---

## 3. Customer Portal Routes (2 Base + 7 Nested Sections)

| Route Path | Component | Access | Browser Verified |
|---|---|---|---|
| `/account` | `CustomerAccountPage` | Public login/register -> Authenticated Customer | Yes (`6` viewports + Login/Register tabs) |
| `/account/profile` | `CustomerAccountPage` (Profile tab) | Authenticated Customer | Route-parsed; auth-gated |
| `/account/orders` | `CustomerAccountPage` (Orders tab) | Authenticated Customer | Route-parsed; auth-gated |
| `/account/measurements` | `CustomerAccountPage` (Measurements tab) | Authenticated Customer | Route-parsed; auth-gated |
| `/account/tailoring-requests` | `CustomerAccountPage` (Tailoring Requests tab) | Authenticated Customer | Route-parsed; auth-gated |
| `/account/addresses` | `CustomerAccountPage` (Addresses tab) | Authenticated Customer | Route-parsed; auth-gated |
| `/account/payments` | `CustomerAccountPage` (Payments tab) | Authenticated Customer | Route-parsed; auth-gated |
| `/account/wishlist` | `CustomerAccountPage` (Wishlist tab) | Authenticated Customer | Route-parsed; auth-gated |

*Modal/Panel workflows inside `/account`:* `CustomerSecuritySessionsPanel` (active sessions & logout-all), `CustomerWhatsAppConsentPanel` (WhatsApp opt-in/out), Password reset/change.

---

## 4. ERP & Commerce Admin Routes (20 Modules in `ERP_MODULE_PATHS`)

| Route Path | Module Key | Component | Permitted Roles (`rbac.ts`) |
|---|---|---|---|
| `/erp/dashboard` | `OVERVIEW` | `ManagementOverviewDashboard` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER` |
| `/erp/front-desk` | `FRONT_DESK` | `Page1Customer` -> `Page2Measurements` -> `Page3BillingPayment` -> `Page3Conversion` -> `Page4Printing` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `FRONT_DESK` |
| `/erp/customers` | `CUSTOMERS` | `CustomerManagementView` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `FRONT_DESK` |
| `/erp/orders` | `ORDERS` | `OrdersManagementView` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `FRONT_DESK`, `ACCOUNTS` |
| `/erp/online-orders` | `ONLINE_ORDERS` | `OnlineOrdersManagementView` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `FRONT_DESK`, `DISPATCH` |
| `/erp/incoming-commerce` | `INCOMING_COMMERCE` | `IncomingCommerceWorkView` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `FRONT_DESK`, `CUTTING` |
| `/erp/products` | `ECOMMERCE` | `EcommerceManagementView` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER` |
| `/erp/website-management` | `WEBSITE_MANAGEMENT` | `WebsiteManagementView` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER` |
| `/erp/inventory` | `INVENTORY` | `InventoryView` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `INVENTORY`, `CUTTING` |
| `/erp/cutting` | `CUTTING_DEPT` | `CuttingDashboard` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `CUTTING` |
| `/erp/stitching` | `STITCHING_DEPT` | `StitchingDashboard` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `STITCHING` |
| `/erp/tailors` | `TAILORS` | `TailorMasterView` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `STITCHING` |
| `/erp/qc` | `QC_DEPT` | `QCDashboard` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `QC` |
| `/erp/dispatch` | `DISPATCH_DEPT` | `DispatchDashboard` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `DISPATCH` |
| `/erp/accounts` | `ACCOUNTS` | `AccountsView` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `ACCOUNTS` |
| `/erp/reports` | `REPORTS` | `ReportsView` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `ACCOUNTS` |
| `/erp/branches` | `BRANCHES` | `BranchManagementView` | `SUPER_ADMIN`, `OWNER` |
| `/erp/activity-logs` | `ACTIVITY_LOGS` | `ActivityLogsView` | `SUPER_ADMIN`, `OWNER` |
| `/erp/whatsapp-inbox` | `WHATSAPP_INBOX` | `WhatsAppInboxView` | `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `FRONT_DESK` |
| `/erp/settings` | `SETTINGS` | `SettingsView` | `SUPER_ADMIN`, `OWNER` |
| `/commerce` | — | `CommerceWorkspaceView` | Commerce Admin (`COMMERCE_SUPER_ADMIN`, `COMMERCE_MANAGER`, `COMMERCE_CATALOG`, `COMMERCE_ORDERS`) |

---

## 5. Authentication Routes (2)

| Route Path | Component | Purpose | Browser Verified |
|---|---|---|---|
| `/staff/login` (alias `/admin`, `?portal=admin`) | `StaffLoginPage` | Walk-in ERP staff login | Yes (`6` viewports) |
| `/commerce/login` | `CommerceLoginView` | Independent E-Commerce admin login | Yes (`6` viewports) |

---

## 6. Special Operational Routes (1)

| Route Path | Component | Purpose | Browser Verified |
|---|---|---|---|
| `/staff/job/:jobId` (also `/qr/job/:jobId` alias) | `QrJobActionView` | QR scan workshop job action view | Yes (`/staff/job/JOB-TEST-001` × `6` viewports) |

---

## 7. Print-Only Operational Layouts (5 Files — Non-Routed Print Views)

| Component / File | Trigger | Scope |
|---|---|---|
| `src/components/print/SinglePageCustomerReceipt.tsx` | `Page4Printing` / `OrderDetailModal` | Excluded from UI redesign by design |
| `src/components/print/StitchingJobCardPrint.tsx` | `Page4Printing` / `CuttingDashboard` / `StitchingDashboard` | Excluded from UI redesign by design |
| `src/components/print/GarmentWorksheets.tsx` | `Page4Printing` / `CuttingDashboard` | Excluded from UI redesign by design |
| `src/components/print/DedicatedDressPrint.ts` | `Page4Printing` | Excluded from UI redesign by design |
| `src/components/print/PrintAllThree.ts` | `Page4Printing` | Excluded from UI redesign by design |
