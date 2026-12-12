# GCG BILLING & DISPATCH REPAIR REPORT

## 1. Executive Summary
This report documents the alignment of Billing, Payment Clearance, Reports, and Dispatch operations in the Giriraj City Garments (GCG) ERP with the approved business workflow.

| Area | Status | Notes |
|---|---|---|
| Provisional vs Final Billing Separation | Implemented | Preserved existing provisional estimate at intake and final billing at Stage 13 |
| Front Desk Dispatch Access | Implemented | Added `DISPATCH_DEPT` to `FRONT_DESK` in `src/utils/rbac.ts` |
| Business Reports (Expenses & Net Profit) | Implemented | Wired `/api/erp/analytics/finance` in `src/modules/reports/ReportsView.tsx` |
| Live Browser Dispatch & Payment E2E | Not tested | Unit/RBAC and production build verified; live browser E2E not re-run in this pass |

## 2. Billing & Dispatch Workflow Alignment
1. **Provisional Estimate (Intake)**: Preserved existing provisional estimate generation during New Order intake without altering historical invoices or payment records.
2. **Final Billing (Stage 13) & Ready for Dispatch (Stage 14)**: Preserved server-side final invoice calculation, additional work charges, tax/discount logic, and advance payment deductions.
3. **Front Desk Dispatch & Payment Clearance (Stage 15)**:
   - Updated `src/utils/rbac.ts` (`ROLE_ALLOWED_MODULES.FRONT_DESK`) to include `'DISPATCH_DEPT'` so Front Desk operators can access Dispatch & Payment Clearance directly.
   - Preserved outstanding balance verification, authorized credit exceptions, final receipt generation, and dispatch confirmation.
4. **Business Reports (`src/modules/reports/ReportsView.tsx`)**:
   - Connected `/api/erp/analytics/finance` to `ReportsView.tsx` alongside existing revenue and order analytics.
   - Added **Expenses** and **Net Profit** KPI cards backed by MariaDB business data (no fabricated metrics).

## 3. Verification
- `npx tsc --noEmit`: Passed (0 errors)
- `npm run build`: Passed (`ReportsView-Cy_p64CZ.js` and `DispatchDashboard-WOb2r-25.js` bundled cleanly; server boot check passed)
- `tests/erpWorkflowRestructure.test.ts`: Passed (3/3 tests, including RBAC checks for `FRONT_DESK` -> `DISPATCH_DEPT`)
