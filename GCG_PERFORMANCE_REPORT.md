# GIRIRAJ CITY GARMENTS — PERFORMANCE REPORT

- **Font Loading:** Google Fonts `Cormorant Garamond` + `Manrope` loaded with `display=swap` in [index.html](file:///e:/Garments/index.html).
- **Glass & Blur Restraint:** `backdrop-filter: blur(12px–14px)` restricted strictly to `.glass-luxury` (sticky header) and `.modal-luxury` (floating overlays/modals); dense ERP tables and measurement forms render on solid `#FFFFFF` / `#F0EFEB` surfaces for crisp scrolling and zero GPU overdraw.
- **Images & Code Splitting:** All route modules (`PublicWebsite`, `ShopPage`, `ProductDetailPage`, `CheckoutPage`, `TailoringPage`, `CustomerAccountPage`, ERP dashboards) remain lazy-loaded; `vite build` completed in `10.62s–14.65s` with `0` errors.
