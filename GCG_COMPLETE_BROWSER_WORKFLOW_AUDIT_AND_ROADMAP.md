# GIRIRAJ CITY GARMENTS
## Complete Browser Workflow Audit & Prioritised Improvement Roadmap (Single Combined Report)

> **Audit Mode:** Strictly Read-Only Browser Audit (zero source-code, CSS, database, order, customer, price, or configuration changes made during this audit)  
> **Primary Target Origin:** `https://girirajcitygarments.com/` (Live Production)  
> **Secondary Authenticated ERP Staging Origin:** `http://localhost:3000/` (Authorised Local Admin ERP Session — 18 ERP Routes Swept)  
> **Report Status:** Complete & Ready for Stakeholder Review (No changes will be implemented until explicit approval)  

---

## 1. Application Overview & Environment Scope

**Giriraj City Garments (GCG)** runs a multi-surface garment retail and bespoke tailoring platform built with React + Express + Prisma + MariaDB across three domains:

1. **Public Luxury Storefront (`https://girirajcitygarments.com/`):**
   - Product catalogue (`44` published styles showing `"Custom Quote"`), product detail views, cart & checkout, custom tailoring 6-step wizard (`/custom-tailoring`), live order tracking (`/track-order`), and customer authentication (`/account`).
2. **Walk-In ERP Operations Suite (`/erp/*`):**
   - 18 internal modules covering Executive BI Dashboard, Front Desk (3-step intake), Customers (`4,234` registered profiles), Orders Master Ledger, Online Orders, Incoming Commerce Work, Cutting / Admin Panel, Stitching & Master Tailors, Quality Control (QC), Dispatch & Counter Settlement, Inventory, E-Commerce Product Management (`45` products), Website Management & Central Media Studio, Accounts & GST Reconciliation, Audit Reports, Branch Management, Immutable Activity Logs (`290` events), and Workshop & System Settings.
3. **E-Commerce Operations Workspace (`/commerce/*`):**
   - Uses an isolated session (`gcg_commerce_session`). Redirects to `/commerce/login` (`HTTP 401`) on local staging when unauthenticated, and returns `HTTP 404` on live production (`https://girirajcitygarments.com/commerce/dashboard`).

> **Environment Transparency Note:** Every finding explicitly states whether it was observed on **Live Production (`https://girirajcitygarments.com/`)** or on **Authorised Local Staging (`http://localhost:3000/`)** so neither environment is conflated.

---

## 2. Pages Successfully Inspected (Read-Only Browser Mode)

### A. Live Production (`https://girirajcitygarments.com/`) — `1440×900` & `390×844`

| Route | HTTP | Observed State & Key Content |
|---|---|---|
| `/` (`#/OVERVIEW`) | `200` | Modern Luxury homepage, top utility & category navs, hero banner, 8 silhouette category cards, `Curated Edit`, newsletter, and footer (`Staff Login`). |
| `/collections` & `/shop` | `200` | `NEW ARRIVALS` (`44 Styles`, all `"Custom Quote"`), working category filter (`Kurthi` → `5 Styles`), keyword search (`"Mirror"` → `2` items), sort dropdown, and 5 empty attribute accordions (`Colour`, `Fabric`, `Occasion`, `Work`, `Size`). |
| `/products` (`SAR-0007`, `KUR-0005`) | `200` | PDP pricing (`Custom Quote`, `Inclusive of all taxes`), `Qty`, `Book Custom Fit`, `Add To Cart`, `Buy Now`, gallery, PIN checker (`400001`), and `Product Details` / `Shipping & Returns`. |
| `/cart` & `/checkout` | `200` | Empty bag screen; Checkout Customer & Delivery Address forms + Summary + disabled `Place Order` (no payment selector rendered). |
| `/tailoring` → `/custom-tailoring` | `200` | Redirects to `Book Custom Tailoring` 6-step intake wizard (`Garment` → `Customer` → `Measurements` → `Review` → `Address` → `Order`). |
| `/track-order` | `200` | Live Workshop Status tracking form (`Order ID or Bill Number`). |
| `/account` | `200` | Inline `Sign In` / `Register` card (Mobile Number + Password; `GET /api/auth/me` → `401`). |
| `/staff/login?returnTo=%2Ferp%2Fdashboard` | `200` | Enterprise ERP Staff Sign-In page (`Username`, `Password`, `Role-Based Access`). |

### B. Authorised Local Staging ERP (`http://localhost:3000/`) — 18 Routes at `1440×900`, `1280×800` & `390×844`

| Route | Heading (`<h1>`) | Key Observed State |
|---|---|---|
| `/erp/dashboard` | `Executive Business Intelligence` | Order Metrics (`Total Orders: 2`), Financial Metrics (`Total Order Value: ₹3,010`, `Collections: ₹2,300`, `Outstanding: ₹1,360`), Production Metrics, 10 BI charts, `My Work Today`, Quick Actions (`0px` overflow). |
| `/erp/front-desk` | Step 1–3 Intake | Mandatory `BLOUSE` / `KURTHI` workspace cards, customer search/selection, dress quantities, measurements, itemised billing & receipt preview. |
| `/erp/customers` | `Customer Details` | `4,234 Registered Profiles`, CLV & segment filters (`VIP`, `High-Value`, `Repeat`, `New`, `Inactive`, `Regular`), 3-col card grid, `View Profile` modal with A4 measurement chart & anatomical diagrams. |
| `/erp/orders` | `Orders Master Ledger` | `2` orders from MariaDB, `BLOUSE`/`KURTHI`/`UNCLASSIFIED` badges, unsynced local-order recovery alert (`251126000`), Saved Views, 15-stage interactive bar, Quick Drawer (`Payments`, `Stage History`). |
| `/erp/online-orders` | `Online Orders` | Status filter tabs (`ALL` to `CANCELLED`) & clean empty state. |
| `/erp/incoming-commerce` | `Incoming E-Commerce Work` | Clean queue waiting on `SEND TO ERP` actions from Commerce Admin. |
| `/erp/cutting` | `Cutting / Admin Panel` | Status filters (`Unnoted`..`On Hold`), active jobs banner (`L-061226001`), automatic `BLOUSE`/`KURTHI` workspace routing, `UNCLASSIFIED` historical gate, and `Reclassify Type` modal. |
| `/erp/stitching` | `Stitching & Tailor Allocation Master` | Work Queue (`2`), Master Tailors Directory (`4`), `Piece-Rate Wage Ledger` (`Sync Completed Jobs`, `Export Excel`, `Print Wage Sheet`). |
| `/erp/tailors` | *(Missing `<h1>`)* | Specialization/Branch/Dept filters, `Add Master Tailor`, Branch Workload table, 4 tailor cards. |
| `/erp/qc` | `Quality Control (QC), Fitting Audit & Alterations` | Tolerance `±0.25" (6mm)`, `#0F172A` white-text table, `Audit Piece` modal (tolerance & 4 workmanship checkpoints), WhatsApp & worksheet print triggers. |
| `/erp/dispatch` | `Dispatch, Trial Handover & Counter Settlement` | Total balance `₹1,360`, `#0F172A` white-text table, `Handover` settlement modal, WhatsApp ready notification. |
| `/erp/inventory` | `Material Inventory & Stock Control` | Stock KPIs (`0` items), `Add Material`, search & empty state. |
| `/erp/products` | `E-Commerce Product Management` | `45` products (`Published: 44`, `Needs Review: 45`), SKU/Pricing/4-view gallery/Variants editor, enquiries panel. |
| `/erp/website-management` | `Website Management & Central Media Studio` | `13` CMS sub-tabs, Website KPIs (`ONLINE`, `0` custom slides/categories using defaults), Quick Studio Actions. |
| `/erp/accounts` | `Accounts, GST & Payment Reconciliation` | `Payment Ledger`, `GST Summary` (`18%` / `0%`), `Reconciliation (0 Mismatch)`, `Branch & Monthly Summary`, `Record Payment`. |
| `/erp/reports` | `Operations & Financial Audit Reports` | `8-Sheet XLSX Ready` export, CSV/Print exports, period filters, Order Register. |
| `/erp/branches` | `Branch Management` | `2` branches (`BR-001 Main Studio`, `BR-002 Branch 2 Test`). |
| `/erp/activity-logs` | `System Activity & Immutable Audit Logs` | `290 matching events`, module filters, paginated `Inspect` log viewer, CSV export. |
| `/erp/settings` | `Workshop & System Settings` | Measurement units, priority surcharges, workload points, WhatsApp templates, DB ping/sync, checklist admin, COD/PIN rules (10), backups, persistent sessions (`GET /api/erp/security/events` returned `HTTP 500`). |

