# GCG BLOUSE Production Workflow (15 Stages)

**Repository:** `E:\Garments`  
**Implementation:** `BLOUSE_WORKFLOW_STAGES` (`server/services/productionRegisterService.ts`) & `BLOUSE_15_STAGES` (`server/services/productionWorkflowService.ts`)

---

## 1. Automatic Selection
Orders with `cuttingOrderType === 'BLOUSE'` automatically load the BLOUSE 15-stage workflow and BLOUSE-only Segregation branches (**Saree Falls** and **Blouse Embroidery**), hiding Kurthi-only **Bottoms**.

## 2. BLOUSE 15-Stage Sequence

| No. | Stage ID | Stage Name | Description |
|---:|---|---|---|
| 1 | `ORDER_CONFIRMED` | Order Confirmed | Customer order successfully confirmed |
| 2 | `MEASUREMENT_CONFIRMATION` | Measurement Confirmation | Measurements checked and confirmed |
| 3 | `SEGREGATION` | Segregation | Separate and organise required garment work (Saree Falls & Embroidery) |
| 4 | `PATTERN_MARKING` | Pattern Marking | Pattern marking completed |
| 5 | `PATTERN_CUTTING` | Pattern Cutting | Pattern cutting completed |
| 6 | `MAIN_CUTTING_DESIGNING` | Main Cutting & Designing | Main fabric cutting and designing completed |
| 7 | `ADDING_ACCESSORIES` | Adding Accessories | Required accessories added |
| 8 | `READY_FOR_STITCHING` | Ready for Stitching | Cutting and preparation completed |
| 9 | `SENT_FOR_STITCHING` | Sent for Stitching | Garments handed over for stitching |
| 10 | `STITCHING_COMPLETED` | Stitching Completed | Stitching work completed |
| 11 | `QUALITY_CONTROL` | Quality Control (QC) | Quality inspection |
| 12 | `PACKING` | Packing | Garment packing completed |
| 13 | `FINAL_BILLING` | Final Billing | Final bill generated |
| 14 | `READY_FOR_DISPATCH` | Ready for Dispatch | Order ready for collection or dispatch |
| 15 | `DISPATCHED` | Dispatched | Garment dispatched |

## 3. Preserved Measurement & Conversion Rules
- Blouse conversion fields (`FC`, `FH`, `SH`, `AH`, `BH`, `S1–S5`), Neck Height `20`/`21`, and A4/A6 print layouts are completely preserved.
