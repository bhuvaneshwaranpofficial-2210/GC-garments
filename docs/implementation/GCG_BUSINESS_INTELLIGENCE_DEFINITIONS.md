# Giriraj City Garments — Business Intelligence Definitions

**Updated:** 2026-12-06  
**Authoritative Implementation:** [erpAnalyticsService.ts](file:///e:/Garments/server/services/erpAnalyticsService.ts), [excelReportService.ts](file:///e:/Garments/server/services/excelReportService.ts)

---

## 1. Authoritative Reporting Period Engine (`resolveReportingPeriod`)
All executive dashboard, finance, and report date filters resolve server-side in timezone **`Asia/Kolkata`** (`+05:30` IST boundaries `00:00:00.000+05:30` to `23:59:59.999+05:30`) using `getIstDateStr()` and `normalizeOrderDateIso()`.

Supported `ReportingPeriodPreset` values:
1. `TODAY` — Current IST day vs `YESTERDAY`
2. `YESTERDAY` — `today - 1 day` vs `today - 2 days`
3. `THIS_WEEK` — Monday–Sunday containing today vs previous Mon–Sun
4. `PREVIOUS_WEEK` — Prior Mon–Sun vs two weeks ago Mon–Sun
5. `THIS_MONTH` — 1st to last day of current IST month vs previous month (default preset)
6. `PREVIOUS_MONTH` — Full previous IST month vs prior month
7. `THIS_QUARTER` — Current calendar quarter (Q1 Jan–Mar, Q2 Apr–Jun, Q3 Jul–Sep, Q4 Oct–Dec) vs previous quarter
8. `PREVIOUS_QUARTER` — Previous calendar quarter vs prior quarter
9. `THIS_YEAR` — Jan 1 to Dec 31 of current year vs previous year
10. `PREVIOUS_YEAR` — Full prior year vs two years ago
11. `CUSTOM` — User-selected ISO range `startDate` to `endDate` (normalized chronologically) vs immediately preceding equal-day span (`spanDays`)

---

## 2. Zero-Baseline-Safe Delta & Polarity Formula (`computeDelta`)
Every KPI card delta compares `(current, previous)`:
- `diff = Number((cur - prev).toFixed(2))`
- `trend`: `'up'` (`diff > 0`), `'down'` (`diff < 0`), or `'flat'` (`diff === 0`)
- **Polarity Inversion (`invertPolarity = true`):** Used for inverse-sentiment KPIs (Pending Payments, Overdue Orders, Total Expenses, Delayed Orders, Failed Online Payments) where increases mark `'negative'` sentiment and decreases mark `'positive'` sentiment.
- **Zero Baseline Rule (`prev === 0`):**
  - `pctChange: null` (never divides by zero or displays inflated `100%`/`Infinity%`)
  - `zeroBaseline: true`
  - `displayChange`: `'0%'` when `cur === 0`, otherwise `'No prior baseline'`
- **Non-Zero Baseline (`prev !== 0`):**
  - `pctChange = Number((((cur - prev) / Math.abs(prev)) * 100).toFixed(1))`
  - `displayChange = '${pct > 0 ? "+" : ""}${pct}%'`

---

## 3. Customer Lifetime Value & Segmentation (`getCustomerIntelligence`)
- **Excluded Orders:** Orders marked cancelled (`isOrderCancelled`) or with `paymentStatus` in `['REFUNDED', 'VOID']` are excluded from eligible order counts and Lifetime Value (`cancelledOrdersExcluded` is reported transparently).
- **Collected Totals (`totalCollected`):** Summed exclusively from verified `Payment` rows (`paymentStatus === 'VERIFIED'`).
- **Lifetime Value (`lifetimeValue`):** Sum of `grandTotal` across eligible non-cancelled orders.
- **Outstanding (`totalOutstanding`):** `Math.max(0, lifetimeValue - totalCollected)`.
- **Average Order Value (`averageOrderValue`):** `totalOrders > 0 ? lifetimeValue / totalOrders : 0`.
- **Repeat Purchase Count:** `Math.max(0, totalOrders - 1)`.
- **Configurable Thresholds (`SiteContent` key `SPRINT3_CLV_SETTINGS`, defaults in `DEFAULT_CLV_SETTINGS`):**
  - `VIP`: `totalOrders >= vipMinOrders` (`5`) AND `lifetimeValue >= vipMinValue` (`₹25,000`)
  - `HIGH_VALUE`: `lifetimeValue >= highValueThreshold` (`₹15,000`)
  - `REPEAT`: `totalOrders >= 2`
  - `NEW`: `totalOrders === 1`
  - `INACTIVE`: `lastPurchaseDate < todayIso - inactiveDays` (`90` days default)
  - `REGULAR`: Assigned when none of the above segments match (e.g., `0` eligible orders)

---

## 4. Production Capacity & Tailor Utilization (`getProductionCapacityAnalytics`)
- **Deduplicated Workload:** Active jobs (`ProductionJob` with fallback to `Order.stitchingDetailsJson`) are deduplicated per `orderId` and exclude completed/delivered orders.
- **Garment Category Weights (`SiteContent` key `SPRINT3_TAILOR_CAPACITY_CONFIG`, defaults in `DEFAULT_TAILOR_CAPACITY_SETTINGS`):**
  - `Bridal`: `2.5` units
  - `Lehenga`: `2.5` units
  - `Anarkali`: `2.0` units
  - `Gagra`: `2.0` units
  - `Saree`: `1.5` units
  - `Chudidhar`: `1.25` units
  - `Blouse`: `1.0` unit
  - `Kurthi`: `1.0` unit
  - Unmapped garments fall back to `1.0` unit and flag `hasUnmappedEstimate = true` (displayed honestly as estimated weight).
- **Utilization & Status (`defaultMaxConcurrentUnits = 8`):**
  - `utilizationPct = Math.round((weightedUnits / max(1, maxUnits)) * 100)`
  - `AVAILABLE`: `weightedUnits === 0`
  - `NORMAL`: `utilizationPct < 75`
  - `HIGH`: `75 <= utilizationPct < 100`
  - `OVERLOADED`: `utilizationPct >= 100`

---

## 5. Finance, GST & Reconciliation (`getFinanceAndGstAnalytics`)
- **GST Summary:** Reads persisted `gstPercent` and `gstAmount` from `Order.prioritySnapshotJson` across non-cancelled period orders (`taxable = Math.max(0, grandTotal - gstAmount)`), grouped by GST slab (`rate`), branch (`branchId`), and month (`YYYY-MM`).
- **Payment Method Totals:** Aggregates `VERIFIED` `Payment` rows in period into `CASH`, `UPI`, `CARD`, and `OTHER`; separates `paymentType === 'ADVANCE'` (`advanceCollections`) and rows whose `paymentStatus` contains `'REFUND'` (`refundsTotal`).
- **Non-Destructive Reconciliation:** Compares `Order.amountPaid` vs sum of verified `Payment.amount` per non-cancelled order; flags discrepancies where `Math.abs(orderAmountPaid - verifiedPaymentsSum) > 0.01` without mutating historical accounting rows.
- **Branch Isolation:** Non-`SUPER_ADMIN`/`OWNER` roles are restricted via `resolveAllowedBranchIds` to `user.branchId`.