---

## 3. Pages Inaccessible or Partially Inspected

| URL / Surface | Origin | Outcome / Exact Reason |
|---|---|---|
| `/erp/*` (All internal ERP screens) | Live Production (`girirajcitygarments.com`) | **Blocked — Auth Required (`HTTP 401` on `GET /api/auth/me`):** Unauthenticated browser session redirected to `/staff/login?returnTo=%2Ferp%2Fdashboard`. Live production ERP credentials were not guessed or bypassed. |
| `/commerce/dashboard` | Live Production (`girirajcitygarments.com`) | **HTTP `404` (`This Page Could Not Be Found`):** Commerce workspace is not routed on the current live production build. |
| `/commerce/dashboard` | Local Staging (`localhost:3000`) | **Blocked — Auth Required (`HTTP 401` on `GET /api/commerce/auth/me`):** Redirected to `/commerce/login` (`gcg_commerce_session` is intentionally isolated from ERP sessions). |
| `/tailoring/appointment`, `/login`, `/register` | Live Production (`girirajcitygarments.com`) | **HTTP `404` (`404 · Page Not Found`):** Direct routes are not registered on live frontend router (tailoring lives at `/custom-tailoring`; customer auth lives at `/account`). |
| `/erp/inventory` (populating rows) | Local Staging (`localhost:3000`) | **Partially Inspected:** Stock database currently has `0` items, so low-stock alert row styling could not be observed without creating test stock. |

---

## 4. Existing Business Workflow Diagrams (Text Form)

### Workflow 1 — Walk-In Order Lifecycle (`/erp/*`)

```text
[Step 1: Front Desk Intake (/erp/front-desk)]
  |-- Select Customer (Search / Modal) OR jump out to /erp/customers (+ Register / Edit)
  |-- Select Mandatory Cutting Workspace Type: [BLOUSE] or [KURTHI]  (Local Staging)
  |-- Choose Dress Quantities + Bottom Wear + Due Date -> [Step 2: Measurements] -> [Step 3: Billing & Advance]
  v
[Confirm Order -> Saved in MariaDB -> Appears in Orders Master Ledger (/erp/orders)]
  |
  v
[Cutting / Admin Panel (/erp/cutting)]
  |-- Order opened -> Auto-routed strictly by cuttingOrderType:
  |     |-- BLOUSE  -> Blouse Conversion (FC-BH, SH/AH, S1-S5) + Red A6 Slip + Blouse 3-Fold A4
  |     |-- KURTHI  -> Kurthi Conversion (Tops +2, Sleeves +2) + Blue A6 Slip + With-Bottom A4
  |     +-- NULL    -> Historical Order Gate ("Order Workspace Classification Required")
  |-- Mark Noted -> Material Checklist -> Print Worksheets -> Start Cutting -> Complete Cutting
  v
[Stitching & Master Tailors (/erp/stitching & /erp/tailors)]
  |-- Allocate garment pieces to Tailor (piece rate + expected date) -> Track stitching progress & Piece-Rate Wages
  v
[Quality Control & Fitting Audit (/erp/qc)]
  |-- Open Audit Piece modal -> Verify tolerance (±4/6/10mm) & workmanship -> Pass QC OR Rework
  v
[Dispatch & Counter Settlement (/erp/dispatch)]
  |-- Check Balance Due -> Collect remaining payment (Accounts/Quick Drawer) -> Handover -> Mark DELIVERED
```

### Workflow 2 — Public Online Storefront (`https://girirajcitygarments.com/`)

```text
[Homepage (/)] -> Broken Hero 404 Media + Clipped Mobile CTA at 390x844
  |-- /collections & /shop (44 "Custom Quote" styles, 5 unconfigured filter accordions)
  |-- /products (SAR-0007 / KUR-0005: No size matrix, broken view 2 image 404, client-only PIN vs Made-to-Order mismatch)
  |-- /custom-tailoring (6-step guided measurement intake)
  v
[/cart -> /checkout] (Address & Summary only; no payment selector UI) -> [/track-order] & [/account]
```

---

## 5. Page-by-Page UI/UX & Typography Findings

1. **Global Header & Theme Consistency (Local Staging):**
   - **Verified Strengths:** Consistent sticky white header (`h-16`) with persistent `← Back`, `GIRIRAJ ERP > MODULE` breadcrumb, calibrated `EB Garamond` sizing (`text-xs` `14px`, `text-sm` `15.5px`, `text-base` `17px`, `13.5px` white headers on `#0F172A` dark tables), and `0px` horizontal overflow across all 18 ERP routes at `1440×900`.
   - **Header Search Truncation:** The global top search button (`Search bill no, customer, phone... Ctrl+K`) clips text on multiple routes (`Sea... Ctrl+K` on `/erp/customers`, `Search bill no, custom... Ctrl+K` on `/erp/dashboard`, `Search bill no, custome... Ctrl+K` on `/erp/accounts`).
   - **Periodic `401` Console/Network Noise:** Unauthenticated background `GET /api/commerce/auth/me` calls trigger `401 Unauthorized` while browsing `/erp/*`.
