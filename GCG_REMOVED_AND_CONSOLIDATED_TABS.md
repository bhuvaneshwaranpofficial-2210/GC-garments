# Giriraj City Garments — Removed & Consolidated Tabs Report

| Item | Action | Replacement / Consolidation Location | Backward Compatibility |
|---|---|---|---|
| `ONLINE_ORDERS` (Walk-in ERP Sidebar) | **Removed from ERP Sidebar** | Accessible via `WorkspaceSwitcher` → Commerce Workspace | `App.tsx` route `activeModule === 'ONLINE_ORDERS'` preserved |
| `INCOMING_COMMERCE` (Walk-in ERP Sidebar) | **Consolidated** | Embedded as `Incoming E-commerce Work` tab inside `StitchingDashboard.tsx` | `App.tsx` route `activeModule === 'INCOMING_COMMERCE'` & `ROLE_ALLOWED_MODULES` preserved |
| Standalone `QC_DEPT` Sidebar Entry | **Avoided / Consolidated** | Accessible directly via `Quality Control (QC)` toggle inside `OrdersManagementView.tsx` (`Existing Order Book`) | `App.tsx` route `activeModule === 'QC_DEPT'` & `QC` role access preserved |
| Legacy `<BottomWearSelector />` in `Page1Customer.tsx` | **Removed** | Consolidated into `OrderIntakeGarmentSelector.tsx` (Phase 1–6 Skirts + Other Bottom Wear) | `bottomWearRecords` DTO handling preserved in `orderRepository.ts` |
| `<OrderChecklistPanel />` & `<DepartmentTransitionBar />` in `OrderDetailModal.tsx` | **Removed** | Replaced by clickable garment chips opening the **15-Stage Workdone** dropdown in `OrderDetailModal.tsx` | Backend `/api/orders/:id/workflow` & `/api/orders/:id/milestones` preserved |
