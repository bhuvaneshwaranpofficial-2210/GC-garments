# GCG Dynamic Measurement Implementation

**Status:** `IMPLEMENTED` & `TESTED` (UI + Engine + Printout).

---

## 1. Centralized Mapping Engine (`src/data/dynamicMeasurementEngine.ts`)
- `BLOUSE_MEASUREMENT_IDS = [1, 2, 3, 4, 8, 9, 10, 20, 22, 23]` + all 5 sleeve categories (`SL1–SL5`) + `showNeckHeightGuide = true`.
- `TOP_WEAR_MEASUREMENT_IDS = [1, 2, 3, 4, 5, 6, 7, 18, 19, 20]` + all 5 sleeve categories (`SL1–SL5`) + per-garment height fields (`garment_height:<id>`, with `Nighty — Full Height` flagged `isFullHeight = true`) + `showNeckHeightGuide = false` (strictly excludes `22` and `23`).
- `BOTTOM_WEAR_MEASUREMENT_IDS = [6, 7, 19]` + customer-specified skirt length fields (`skirt_length:<id>`) for the 4 skirt types only + `includeSleeves = false` + `showNeckHeightGuide = false`.

## 2. Dynamic Sheet (`src/pages/Page2Measurements.tsx`)
- Computes `plan = buildDynamicMeasurementPlan(order.cuttingOrderType, order.garmentQuantities)`.
- Renders only `plan.bodyMeasurements`, independent per-garment height / skirt-length inputs (keyed by `garment_height:<id>` and `skirt_length:<id>` so multiple garments never overwrite each other), and sleeves only when `plan.includeSleeves` is true.
- Preserves existing unit toggle (`in`/`cm`), slash measurement validation (`07`, `20`, `S1–S5`), `Apply Baseline` (scoped to active `plan`), and `Clear`.
