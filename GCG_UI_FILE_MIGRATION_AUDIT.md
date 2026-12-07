# GIRIRAJ CITY GARMENTS — UI FILE MIGRATION AUDIT

**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation`  
**Baseline Redesign Commit:** `75219b1`  
**Date:** 7 December 2026

---

## 1. Executive Summary

- Out of `138` TSX/TS files under `src/` (excluding pure `types/`, `utils/`, `services/`, `data/`, and `context/` modules), `122` were migrated in commit `75219b1`.
- The remaining `16` files were individually inspected for import reachability, route exposure, legacy `#0F172A`/`#1E293B`/`#2563EB`/`EB Garamond` tokens, and print exclusions:
  - **7 active `src/design-system/*` files** still contained legacy slate/blue tokens and were **migrated to Cacao × Ember × Saffron** in this verification pass.
  - **3 barrel/entry/table files** (`src/main.tsx`, `src/components/ui/index.ts`, `src/design-system/index.ts`, `src/design-system/tables/DataTable.tsx` — 4 total) were already compliant (`0` legacy token matches).
  - **2 inactive/unused files** (`src/components/ui/ToastProvider.tsx`, `src/styles/designTokens.ts`) have `0` imports across `src/` and were retained untouched for compatibility/cleanup scheduling.
  - **3 print-only files** (`GarmentWorksheets.tsx`, `PrintAllThree.ts`, `SinglePageCustomerReceipt.tsx`, alongside `DedicatedDressPrint.ts` and `StitchingJobCardPrint.tsx`) are intentionally excluded by design to preserve A4 operational print layouts.

---

## 2. Classification of the 16 Remaining Files

| File Path | Imported / Reachable | Legacy Tokens Found | Classification | Action Taken |
|---|---|---|---|---|
| `src/design-system/tokens/theme.ts` | Yes (`Button.tsx`, `FormControls.tsx`) | Yes (`#0F172A`, `#1E293B`, `#2563EB`) | `ACTIVE — NEEDS MIGRATION` $\rightarrow$ **Migrated** | Updated to `#2B211E`, `#3B2B25`, `#B84F35`, `#C69B45`, `#F0EFEB`, `#D7D1C9` |
| `src/design-system/buttons/Button.tsx` | Yes (`Feedback.tsx`, `Overlays.tsx`, `StaffLoginPage.tsx` via barrel) | Yes (`#0F172A`, `#E2E8F0`, `#F8FAFC`, `slate-100`) | `ACTIVE — NEEDS MIGRATION` $\rightarrow$ **Migrated** | Updated to `#282321`, `#D7D1C9`, `#F0EFEB`, `#E6E3DD` |
| `src/design-system/badges/StatusBadge.tsx` | Yes (barrel export) | Yes (`blue-`, `indigo-`, `purple-`, `violet-`, `sky-`, `teal-`, `slate-`) | `ACTIVE — NEEDS MIGRATION` $\rightarrow$ **Migrated** | Updated to Cacao/Ember/Saffron/Stone/Emerald/Red tones |
| `src/design-system/dialogs/Overlays.tsx` | Yes (barrel export) | Yes (`#0F172A`, `#E2E8F0`, `#64748B`) | `ACTIVE — NEEDS MIGRATION` $\rightarrow$ **Migrated** | Updated to `#282321`, `#D7D1C9`, `#706862` |
| `src/design-system/feedback/Feedback.tsx` | Yes (`App.tsx`: `ErrorBoundary`, `ConnectionStatus`) | Yes (`#0F172A`, `#E2E8F0`, `#F8FAFC`, `#64748B`) | `ACTIVE — NEEDS MIGRATION` $\rightarrow$ **Migrated** | Updated to `#2B211E`, `#282321`, `#D7D1C9`, `#F0EFEB`, `#706862` |
| `src/design-system/inputs/FormControls.tsx` | Yes (`StaffLoginPage.tsx`: `FormErrorSummary`) | Yes (`#E2E8F0`, `#64748B`) | `ACTIVE — NEEDS MIGRATION` $\rightarrow$ **Migrated** | Updated to `#D7D1C9`, `#706862` |
| `src/design-system/layout/ErpLayout.tsx` | Yes (barrel export) | Yes (`#0F172A`, `#1E293B`, `#2563EB`, `#E2E8F0`) | `ACTIVE — NEEDS MIGRATION` $\rightarrow$ **Migrated** | Updated to `#2B211E`, `#3B2B25`, `#B84F35`, `#282321`, `#D7D1C9`, `#F0EFEB` |
| `src/design-system/tables/DataTable.tsx` | Yes (barrel export) | None (`0`) | `ACTIVE — ALREADY COMPLIANT` | Verified clean |
| `src/design-system/index.ts` | Yes (`App.tsx`, `StaffLoginPage.tsx`) | None (`0`) | `ACTIVE — ALREADY COMPLIANT` | Verified clean |
| `src/components/ui/index.ts` | Yes (UI barrel) | None (`0`) | `ACTIVE — ALREADY COMPLIANT` | Verified clean |
| `src/main.tsx` | Yes (App entry) | None (`0`) | `ACTIVE — ALREADY COMPLIANT` | Verified clean |
| `src/components/ui/ToastProvider.tsx` | No (`0` imports) | None (`0`) | `INACTIVE — NOT ROUTE-REACHABLE` | Retained untouched |
| `src/styles/designTokens.ts` | No (`0` imports) | Yes (`3` legacy tokens) | `LEGACY — RETAIN FOR COMPATIBILITY` (`INACTIVE`) | Retained untouched; recommended for future cleanup |
| `src/components/print/GarmentWorksheets.tsx` | Yes (`Page4Printing`, `CuttingDashboard`) | N/A | `PRINT-RELATED — EXCLUDED BY DESIGN` | Preserved intact |
| `src/components/print/PrintAllThree.ts` | Yes (`Page4Printing`) | N/A | `PRINT-RELATED — EXCLUDED BY DESIGN` | Preserved intact |
| `src/components/print/SinglePageCustomerReceipt.tsx` | Yes (`Page4Printing`, `OrderDetailModal`) | N/A | `PRINT-RELATED — EXCLUDED BY DESIGN` | Preserved intact |
