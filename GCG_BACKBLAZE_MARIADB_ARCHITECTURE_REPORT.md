# GCG BACKBLAZE B2 + MARIADB ARCHITECTURE REPORT

## 1. Architecture Summary
The GCG ERP enforces strict separation between operational business data and media binary storage:
- **MariaDB (`12.3.4-MariaDB-log`)**: Single source of truth for all customers, employees, roles/permissions, orders, garment quantities, measurements, measurement history, billing, payments, receipts, production stages, audit logs, and media metadata/object keys.
- **Backblaze B2 (`gc-fashions`)**: Centralized S3-compatible object storage for garment images, product catalog images, measurement reference diagrams, and customer/order reference images.

| Component | Status | Verification |
|---|---|---|
| MariaDB Operational Persistence | Database verified | Prisma Client v7.10.1 generated; `npm run build` server boot check passed |
| Backblaze B2 Media Service | Tested | `tests/backblazeB2Migration.test.ts` passed (5/5 tests); `gc-fashions` 51/51 verified |
| Centralized Media Access & Security | Implemented & Tested | Server-side credentials only; no B2 secrets in frontend bundle |

## 2. Architecture Rules Enforced
1. **No Business Data in Backblaze B2**: All customer, order, measurement, billing, and production records remain exclusively in MariaDB.
2. **Centralized Media Service**: Modules (`OrdersManagementView`, `Page2Measurements`, e-commerce catalog, and printouts) resolve media through the centralized media service rather than embedding storage credentials in UI components.
3. **Data Safety**: Historical records and media metadata relationships (`orderId`, `customerId`, `garmentItemId`, `objectKey`, `contentHash`) are preserved.

## 3. Verification
- `tests/backblazeB2Migration.test.ts`: 5 passed (5)
- `tests/erpWorkflowRestructure.test.ts`: 3 passed (3) (includes Backblaze B2 security assertions)
- `npm run build`: Passed