2. **UI Inconsistencies Observed Across Modules (Staging `1440×900`):**
   - **Financial Metrics KPI Truncation (`/erp/dashboard`):** Inside the 6-column Financial Metrics row, titles truncate (`TOTAL ORDER VA...`, `OPERATING SURP...`).
   - **Tailor Cards Dual Status Clash (`/erp/tailors`):** Every tailor (`Fatima Begum`, `Murugan Master`, `Rahim Bhai`, `Ramesh K.`) displays both `Available` and `Deactivated` badges simultaneously, and `/erp/tailors` has no `<h1>` (`0` headings).
   - **Dispatch Action Column Clipping (`/erp/dispatch`):** At `1440×900`, the right-most `ACTION` column (`Handover` + WhatsApp + `View Full Order Details`) clips horizontally inside the table container.
   - **Accounts Period Pill Inversion (`/erp/accounts`):** The active `This Month` pill lacks the dark highlight while inactive periods (`Previous Month`, `This Quarter`, `This Year`) have `#0F172A` dark fills.
   - **Customers Card Wrapping (`/erp/customers`):** `0 Orders` and `REGULAR` badges wrap awkwardly inside the 3-column card layout; Customer Master uses cards rather than a dense operational table.
3. **Live Production Visual Defects (`https://girirajcitygarments.com/`):**
   - `8` `/api/media/MED-...` 404 images (breaking the homepage hero and PDP gallery `view 2`).
   - Mobile `390×844` hero heading (`width=554.84px`) clips text and `Bespoke Tailoring` button on the right edge.

---

## 6. Front Desk Workflow Analysis

- **Screens & Actions:** 3-step pipeline (`Page1Customer` → `Page2Measurements` → `Page3BillingPayment`) with sticky `BottomNav` (`Previous Alt+P`, `Synced`, `Save Draft Ctrl+S`, `Next / Confirm Order`).
- **BLOUSE / KURTHI Classification Assessment:**
  - Single-select `BLOUSE` / `KURTHI` cards at the top of Step 1 cleanly prevent saving or advancing until classified. Because selection is stored directly on `orders.cutting_order_type` separately from multi-garment `garmentQuantities` / `garmentSpecs`, staff can book multi-piece orders without losing garment detail while deterministically routing the Cutting workspace.
- **Friction & Duplication:**
  - **Context Loss for New Customers:** Clicking `+ Register / Edit in Customer Details` navigates away from `/erp/front-desk` to `/erp/customers` rather than opening a quick-register modal in place.
  - **Redundant Triggers:** `+ New Order` / `Create New Order` appears simultaneously in the Sidebar, Header Actions, Dashboard Quick Actions, and every Customer card (`4,234` cards).
  - **Manual Item Pricing:** Garment quantity selection on Step 1 does not pre-seed standard stitching line rates into Step 3 (`Page3BillingPayment`) without manual entry/confirmation.

---

## 7. Cutting / Admin Panel Workflow Analysis

- **Queue Filtering & Visibility (`/erp/cutting`):** Clear queue filters (`Unnoted`, `Noted`, `Today`, `Prev Pending`, `Immediate Attention`, `In Cutting`, `Completed Next-Stage`, `On Hold`) paired with `BLOUSE` / `KURTHI` / `UNCLASSIFIED` badges.
- **Automatic Workspace Routing (`CuttingOrderDetailPage`):**
  - Eliminated the manual `Blouse` / `Kurthi & Other Dresses` toggle. `BLOUSE` orders open strictly into Blouse conversion + Red A6 slip; `KURTHI` orders open strictly into Kurthi conversion + Blue A6 slip; legacy `null` orders stop safely at an explicit **Order Workspace Classification Required** panel.
  - Authorised corrections use `Reclassify Type` with a conversion-data preservation warning, mandatory reason, and confirmation checkbox.
- **Remaining UX Bottleneck:** Continuous vertical stacking (~2,800 lines covering Header, Printouts, Reference Image, Conversion Matrix, Production Info, Materials, Garments, and Remarks) forces heavy scrolling on `1280×800` workshop laptops. Also, adding quick filter chips for `BLOUSE | KURTHI | Unclassified` on the queue toolbar would help batch cutting and legacy backlog cleanup.

---

## 8. Production, Stitching, QC, Trial & Dispatch Workflow Analysis (10-Question Matrix)

| # | Question | Verified Findings & Gaps |
|---|---|---|
| 1 | **What is the current process?** | Front Desk 3-step booking → Cutting (`Noted` → `Start` → `Complete` + Printouts) → Stitching (`Allocate` to tailor → `Piece-Rate Wage`) → QC (`Audit Piece`) → Dispatch (`Handover` + Balance payment). |
| 2 | **How many screens are involved?** | `6+` distinct modules/modals (`Front Desk`, `Cutting Queue`, `Cutting Detail`, `Stitching`, `QC`, `Dispatch` / `Accounts`). |
| 3 | **How many user actions?** | `12–20+` clicks per order across booking, noting, printing, starting, completing, tailor allocation, QC sign-off, payment logging, and counter handover. |
| 4 | **Information entered > once?** | Customer creation via `/erp/customers` vs Step 1; billing items vs garment manifest labels; `Remarks` across Cutting, QC, and Dispatch. |
| 5 | **What can be automated safely?** | Cutting workspace routing (already automated via `cuttingOrderType`); due-date / `Unnoted` SLA aging badges; cross-screen pipeline counter sync (`Active Production Jobs` banners vs lower tables). |
| 6 | **What MUST keep employee approval?** | Order confirmation, `BLOUSE`/`KURTHI` legacy classification & reclassification, material availability sign-off, cutting/stitching completion, **QC Pass vs Rework verdict** (currently pre-checked!), payment collection, counter handover, and WhatsApp messages. |
| 7 | **Where can incorrect data enter?** | **1) Accounts Double-Payment:** `#021226001` recorded two `₹650` `FINAL/UPI` payments (`₹1,300` paid on a `₹650` bill!) while `Record Payment` remained active. **2) Pre-checked QC Modal:** All 5 QC checkboxes + `APPROVE (Pass QC)` are pre-selected by default. **3) Storefront PIN UI:** Hardcoded client-side `Ready-to-Ship` ETA on `Made to Order` goods. |
| 8 | **Where can an order get stuck or desynced?** | Top `ProductionJobsPanel` banners on `/erp/stitching`, `/erp/qc`, and `/erp/dispatch` all show `(0)` jobs while lower legacy/order tables simultaneously show `#021226001` & `#061226001` in QC **and** Ready for Pickup in Dispatch! Also `/erp/reports` shows `0` across all 4 pipeline buckets while orders are active. |
| 9 | **Concurrent multi-employee edits?** | Needs code/concurrency verification: `PUT /api/orders/:id` may overwrite concurrent field edits if optimistic locking (`updatedAt` / ETag) is absent. |
| 10 | **When information is missing?** | Front Desk blocks missing `BLOUSE`/`KURTHI`, Name, and Phone cleanly; Cutting blocks `UNCLASSIFIED` orders safely; **however**, `/erp/settings` `security/events` throws HTTP `500`, `/erp/products` flags all 45 items `Needs Review`, and live `/checkout` lacks a payment method block. |

---

## 9. Customer Experience Analysis (`https://girirajcitygarments.com/`)

