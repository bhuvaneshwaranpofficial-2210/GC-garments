# GIRIRAJ CITY GARMENTS ERP — Global UI/UX Alignment, Layout Standardisation & Design Upgrade Report

**Date:** 6 December 2026  
**Scope:** Full Walk-in ERP UI/UX Architecture, Design System, Shell, Reference Implementation (`Cutting / Admin Panel`), Module Rollout & Multi-Viewport QA  
**Status:** Completed & Verified (`tsc`, `vite build`, `vitest`, and live browser QA across Desktop, Laptop, Tablet & Mobile)

---

## 1. Executive Summary

This upgrade establishes a single, cohesive **Slate/Charcoal + Royal Blue** ERP design system across the entire internal Giriraj City Garments ERP without altering business logic, order workflows, database schemas, authentication/RBAC boundaries, Kurthi `+2` conversion math, invoice/worksheet printouts, the public Modern Luxury storefront (`--gcg-*`), or the separate dark E-Commerce workspace (`.commerce-dark`).

---

## 2. Page-by-Page ERP UI Audit (Pre-Upgrade Findings)

| Area / Route | File(s) | Pre-Upgrade Issues Identified | Resolution Applied |
|---|---|---|---|
| **Global CSS & Tokens** | `src/styles/tokens.css`, `src/styles/erp-theme.css`, `src/styles/index.css` | Duplicate `:root` block in `erp-theme.css`; `.erp-light` forced secondary Slate text (`#64748B`, `text-slate-500`) to `#334155 !important`; mixed border colors (`#DED5CA`, `#CDD2D8`, `#E4DEE8`, `#E2E8F0`). | Centralized tokens in `tokens.css`; scoped `erp-theme.css` to `.management-shell` with `.erp-page-container` & `#2563EB` focus rings; cleaned `.erp-light` so `#0F172A` / `#64748B` hierarchy remains crisp. |
| **Shared Design System** | `src/design-system/*`, `src/components/erp-ui/ErpDesignSystem.tsx` | Legacy warm taupe/purple tokens (`#E4DEE8`, `#DED5CA`, `#F6F5F7`, `#29252D`, `#686070`) in `Button.tsx`, `FormControls.tsx`, `DataTable.tsx`, `Overlays.tsx`, `Feedback.tsx`; stale `#E9EBEE` in `theme.ts`; no unified page-shell layout primitives. | Created `src/design-system/layout/ErpLayout.tsx` (`ERPPageLayout`, `ERPPageHeader`, `ERPPageToolbar`, `ERPSection`, `ERPCard`, `ERPButton`, `ERPFilterBar`, `ERPEmptyState`); unified all `src/design-system/*` & `ErpDesignSystem.tsx` components on `#0F172A`, `#64748B`, `#E2E8F0`, `#F8FAFC`, `#2563EB`, and smooth rectangular corners (`6–12px`). |
| **ERP Shell (Sidebar, Header, MainLayout)** | `src/components/SidebarNav.tsx`, `src/components/WorkspaceSwitcher.tsx`, `src/components/Header.tsx`, `src/App.tsx` | Sidebar was light white instead of `#0F172A`; `TAILORS` had ad-hoc wrapper padding in `App.tsx`; repeating `management-shell` class on `<aside>` caused `#F8FAFC` background bleed onto middle `<nav>`; header breadcrumb could truncate early. | Upgraded Sidebar & WorkspaceSwitcher to cohesive `#0F172A` / `#1E293B` dark Slate with `#2563EB` active accent and New Order CTA; removed `management-shell` class from `<aside>` and added `bg-[#0F172A]` on `<nav>`; refined Header breadcrumb `shrink-0`; unified `<main>` wrappers in `App.tsx`. |
| **Cutting / Admin Detail Panel (Reference)** | `src/modules/cutting/CuttingOrderDetailPage.tsx`, `src/components/OrderReferenceImageSection.tsx` | All action buttons (`Start Cutting`, `Mark Completed`, `WhatsApp Update`, `Hold`, `Delete`, `Print Worksheets`) lived in one ungrouped header row; `Blouse / Kurthi` switcher spanned full width independently; Printout 1–3 cards had mismatched button rows/heights; container capped at `max-w-7xl`. | Redesigned command bar (`#0F172A`) with structured Name + Phone + Order ID + Status identity and grouped Primary/Secondary `h-10` action rows; aligned `Blouse / Kurthi` segmented toggle beside `Print Worksheets` in one toolbar; unified 3 equal-height Printout cards (`h-9` Preview/Print A4 + uniform `h-8` secondary row); standardized `Customer Design Reference` and upgraded container to `max-w-[1600px]`. |
| **Cutting Work Queue** | `src/modules/cutting/CuttingDashboard.tsx` | Used dark banner inconsistent with white card headers, `max-w-7xl` container, horizontal-scroll filter bar clipping `On Hold`, and `min-w-[960px]` queue table clipping right action button at `1280×800`. | Standardized to `max-w-[1600px]` white header card, `#2563EB` primary buttons, wrapped filter chips (`flex-wrap`), and compact 7-column `w-full` table fitting `948.8px` inside `1280×800` with zero clipping. |
| **Dashboard (`OVERVIEW`)** | `src/modules/overview/ManagementOverviewDashboard.tsx` | 8-column KPI row (`lg:grid-cols-8`) squeezed Order Metrics cards to `~128px` width at `1440×900`, causing `"No prior baseline"` pill overflow inside `COMPLETED`. | Switched `Order Metrics` grid to balanced `grid-cols-2 sm:grid-cols-4` (`~267px` cards), added `min-w-0 overflow-hidden` + `flex-wrap` in `KpiDeltaCard` and `ErpKpiCard`, and standardized primary actions to `#2563EB`. |
| **Orders & Intake** | `OrdersManagementView.tsx`, `OnlineOrdersManagementView.tsx`, `IncomingCommerceWorkView.tsx`, `OrderDetailPage.tsx`, `OrderDetailModal.tsx` | Mixed `max-w-7xl` / `max-w-6xl` / legacy `#E4DEE8` borders and inconsistent button styles. | Standardized containers to `max-w-[1600px]`, `#E2E8F0` borders, `#2563EB` primary CTA, `rounded-[10px]` cards, `rounded-[12px]` modal, while preserving newest-first ledger sorting. |
| **Customers** | `CustomerManagementView.tsx`, `CustomerDetailPage.tsx` | Missing `max-w-[1600px]` constraint; dark header with amber CTA vs blue/slate ERP system; `#E4DEE8`/`#DED5CA` in detail tabs. | Standardized to `max-w-[1600px]` layout, white header card with `#2563EB` CTA, uniform `h-10` search/filter row, and `#E2E8F0` / `#0F172A` / `#64748B` cards & tabs. |
| **Front Desk Pipeline** | `StepIndicator.tsx`, `BottomNav.tsx`, `Page3BillingPayment.tsx` | `StepIndicator` capped at `max-w-7xl`; `BottomNav` had typo `bg-[#F8FAFC]0` on local/saving status dots; `Page3BillingPayment` duplicated `max-w-7xl`. | Standardized `StepIndicator` (`#2563EB` active step), fixed `BottomNav` status dots + `#2563EB` Next CTA, and aligned `Page3BillingPayment` to parent `max-w-[1600px]` Front Desk container. |
| **Workshop (Stitching, Tailors, QC, Dispatch)** | `StitchingDashboard.tsx`, `TailorMasterView.tsx`, `QCDashboard.tsx`, `DispatchDashboard.tsx` | `max-w-7xl` widths, missing outer container padding in `TailorMasterView`, inconsistent purple/teal/dark accents. | Unified to `max-w-[1600px]` containers, white card headers, `#2563EB` active tabs & primary CTAs, uniform `h-10` inputs/buttons, and `rounded-[10px]` KPI cards. |
| **Inventory, Branches, E-Commerce, Website CMS, Accounts, Reports, Logs & Settings** | `InventoryView.tsx`, `BranchManagementView.tsx`, `EcommerceManagementView.tsx`, `WebsiteManagementView.tsx`, `AccountsView.tsx`, `ReportsView.tsx`, `ActivityLogsView.tsx`, `SettingsView.tsx` | Mixed widths (unbounded, `max-w-7xl`, `max-w-[1440px]`), legacy burgundy (`WebsiteManagementView`) and `#CDD2D8` (`BranchManagementView`) styles, oversized `min-h-[50px]` inputs in `SettingsView`. | Unified every view to `max-w-[1600px] px-4 sm:px-6 lg:px-8 py-5 sm:py-6`, clean white header cards, consistent `#E2E8F0` borders, `#0F172A`/`#64748B` typography, and `h-10 rounded-[8px]` controls. |

