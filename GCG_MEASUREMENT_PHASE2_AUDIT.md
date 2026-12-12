# GCG Measurement Phase 2 Audit

**Status:** `IMPLEMENTED` & `TESTED` (unit & printout rendering tests, TypeScript, and production build verified; live DB integration tests require external `srv1189.hstgr.io` connectivity).

---

## 1. Existing Measurement Master Data (`src/data/longDressMeasurements.ts`)

| # / Code | Key | Label | Order Field |
|---|---|---|---|
| `01` | `shoulder` | Shoulder | `shoulder` |
| `02` | `upperChest` | Upper Chest | `upperBust` |
| `03` | `lowerChest` | Lower Chest | `bust` |
| `04` | `upperHip` | Upper Hip | `underBust` |
| `05` | `lowerHip` | Lower Hip | `lowerWaist` |
| `06` | `waist` | Waist | `waist` |
| `07` | `seating` | Seating (Butt) | `hip` |
| `08` | `blouseHeight` | Blouse Height | `blouseLength` |
| `09` | `shLowerChest` | SH to Centre | `shLowerChest` |
| `10` | `shUpperHip` | SH to Lower Chest | `shUpperHip` |
| `18` | `bodyHeight` | Full Height | `topLength` |
| `19` | `bottomHeight` | Bottom Height | `bottomLength` |
| `20` | `armhole` | Armhole | `armhole` |
| `22` | `frontNeckHeight` | Front Neck Height | `frontNeckDepth` |
| `23` | `backNeckHeight` | Back Neck Height | `backNeckDepth` |

- **Existing Sleeve Definitions (`SLEEVE_CATEGORY_REFERENCES`)**: `SL1` (`S1` — Mega Sleeve), `SL2` (`S2` — 1/4 Sleeve), `SL3` (`S3` — Elbow Sleeve), `SL4` (`S4` — 3/4 Sleeve), `SL5` (`S5` — Full Sleeve).
- **Existing Top References (`TOP_TYPE_REFERENCES`)**: `11` (`T1` Gagra Top), `12` (`T2` Skirt Top), `13` (`T3` Jean Top), `14` (`T4` Kurthi), `15` (`T5` Short Top), `16` (`T6` Long Top), `17` (`T7` Anarkali or Frock).
- **Existing Reference Images (`public/images/`)**: `measurement-reference-diagram.png` and `neck-height-guide.png`.

## 2. Pre-Change Gaps Identified
- `Page2Measurements.tsx` rendered all 15 `MAIN_BODY_MEASUREMENTS`, all 7 `TOP_TYPE_REFERENCES`, all 5 `SLEEVE_CATEGORY_REFERENCES`, and both diagrams regardless of whether `BLOUSE`, `TOP_WEAR`, or `BOTTOM_WEAR` was selected.
- `Nighty` lacked a dedicated `Full Height` field, skirts lacked individual customer-specified length fields, and `CustomerMeasurementPrint.tsx` always printed the entire master chart including `neck-height-guide.png`.
