# GCG BLOUSE Segregation Branches (Saree Falls & Blouse Embroidery)

**Implementation:** `WorkBranchState` (`SAREE_FALLS`, `BLOUSE_EMBROIDERY`) in `server/services/productionRegisterService.ts`, rendered in `ProductionRegisterView.tsx`, `CuttingOrderDetailModal.tsx`, and `ProductionTimelineModal.tsx`.

---

## 1. Independent Branch Model
Inside BLOUSE Stage 3 (**Segregation**), two independent optional branches are tracked:
- **Branch A:** `SAREE_FALLS` (Saree Falls)
- **Branch B:** `BLOUSE_EMBROIDERY` (Blouse Embroidery)

Supported statuses: `NOT_REQUIRED`, `PENDING`, `IN_PROGRESS`, `COMPLETED`, `ON_HOLD`.

Each branch records:
- `assignedEmployee`
- `startedAt` & `completedAt` (server timestamps)
- `completedBy` (authenticated employee)
- `quantity`
- `remarks`
- Append-only `history[]`

## 2. Gate & Policy Rules
- Neither branch is forced mandatory by default (`BRANCH_CONFIGURE` toggles `required`).
- Completing Stage 3 (`SEGREGATION`), initiating Stitching Handover (`HANDOVER_INITIATE`), or auto-archiving (`canAutoArchive`) is blocked (`400 BRANCH_INCOMPLETE`) until every **required** branch is `COMPLETED`.
- Attempting to configure or update `BOTTOMS` on a `BLOUSE` order is rejected with `400 INVALID_BRANCH_FOR_GARMENT`.
- Branch updates remain internal (`internalOnly: true`) and do not trigger customer WhatsApp messages.
