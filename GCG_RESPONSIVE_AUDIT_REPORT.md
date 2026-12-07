# GIRIRAJ CITY GARMENTS — RESPONSIVE AUDIT REPORT

- **Viewports Tested:** `360×800` (Small Mobile), `390×844` (Standard Mobile), `430×932` (Large Mobile), `768×1024` (Tablet), `1366×768` (Laptop), `1920×1080` (Desktop).
- **Results:** `90/90` route×viewport checks reported `overflow: false` (`scrollWidth <= innerWidth`), e.g. `354 <= 360` (`mobile-360`), `385 <= 390` (`mobile-390`), `425 <= 430` (`mobile-430`), `762 <= 768` (`tablet-768`), `1361 <= 1366` (`laptop-1366`), `1914 <= 1920` (`desktop-1920`).
- **Header & Navigation:** Editorial Couture 3-level header centres `<BrandLogo />` within `2.3–2.8px` across all viewports; mobile drawer (`390×844`) uses `min-h-[44px]` touch targets and body scroll lock.
