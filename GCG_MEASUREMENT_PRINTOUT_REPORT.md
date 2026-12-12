# GCG Measurement Printout Report

**Updated File:** `src/components/print/CustomerMeasurementPrint.tsx` (`IMPLEMENTED` & `TESTED`).

- `extractMeasurementPrintInput` now passes `cuttingOrderType` and `garmentQuantities` from the active order.
- `buildMeasurementPrintoutHTML` computes `buildDynamicMeasurementPlan` when order context is present:
  - **Blouse Printout**: Prints `1, 2, 3, 4, 8, 9, 10, 20, 22, 23` + `SL1–SL5` + `measurement-reference-diagram.png` + `neck-height-guide.png` (excludes Top/Bottom heights).
  - **Top Wear Printout**: Prints `1, 2, 3, 4, 5, 6, 7, 18, 19, 20` + each selected top's height (and `Nighty — Full Height` when applicable) + `SL1–SL5` + `measurement-reference-diagram.png` (excludes `22`, `23`, and `neck-height-guide.png`).
  - **Bottom Wear Printout**: Prints `6, 7, 19` + customer-specified skirt lengths (`skirt_length:<id>`) + `measurement-reference-diagram.png` (excludes blouse/top/sleeve rows and `neck-height-guide.png`).
- Preserves A4 portrait print layout and legacy full-chart fallback when invoked without order context.
