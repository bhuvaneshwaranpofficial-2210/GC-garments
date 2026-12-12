# Giriraj City Garments — Phase 6 Reference Image Mapping Report

## Visual Audit of Existing Image Assets (`public/images/`)

Both actual PNG assets in `public/images/` were visually inspected:

1. **`public/images/measurement-reference-diagram.png`**:
   - **Left panel ("FULL BODY MEASUREMENT")**: Front silhouette displaying markers `1–7` (width/circumference markers), `9–18` (vertical body/top length markers), and `19` (Bottom Height).
   - **Right panel ("SLEEVE + ARM HOLE MEASUREMENT")**: Side/sleeve view displaying `8` (Blouse Height), `20` (Armhole), and `SL1–SL5` (sleeve length/round markers).
   - **Mapping**: Master reference diagram shown across `BLOUSE`, `TOP_ONLY`, `BOTTOM_ONLY`, and `TOP_AND_BOTTOM` modes (`appliesTo: 'ALL'`).

2. **`public/images/neck-height-guide.png`**:
   - **Three upper-body panels**: Left front (`10` SH to Lower Chest, `09` SH to Centre), middle front (`22` Front Neck Height), right back (`23` Back Neck Height).
   - **Mapping**: Strictly **Blouse-only** (`appliesTo: 'BLOUSE'`). Markers `09`, `10`, `22`, and `23` belong exclusively to `BLOUSE_MEASUREMENT_IDS`.
   - **Gating**: `LongDressIllustration` (`src/public-site/LongDressIllustration.tsx`) and `buildApprovedMeasurementDiagramSVG` enforce `showNeckHeightGuide === true` only for `BLOUSE` (and blank master charts with no dynamic context). Top Wear, Bottom Wear, and Mixed orders set `showNeckHeightGuide: false`.

## Missing Diagram Assets (Explicitly Documented, Not Fabricated)
- No standalone **Bottom-only** or **Skirt-only** diagram PNG exists in `public/images/`.
- When `mode === 'BOTTOM_ONLY'`, `buildDynamicMeasurementPlan` sets `missingDedicatedDiagramNote` to inform staff that no standalone Skirt/Bottom-only diagram asset is present in `public/images/` and displays the master reference diagram (Markers `06`, `07`, `19`).
- No placeholder or fabricated diagram images were created.
