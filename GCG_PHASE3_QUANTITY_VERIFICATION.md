# Giriraj City Garments — Phase 3 Quantity Verification Report

## Scope
Verification of individual dress quantity management across **BLOUSE** and **KURTHI & OTHERS** workflows without altering or removing the existing RED `BLOUSE` and BLUE `KURTHI` primary selection buttons in `src/pages/Page1Customer.tsx`.

## Verified Implementation

### 1. Primary Order-Type Selection Preserved
- `src/pages/Page1Customer.tsx`: Existing RED `BLOUSE` and BLUE `KURTHI` primary buttons remain intact.
- Selecting `BLOUSE` activates Blouse model selection and individual quantities.
- Selecting `KURTHI` activates Top Wear and Bottom Wear selection in the same flow, allowing Top-only, Bottom-only, or Top + Bottom orders.

### 2. Predefined Garment Lists (`src/data/orderIntakeGarments.ts`)
- **Blouse Models (`PREDEFINED_BLOUSE_MODELS`, 8 models)**:
  - Normal / 4-Dart Blouse, Princess Cut Blouse, Katori / Cup Cut Blouse, Cross Cut Blouse, Boat Neck Blouse, Collar / High Neck Blouse, Padded / Bridal Blouse, Saree Fall & Pico.
- **Top Wear (`PREDEFINED_TOP_WEAR`, 9 types)**:
  - Gagra Top, Skirt Top, Jean Top, Short Top, Long Top, Anarkali, Frock, Nighty (`requiresFullHeight: true`), Kurti.
- **Bottom Wear — Skirts (`PREDEFINED_BOTTOM_SKIRTS`, 4 types)**:
  - Mini Skirt, Knee-Length Skirt, 3/4 Length Skirt, Full Skirt.
- **Bottom Wear — Other Bottom Wear (`PREDEFINED_BOTTOM_OTHERS`, 8 types)**:
  - Salwar, Pattela, Punjabi, Parallel Pant, Narrow Pant, Bell Bottoms, Gathering, Palazzo.

### 3. Quantity Entry, Validation & Summary (`src/components/OrderIntakeGarmentSelector.tsx`, `src/data/orderIntakeGarments.ts`)
- Individual quantities are tracked per garment ID (`GarmentQuantityItem`) and never merged into a single aggregate counter.
- `OrderIntakeGarmentSelector.tsx` clamps selected garment numeric inputs to `>= 1` and displays an inline warning (`qtyWarning`) if a user attempts to clear or enter `< 1`, preventing negative or zero quantities on active items (unchecking sets quantity to `0` / removes from active selection).
- `computeOrderQuantitySummary` computes `totalBlouseQty`, `totalTopQty`, `totalBottomQty`, and `totalOrderQty` automatically.
- `server/repositories/orderRepository.ts` (`sanitizeGarmentQuantities` and `toOrderDTO`) sanitizes and persists individual garment quantities and `quantitySummary` on save and reload.
- `OrderContext.tsx` preserves `idempotencyKey` and `expectedUpdatedAt` on order submission to prevent duplicate order creation.

## Automated Verification
- `npx vitest run tests/orderIntakePhase1.test.ts -t "1\.|2\.|3\."`: **3 passed** (1 DB integration test skipped by filter).
- `npx vitest run tests/orderCuttingTypeRouting.test.ts -t "Unit"`: **3 passed** (4 DB integration tests skipped by filter).
