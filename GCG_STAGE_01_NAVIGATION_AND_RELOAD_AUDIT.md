# GIRIRAJ CITY GARMENTS — STAGE 01: NAVIGATION & RELOAD AUDIT
**Mode:** Read-Only Discovery Audit  
**Routing Architecture:** Custom History API router (`src/utils/seoConfig.ts` + `PublicWebsite.tsx` + `App.tsx`) backed by combined Express + Vite static hosting (`server/index.ts` on Hostinger Node.js/LiteSpeed). React Router is **not** installed.

---

## 1. Live HTTP & Unit Test Matrix

| Test | Expected Behaviour | Observed Behaviour / Evidence | Result |
| :--- | :--- | :--- | :--- |
| Direct Homepage (`GET /`) | `200 OK`, Homepage opens | Live `curl`: `HTTP/1.1 200 OK`, canonical `/` | **PASS (HTTP)** / Browser visual: **NOT EXECUTED** |
| Direct Shop URL (`GET /shop`) | `200 OK`, Shop opens | Live `curl`: `HTTP/1.1 200 OK`, canonical `/shop` | **PASS (HTTP)** / Browser visual: **NOT EXECUTED** |
| Refresh Shop (`/shop`) | Remain on `/shop` | Code verified: `parsePublicRoute('/shop')` → `SHOP` (`tests/seoAndRouting.test.ts` PASS) | **PASS (Unit)** / Live browser: **NOT EXECUTED** |
| Direct Product URL (`/products/:slug`) | Correct product | Code verified: `parsePublicRoute('/products/silk-blouse-01')` → `PRODUCT` | **PASS (Unit)** / Live browser: **NOT EXECUTED** |
| Refresh Product (`/products/:slug`) | Remain on product | Code verified (`parsePublicRoute`), live product slug test not run in browser | **NOT EXECUTED (Browser)** |
| Direct Design Studio (`/design-studio`) | Correct screen | Code verified (`parsePublicRoute('/design-studio')` → `DESIGN_STUDIO`) | **PASS (Unit)** / Live browser: **NOT EXECUTED** |
| Refresh Design Studio | Remain on screen | Code verified | **NOT EXECUTED (Browser)** |
| Legacy Redirect (`/tailoring`) | `301` → `/custom-tailoring` | Live `curl`: `HTTP/1.1 301 Moved Permanently`, `Location: /custom-tailoring` | **PASS (Live HTTP)** |
| Browser Back / Forward | Previous / next meaningful page | `window.addEventListener('popstate', ...)` wired in `PublicWebsite.tsx` & `App.tsx` | **NOT EXECUTED (Browser)** |
| Invalid URL (`/non-existent-stage01-test`) | Genuine `404` | Live `curl`: `HTTP/1.1 404 Not Found` + `X-Robots-Tag: noindex, nofollow` | **PASS (Live HTTP)** |
| Protected ERP Route Auth Redirect | Redirect to `/staff/login` & restore intended URL after login | **FAIL (Confirmed Defect — P0):** `TEMPORARY_BYPASS_STAFF_LOGIN = true` bypasses login; no post-login `returnTo` URL restoration implemented in `StaffLoginPage.tsx` | **FAIL (Code Audit)** |

---

## 2. Confirmed Routing & State Preservation Gaps
1. **P0 — Protected ERP Authentication Bypassed & Missing Post-Login Return Path:** When `TEMPORARY_BYPASS_STAFF_LOGIN` is flipped back to `false`, `App.tsx` does not preserve the requested `/erp/<module>` path across `/staff/login` redirect.
2. **P1 — Query Parameters Not Preserved in Shop Search/Filters/Sort:** `ShopPage.tsx` keeps search text, sort order, and price filters in React component state rather than URL query parameters (`?q=&sort=`), so refreshing `/shop` resets search and sort state.
3. **P1 — Deep-Linking Missing for ERP Sub-Views:** Selecting a specific order inside Cutting (`/erp/cutting`) sets React state `selectedCuttingOrderId` instead of pushing `/erp/cutting/:orderId`; refreshing returns to the Cutting queue rather than the open order.
4. **P2 — Customer Order Deep Link (`/account/orders/:orderId`):** `PublicWebsite.tsx` parses `orderId` into `trackingOrderId`, but `CustomerAccountPage.tsx` does not auto-open that specific order modal/view on load.
5. **P2 — Legacy `/?portal=admin` Query Parameter:** Still accepted by `App.tsx` and served as `200 OK` + `index, follow` by `server/services/seoService.ts`.
