# GCG Component and Design System Audit

## 1. Design System Conformance (`Cacao × Ember × Saffron Morphism`)
**Status:** Visually inspected & Functionally tested (`tests/designSystem.test.ts` — 7/7 passed)

- **Palette:** `#2B211E` / `#3B2B25` (Cacao), `#B84F35` (Ember), `#FAF4EB` / `#F0EFEB` (Parchment/Alabaster), `#D7D1C9` borders preserved consistently across Storefront and all 13 ERP modules.
- **Typography:** Manrope UI/body + Cormorant Garamond headings loaded and verified in Chromium (`document.fonts`).
- **Component Consistency:**
  - `ErpDataTable`, `StatusBadge`, `SidebarNav`, `StepIndicator`, `BottomNav` share consistent rounded rectangular geometry (`rounded-[8px]` / `rounded-[10px]`) without oversized cards or purple/blue AI gradients.
  - Removed legacy 8-box default style cards in `CuttingOrderDetailPage.tsx` and `CuttingOrderDetailModal.tsx`.
