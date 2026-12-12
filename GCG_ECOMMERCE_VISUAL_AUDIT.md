# GCG E-Commerce Visual Audit

## 1. Public Storefront & Catalog Inspection
**Status:** Visually inspected across `1920×1080`, `768×1024`, `390×844`, and `360×800`

| Route | Viewports Tested | Images (`total / broken`) | Horizontal Overflow | Load Time (ms) | Notes |
|---|---|---|---|---|---|
| `/` | Desktop, Tablet, Mobile, Small Mobile | `74 / 0` | `false` (all) | `1142–3936 ms` | Cacao × Ember × Saffron hero & 8 categories (`Gagra Top`..`Saree`) aligned cleanly (`pub_home_desktop.png`, `pub_home_mobile.png`) |
| `/shop` | Desktop, Tablet, Mobile, Small Mobile | `90 / 0` | `false` (all) | `1135–1442 ms` | 44 styles rendered; 3 cards showed grey lazy-load placeholder at 900ms capture (`pub_shop_desktop.png`), `0` broken images |
| `/collections` | Desktop, Mobile | `8 / 0` | `false` | `1211–4149 ms` | Clean layout, no overflow |
| `/custom-tailoring` | Desktop, Mobile | `2 / 0` | `false` | `1124–1301 ms` | Clean layout, no overflow |
| `/account` | Desktop, Mobile | `0 / 0` | `false` | `1113–1217 ms` | Logs 2x `401` console errors on unauthenticated `/api/customer/profile` probe |
