# Giriraj City Garments — Phase 6 Measurement Printout Report

## Scope
Verification of `src/components/print/CustomerMeasurementPrint.tsx` for garment-filtered A4 measurement printouts, selected garment & quantity display, order-level value precedence, and Blouse-only neck guide gating.

## Verified Printout Behavior (`src/components/print/CustomerMeasurementPrint.tsx`)

1. **Order-Level Precedence (`extractMeasurementPrintInput`)**:
   - Loads `customer.longDressMeasurements` as baseline defaults.
   - Overlays non-empty `order.measurements[m.orderField]` values so order-specific body measurements override customer defaults.
   - Overlays `order.measurements.customFields` (keyed by `cf.code || cf.id`) so order-specific `garment_height:<id>`, `skirt_length:<id>`, and sleeve values (`S1–S5`) take precedence on that order's printout.

2. **Selected Garments & Quantities Strip (`buildMeasurementPrintoutHTML`)**:
   - When `dynamicPlan.selectedGarmentsSummary.length > 0`, renders a compact strip above the measurement table showing total pieces and each selected garment with its quantity (e.g., `Selected Garments (4 pcs): Kurti × 2 · Mini Skirt × 2`).

3. **Filtered Rows & Reference Diagrams (`buildMeasurementPrintoutHTML`)**:
   - **Blouse**: Prints only `1, 2, 3, 4, 8, 9, 10, 20, 22, 23` + `SL1–SL5`, and includes `neck-height-guide.png`.
   - **Top Wear**: Prints `1, 2, 3, 4, 5, 6, 7, 18, 19, 20` + per-top `garment_height:<id>` (with `Nighty — Full Height`) + `SL1–SL5`, and excludes `22`, `23`, and `neck-height-guide.png`.
   - **Bottom Wear (only)**: Prints `6, 7, 19` + `skirt_length:<id>` for skirts, excludes sleeves and `neck-height-guide.png`.
   - **Mixed (Top + Bottom)**: Prints Top Wear body rows + per-top heights + skirt lengths + `SL1–SL5`, and excludes `neck-height-guide.png`.
   - **Blank Master Chart** (`printBlankMeasurementForm()`): Preserves full master chart (`1–23`, `T1–T7`, `SL1–SL5`, and both diagrams) when no order context is passed.

## Automated Verification
- `tests/measurementPhase2.test.ts` Test 5 & `tests/phases3To6.test.ts` Tests 3–4 passed.