- **Visual Broken Trust:** 8 `/api/media/MED-...` `404` failures break the hero banner and PDP `view 2` gallery photos.
- **Mobile Responsiveness Defect:** At `390×844`, the hero headline container (`554.84px`) clips right-side copy and the `Bespoke Tailoring` button.
- **Catalogue Discovery Gaps:** All 44 products show `"Custom Quote"` (first product `SAR-0007` shows `₹0.00` in Admin), all 5 attribute filter accordions (`Colour`, `Fabric`, `Occasion`, `Work`, `Size`) are empty, and inspected PDPs omit size/variant selectors.
- **Checkout & Serviceability Friction:** PIN lookup doesn't hit an API and contradicts `"Made to Order"`; `/checkout` omits payment method options; `/login`, `/register`, and `/tailoring/appointment` return `404` instead of redirecting to `/account` or `/custom-tailoring`.

---

## 10. Printing & Documentation Analysis

- **Printout 1 (3-Fold A4 Customer Booking Form):** Preserves approved 3-fold A4 structure and cleanly restricts bottom-fold shortcuts by `BLOUSE` (`Blouse / Saree Form`) vs `KURTHI` (`With Bottom Wear Form`).
- **Printout 2 (Customer Measurement Chart `01–19` & `SL1–SL5`):** Preserves anatomical diagrams and unit labels; preview modal works cleanly on staging.
- **Printout 3 (Blouse / Kurthi A4 + Red/Blue A6 Slips):** Blouse orders render Blouse A4 (`FC–BH`, `SH/AH`, `S1–S5`) + Red A6 slip; Kurthi orders render Kurthi A4 (`Tops +2`, `Sleeves +2`) + Blue A6 slip. Screen typography scaling in `index.css` explicitly reverts inside `.print-slip-container` and stays inside `@media screen` so `@media print` A4/A6 dimensions are preserved.
- **Front Desk Customer Receipt (`Page3BillingPayment`):** Preserves itemized breakdown, tax, discount, advance, and balance due.
- **Gap Noted:** Physical thermal/laser print testing on multi-page (5+ garment) orders should still be verified before major print rollouts, and `/erp/settings` currently lacks explicit printer preference controls (paper/margin defaults).

---

## 11. Data, Security & Workflow Integrity Observations

*(Strictly separating directly observed browser behavior from items requiring backend/DB inspection)*

| Domain | Directly Observed in Browser | Requires Code / DB Verification |
|---|---|---|
| **Auth Isolation** | Production `/erp/dashboard` rejects unauthenticated access (`HTTP 401` → `/staff/login`); Customer `/account` returns `HTTP 401`; Local `/commerce/dashboard` rejects ERP admin cookie (`HTTP 401` → `/commerce/login`). | Verify production cookie flags (`HttpOnly`, `Secure`, `SameSite=Lax/Strict`) & RBAC permission checks on all `/api/*` write routes. |
| **Financial & Payment Integrity (URGENT)** | Observed `#021226001` (`₹650` bill) with **two** `₹650` `FINAL / UPI` transactions (`₹1,300` collected!) in `/erp/accounts`, `Reconciliation` falsely claiming `(0 Mismatch)` even though `Billed ₹3,010 != Collected ₹2,300 + Outstanding ₹1,360`, and `Record Payment` still enabled for Paid orders. Also Customer Gowri M shows `G124` in Accounts vs `G055` in Cutting. | Audit payment idempotency enforcement, balance cap validation on `POST /api/payments`, reconciliation formula in `AccountsView` / backend `/api/erp/accounts/reconcile`, and customer ID snapshot consistency. |
| **Server Endpoint Stability** | `GET /api/erp/security/events` returned **`HTTP 500 Internal Server Error`** twice when opening `/erp/settings` on local staging. | Inspect server route handler & Prisma query for `/api/erp/security/events`. |
| **Pipeline State Synchronization** | `/erp/stitching`, `/erp/qc`, and `/erp/dispatch` top `ProductionJobsPanel` banners report `(0)` jobs while bottom tables show `#021226001` & `#061226001` in both `QC Pending Audit` and `Dispatch Ready for Pickup`; `/erp/reports` shows `0` across all pipeline queues. | Audit why `ProductionJob` rows vs `Order.status` / `qcDetails` / `reports` pipeline queries diverge on existing orders. |
| **Local Storage vs MariaDB Drift** | `/erp/orders` displays an unsynced local-order recovery banner for stale ID `251126000` (`Recover to MySQL`), and `/erp/settings` WhatsApp preview referenced deleted order `#061226003`. | Verify cleanup/reconciliation of stale `localStorage` draft keys after delete/cleanup. |
| **Concurrency & Audit Trail** | `Reclassify Type` successfully appended `KURTHI -> BLOUSE` audit entries and `/erp/activity-logs` showed `290` events. | Verify optimistic locking (`updatedAt`) on `PUT /api/orders/:id` to prevent silent last-write-wins overwrites. |

---

## 12. Major Improvement Opportunities

1. **Financial Reconciliation & Duplicate-Payment Guard (Critical Integrity Fix)** — Stop overpayment on `PAID` orders (`#021226001` `₹1,300` on `₹650` bill), fix `Reconciliation` math so mismatches actually surface, and unify Customer ID rendering (`G055` vs `G124`).
2. **Repair Live Storefront Media (`404`s), Mobile `390px` Hero Clipping & Deploy Staging Build** — Restore the 8 missing `/api/media/MED-...` files on production, deploy `/commerce/*` + `BLOUSE`/`KURTHI` intake + typography fixes, add `/login` & `/register` & `/tailoring/appointment` redirects, and fix mobile hero width.
3. **Unify Production Pipeline State & Fix Pre-Checked QC Checkboxes** — Sync `ProductionJobsPanel` / `ReportsView` / `QCDashboard` / `DispatchDashboard` so an order cannot simultaneously appear as `Pending Audit` in QC and `Ready for Pickup` in Dispatch, and force deliberate unchecked inspection in QC.
4. **Eliminate Front Desk & Cutting Micro-Friction** — Add inline Quick-Register Customer in Step 1, `BLOUSE`/`KURTHI`/`Unclassified` filter chips in Cutting Queue, section jump pills in `CuttingOrderDetailPage`, and fix horizontal action-column clipping on `/erp/dispatch` + dual `Available`/`Deactivated` badges on `/erp/tailors`.

---

## 13. Prioritised Improvement Roadmap (`P0` – `P3`)

### Group 1 — Confirmed Issues (Observed Directly in Browser)

