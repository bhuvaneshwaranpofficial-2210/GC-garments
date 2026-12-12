# GCG ERP Workflow Audit

## 1. Sidebar & Navigation Verification
**Status:** Visually inspected & Functionally tested

All 13 approved ERP navigation entries render cleanly in `SidebarNav.tsx`:
1. `+ New Order` (`FRONT_DESK`) — role-gated
2. `Dashboard` (`OVERVIEW`)
3. `Customer Management` (`CUSTOMERS`)
4. `Existing Order Book` (`ORDERS`) — includes embedded `Quality Control (QC)` workspace toggle (`erp_ORDERS_QC_laptop.png`)
5. `Cutting Admin Panel` (`CUTTING_DEPT`)
6. `Stitching Workspace` (`STITCHING_DEPT`) — includes embedded `Incoming E-commerce Work` tab (`erp_STITCHING_INCOMING_laptop.png`)
7. `Front Desk (Dispatch)` (`DISPATCH_DEPT`)
8. `Customer Communication` (`CUSTOMER_COMMUNICATION`)
9. `Employee Management` (`TAILORS`)
10. `Accounts & Finance` (`ACCOUNTS`)
11. `Business Reports` (`REPORTS`)
12. `Worker Management` (`WORKER_MANAGEMENT`)
13. `Settings` (`SETTINGS`)

## 2. Dataset Separation & Lifecycle Integrity
- Walk-in ERP orders (`orders`, `2` records) and e-commerce orders (`commerce_orders`, `1` record) remain separated.
- Provisional estimate vs Stage 13 Final Billing separation preserved.
- Business Reports (`erp_REPORTS_laptop.png`) displays real MariaDB figures (`TOTAL ORDERS: 2`, `GROSS BILLED: ₹2,250`, `AMOUNT COLLECTED: ₹0`, `OUTSTANDING BALANCE: ₹2,250`, `EXPENSES: ₹0`, `NET PROFIT: ₹0`).
