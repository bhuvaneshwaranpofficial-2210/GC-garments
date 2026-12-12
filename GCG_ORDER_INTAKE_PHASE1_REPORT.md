# GCG Order Intake Phase 1 — Dress Category Selection & Quantity Management Report

**Status:** `IMPLEMENTED` & `TESTED` (unit tests, TypeScript, and full production build verified).

---

## 1. Existing Architecture Preserved
- **Primary Order Type Buttons (`src/pages/Page1Customer.tsx:555-615`)**: Existing `BLOUSE` and `KURTHI` workspace classification buttons remain completely untouched.
- **Measurement Sheet (`src/pages/Page2Measurements.tsx`)**, **Billing (`Page3BillingPayment.tsx`)**, **Customer Registration/Search**, **Order Numbering**, and **Production Stages** remain intact.
- **Database Schema**: Zero destructive migrations; reuses existing `Order.garmentQuantitiesJson` and `SiteContent` (`ERP_CUSTOM_GARMENT_TYPES`).

## 2. Changes Implemented

| Area | File | Summary |
|---|---|---|
| **Garment Registry & Summary Helpers** | `src/data/orderIntakeGarments.ts` | Defines `PREDEFINED_BLOUSE_MODELS` (8 models), `PREDEFINED_TOP_WEAR` (9 tops, with `Nighty` flagged `requiresFullHeight: true`), `PREDEFINED_BOTTOM_SKIRTS` (4 skirts), `PREDEFINED_BOTTOM_OTHERS` (8 bottom types), `computeOrderQuantitySummary`, and `validateCustomGarmentName`. |
| **Order Types** | `src/types/order.ts` | Extended `GarmentQuantityItem` with optional `section`, `subGroup`, and `requiresFullHeight`. |
| **Order Intake UI** | `src/components/OrderIntakeGarmentSelector.tsx` & `src/pages/Page1Customer.tsx` | Renders Blouse Model Selection + Quantity when `BLOUSE` is selected, and separate **Top Wear** + **Bottom Wear (Skirts & Other Bottom Wear)** sections when `KURTHI` is selected. Supports top-only, bottom-only, or combined selections, inline **Add Custom Type** with duplicate check, and a live **Order Summary** table (`Total Top Quantity`, `Total Bottom Quantity`, `Total Order Quantity`). |
| **Order Context** | `src/context/OrderContext.tsx` | Extended `addCustomGarmentCategory` to accept `section`, `subGroup`, `requiresFullHeight`, and `quantity` while remaining backward-compatible. |
| **Backend API & Persistence** | `server/routes/erpRoutes.ts`, `server/repositories/orderRepository.ts`, `src/services/api.ts` | Added `GET /api/erp/custom-garment-types` and `POST /api/erp/custom-garment-types` (duplicate check `409`), added `sanitizeGarmentQuantities` on order save, and computed `quantitySummary` in `toOrderDTO`. |
| **Automated Tests** | `tests/orderIntakePhase1.test.ts` | Unit + backend integration tests for all predefined lists, `Nighty` Full Height flag, quantity totals, custom garment validation/reuse, and order breakdown persistence. |

## 3. Verification Results
- `npx tsc --noEmit`: **PASS** (Exit Code `0`)
- `npx vitest run tests/orderIntakePhase1.test.ts -t "1\.|2\.|3\."`: **3 / 3 PASSED** (Test 4 DB integration requires live `TEST_DATABASE_URL` connectivity to `srv1189.hstgr.io:3306`)
- `npx vitest run tests/orderCuttingTypeRouting.test.ts -t "Unit"`: **3 / 3 PASSED**
- `npm run build` (`prisma generate && tsc && vite build` + server boot check): **PASS** (Exit Code `0`, 2,297 modules transformed)