#### `[P0-1]` Accounts Duplicate Overpayment & False "0 Mismatch" Reconciliation
- **Current behaviour:** In `/erp/accounts`, Order `#021226001` (`₹650` grand total) holds two identical `FINAL / UPI` `₹650` payments (`₹1,300` paid, `₹0` balance), `Record Payment` stays clickable, and the summary reads `Total Billed: ₹3,010`, `Collected: ₹2,300`, `Outstanding: ₹1,360` (`₹2,300 + ₹1,360 = ₹3,660 != ₹3,010`) while claiming `Reconciliation (0 Mismatch)`. Gowri M also shows `G124` in Accounts vs `G055` in Cutting.
- **Identified problem:** Duplicate payments and broken reconciliation math compromise financial accuracy; customer ID display mismatch causes ledger confusion.
- **Evidence from browser inspection:** Observed directly on `http://localhost:3000/erp/accounts#/ACCOUNTS` during read-only ERP sweep.
- **Proposed improvement:** Enforce server-side remaining-balance cap + idempotency on `POST /api/payments`, disable `Record Payment` when `balanceAmount <= 0`, recompute reconciliation mismatches as `abs((collected + outstanding) - grandTotal)` + per-order `sum(verifiedPayments) !== amountPaid`, and read canonical `customer.customerId`.
- **Expected business benefit:** 100% trustworthy cash/UPI reconciliation and zero accidental double-collections.
- **Affected pages:** `/erp/accounts`, `/erp/orders` (Quick Drawer), `/erp/dispatch` (Counter Settlement), `/erp/reports`.
- **Backend/API changes required:** Guard `POST /api/payments` against overpayment unless explicit `allowCredit`, fix reconciliation discrepancy query in Accounts API.
- **Database changes required:** Audit/reconcile duplicate transaction on test record `#021226001` if unintentional.
- **Implementation complexity:** Medium.
- **Dependencies:** Backend payment transaction service & Accounts route.
- **Priority:** **P0 — Critical**.

#### `[P0-2]` Broken Live Production Hero & Product Gallery Media (`8 × HTTP 404`)
- **Current behaviour:** `https://girirajcitygarments.com/` fails to load `8` `/api/media/MED-...` images (including Hero `MED-1796306099993-DE87662D` and `view 2` on `SAR-0007` & `KUR-0005`).
- **Identified problem:** Storefront opens with a broken hero image icon and broken gallery tiles.
- **Evidence from browser inspection:** Observed 8 `HTTP 404` responses on `/api/media/MED-...` in live browser network panel on `https://girirajcitygarments.com/`.
- **Proposed improvement:** Reconcile missing binary files in production `MEDIA_STORAGE_ROOT` against `media_assets`, re-upload missing hero/catalogue images, and render clean boutique fallback frames on load failure.
- **Expected business benefit:** Restores luxury visual polish and customer trust immediately on landing.
- **Affected pages:** `/`, `/collections`, `/products`.
- **Backend/API changes required:** Run `/api/erp/media/audit` check on production and verify storage volume mount/path.
- **Database changes required:** None (update missing `media_assets` references if replaced).
- **Implementation complexity:** Low–Medium.
- **Dependencies:** Production storage access.
- **Priority:** **P0 — Critical**.

#### `[P0-3]` `GET /api/erp/security/events` Returning `HTTP 500` on `/erp/settings`
- **Current behaviour:** Opening `/erp/settings` fires two `GET http://localhost:3000/api/erp/security/events` requests that both fail with `HTTP 500 Internal Server Error`.
- **Identified problem:** Security audit panel on Settings fails to load persistent security events cleanly.
- **Evidence from browser inspection:** Observed 2 `HTTP 500` responses during read-only inspection of `http://localhost:3000/erp/settings`.
- **Proposed improvement:** Fix server-side exception in `/api/erp/security/events` (likely missing table/field mismatch or unhandled date/JSON serialization) and render explicit inline error state on failure.
- **Expected business benefit:** Restores visibility into login/session security events for admins.
- **Affected pages:** `/erp/settings`.
- **Backend/API changes required:** Debug & fix `/api/erp/security/events` handler in `server/`.
- **Database changes required:** Check whether security events table/columns match Prisma schema.
- **Implementation complexity:** Low.
- **Dependencies:** Prisma schema & security event logger check.
- **Priority:** **P0 — Critical**.

#### `[P1-1]` Production Pipeline State Contradiction Across `Cutting`, `Stitching`, `QC`, `Dispatch` & `Reports`
- **Current behaviour:** Top `ProductionJobsPanel` banners on `Stitching`, `QC`, and `Dispatch` display `0` jobs, yet `#021226001` & `#061226001` simultaneously appear as `Waiting for Stitching` (`/erp/stitching`), `Pending Audit` (`/erp/qc`), and `Ready for Pickup` (`/erp/dispatch`), while `/erp/reports` shows `0` across all 4 pipeline buckets.
- **Identified problem:** Staff in different departments see conflicting queue counts and can pull an un-audited `Pending Audit` order into Dispatch pickup.
- **Evidence from browser inspection:** Observed directly across `/erp/stitching`, `/erp/qc`, `/erp/dispatch`, and `/erp/reports` during the staging ERP sweep.
- **Proposed improvement:** Establish a single authoritative stage filter rule across `ProductionJobsPanel`, `QCDashboard`, `DispatchDashboard`, and `ReportsView` (`QC Pending` excludes items already approved for Dispatch, `Dispatch Ready` strictly requires `QC_APPROVED` / `READY_FOR_DISPATCH`), and keep `ProductionJobsPanel` synchronized with order specs.
- **Expected business benefit:** Eliminates premature dispatch before QC pass and makes department queues accurate.
- **Affected pages:** `/erp/stitching`, `/erp/qc`, `/erp/dispatch`, `/erp/reports`, `/erp/dashboard`.
- **Backend/API changes required:** Unify `ProductionJob` creation/sync & Reports pipeline aggregation query.
- **Database changes required:** Backfill `production_jobs` cleanly for existing active orders if unseeded.
- **Implementation complexity:** Medium.
- **Dependencies:** Stage transition & `syncProductionJobsForOrder` review.
- **Priority:** **P1 — High**.

#### `[P1-2]` Pre-Checked QC Audit Checkboxes (`Audit Piece` Modal)
- **Current behaviour:** Opening `Audit Piece` on `/erp/qc` pre-checks all workmanship checkboxes and pre-selects `APPROVE (Pass QC)`.
- **Identified problem:** Encourages accidental rubber-stamp approvals without inspecting bust/waist/armhole tolerance or stitching finish.
- **Evidence from browser inspection:** Observed all 5 checkboxes pre-checked and `APPROVE (Pass QC)` pre-selected in `/erp/qc` `Audit Piece` modal (captured in `final_step_259.png`).
- **Proposed improvement:** Default all QC checkpoints to unchecked and require explicit selection of `APPROVE (Pass QC)` or `REWORK REQUIRED` plus mandatory unchecked-item confirmation before `Confirm Pass QC` becomes enabled.
- **Expected business benefit:** Real quality enforcement and lower customer alteration returns.
- **Affected pages:** `/erp/qc` (`QCInspectionModal`).
- **Backend/API changes required:** Optional server check confirming QC decision payload.
- **Database changes required:** None.
- **Implementation complexity:** Low.
- **Dependencies:** None.
- **Priority:** **P1 — High**.

