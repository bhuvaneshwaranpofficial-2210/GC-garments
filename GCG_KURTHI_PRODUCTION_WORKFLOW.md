# GCG KURTHI Production Workflow (15 Stages)

**Repository:** `E:\Garments`  
**Implementation:** `KURTHI_WORKFLOW_STAGES` (`server/services/productionRegisterService.ts`) & `KURTHI_15_STAGES` (`server/services/productionWorkflowService.ts`)

---

## 1. Automatic Selection
Orders with `cuttingOrderType === 'KURTHI'` automatically load the KURTHI 15-stage workflow and the optional **Bottoms** work branch, hiding Blouse-only **Saree Falls** and **Blouse Embroidery**.

## 2. KURTHI 15-Stage Sequence

| No. | Stage ID | Stage Name | Description |
|---:|---|---|---|
| 1 | `ORDER_CONFIRMED` | Order Confirmed | Customer order confirmed |
| 2 | `MEASUREMENT_CONFIRMATION` | Measurement Confirmation | Measurements checked and confirmed |
| 3 | `FOLDING` | Folding | Required fabric folding completed |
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
| 14 | `READY_FOR_DISPATCH` | Ready for Dispatch | Order ready for dispatch or collection |
| 15 | `DISPATCHED` | Dispatched | Garment dispatched |
