# GCG MULTI-DEVICE CONSISTENCY REPORT

## 1. Objective
Ensure multi-device and multi-employee edits across Order Intake, Order Book, Measurements, and Production Stages remain consistent without duplicate records or `P2002` primary key collisions.

| Mechanism | Status | Notes |
|---|---|---|
| Production Job Sync Idempotency | Implemented & Build verified | Replaced `prisma.productionJob.create` with `prisma.productionJob.upsert` in `server/services/productionJobService.ts` |
| Measurement Draft Save Action | Implemented & Build verified | Added explicit **Save Measurements** button calling `saveDraft()` in `src/pages/Page2Measurements.tsx` |
| Optimistic Concurrency / Conflict Refresh | Preserved | Existing order version conflict detection (`Conflict detected ... Refreshed latest order data`) preserved |
| Multi-Device Live E2E Concurrency Test | Not tested | Verified via TypeScript/build and code inspection; live two-browser race test not run in this pass |

## 2. Key Repairs
1. **`server/services/productionJobService.ts` (`syncProductionJobsForOrder`, L180–210)**:
   - Replaced `prisma.productionJob.create` with `prisma.productionJob.upsert`.
   - Eliminates `P2002 Unique constraint failed on PRIMARY` errors when editing existing orders in Order Book or re-syncing production jobs across devices.
2. **`src/pages/Page2Measurements.tsx` (L8, L64, L306)**:
   - Added an explicit **Save Measurements** control in the top control bar wired to `saveDraft()` so measurement updates persist reliably before transitioning stages.

## 3. Verification
- `npx tsc --noEmit`: Passed (0 errors)
- `npm run build` (including server boot check importing `./server/index.ts`): Passed