#### `[P1-3]` Live Checkout Missing Payment Method & PIN Contradiction on PDPs
- **Current behaviour:** Live `https://girirajcitygarments.com/checkout` shows no payment options/terms, and live PDP PIN `400001` displays client-side `"5–7 business days (Ready-to-Ship)"` on `"Made to Order"` garments with zero API lookup.
- **Identified problem:** Breaks checkout clarity and shows false ready-to-ship ETAs.
- **Evidence from browser inspection:** Observed on `https://girirajcitygarments.com/checkout` and `SAR-0007` PDP.
- **Proposed improvement:** Add explicit payment method selection & advance/COD policy on `/checkout`; wire PDP PIN lookup to `/api/public/serviceability/:pin` honoring `Made to Order` lead time.
- **Expected business benefit:** Honest delivery SLAs and higher online checkout completion.
- **Affected pages:** `/checkout`, `/products`.
- **Backend/API changes required:** Return availability-adjusted ETA from serviceability endpoint.
- **Database changes required:** None.
- **Implementation complexity:** Low–Medium.
- **Dependencies:** Razorpay/COD settings synced with Settings.
- **Priority:** **P1 — High**.

#### `[P1-4]` Deploy Staging Build (`BLOUSE`/`KURTHI`, Typography, `← Back`, Commerce Routes) & Fix Production `404`s + Mobile Hero
- **Current behaviour:** Live domain lacks `/commerce/dashboard` (`404`), returns `404` on `/login`, `/register`, `/tailoring/appointment`, clips mobile hero text (`554.84px` wide on `390px`), and does not yet have the local `BLOUSE`/`KURTHI` auto-routing & font scale updates deployed.
- **Identified problem:** Dead customer routes, poor mobile first fold, and production/staging parity gap.
- **Evidence from browser inspection:** Observed `404` responses and `554.84px` hero box on `https://girirajcitygarments.com/`.
- **Proposed improvement:** Add clean route redirects (`/login` & `/register` → `/account`, `/tailoring/appointment` → `/custom-tailoring`), fix mobile hero wrapping, push Prisma `cutting_order_type`, and deploy verified staging build to production.
- **Expected business benefit:** Zero dead storefront links, clean mobile layout, and live BLOUSE/KURTHI automatic workspace routing.
- **Affected pages:** Storefront routes, `/commerce/*`, `/erp/*`.
- **Backend/API changes required:** Non-destructive `prisma db push` on production DB + deploy.
- **Database changes required:** Nullable `orders.cutting_order_type`.
- **Implementation complexity:** Low–Medium.
- **Dependencies:** DB backup before deploy.
- **Priority:** **P1 — High**.

#### `[P1-5]` Master Tailors Dual `Available + Deactivated` Badges & Missing `<h1>` (`/erp/tailors`)
- **Current behaviour:** All 4 tailors (`Fatima Begum`, `Murugan Master`, `Rahim Bhai`, `Ramesh K.`) display both `Available` and `Deactivated` badges simultaneously, and `/erp/tailors` has zero `<h1>` elements.
- **Identified problem:** Supervisors cannot tell whether a tailor is active/assignable or deactivated.
- **Evidence from browser inspection:** Observed directly on `http://localhost:3000/erp/tailors#/TAILORS`.
- **Proposed improvement:** Suppress `Available` badge whenever `isActive === false` (display only `Deactivated — Inactive for New Allocation`), add semantic `<h1>Master Tailors Directory</h1>`, and seed/verify active tailor flags cleanly.
- **Expected business benefit:** Clear tailor availability during Stitching allocation.
- **Affected pages:** `/erp/tailors`, `/erp/stitching`.
- **Backend/API changes required:** None (fix display logic in `TailorMasterView.tsx`).
- **Database changes required:** None (reactivate real active tailors cleanly via UI/seed if unintended).
- **Implementation complexity:** Low.
- **Dependencies:** None.
- **Priority:** **P1 — High**.

#### `[P1-6]` Storefront `"Custom Quote"` Cards, Empty Filter Tags & Zero Price / `Needs Review` Admin Flag
- **Current behaviour:** All 44 live products show `"Custom Quote"`, all 5 sidebar filter groups report `"No ... tags configured yet."`, PDPs lack size selectors, and `/erp/products` flags all 45 products as `Needs Review: 45` (`SAR-0007` at `₹0.00`).
- **Identified problem:** Prevents self-serve price discovery, size selection, and filtered browsing.
- **Evidence from browser inspection:** Observed across `/collections`, `/products` (production) and `/erp/products` (staging).
- **Proposed improvement:** Populate catalogue selling prices, size/fabric/colour/occasion attributes, and clear `Needs Review` state on reviewed SKUs; show explicit `"Available Sizes / Made to Order Measurements"` clarity on PDP.
- **Expected business benefit:** Meaningful online merchandising & higher storefront conversion.
- **Affected pages:** `/collections`, `/shop`, `/products`, `/erp/products`.
- **Backend/API changes required:** Audit why all 45 products trigger `Needs Review`.
- **Database changes required:** Update product attribute/price metadata cleanly.
- **Implementation complexity:** Low–Medium.
- **Dependencies:** Business pricing & attribute catalogue data.
- **Priority:** **P1 — High**.

#### `[P2-1]` UI Polish Batch: Dispatch Action Clipping, Accounts Active Pill, Dashboard KPI & Header Search Truncation
- **Current behaviour:** `/erp/dispatch` right `ACTION` column clips horizontally at `1440×900`; `/erp/accounts` active `This Month` period button renders unstyled while inactive buttons look dark; `/erp/dashboard` 6-col Financial Metrics truncate (`TOTAL ORDER VA...`); top global search bar truncates (`Sea... Ctrl+K`); `/erp/orders` branch filter omits `BR-002`; `/erp/orders` still banners local draft `251126000`.
- **Identified problem:** Degrades polish and scannability across daily operator screens.
- **Evidence from browser inspection:** Observed across `1440×900` staging sweep.
- **Proposed improvement:** Compact `/erp/dispatch` action buttons + column widths so zero clipping occurs at `1440px`; invert `/erp/accounts` period pill active styling (`bg-[#0F172A] text-white` on active only); allow 2-line wrapping or 3-col grid on Dashboard KPIs; widen/short-placeholder header search; sync `BR-002` branch dropdown; auto-prune deleted localStorage IDs (`251126000`, `061226003` preview).
- **Expected business benefit:** Crisp, unclipped ERP workspace across `1280px–1440px` screens.
- **Affected pages:** `/erp/dispatch`, `/erp/accounts`, `/erp/dashboard`, `/erp/orders`, `/erp/settings`, `Header.tsx`.
- **Backend/API changes required:** Ensure `/erp/orders` branch filter hydrates active branches list from `Branch` table.
- **Database changes required:** None.
- **Implementation complexity:** Low.
- **Dependencies:** None.
- **Priority:** **P2 — Medium**.

#### `[P2-2]` Cutting Detail Scroll Length & Front Desk Inline Customer Registration
- **Current behaviour:** `CuttingOrderDetailPage` stacks ~2,800 lines vertically; Front Desk `+ Register / Edit in Customer Details` leaves the 3-step intake page for `/erp/customers`.
- **Identified problem:** Extra scrolling on cutting laptops and context switching when registering new walk-in customers.
- **Evidence from browser inspection:** Inspected `/erp/cutting` detail and `/erp/front-desk` Step 1.
- **Proposed improvement:** Add sticky section quick-jump pills on `CuttingOrderDetailPage` and an inline `Quick Register Customer` modal inside `Page1Customer`.
- **Expected business benefit:** Faster walk-in booking and quicker shop-floor navigation.
- **Affected pages:** `/erp/front-desk`, `/erp/cutting`.
- **Backend/API changes required:** Reuse `POST /api/customers`.
- **Database changes required:** None.
- **Implementation complexity:** Low–Medium.
- **Dependencies:** None.
- **Priority:** **P2 — Medium**.

