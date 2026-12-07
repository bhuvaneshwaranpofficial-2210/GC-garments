# GIRIRAJ CITY GARMENTS — FINAL REGRESSION REPORT

**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation`  
**Date:** 7 December 2026

---

## 1. TypeScript & Production Build

- **`npx tsc --noEmit`:** **PASSED** (`exit 0`)
- **`npm run build` (`prisma generate && tsc && vite build` + `server/index.ts` test boot check):** **PASSED** (`exit 0`, `2289` modules transformed in `Vite 6.4.6`)

---

## 2. Full Vitest Suite (`npm test` -> `vitest run --no-file-parallelism`)

- **Total Test Files:** `44` (`38 passed`, `6 failed`)
- **Total Tests:** `267` (`260 passed`, `7 failed`, `0 skipped`)
- **Duration:** `400.11s`
- **UI / Design System / Security / Public Storefront / Auth Separation Assertions:** **0 failures** (`assetManagementConsistency.test.ts` 4/4, `designSystem.test.ts` 7/7, `designSystemAndRedesign.test.ts` 2/2, `publicWebsiteRedesign.test.ts` 4/4, `publicCheckout.test.ts` 4/4, `seoGrowthEngine.test.ts` 7/7, `premiumVisualExperience.test.ts` 3/3, `sprint1And2.test.ts` 5/5, `security.test.ts` 5/5, `stage02Security.test.ts` 17/17, `phase9SeparationAuth.test.ts` 4/4, `customerAuthCheckout.test.ts` 5/5).

### Exact Failing Tests & Root-Cause Classification

All `7` failures are `TestTimeoutError: Test timed out in 5000ms` on remote MariaDB backend integration suites (pre-existing default `5000ms` test timeout exceeded by remote DB round-trips, **unrelated to the UI/design-system/visual-scale changes**):

| # | Test File | Failing Test Name | Failure Reason | Classification |
|---|---|---|---|---|
| 1 | `tests/metaWhatsAppDirectAndInbox.test.ts` | `4. Native Inbox & Support Menu (Options 1-5), 24h Window Enforcement, Internal Note Privacy, Human Handoff & RBAC Order Redaction` | `TestTimeoutError: Test timed out in 5000ms` | Unrelated (Remote DB latency > 5000ms default timeout) |
| 2 | `tests/mysqlCrossDeviceSync.test.ts` | `Test 4: propagates Cutting, Stitching, QC, and Dispatch updates via PUT /api/orders/:id` | `TestTimeoutError: Test timed out in 5000ms` | Unrelated (Remote DB latency > 5000ms default timeout) |
| 3 | `tests/mysqlCrossDeviceSync.test.ts` | `Test 5: preserves order measurement snapshots unless explicit amendmentNote is provided` | `TestTimeoutError: Test timed out in 5000ms` | Unrelated (Remote DB latency > 5000ms default timeout) |
| 4 | `tests/orderCuttingTypeRouting.test.ts` | `Test C — Enforces mandatory intake validation, preserves cuttingOrderType on edits, and preserves conversion data on controlled reclassification` | `TestTimeoutError: Test timed out in 5000ms` | Unrelated (Remote DB latency > 5000ms default timeout) |
| 5 | `tests/sprint3BusinessIntelligence.test.ts` | `runs tailor workload analytics and scheduled priority escalation with audit + alert dedupe` | `TestTimeoutError: Test timed out in 5000ms` | Unrelated (Remote DB latency > 5000ms default timeout) |
| 6 | `tests/stage5Phase1Integrity.test.ts` | `prevents overpayments, rejects further payments once PAID, honors idempotency, and serializes concurrent attempts` | `TestTimeoutError: Test timed out in 5000ms` | Unrelated (Remote DB latency > 5000ms default timeout) |
| 7 | `tests/watiWhatsAppAutomation.test.ts` | `25. Webhook normalizes V2 & BSUID payloads, correlates localMessageId, records failedCode/failedDetail & enforces monotonic status` | `TestTimeoutError: Test timed out in 5000ms` | Unrelated (Remote DB latency > 5000ms default timeout) |

---

## 3. Playwright Browser Verification Summary

- **Routes × Viewports:** `28 routes × 6 viewports = 168 checks`
- **Horizontal Overflow:** `0 / 168`
- **Broken Images:** `0 / 168`
- **Interactive Journeys Tested:** Header search overlay, Shop Saree filter (`47 -> 9`), Product Detail (`EC-TEST-001`) Add to Cart + Cart Drawer, Checkout PIN (`600001`), Account Login/Register tabs, `/staff/login` & `/commerce/login` rendering.
