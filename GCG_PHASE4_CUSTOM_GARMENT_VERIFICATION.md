# Giriraj City Garments — Phase 4 Custom Garment Verification Report

## Scope
Verification of **Add Custom Type** workflow, subgroup classification, measurement template assignment, backend RBAC enforcement, and persistence across orders.

## Implemented & Verified Components

### 1. Data Model & Validation (`src/types/order.ts`, `src/data/orderIntakeGarments.ts`)
- Added `CustomGarmentMeasurementTemplate` (`'BLOUSE' | 'TOP_WEAR' | 'BOTTOM_WEAR' | 'SKIRT' | 'NEEDS_CONFIG'`) to `src/types/order.ts` (`GarmentQuantityItem.measurementTemplate`) and `src/data/orderIntakeGarments.ts` (`CustomGarmentTypeRecord.measurementTemplate`).
- `validateCustomGarmentName` validates length (`2–60` characters), normalizes whitespace, and prevents duplicate names against predefined and existing custom garments.

### 2. Backend Endpoint & RBAC (`server/routes/erpRoutes.ts`, `src/services/api.ts`)
- `GET /api/erp/custom-garment-types` (`requireAuth`, `requireStaff`): returns saved custom garment records from `SiteContent` key `ERP_CUSTOM_GARMENT_TYPES`.
- `POST /api/erp/custom-garment-types` (`requireAuth`, `requireStaff`, `requirePermission('create')`):
  - Enforces `'create'` permission via `requirePermission('create')` from `server/middleware/auth.ts`.
  - Rejects duplicates with HTTP `409` and invalid names with HTTP `400`.
  - Validates and persists `section` (`BLOUSE` | `TOP_WEAR` | `BOTTOM_WEAR`), `subGroup` (`BLOUSE` | `TOP` | `SKIRT` | `OTHER_BOTTOM`), and `measurementTemplate` (`BLOUSE` | `TOP_WEAR` | `BOTTOM_WEAR` | `SKIRT` | `NEEDS_CONFIG`).
- `src/services/api.ts`: `createCustomGarmentType` passes `subGroup` and `measurementTemplate`.

### 3. UI & Order State (`src/components/OrderIntakeGarmentSelector.tsx`, `src/context/OrderContext.tsx`)
- `Add Custom Type` form supports:
  - Custom Garment Name input.
  - Category selector (`TOP_WEAR` | `BOTTOM_WEAR` when not in `BLOUSE` mode).
  - Bottom Wear Subgroup selector (`SKIRT` | `OTHER_BOTTOM`) when `BOTTOM_WEAR` is selected.
  - Measurement Template selector (`BLOUSE`, `TOP_WEAR`, `BOTTOM_WEAR`, `SKIRT`, or `NEEDS_CONFIG` / "Flag for Template Config").
- Custom `SKIRT` items render under **A. Skirt Types**; custom `OTHER_BOTTOM` items render under **B. Other Bottom Wear**.
- `OrderContext.tsx` (`addCustomGarmentCategory`) preserves `section`, `subGroup`, `isCustom`, `requiresFullHeight`, and `measurementTemplate` on `order.garmentQuantities`.

## Automated Verification
- `tests/phases3To6.test.ts` Test 1 & Test 2 verified custom `SKIRT` subgroup length field generation and `NEEDS_CONFIG` flagging.
- Live PostgreSQL/MariaDB persistence for `POST /api/erp/custom-garment-types`: `NOT_TESTED (offline sandbox — remote MariaDB srv1189.hstgr.io:3306 unreachable)`.
