# Giriraj City Garments — Feature Preservation Matrix

| Feature / Module | Existing Implementation | Business Purpose | Preservation Action | Verification |
|---|---|---|---|---|
| Public Homepage | `src/public-site/HomePage.tsx` | Luxury storefront landing | Preserved layout; normalized `productId`/`price` mapping | `publicWebsiteRedesign.test.ts` + Browser QA |
| 8 Product Categories & Shop | `ShopPage.tsx`, `CollectionDetailPage.tsx`, `readyToWearRoutes.ts` | Ready-to-wear discovery | Preserved all 8 GCG categories & `costPrice` stripping | `phase2ReadyToWear.test.ts`, `ecommerceCatalog.test.ts` |
| Custom Tailoring & Design Studio | `TailoringPage.tsx`, `DesignStudioPage.tsx`, `tailoringWorkflowRoutes.ts` | Bespoke orders & 50%/100% quotes | Preserved stages 03–03G and pricing rules | `phase3CustomTailoring.test.ts`, `phase3DesignStudio.test.ts` |
| Walk-in ERP & Order Book | `OrdersManagementView.tsx`, `erpRoutes.ts` | Central order & measurement book | Preserved lifecycle (`NEW` -> `DELIVERED`, `ON_HOLD`) & A4 printouts | `e2eBusinessWorkflow.test.ts`, `workflow.test.ts` |
| Cutting Admin & Printouts | `CuttingDashboard.tsx`, `CustomerBookingFormPrint.tsx` | FC/FH/SH/AH/BH/S1–S5 & 3 A4 copies | Preserved conversion logic and print formatting | `stitchingJobCardPrint.test.ts` |
| Smart Production, QC & Rework | `productionWorkflowRoutes.ts`, `QCDashboard.tsx`, `ProductionJobsPanel.tsx` | 15-stage tracking, P1–P3 priority, QC | Preserved milestone progression & non-destructive rework | `smartProductionWorkflow.test.ts` |
| Employees & Branches | `TailorMasterView.tsx`, `BranchManagementView.tsx` | Staff & multi-branch ops | Preserved branch isolation & staff records | `erpWorkflowCompletion.test.ts` |
| Accounts, Reports & Activity Logs | `AccountsView.tsx`, `ReportsView.tsx`, `ActivityLogsView.tsx` | Real financial & audit analytics | Preserved genuine DB-backed metrics | `commerceOperations.test.ts`, `phase5AdvancedFeatures.test.ts` |
| Cross-Device Sync & Auth | `server/middleware/auth.ts`, `commerceAuth.ts` | Multi-device authoritative sync | Preserved isolated cookies & server-side `billNo` allocator | `mysqlCrossDeviceSync.test.ts`, `phase9SeparationAuth.test.ts` |
