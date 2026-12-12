# Giriraj City Garments — Image Storage Regression Report

## Automated Regression Suite Results

| Suite | Command | Result | Scope |
|---|---|---|---|
| Backblaze B2 Migration & Security | `npx vitest run tests/backblazeB2Migration.test.ts` | **5/5 PASS** | SigV4 Put/Head/Get/List/Delete, presigned URL + expiry, path traversal, MIME spoofing, credential sanitization, storage alerts, 134-file SHA-256 inventory |
| Phase 2 Dynamic Measurements & Printouts | `npx vitest run tests/measurementPhase2.test.ts` | **5/5 PASS** | Blouse, 9 Top Wear (incl. Nighty Full Height), 4 Skirts + 8 Other Bottoms, multi-garment isolation, printout diagrams |
| Phases 3–6 Custom Garments & Printout Strip | `npx vitest run tests/phases3To6.test.ts` | **4/4 PASS** | Custom `SKIRT` subgroup, `NEEDS_CONFIG` flag, order-level `customFields` precedence, Selected Garments & Quantities strip |
| Phase 1 Order Intake Unit Tests | `npx vitest run tests/orderIntakePhase1.test.ts -t "1\.|2\.|3\."` | **3 PASS / 1 SKIP** | Predefined garment counts, quantity totals, custom garment validation |
| Order Cutting-Type Routing Unit Tests | `npx vitest run tests/orderCuttingTypeRouting.test.ts -t "Unit"` | **3 PASS / 4 SKIP** | `BLOUSE` / `KURTHI` cutting-type routing |
| TypeScript & Production Build | `npx tsc --noEmit` + `npm run build` | **PASS** | `prisma generate`, `tsc`, `vite build`, and ESM server boot check of `server/index.ts` |

## Offline Sandbox Limitation
- Live remote MariaDB (`srv1189.hstgr.io:3306`) and live remote Backblaze B2 (`gcg-media`) network calls are `NOT_TESTED (offline sandbox)` and must be executed once credentials and network access are present.