---

## 3. Shared Design System Summary

- **Color Palette (`src/styles/tokens.css`, `src/design-system/tokens/theme.ts`)**:
  - Background: `#F8FAFC`
  - Main Sidebar / Primary Dark / Primary Text: `#0F172A`
  - Secondary Dark / Hover Surface: `#1E293B`
  - Muted Secondary Text: `#64748B`
  - Borders: `#E2E8F0`
  - Card Surface: `#FFFFFF`
  - Primary Action Blue: `#2563EB` (Hover: `#1D4ED8`)
  - Semantic Status Colors: Success `#16A34A`, Warning `#D97706`, Danger `#DC2626`, Info `#2563EB`
- **Corner Radius Tokens**:
  - Badges: `6px` (`rounded-[6px]`)
  - Buttons & Inputs: `8px` (`rounded-[8px]`)
  - Cards: `10px` (`rounded-[10px]`)
  - Modals & Larger Panels: `12px` (`rounded-[12px]`)
- **Typography**: `EB Garamond` headings and unified font tokens preserved via `tokens.css` + `index.css` without overriding `.luxury-root` public storefront styles or `.commerce-dark`.
- **New Layout Primitives (`src/design-system/layout/ErpLayout.tsx`)**:
  - `ERPPageLayout`, `ERPPageHeader`, `ERPPageToolbar`, `ERPSection`, `ERPCard`, `ERPButton`, `ERPFilterBar`, `ERPEmptyState`.