---

### Group 2 — Potential Issues Requiring Code / Database Verification

#### `[P0-4]` Concurrent Order Edits (`PUT /api/orders/:id` Overwrite Risk) & Unauthenticated `/api/commerce/auth/me` Noise
- **Current behaviour:** Full-order `PUT /api/orders/:id` updates exist alongside `/erp/*` triggering background `GET /api/commerce/auth/me` `401` checks.
- **Identified problem:** Two employees editing different sections of the same order simultaneously could encounter silent last-write-wins overwrites; background `401` fetches clutter network/console monitoring.
- **Evidence from browser inspection:** Network panel showed recurring `401` on `/api/commerce/auth/me` across `/erp/*`; concurrency risk inferred for backend check.
- **Proposed improvement:** Verify and add `expectedUpdatedAt` optimistic locking (`409 Conflict` prompt) on `PUT /api/orders/:id`, and skip polling `/api/commerce/auth/me` unless on `/commerce/*` routes.
- **Expected business benefit:** Eliminates multi-operator write conflicts and cleans browser network telemetry.
- **Affected pages:** `/erp/*` (`OrderContext.tsx`), `server/index.ts`.
- **Backend/API changes required:** Version check in `PUT /api/orders/:id`.
- **Database changes required:** None.
- **Implementation complexity:** Medium.
- **Dependencies:** Conflict refresh prompt in UI.
- **Priority:** **P0 — Critical (Verification Required)**.

#### `[P1-7]` Auth-Gated Production ERP & Commerce Verification + Physical Printer Calibration
- **Current behaviour:** Live `https://girirajcitygarments.com/erp/*` (`HTTP 401` redirect) and `/commerce/*` could not be audited live without staff/commerce credentials, and physical A4/A6 thermal/laser print alignment cannot be tested from DOM alone.
- **Identified problem:** Live production settings, printer margin controls (absent on `/erp/settings`), and Commerce fulfilment tabs remain unverified on the production host.
- **Evidence from browser inspection:** Production `/staff/login` redirect (`401`), `/commerce/dashboard` (`404`), and absent printer settings section on staging `/erp/settings`.
- **Proposed improvement:** Conduct an authorised live walkthrough on production after Phase 1 deployment, verify A4/A6/Invoice PDF output on shop printers, and add configurable default printer paper/shop GSTIN/footer policy fields under `/erp/settings`.
- **Expected business benefit:** Verified end-to-end production confidence.
- **Affected pages:** `/erp/settings`, `/commerce/*`, print views.
- **Backend/API changes required:** Optional print settings keys in workshop config JSON.
- **Database changes required:** None.
- **Implementation complexity:** Low.
- **Dependencies:** Authorised operator login & physical printer test.
- **Priority:** **P1 — High (Verification Required)**.

---

### Group 3 — New Feature Recommendations

#### `[P1-8]` Workspace Filter Chips (`BLOUSE | KURTHI | Unclassified`) & SLA Aging Indicators
- **Current behaviour:** Cutting Queue filters by `Noted` / `Unnoted` / `Today` / `Status`, without direct `BLOUSE` / `KURTHI` / `Unclassified` quick filter chips or `Unnoted > X hrs` warning badges.
- **Identified problem:** Batch cutting by garment type and clearing legacy `UNCLASSIFIED` orders takes extra visual scanning.
- **Evidence from browser inspection:** Observed `/erp/cutting` filter pills.
- **Proposed improvement:** Add workspace filter chips (`All Types | BLOUSE | KURTHI | Unclassified`) backed by the already-built `cuttingOrderType` index + overdue/unnoted SLA chips.
- **Expected business benefit:** Faster batch cutting and zero forgotten legacy bookings.
- **Affected pages:** `/erp/cutting`, `/erp/orders`.
- **Backend/API changes required:** None (`?cuttingOrderType=` filter already supported).
- **Database changes required:** None.
- **Implementation complexity:** Low.
- **Dependencies:** None.
- **Priority:** **P1 — High**.

#### `[P2-3]` Shared Unified `<OrderSummaryStrip />` Across Cutting, Stitching, QC & Dispatch
- **Current behaviour:** Core order context (`Customer`, `Bill #`, `Type`, `Due Date`, `Stage`, `Tailor`, `Balance Due`) renders with different column layouts in each department.
- **Identified problem:** Operators switching departments spend extra time scanning for due dates or pending balance.
- **Evidence from browser inspection:** Observed differing row/header layouts across `/erp/cutting`, `/erp/stitching`, `/erp/qc`, and `/erp/dispatch`.
- **Proposed improvement:** Standardize one compact `<OrderSummaryStrip />` header on detail pages/modals.
- **Expected business benefit:** Uniform shop-floor clarity across departments.
- **Affected pages:** `/erp/cutting`, `/erp/orders`, `/erp/qc`, `/erp/dispatch`.
- **Backend/API changes required:** None.
- **Database changes required:** None.
- **Implementation complexity:** Low–Medium.
- **Dependencies:** None.
- **Priority:** **P2 — Medium**.

---

### Group 4 — Optional Future Enhancements

#### `[P3-1]` Single-Glance Daily Command Row on `/erp/dashboard` + Duplicate Entry-Point Cleanup
- **Current behaviour:** Metrics span separate Order / Financial / Production blocks + `My Work Today`, and `+ New Order` is duplicated 3–4× across sidebar, header, and cards.
- **Identified problem:** Owners must scroll across multiple cards to verify today's bottleneck vs cash collection.
- **Evidence from browser inspection:** Observed `/erp/dashboard` and `/erp/customers` sweeps.
- **Proposed improvement:** Highlight a compact top row (`Today Received`, `Cutting Pending`, `In Stitching`, `QC Pending`, `Overdue`, `Ready for Delivery`, `Today's Collections`, `Outstanding Balance`) with direct filtered drill-downs, and consolidate redundant `+ New Order` buttons.
- **Expected business benefit:** 10-second daily operational review for owners.
- **Affected pages:** `/erp/dashboard`, `/erp/customers`.
- **Backend/API changes required:** None (all aggregates already exist in BI endpoint).
- **Database changes required:** None.
- **Implementation complexity:** Low.
- **Dependencies:** Pipeline sync fix (`[P1-1]`).
- **Priority:** **P3 — Low / Optional**.

