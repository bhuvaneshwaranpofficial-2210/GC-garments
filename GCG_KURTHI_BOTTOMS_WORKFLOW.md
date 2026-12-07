# GCG KURTHI Bottoms Work Branch

**Implementation:** `WorkBranchState` (`BOTTOMS`) in `server/services/productionRegisterService.ts`.

---

## 1. Optional 15-Stage-Preserving Branch
For `KURTHI` orders, **Bottoms** is tracked as an optional preparation work branch rather than a 16th stage, preserving the 15-stage Kurthi sequence.

Supported statuses: `NOT_REQUIRED`, `PENDING`, `IN_PROGRESS`, `COMPLETED`, `ON_HOLD`.

## 2. Gate & Separation Rules
- When `required === false`, Bottoms is marked `NOT_REQUIRED` and does not block Stage 3 (`FOLDING`) or Stitching Handover.
- When `required === true`, Stage 3 (`FOLDING`), `HANDOVER_INITIATE`, and automatic archival are blocked (`400 BRANCH_INCOMPLETE`) until Bottoms is `COMPLETED`.
- Attempting to configure `SAREE_FALLS` or `BLOUSE_EMBROIDERY` on a `KURTHI` order is rejected with `400 INVALID_BRANCH_FOR_GARMENT`.
- Bottoms updates remain internal and do not send separate customer WhatsApp notifications.
