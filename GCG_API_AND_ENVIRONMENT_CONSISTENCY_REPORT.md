# GIRIRAJ CITY GARMENTS — API & ENVIRONMENT CONSISTENCY REPORT

**Audit Date:** 2026-12-02  
**Official Domain:** https://girirajcitygarments.com/  
**Hosting:** Hostinger (`Server: hcdn` edge layer + Node/Express backend)  
**Database:** MongoDB Atlas (`giriraj_garments`)

---

## 1. API Base URL & Origin Consistency

A complete audit of frontend API clients (`src/services/api.ts` and all component `fetch()` calls) confirmed:

- `src/services/api.ts` uses relative same-origin `const API_BASE = '/api'`.
- **Zero hardcoded legacy URLs** (`onrender.com`, `localhost:5000`, `127.0.0.1`) exist in production API calls — all devices accessing `https://girirajcitygarments.com/` automatically communicate with the exact same origin and backend Express service.
- All authenticated fetches now consistently include `credentials: 'include'` and `cache: 'no-store'`, fixing five operational components that previously relied on unset `localStorage` bearer tokens (`OrderStageTickBar.tsx`, `OrderChecklistPanel.tsx`, `MyWorkTodayPanel.tsx`, `ChecklistTemplateAdmin.tsx`, and `DesignStudioPage.tsx`).

---

## 2. Database Environment & Deployment Identity Consistency

| Check | Result |
|---|---|
| Local `.env` `MONGODB_URI` target database | `giriraj_garments` (verified via redacted read-only connection check; credentials omitted) |
| `DB_PASSWORD` & `JWT_SECRET` present | Yes (redacted) |
| `ALLOW_DEV_AUTH_BYPASS` | Unset (fail-closed in production; `assertProductionAuthSafety()` throws if enabled in production) |
| Active DB readiness tracking | Upgraded from static boolean to dynamic `isDatabaseReady()` (`isDbConnected \|\| mongoose.connection.readyState === 1`) with Mongoose `connected` / `disconnected` listeners |
| Public health endpoint (`GET /api/health`) | Minimal `{ status: "ok", timestamp }` — zero database URIs, hostnames, credentials, or stack details (preserves Stage 02 F-08) |
| Staff DB status endpoint (`GET /api/health/status`) | Authenticated staff-only; returns redacted `{ status, timestamp, environment, deploymentId, database: { connected, readyState, name } }` |
| Admin diagnostics endpoint (`GET /api/health/diagnostics`) | Authenticated admin-only; returns redacted `{ status, timestamp, environment, deploymentId, database: { connected, readyState, name }, counts }` — zero credentials or shard hostnames |

> **Hostinger Deployment Verification Requirement:** Before production rollout, verify in the Hostinger Node.js environment panel that `MONGODB_URI`, `DB_PASSWORD`, `JWT_SECRET`, and `NODE_ENV=production` match the exact `giriraj_garments` MongoDB Atlas database and that no secondary legacy deployment (e.g., Render) is serving traffic or DNS records for `girirajcitygarments.com`.

---

## 3. Caching & CDN Header Remediation

Live inspection of `https://girirajcitygarments.com/` confirmed responses traverse Hostinger's CDN (`Server: hcdn`) and previously lacked `Cache-Control: no-store` on private ERP API routes.

### Server Middleware Applied (`server/index.ts`)
All `/api/*` routes (excluding immutable binary image fetches `GET /api/media/:fileId`) now emit:
```http
Cache-Control: no-store, no-cache, must-revalidate, private
Pragma: no-cache
Expires: 0
Surrogate-Control: no-store
```

### Client Fetch Enforcement (`src/services/api.ts` & Operational Components)
- Every API request sets `credentials: 'include'` and `cache: 'no-store'`.
- `OrderContext.tsx` performs automatic re-sync on:
  - Staff authentication (`App.tsx` + `OrderProvider`)
  - Mounting Orders Master Ledger (`OrdersManagementView.tsx`) and Cutting / Admin Panel (`CuttingDashboard.tsx`)
  - Tab visibility / window focus return (throttled to avoid noisy bursts)
  - 30-second periodic background refresh while the tab is visible
  - Explicit manual "Refresh" buttons in Orders and Cutting views

---

## 4. Security & SEO Regression Check

- **Stage 02 Security Controls Preserved:** `tests/stage02Security.test.ts` (16/16 passed) and `tests/media.test.ts` (4/4 passed) confirm fail-closed auth, RBAC, zero bundled customer PII, MongoDB binary media validation, and minimal public `/api/health`.
- **Stage 03 SEO & Security Headers Preserved:** `tests/stage03SeoAndHeaders.test.ts` (7/7 passed) confirms canonical redirects, dynamic sitemap/robots, SSR metadata injection, and security headers remain intact.
