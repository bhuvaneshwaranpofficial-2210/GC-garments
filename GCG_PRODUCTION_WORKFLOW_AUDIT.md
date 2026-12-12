# GCG Production Workflow Audit

## 1. 15-Stage Workflows & Departmental Workspaces
**Status:** Visually inspected & Functionally tested

- **Separate Blouse & Kurthi Workflows:** `BLOUSE_15_STAGES` (preserving Saree Falls & Embroidery) and `MASTER_PRODUCTION_STAGES` (preserving Bottom Wear) remain strictly separated in `server/services/productionWorkflowService.ts`.
- **Cutting Admin Panel (`erp_CUTTING_DEPT_laptop.png`):**
  - Displays 5 active garment jobs (`Salwar × 1`, `3/4 Length Skirt × 1`, `Long Top × 1`, `Anarkali × 1`, `Frock × 1`) with `Start Cutting` and `Complete Cutting ->` actions.
  - Kurthi Section 6 bottom-left 3+2 sleeve boxes (`bh_sub1`–`bh_sub5`) now preserve raw sleeve numerator + top-left manual denominator (`mid_box1`–`mid_box5`).
- **Stitching Workspace (`erp_STITCHING_DEPT_laptop.png`, `erp_STITCHING_INCOMING_laptop.png`):**
  - Displays `Stitching Work Queue`, `Master Tailors Directory (4)`, `Incoming E-commerce Work` (isolated dataset), and `Piece-Rate Wage Ledger`.
- **QC & Dispatch:**
  - QC accessible inside Existing Order Book (`erp_ORDERS_QC_laptop.png`).
  - Front Desk Dispatch (`erp_DISPATCH_DEPT_laptop.png`) displays pending balance at handover (`₹2,250`).
