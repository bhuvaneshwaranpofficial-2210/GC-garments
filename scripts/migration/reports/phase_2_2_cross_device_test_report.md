# Phase 2.2 Cross-Device MySQL/MariaDB Test Report

**Generated:** 2026-12-03T01:00:35+05:30  
**Target Test Database:** `u728224207_City_test` (isolated dedicated user `u728224207_City_test` on `srv1189.hstgr.io:3306`)  
**Engine:** MariaDB 11.8.9 (`prisma` provider `mysql`)  
**Migrations Applied Exclusively to Test DB:** `20261202000001_init`, `20261202000002_fulltext_indexes`

---

## Result Summary

| Suite | Command | Result |
| :--- | :--- | :--- |
| Cross-Device Sync Suite | `npx vitest run tests/mysqlCrossDeviceSync.test.ts` | **13/13 PASS** (1 safety guard + 12/12 live MariaDB scenarios, 0 skipped) |
| Full Regression Suite | `npx vitest run tests/stage03SeoAndHeaders.test.ts tests/stage02Security.test.ts tests/media.test.ts tests/mysqlMigration.test.ts tests/mysqlCrossDeviceSync.test.ts` | **51/51 PASS** across 5 test files |
| Schema & Build | `npx prisma validate`, `npx tsc --noEmit`, `npm run build` | **PASS** |

---

## Verified Cross-Device Scenarios (`tests/mysqlCrossDeviceSync.test.ts`)

1. **Test 1:** Order creation on Device A persists authoritatively in MariaDB (`u728224207_City_test`).
2. **Test 4:** Cutting, Stitching, QC, and Dispatch updates propagate via `PUT /api/orders/:id`.
3. **Test 5:** Order measurement snapshots are preserved unless an explicit `amendmentNote` is provided.
4. **Test 6:** Reference image uploads to filesystem storage and retrieves identical SHA-256 on Device B.
5. **Test 9:** Duplicate orders are prevented via `Idempotency-Key` and colliding bill numbers are protected.
6. **Test 12:** Public checkout (guarded stock decrement), tailoring order, and cross-device visibility verified.
7. **All 12 live scenarios + safety guard (`13/13`):** Executed end-to-end against MariaDB 11.8.9 with zero skipped tests.

---

## MariaDB 11.8.9 Collation Bug Discovered & Fixed

Running live against MariaDB 11.8.9 exposed:
`ER_CANT_AGGREGATE_2COLLATIONS (1267): Illegal mix of collations (utf8mb4_unicode_ci,IMPLICIT) and (utf8mb4_bin,NONE) for operation 'like'`

Fixed cleanly without weakening security or assertions:
- `server/prisma.ts`: Configured `collation: 'UTF8MB4_UNICODE_CI'` on `PrismaMariaDb`.
- `server/repositories/customerRepository.ts`: Replaced Prisma `startsWith` (`LIKE`) with `LEFT(customer_id, 1) = ${letter}` in `generateNextCustomerId`.
- `server/repositories/orderRepository.ts`: Replaced Prisma `startsWith` (`LIKE`) with `LEFT(id, ${datePrefixDDMMYY.length}) = ${datePrefixDDMMYY}` in `allocateNextBillNumber`.
