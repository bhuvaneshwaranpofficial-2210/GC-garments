# Giriraj City Garments — Production Workflow Repair Report

## Preserved Separate Workflows (`server/services/productionWorkflowService.ts`)
- **Blouse 15-Stage Workflow (`BLOUSE_15_STAGES`)**: Preserved intact with Saree Falls & Embroidery segregation branches.
- **Kurthi 15-Stage Workflow (`MASTER_PRODUCTION_STAGES`)**: Preserved intact with Bottom Wear branch.

## Repairs Completed
1. **Stitching Workspace Added to Sidebar & Consolidated ([SidebarNav.tsx](file:///e:/Garments/src/components/SidebarNav.tsx), [StitchingDashboard.tsx](file:///e:/Garments/src/modules/stitching/StitchingDashboard.tsx))**:
   - Restored `Stitching Workspace` (`STITCHING_DEPT`) under `PRODUCTION` with live `stitchingCount` badge.
   - Added `Incoming E-commerce Work` tab inside `StitchingDashboard.tsx` rendering `<IncomingCommerceWorkView />` strictly separated from walk-in ERP datasets.
2. **QC Consolidated into Existing Order Book ([OrdersManagementView.tsx](file:///e:/Garments/src/modules/orders/OrdersManagementView.tsx))**:
   - Added `Quality Control (QC)` workspace toggle inside `OrdersManagementView.tsx` rendering `<QCDashboard />`.
3. **15-Stage Workdone in Order Inspector ([OrderDetailModal.tsx](file:///e:/Garments/src/components/OrderDetailModal.tsx))**:
   - Clicking any garment chip in `Ordered Garments Summary` opens the 15-stage checklist with inline note input and `Mark Done` calling `POST /api/orders/:orderId/workflow/complete-stage`.
4. **Cutting Section 6 Dynamic Sync ([CuttingOrderDetailPage.tsx](file:///e:/Garments/src/modules/cutting/CuttingOrderDetailPage.tsx))**:
   - Left table and `GT–FH` / `S1–S5` conversion defaults now pull from `buildDynamicMeasurementPlan` and `order.measurements.customFields`.
