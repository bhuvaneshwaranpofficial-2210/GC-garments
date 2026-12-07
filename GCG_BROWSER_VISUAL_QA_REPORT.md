# GIRIRAJ CITY GARMENTS — BROWSER VISUAL QA REPORT

- **Tooling:** Playwright MCP (Chromium) against `http://localhost:3000`.
- **Coverage:** **90 checks** across 15 routes (`/`, `/shop`, `/collections`, `/custom-tailoring`, `/design-studio`, `/track-order`, `/account`, `/cart`, `/wishlist`, `/about`, `/contact`, `/bulk-orders`, `/policies/return-and-refund-policy`, `/staff/login`, `/commerce/login`) × 6 viewports (`360×800`, `390×844`, `430×932`, `768×1024`, `1366×768`, `1920×1080`).
- **Results:** `0` horizontal overflows (`overflows: []`), `0` broken images (`brokenImageRoutes: []`), `Manrope` body font and `Cormorant Garamond` heading font verified on every route.
- **Screenshots Inspected:** `morphism-desktop-home.png`, `morphism-mobile-home.png`, `morphism-shop.png`, `morphism-staff-login.png`, `morphism-commerce-login.png`.
- **Console Note:** `36` expected unauthenticated `401` responses occurred strictly on `/account` (`/api/customer/profile`), `/staff/login`, and `/commerce/login` session probes; `0` `/api/auth/me` `401` errors occurred on public storefront routes.
