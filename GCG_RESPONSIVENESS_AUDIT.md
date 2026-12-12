# GCG Responsiveness Audit

## 1. Multi-Viewport Matrix
**Status:** Visually inspected across Desktop (`1920×1080`), Laptop (`1440×900`), Tablet (`768×1024`), Mobile (`390×844`), and Small Mobile (`360×800`)

| Surface | Viewport | Horizontal Overflow (`scrollW > innerW`) | Visual Inspection Result |
|---|---|---|---|
| Public Website (`/`, `/shop`, `/collections`, `/custom-tailoring`, `/account`) | `1920×1080`, `768×1024`, `390×844`, `360×800` | **0 overflows** (`false` on all 15 checks) | Clean typography, balanced grids, readable mobile cards (`pub_home_mobile.png`) |
| ERP `OVERVIEW`, `ORDERS`, `FRONT_DESK` | `1440×900`, `768×1024`, `390×844` | **0 page-level overflows** (`false` on all checks) | Responsive stacking on mobile; user avatar tight at right edge on `390px` `FRONT_DESK` |
| ERP `OrdersManagementView` Table | `1440×900` | Inner table overflowed `View` button before repair | **Repaired:** `View` button now fully visible at `1440×900` (`after_ORDERS_laptop.png`) |
| ERP `WorkerManagementView` Table | `1440×900` | Inner table clips `Manage` button slightly on right | **Partially repaired** (email compacted; `Manage` still tight at 1440px) |
