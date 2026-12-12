# GIRIRAJ CITY GARMENTS — PERFORMANCE OPTIMIZATION REPORT

**Status:** `Implemented` · `Tested` (`npm run build` verified)  
**Date:** 2026-12-09

---

## 1. Root Cause of Oversized Main Entry Chunk

`src/App.tsx` previously eagerly imported 10 heavy ERP workflow pages and modals (`Page1Customer`, `Page2Measurements`, `Page3BillingPayment`, `CustomerSearchModal`, `OrderListModal`, `OrderDetailModal`, `DemoModeModal`, `WhatsAppNotificationModal`, `StaffLoginPage`, `CommerceLoginView`) plus 2 unused legacy page imports (`Page3Conversion`, `Page4Printing`), forcing every public storefront visitor to download `579.28 kB` in `dist/assets/index-*.js` and triggering Vite's >500 kB chunk warning.

## 2. Optimizations Applied (`src/App.tsx`)

1. Removed unused eager imports (`Page3Conversion`, `Page4Printing`).
2. Converted `Page1Customer`, `Page2Measurements`, `Page3BillingPayment`, `CustomerSearchModal`, `OrderListModal`, `OrderDetailModal`, `DemoModeModal`, `WhatsAppNotificationModal`, `StaffLoginPage`, and `CommerceLoginView` to `React.lazy(...)` with `<Suspense>` boundaries.
3. Gated modal mounts (`isSearchOpen`, `isOrdersModalVisible`, `selectedDetailOrder`, `isDemoOpen`, `whatsAppModalOrder`) so modal JS chunks are fetched only when opened.

## 3. Measured Build Comparison (`npm run build`)

| Metric | Before | After | Delta |
|---|---:|---:|---:|
| Main entry chunk (`dist/assets/index-*.js`) | `579.28 kB` | **`203.19 kB`** (`52.78 kB` gzip) | **`-376.09 kB` (`-64.9%`)** |
| Vite `>500 kB` chunk warnings | 1 warning | **`0` warnings** | Eliminated |
| Split ERP chunks | Bundled in entry | `Page1Customer` (`85.58 kB`), `Page3BillingPayment` (`46.91 kB`), `OrderDetailModal` (`49.75 kB`), `Page2Measurements` (`32.62 kB`), `StaffLoginPage` (`23.78 kB`) | On-demand lazy load |
| Total Vite build time | — | `9.74s` | Clean |

## 4. Network Noise Elimination

- Guarded `/api/customer/profile` auto-fetch on `/account` in `src/public-site/PublicWebsite.tsx` behind `gcg_customer_hint`, reducing unauthenticated `401` profile requests on `/account` from `2` to **`0`**.
