# GIRIRAJ CITY GARMENTS — FINAL MEASUREMENT RULE CORRECTION

**Status:** `Implemented` · `Tested`  
**Date:** 2026-12-09  
**Printing Files Modified:** `0` (Strict non-printing scope preserved)

---

## 1. Root Cause of Discrepancy

A prior change in `src/data/dynamicMeasurementEngine.ts` had appended measurement IDs `22` (Front Neck Height) and `23` (Back Neck Height) to `TOP_WEAR_MEASUREMENT_IDS` and enabled `showNeckHeightGuide` for Top Wear orders. This conflicted with the approved Giriraj City Garments measurement specification.

## 2. Approved Measurement Mapping Restored

Centralized in `src/data/dynamicMeasurementEngine.ts`:

| Garment Category | Approved Body IDs | Sleeves | Garment-Specific Height / Length | Neck Height Guide (`neck-height-guide.png`) |
|---|---|---|---|---|
| **BLOUSE** | `1, 2, 3, 4, 8, 9, 10, 20, 22, 23` | All 5 (`SL1–SL5`) | None | **Shown** (`showNeckHeightGuide: true`) |
| **TOP WEAR** (9 types: Gagra Top, Skirt Top, Jean Top, Short Top, Long Top, Anarkali, Frock, Nighty, Kurti) | `1, 2, 3, 4, 5, 6, 7, 18, 19, 20` (**22 & 23 excluded**) | All 5 (`SL1–SL5`) | Individual height per top (`Nighty — Full Height` for Nighty) | **Excluded** (`showNeckHeightGuide: false`) |
| **BOTTOM WEAR** (4 skirts + 8 other bottoms) | `6, 7, 19` | None (`includeSleeves: false`) | Customer-specified length per selected skirt (`Mini`, `Knee-Length`, `3/4 Length`, `Full Skirt`) | **Excluded** (`showNeckHeightGuide: false`) |

## 3. Code & Test Changes

- `src/data/dynamicMeasurementEngine.ts`:
  - Restored `TOP_WEAR_MEASUREMENT_IDS = [1, 2, 3, 4, 5, 6, 7, 18, 19, 20] as const`.
  - Restricted `showNeckHeightGuide` and the `neck-height-guide.png` reference image strictly to `cuttingOrderType === 'BLOUSE'`.
- `tests/measurementPhase2.test.ts`: Updated Top Wear assertions to verify `22`, `23`, and `neck-height-guide.png` are excluded and required count for Anarkali + Mini Skirt is `17` (`10 body + 1 top height + 1 skirt length + 5 sleeves`).
- `tests/phases3To6.test.ts`: Verified `neck-height-guide.png` is present on Blouse and absent on Top-only, Bottom-only, and Mixed Kurthi orders.
- `tests/erpWorkflowRestructure.test.ts`: Verified `22` and `23` are excluded and `showNeckHeightGuide === false` on Top Wear.

## 4. Verification Evidence

Executed `npx vitest run tests/measurementPhase2.test.ts tests/phases3To6.test.ts tests/erpWorkflowRestructure.test.ts`:
- `tests/erpWorkflowRestructure.test.ts`: **3/3 passed**
- `tests/phases3To6.test.ts`: **4/4 passed**
- `tests/measurementPhase2.test.ts`: **7/7 passed**
- **Total:** **14/14 passed** (historical measurement records untouched; zero printing files modified).
