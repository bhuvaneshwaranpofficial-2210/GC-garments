# GIRIRAJ CITY GARMENTS — STAGE 01: COMPLETE ROUTE INVENTORY
**Mode:** Read-Only Discovery Audit  
**Sources Inspected:** `src/utils/seoConfig.ts`, `src/public-site/PublicWebsite.tsx`, `src/App.tsx`, `server/services/seoService.ts`, `server/index.ts`

---

## 1. Public Website Routes

| Route | Page / View | Access Type | Page Status | Current Behaviour |
| :--- | :--- | :--- | :--- | :--- |
| `/` | Homepage (`HomePage.tsx`) | Public | Implemented | `200 OK`, `index, follow`, canonical `https://girirajcitygarments.com/` |
| `/shop` | Shop (`ShopPage.tsx`) | Public | Implemented | `200 OK`, `index, follow`, catalog search & category filters |
| `/collections` | Collections Overview (`ShopPage.tsx`) | Public | Implemented | `200 OK`, `index, follow` |
| `/collections/:collectionSlug` | Category Collection (8 slugs) | Public | Implemented | `200 OK`, `index, follow`, preserves category on reload; invalid slug → `404` |
| `/products/:productSlug` | Product Details (`ProductDetailPage.tsx`) | Public | Implemented | `200 OK`, `index, follow`, live MongoDB `Product` JSON-LD injected server-side |
| `/custom-tailoring` | Guided Tailoring (`TailoringPage.tsx`) | Public | Implemented | `200 OK`, `index, follow` |
| `/design-studio` | Custom Design Studio (`DesignStudioPage.tsx`) | Public | Implemented | `200 OK`, `index, follow` |
| `/about` | Our Story (`InfoPages.tsx#AboutPage`) | Public | Implemented | `200 OK`, `index, follow` |
| `/contact` | Contact Us (`InfoPages.tsx#ContactPage`) | Public | Implemented | `200 OK`, `index, follow` (placeholder store address/hours — needs verified NAP) |
| `/bulk-enquiry` | Bulk Enquiry (`InfoPages.tsx#BulkEnquiryPage`) | Public | Implemented | `200 OK`, `index, follow` |
| `/faq` | FAQ (`InfoPages.tsx#FAQPage`) | Public | Implemented | `200 OK`, `index, follow`, `FAQPage` JSON-LD on client |
| `/cart` | Shopping Bag (`InfoPages.tsx#CartPage`) | Public (Session) | Implemented | `200 OK`, `noindex, nofollow` |
| `/checkout` | Checkout (`CheckoutPage.tsx`) | Public / Customer | Implemented | `200 OK`, `noindex, nofollow` |
| `/track-order` | Order Tracking (`OrderTrackingPage.tsx`) | Public (Order Ref) | Implemented | `200 OK`, `noindex, nofollow` |
| `/account`, `/account/orders`, `/account/orders/:orderId` | Customer Login, Registration, Profile & Order History (`CustomerAccountPage.tsx`) | Authenticated Customer | Implemented | `200 OK`, `noindex, nofollow`; `/account/orders/:orderId` does not yet deep-open specific order detail inside `CustomerAccountPage` |
| `/tailoring` | Legacy Tailoring Route | Legacy Redirect | Redirected | `301 Moved Permanently` → `/custom-tailoring` |
| `/track` | Legacy Track Route | Legacy Redirect | Redirected | `301 Moved Permanently` → `/track-order` |
| `/product/:id` | Legacy Product Route | Legacy Redirect | Redirected | `301 Moved Permanently` → `/products/:id` |
| `/?portal=admin` | Legacy ERP Entry Query Param | Legacy / Obsolete | Active Bug | Serves `200 OK` with `index, follow` server-side while opening ERP client-side |
| `/*` (Unknown) | 404 Not Found (`InfoPages.tsx#NotFoundPage`) | Public | Implemented | Real HTTP `404 Not Found` + `X-Robots-Tag: noindex, nofollow` |

### Missing / Dedicated Public Routes Not Yet Implemented
- Separate `/login` and `/register` routes (currently combined inside `/account`).
- Dedicated `/search` route (search currently lives inside `/shop` without URL query sync `?q=`).
- Dedicated policy pages (`/privacy-policy`, `/terms`, `/returns-policy` — footer links currently point to `/about`).

---

## 2. Internal ERP Routes (All `noindex, nofollow`)

| Route | Module (`activeModule`) | Access Type | Page Status | Current Behaviour |
| :--- | :--- | :--- | :--- | :--- |
| `/staff/login` (and legacy `/admin`) | `StaffLoginPage.tsx` | Staff Auth Entry | Implemented | Currently bypassed by `TEMPORARY_BYPASS_STAFF_LOGIN = true` (**P0**) |
| `/erp/dashboard` | `OVERVIEW` (`ManagementOverviewDashboard`) | Role-Restricted Staff | Implemented | Synced via History API |
| `/erp/front-desk` | `FRONT_DESK` (`Page1Customer`, `Page2Measurements`) | Role-Restricted Staff | Implemented | Synced via History API |
| `/erp/customers` | `CUSTOMERS` (`CustomerManagementView`) | Role-Restricted Staff | Implemented | Synced via History API |
| `/erp/orders` | `ORDERS` (`OrdersManagementView`) | Role-Restricted Staff | Implemented | Synced via History API |
| `/erp/online-orders` | `ONLINE_ORDERS` (`OnlineOrdersManagementView`) | Role-Restricted Staff | Implemented | Synced via History API |
| `/erp/products` | `ECOMMERCE` (`EcommerceManagementView`) | Role-Restricted Staff | Implemented | Synced via History API |
| `/erp/inventory` | `INVENTORY` (`InventoryView`) | Role-Restricted Staff | Implemented | Synced via History API |
| `/erp/cutting` | `CUTTING_DEPT` (`CuttingDashboard` / `CuttingOrderDetailPage`) | Role-Restricted Staff | Implemented | Synced via History API (order detail ID not yet in URL `/erp/cutting/:orderId`) |
| `/erp/stitching` | `STITCHING_DEPT` (`StitchingDashboard`) | Role-Restricted Staff | Implemented | Synced via History API |
| `/erp/tailors` | `TAILORS` (`TailorMasterView`) | Role-Restricted Staff | Implemented | Synced via History API |
| `/erp/qc` | `QC_DEPT` (`QCDashboard`) | Role-Restricted Staff | Implemented | Synced via History API |
| `/erp/dispatch` | `DISPATCH_DEPT` (`DispatchDashboard`) | Role-Restricted Staff | Implemented | Synced via History API |
| `/erp/accounts` | `ACCOUNTS` (`AccountsView`) | Role-Restricted Staff | Implemented | Synced via History API |
| `/erp/reports` | `REPORTS` (`ReportsView`) | Role-Restricted Staff | Implemented | Synced via History API |
| `/erp/branches` | `BRANCHES` (`BranchManagementView`) | Role-Restricted Staff | Implemented | Synced via History API |
| `/erp/activity-logs` | `ACTIVITY_LOGS` (`ActivityLogsView`) | Role-Restricted Staff | Implemented | Synced via History API |
| `/erp/settings` | `SETTINGS` (`SettingsView` + `ChecklistTemplateAdmin`) | Role-Restricted Staff | Implemented | Synced via History API |

*Note: `MyWorkTodayPanel`, `ChecklistTemplateAdmin`, and `OperationalAlert` are embedded panels inside existing dashboards rather than standalone URL routes.*
