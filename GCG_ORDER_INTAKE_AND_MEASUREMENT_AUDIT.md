# GCG Order Intake & Measurement Audit

## 1. Order Intake Preservation & Upgrades
**Status:** Functionally tested & Visually inspected

- **Primary Category Buttons:** Red `BLOUSE` and Blue `KURTHI` buttons preserved intact in `Page1Customer.tsx` (`erp_FRONT_DESK_laptop.png`, `erp_FRONT_DESK_mobile.png`).
- **Predefined Garments:** 8 Blouse models, 9 Top Wear types (with Nighty `Full Height`), 4 Skirts + 8 Other Bottom Wear types, plus Custom Garment Types preserved.
- **Dynamic Measurement Engine (`src/data/dynamicMeasurementEngine.ts`):**
  - `BLOUSE`: `1, 2, 3, 4, 8, 9, 10, 20, 22, 23` + `SL1–SL5` sleeves + `neck-height-guide.png`.
  - `TOP_WEAR` / `KURTHI`: `1, 2, 3, 4, 5, 6, 7, 18, 19, 20, 22, 23` (Front Neck & Back Neck enabled for all tops) + `SL1–SL5` sleeves + garment-specific height (`Nighty — Full Height`) + `neck-height-guide.png`.
  - `BOTTOM_ONLY`: `6, 7, 19` + customer-specified skirt length (no sleeves, no neck guide).
- **Mandatory Gate & Auto-Save:**
  - `getMissingRequiredMeasurements` enforces all active measurements before Step 2 → Step 3 (`OrderContext.nextStep()`).
  - `Page2Measurements.tsx` debounced auto-save (`800ms`) + `Save Measurements` button persists edits silently without overwriting live typing.
- **Cutting Card Measurement Isolation:** `getGarmentSpecificMeasurementChips` ensures Bottom Wear cards never display Top/Blouse measurements and Top Wear cards never display `Bottom Height`.