#### `[P3-2]` Scanner-Friendly QR Check-In With Explicit Operator Confirmation (`/staff/job/:id`)
- **Current behaviour:** Job IDs (`L-061226001`) & A6 conversion slips exist, while operators still search bills manually by typing.
- **Identified problem:** Manual searching adds friction at busy cutting/QC counters.
- **Evidence from browser inspection:** Observed Active Garment Jobs (`L-061226001`) and bill search inputs across ERP.
- **Proposed improvement:** Support QR scan directly into `/staff/job/:id` showing job context + explicit confirmation buttons (`Start Cutting`, `Pass QC`, etc. — never auto-advancing silently on scan).
- **Expected business benefit:** Sub-second lookup at cutting tables and trial rooms.
- **Affected pages:** `/staff/job/:id`, printable A6/worksheets.
- **Backend/API changes required:** Reuse existing authenticated job action endpoints.
- **Database changes required:** None.
- **Implementation complexity:** Medium.
- **Dependencies:** Mobile/tablet camera or barcode scanner usage.
- **Priority:** **P3 — Low / Optional**.

---

## 14. Proposed Implementation Phases, Dependencies & Risks

| Phase | Target Items | Dependencies | Primary Risks & Mitigation |
|---|---|---|---|
| **Phase 1 — P0 Integrity & Stability** | `[P0-1]` Payment overpayment/reconciliation fix, `[P0-2]` Live 404 media repair, `[P0-3]` `/api/erp/security/events` 500 fix, `[P0-4]` Suppress `/commerce/auth/me` polling outside `/commerce/*` + concurrency check. | Production media volume check + MariaDB backup. | **Risk:** Legacy duplicate payment rows. **Mitigation:** Script a read-only reconciliation audit report before touching any historical payment row. |
| **Phase 2 — P1 Pipeline & Production Parity** | `[P1-1]` Sync `ProductionJobsPanel` / `QC` / `Dispatch` / `Reports` counts, `[P1-2]` Uncheck QC modal defaults, `[P1-3]` Live checkout payment UI & PIN ETA sync, `[P1-4]` Deploy `cutting_order_type` + typography + route aliases + mobile `390px` hero fix, `[P1-5]` Tailor `Available/Deactivated` badge fix, `[P1-6]` Clear `Needs Review` / pricing attributes. | Merchandising pricing/tags & Razorpay/COD config. | **Risk:** Live `prisma db push` schema sync. **Mitigation:** Pre-deploy DB snapshot + additive nullable column only. |
| **Phase 3 — P1/P2 Workflow Speed & UI Polish** | `[P1-8]` `BLOUSE`/`KURTHI`/`Unclassified` filter chips, `[P2-1]` Dispatch clipping + Accounts active pill + Dashboard KPI wrapping + Header search + `BR-002` filter + stale draft cleanup (`251126000`), `[P2-2]` Inline Customer Quick-Register & Cutting anchor pills, `[P2-3]` Unified `<OrderSummaryStrip />`. | Phase 1 & 2 deployed & verified. | **Risk:** Changing operator habits on Cutting/Front Desk. **Mitigation:** Preserve 100% of conversion math, box layouts, and A4/A6 print geometry. |
| **Phase 4 — P3 Optional & Live Auth Walkthrough** | `[P1-7]` Authorised production walkthrough + printer settings, `[P3-1]` Executive Command Row, `[P3-2]` QR check-in confirmation flow. | Authorised live staff/commerce login & physical printer test. | **Risk:** Scope creep. **Mitigation:** Gate each enhancement behind explicit owner sign-off. |

---

## 15. Before-and-After Workflow Recommendations

| Workflow Area | Before (Current Observed Reality) | After (Target State) |
|---|---|---|
| **Accounts & Payments** | Paid order `#021226001` (`₹650`) accepted duplicate payment (`₹1,300`), Customer ID differed (`G124` vs `G055`), Reconciliation claimed `0 Mismatch`, active period button appeared unstyled. | Server + UI block duplicate overpayments on `PAID` bills, Customer ID matches everywhere, true discrepancy audit shows exact diffs, active filter pill clearly highlighted. |
| **Order Intake → Cutting** | Legacy Front Desk didn't enforce `BLOUSE`/`KURTHI`; new customer registration navigated away; Cutting required manual tab toggle; long vertical scroll. | Mandatory Step 1 `BLOUSE`/`KURTHI` cards + inline Customer Quick-Register → Opening any order in Cutting locks straight into dedicated Blouse or Kurthi workspace (with safe gate for `UNCLASSIFIED`) + sticky section jump bar. |
| **Stitching → QC → Dispatch** | Banners showed `0` jobs while QC (`Pending Audit`) and Dispatch (`Ready for Pickup`) listed the exact same 2 orders; QC checkboxes defaulted checked; tailors showed `Available + Deactivated`. | Accurate stage-exclusive counts across Dashboard, Banners, Queues, and Reports; Dispatch strictly gated on QC pass; unchecked QC items enforce real inspection; clean Tailor active/inactive states. |
| **Public Storefront (`girirajcitygarments.com`)** | 8 `404` hero/gallery images, clipped mobile hero CTA, `"Custom Quote"` with empty filters, hardcoded PIN ETA vs `Made to Order`, unclear checkout payments, `404` on `/login`/`/register`/`/commerce/dashboard`. | Complete product imagery, clean mobile hero, searchable attributes & pricing, accurate PIN + lead-time ETA, clear payment selector at checkout, zero dead `404` routes. |

---

## 16. Host-Verified Browser Evidence

*Only screenshot paths explicitly recorded by `BROWSER_HOST_FACTS` are cited below:*

- **Live Production (`https://girirajcitygarments.com/staff/login?returnTo=%2Ferp%2Fdashboard`)** — ERP authentication boundary verified during Part B production inspection: [final_step_46.png](file:///C:/Users/bogan/.gemini/antigravity/brain/f5068cf7-6ae9-4244-afa2-f053eee2a5bb/browser_evidence/2c8fc3ba-82bf-4eac-9b17-8dd22e4df7f7/final_step_46.png)
- **Authorised Local Staging (`http://localhost:3000/erp/qc` QC Inspection Modal)** — 18-module ERP read-only sweep final frame showing QC Audit Piece modal checkpoints & defaults: [final_step_259.png](file:///C:/Users/bogan/.gemini/antigravity/brain/f5068cf7-6ae9-4244-afa2-f053eee2a5bb/browser_evidence/93980123-d1e6-4d0c-80e3-3f1dd28afd91/final_step_259.png)
- **Authorised Local Staging (`http://localhost:3000/erp/cutting`)** — Verified automatic `BLOUSE`/`KURTHI`/Historical workspace routing and clean queue baseline: [final_step_237.png](file:///C:/Users/bogan/.gemini/antigravity/brain/f5068cf7-6ae9-4244-afa2-f053eee2a5bb/browser_evidence/93980123-d1e6-4d0c-80e3-3f1dd28afd91/final_step_237.png)
- **Authorised Local Staging (`http://localhost:3000/`)** — Verified typography scale & `0px` horizontal overflow on desktop/mobile storefront: [final_step_168.png](file:///C:/Users/bogan/.gemini/antigravity/brain/f5068cf7-6ae9-4244-afa2-f053eee2a5bb/browser_evidence/93980123-d1e6-4d0c-80e3-3f1dd28afd91/final_step_168.png)
