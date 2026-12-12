# GCG Performance Audit

## 1. Observed Runtime & Bundle Measurements
**Status:** Functionally tested

| Metric | Observed Measurement | Notes |
|---|---|---|
| Production Vite Build (`npm run build`) | `14.84s` (2,295 modules) | Clean build; main `index` chunk `579.28 kB` (`113.80 kB` gzip) |
| API Latency (`/api/health`, `/api/orders`, `/api/customers`) | `2ms – 22ms` | Fast local MariaDB & Express response |
| Public `/` Load Time (Playwright) | `1142ms – 3936ms` | `74` images, `0` broken |
| Public `/shop` Load Time (Playwright) | `1135ms – 1442ms` | `90` images (`3` showed grey lazy-load placeholder at 900ms) |
| ERP Module Switch Latency (Playwright) | `880ms – 987ms` | Lazy-loaded chunks keep initial route fast |

## 2. Observations
- Main entry bundle `dist/assets/index-*.js` (`579.28 kB`) exceeds Vite's `500 kB` advisory threshold (`chunkSizeWarningLimit`). Further route/vendor chunk splitting is recommended as a P3 optimization.
- `/account` triggers 2x unauthenticated `GET /api/customer/profile` (`401`) on mount before sign-in.
