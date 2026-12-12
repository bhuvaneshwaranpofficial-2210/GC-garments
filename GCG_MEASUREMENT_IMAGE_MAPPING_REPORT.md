# GCG Measurement Image Mapping Report

| Workflow Mode | Reference Images Displayed | Status |
|---|---|---|
| **BLOUSE** | `/images/measurement-reference-diagram.png?v=16` + `/images/neck-height-guide.png?v=6` | `IMPLEMENTED` & `TESTED` |
| **TOP_ONLY / TOP_AND_BOTTOM** | `/images/measurement-reference-diagram.png?v=16` (`neck-height-guide.png` hidden) | `IMPLEMENTED` & `TESTED` |
| **BOTTOM_ONLY** | `/images/measurement-reference-diagram.png?v=16` (`neck-height-guide.png` hidden) + notice documenting no standalone skirt/bottom-only diagram asset exists in `public/images/` | `IMPLEMENTED` / `IMAGE_ASSET_MISSING` (standalone bottom-only diagram not present; master reference diagram reused cleanly without distortion) |

Updated `src/public-site/LongDressIllustration.tsx` (`LongDressIllustration` & `buildApprovedMeasurementDiagramSVG`) with `showNeckHeightGuide?: boolean` so blouse-only front/back neck height diagrams never appear on Top Wear or Bottom Wear sheets or printouts.
