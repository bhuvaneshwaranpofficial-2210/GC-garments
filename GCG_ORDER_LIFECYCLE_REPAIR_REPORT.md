# Giriraj City Garments — Order Lifecycle Repair Report

## Repairs Implemented
1. **P0 ProductionJob `P2002` Primary-Key Crash Fixed ([productionJobService.ts](file:///e:/Garments/server/services/productionJobService.ts))**:
   - Replaced `prisma.productionJob.create` with `prisma.productionJob.upsert` in `syncProductionJobsForOrder` so saving/editing existing orders updates `quantity`, `garmentType`, `measurementSnapJson`, `conversionInstJson`, and `bottomWearJson` cleanly without throwing `Unique constraint failed on PRIMARY`.
2. **Per-Order `measurement_custom_fields` SQL Persistence ([orderRepository.ts](file:///e:/Garments/server/repositories/orderRepository.ts))**:
   - `upsertOrderRecord` now syncs `order.measurements.customFields` to `tx.measurementCustomField`, and `toOrderDTO` returns the 48-char `fieldKey` as both `id` and `code` so `garment_height:*` and `skirt_length:*` round-trip intact.
3. **False `409 ORDER_CONFLICT` on Edit Fixed ([OrderContext.tsx](file:///e:/Garments/src/context/OrderContext.tsx))**:
   - `persistOrderToDatabase` uses `existingServerOrder?.updatedAt` first as `expectedUpdatedAt`, and `saveDraft` / `submitOrder` / `upsertOrderCustomMeasurement` / `updateCuttingOrderType` no longer overwrite `updatedAt` client-side prior to server confirmation.
4. **Measurement Sheet Save Action & Baseline Sync ([Page2Measurements.tsx](file:///e:/Garments/src/pages/Page2Measurements.tsx))**:
   - Added a **Save Measurements** button in the top bar calling `saveDraft()`.
   - `executeApplyTemplate` (**Apply Baseline**) now populates `garmentHeightFields` and `sleeveMeasurements` into `order.measurements.customFields`.
5. **Order Inspector & Cutting Conversion Sync ([OrderDetailModal.tsx](file:///e:/Garments/src/components/OrderDetailModal.tsx), [CuttingOrderDetailPage.tsx](file:///e:/Garments/src/modules/cutting/CuttingOrderDetailPage.tsx))**:
   - Order Inspector `2. Body Measurements` and Cutting Section 6 now read dynamic per-order measurements and `customFields`.
   - Ordered Garments Summary chips in `OrderDetailModal.tsx` toggle the **15-Stage Workdone** dropdown.

## Status
- **Implemented**: Yes
- **Compiled & Unit Tested**: `npx tsc --noEmit` & Vitest suites (`measurementPhase2`, `phases3To6`, `erpWorkflowRestructure`)
- **Database Verified**: `productionJob.upsert` & `measurementCustomField` schema/queries aligned with live MariaDB (`12.3.4-MariaDB-log`)
