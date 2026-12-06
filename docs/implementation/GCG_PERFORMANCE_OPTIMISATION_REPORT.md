# Giriraj City Garments — Performance Optimisation Report

**Updated:** 2026-12-06  
**Build Tool:** Vite v6.4.6 (`npm run build` -> `prisma generate && tsc && vite build`)

---

## 1. Public Storefront Route Code Splitting (`React.lazy` + `<Suspense>`)
- **Change:** Updated [PublicWebsite.tsx](file:///e:/Garments/src/public-site/PublicWebsite.tsx) so only the initial landing route (`HomePage`, `SiteHeader`, `CartDrawer`) loads eagerly, while 17 non-initial public routes load lazily via `React.lazy()` wrapped in `<Suspense>` with a Minimalist Luxury fallback shell.
- **Measured Vite Production Bundle Reduction:**
  - `PublicWebsite` chunk **before Sprint 3:** `526.43 kB` (`gzip: 83.80 kB`)
  - `PublicWebsite` chunk **after Sprint 3:** **`174.43 kB`** (`gzip: 31.91 kB`)
  - **Net Reduction:** **`-352.00 kB` (`-66.9%` raw, `-61.9%` gzipped)** — well within the `< 300 kB` target.
- **Lazy Public Route Chunks Emitted (`dist/assets/`):**
  - `CustomerAccountPage`: `60.89 kB`
  - `ProductDetailPage`: `56.24 kB`
  - `TailoringPage`: `46.81 kB`
  - `DesignStudioPage`: `45.97 kB`
  - `CheckoutPage`: `36.79 kB`
  - `InfoPages`: `29.76 kB`
  - `TailoringLandingPage`: `12.35 kB`
  - `TailoringAppointmentPage`: `11.20 kB`
  - `CollectionDetailPage`: `8.23 kB`
  - `PolicyPage`: `7.98 kB`
  - `CollectionsDirectoryPage`: `7.88 kB`
  - `OrderTrackingPage`: `7.68 kB`
  - `WishlistPage`: `5.32 kB`
  - (`index` core bundle: `546.02 kB` / `gzip: 103.06 kB`; `vendor-react`: `286.03 kB` / `gzip: 87.56 kB`; `vendor-icons`: `87.88 kB` / `gzip: 22.32 kB`.)

---

## 2. `OrderContext` Re-Render Memoization
- **Change:** Memoized the `OrderContext.Provider` `value` object using `React.useMemo()` inside [OrderContext.tsx](file:///e:/Garments/src/context/OrderContext.tsx), eliminating unnecessary cascading re-renders across all **32** verified `useOrder()` consumer call sites when unrelated UI state changes occur:
  - Core shell & modals: `App.tsx`, `Header.tsx`, `SidebarNav.tsx`, `BottomNav.tsx`, `CustomerSearchModal.tsx`, `DemoModeModal.tsx`, `DepartmentTransitionBar.tsx`, `EcommerceAdminSettingsPanel.tsx`, `OrderDetailModal.tsx`, `OrderListModal.tsx`, `OrderSummaryBillingPanel.tsx`, `StepIndicator.tsx`
  - ERP modules: `AccountsView.tsx`, `BranchManagementView.tsx`, `CustomerManagementView.tsx`, `CuttingDashboard.tsx`, `CuttingOrderDetailModal.tsx`, `CuttingOrderDetailPage.tsx`, `DispatchDashboard.tsx`, `OrdersManagementView.tsx`, `ManagementOverviewDashboard.tsx`, `QCDashboard.tsx`, `ReportsView.tsx`, `SettingsView.tsx`, `StitchingDashboard.tsx`
  - Intake & public pages: `Page1Customer.tsx`, `Page2Measurements.tsx`, `Page3BillingPayment.tsx`, `Page3Conversion.tsx`, `Page4Printing.tsx`, `CustomerAccountPage.tsx`, `TailoringPage.tsx`

---

## 3. Server-Side Activity Log Pagination & Backend Modularization
- **Server-Side Audit Log Pagination (`GET /api/erp/activity-logs`):** Replaced client-side unbounded filtering with paginated database queries (`page`, `pageSize` clamped `10..100`, `startDate`, `endDate`, `actor`, `module`, `search`) and RBAC CSV streaming export (`GET /api/erp/activity-logs/export`).
- **Router Modularization (`server/routes/customer/`):** Split the 976-line monolithic `customerAuthCheckoutRoutes.ts` into 6 focused modules (`shared.ts`, `customerAuthRoutes.ts`, `customerAccountRoutes.ts`, `cartRoutes.ts`, `checkoutRoutes.ts`, `paymentRoutes.ts`) mounted by [customerAuthCheckoutRoutes.ts](file:///e:/Garments/server/routes/customerAuthCheckoutRoutes.ts).
- **Analytics Isolation:** Dedicated Sprint 3 BI router [erpAnalyticsRoutes.ts](file:///e:/Garments/server/routes/erpAnalyticsRoutes.ts) executes period aggregation, workbook generation, and reconciliation server-side without bloating transactional ERP CRUD endpoints.