---

## 4. Verification Results (All Executed After Final Code Edits)

### A. Static & Build Checks
- **`npx tsc --noEmit`**: Passed (exit code `0`, 0 errors).
- **`npm run build`**: Passed in `8.70s` (`prisma generate && tsc && vite build`), cleanly bundling all lazy chunks and `dist/index.html`.
- **`npx vitest run --no-file-parallelism`**: Passed (**37 / 37 test files, 212 / 212 tests**, duration `150.80s`).

### B. Live Multi-Viewport Browser QA (`http://localhost:3000`)
- **Authenticated Shell & Navigation (`/erp/*`)**:
  - Signed in via `/staff/login` as `admin`.
  - Sidebar `<aside>` and middle scrollable `<nav>` render uniformly `#0F172A` (`rgb(15, 23, 42)`) with legible light inactive items, `#2563EB` blue active accent bar, `#2563EB` New Order button, and **Design Studio absent** from ERP navigation.
  - Top header breadcrumb (`GIRIRAJ ERP > PRODUCTION OVERVIEW`) renders untruncated at `1440×900`.
- **ERP Routes Checked at `1440×900`** (all `0px` horizontal overflow):
  - `/erp/dashboard`: 4-column balanced `Order Metrics` KPI grid; all 8 KPI cards (`TOTAL ORDERS`, `NEW ORDERS`, `ACTIVE ORDERS`, `COMPLETED`, `DELIVERED`, `PENDING`, `CANCELLED`, `OVERDUE`) fit cleanly with `0` badge clipping (`COMPLETED` card `267.1px` wide, `No prior baseline` badge clearance `25.6px`).
  - `/erp/orders`: Newest-first sorting confirmed (`#061226001` first, `#021226001` second) with aligned action controls.
  - `/erp/cutting` (Queue & `CuttingOrderDetailPage`): Top command bar (`Gowri M`, `9199769797`, `#021226001`), grouped Primary/Secondary actions, aligned `Blouse / Kurthi & Other Dresses` + `Print Worksheets` toolbar, 3 equal-height Printout cards (`Printout 1`, `Printout 2`, `Printout 3`), and `CUSTOMER DESIGN REFERENCE` all aligned cleanly.
  - `/erp/customers`, `/erp/front-desk`, `/erp/accounts`, `/erp/settings`: All rendered with `0px` page horizontal overflow.
- **Responsive Viewports Verified**:
  - `1440×900` (Desktop): `scrollWidth 1434.4 <= 1440` (`0px` overflow).
  - `1280×800` (Laptop): `/erp/cutting` queue table (`948.8px`) matches wrapper (`948.8px`) with `0px` left/right clipping on `ORDER & R.NO` and `Open Order >`, and wrapped Status filter pills; `scrollWidth 1274.4 <= 1280` (`0px` overflow).
  - `768×1024` (Tablet): Sidebar collapses cleanly to mobile drawer toggle; `scrollWidth 762.4 <= 768` (`0px` overflow).
  - `390×844` (Mobile): Sidebar collapses; `/erp/dashboard` and `CuttingOrderDetailPage` cards stack cleanly with `scrollWidth 384.8 <= 390` (`0px` overflow).
- **Public Storefront Spot-Check (`/`, `1440×900`)**:
  - Modern Luxury palette (`#171717`, `#F7F5EF`, gold accents) and enlarged header (`141.6px`) confirmed untouched (`0px` overflow).

---

## 5. Notes & Observations Outside UI Scope

1. **Zero JavaScript Console Errors** across tested ERP routes and public storefront.
2. **Pre-existing API observation on `/erp/settings`**: Live browser telemetry observed `GET /api/erp/security/events` returning HTTP `500` on `/erp/settings` (backed by `server/routes/sessionRoutes.ts`, untouched in this UI/UX pass).
3. **Tablet Drawer State on Live Viewport Shrink**: When resizing an active open desktop browser session from `>= 1024px` down to `768px`, the drawer toggle state works as designed (`lg:hidden`), and closes automatically on Escape, backdrop click, or nav selection.
