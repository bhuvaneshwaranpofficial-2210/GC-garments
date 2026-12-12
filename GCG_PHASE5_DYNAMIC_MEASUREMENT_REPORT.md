# Giriraj City Garments — Phase 5 Dynamic Measurement Report

## Scope
Dynamic garment-filtered measurement sheet behavior, per-order measurement persistence, completion indicators, and custom template flagging.

## Dynamic Rules Verified (`src/data/dynamicMeasurementEngine.ts`)

| Order Context | Displayed Master IDs | Sleeves (`SL1–SL5`) | Garment Heights / Skirt Lengths | Neck Guide (`22`, `23`) |
|---|---|---|---|---|
| `BLOUSE` | `1, 2, 3, 4, 8, 9, 10, 20, 22, 23` | Included | None | Shown (`showNeckHeightGuide: true`) |
| `TOP_ONLY` (Kurti & Others) | `1, 2, 3, 4, 5, 6, 7, 18, 19, 20` | Included | `garment_height:<id>` per top; Nighty uses `Full Height` | Hidden (`showNeckHeightGuide: false`) |
| `BOTTOM_ONLY` (Kurti & Others) | `6, 7, 19` | Excluded | `skirt_length:<id>` for predefined or custom `SKIRT` items | Hidden (`showNeckHeightGuide: false`) |
| `TOP_AND_BOTTOM` (Mixed) | `1, 2, 3, 4, 5, 6, 7, 18, 19, 20` | Included | Both `garment_height:<id>` and `skirt_length:<id>` | Hidden (`showNeckHeightGuide: false`) |

## Phase 5 Enhancements Implemented
1. **Per-Order Persistence (`src/context/OrderContext.tsx`, `src/pages/Page2Measurements.tsx`)**:
   - Added `upsertOrderCustomMeasurement(code, label, value)` to `OrderContext.tsx` storing order-specific `garment_height:<id>`, `skirt_length:<id>`, and sleeve values (`S1–S5`) directly in `order.measurements.customFields` (persisted by `server/repositories/orderRepository.ts` via `customFields`).
   - `Page2Measurements.tsx` reads `order.measurements.customFields` first (`getOrderCustomValue`), falling back to customer defaults (`linkedCustomer.longDressMeasurements`), so editing one order never overwrites another saved order's measurements.
2. **Selected Garments & Completion Strip (`src/pages/Page2Measurements.tsx`)**:
   - Displays all active garments with individual `× qty` badges and total piece count (`Order Garments (N pcs)`).
   - Displays a live completion counter (`filledTotalCount / totalExpectedInputs filled` and `missingTotalCount missing` badge).
3. **Custom Template Flagging (`src/data/dynamicMeasurementEngine.ts`, `src/pages/Page2Measurements.tsx`)**:
   - `buildDynamicMeasurementPlan` exposes `needsTemplateConfigLabels` for any custom garment with `measurementTemplate === 'NEEDS_CONFIG'`.
   - `Page2Measurements.tsx` renders an amber banner listing flagged custom garments.

## Automated Verification
- `tests/measurementPhase2.test.ts` (5/5 passed): Verified Blouse, all 9 Top Wear items (including Nighty Full Height), all 4 Skirts + 8 Other Bottoms, and multi-garment isolation.
- `tests/phases3To6.test.ts` (Tests 1–3 passed): Verified custom skirt length generation, `NEEDS_CONFIG` flag collection, and order-level precedence over customer defaults.
