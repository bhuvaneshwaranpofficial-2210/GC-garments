# GIRIRAJ CITY GARMENTS — BOTTOM MEASUREMENT REFERENCE AUDIT

**Status:** `Implemented` · `Tested` (Screen UI & engine audited; printing untouched)  
**Date:** 2026-12-09

---

## 1. Approved Bottom Wear Measurement Rules (`src/data/dynamicMeasurementEngine.ts`)

| Bottom Wear Group | Garments | Active Body IDs | Sleeves | Skirt-Specific Length Field | Neck Height Guide |
|---|---|---|---|---|---|
| **Skirts (4)** | Mini Skirt, Knee-Length Skirt, 3/4 Length Skirt, Full Skirt | `6` (Waist), `7` (Seating/Butt), `19` (Bottom Height) | Excluded | Individual customer-specified length per selected skirt (`skirt_length:<id>`) — **never hardcoded** | Excluded |
| **Other Bottoms (8)** | Salwar, Pattela, Punjabi, Parallel Pant, Narrow Pant, Bell Bottoms, Gathering, Palazzo | `6` (Waist), `7` (Seating/Butt), `19` (Bottom Height) | Excluded | None | Excluded |

## 2. Reference Diagram Asset Audit (`public/images/`)

- `public/images/measurement-reference-diagram.png`: Present (`FULL BODY MEASUREMENT` with markers `06`, `07`, `19`). Used in `BOTTOM_ONLY` mode with alt text `'Bottom & Skirt Measurement Reference Diagram (06, 07, 19)'`.
- `public/images/neck-height-guide.png`: **Strictly excluded** from `BOTTOM_ONLY`, `TOP_ONLY`, and `TOP_AND_BOTTOM` modes (shown for `BLOUSE` only).
- **Dedicated Standalone Skirt-Length Diagram Asset:** Not currently present in `public/images/`. `buildDynamicMeasurementPlan` explicitly surfaces `missingDedicatedDiagramNote` in `BOTTOM_ONLY` mode:
  > *"Dedicated standalone Skirt/Bottom-only diagram asset is not present in public/images/; displaying master reference diagram (Markers 06, 07, 19)."*
- **Recommendation (Non-Blocking):** When an approved boutique-illustrated standalone Bottom/Skirt length diagram (marking Mini, Knee-Length, 3/4, and Full Skirt cut lines) is supplied by GCG, upload it to Backblaze B2 (`measurement-reference/skirts/`) and wire its asset reference into `buildDynamicMeasurementPlan` for `BOTTOM_ONLY` mode.
