# Giriraj City Garments — Stage 4 Architecture Audit Report

**Audit Date:** 2026-12-06  
**Scope:** End-to-end audit of Authentication Domains, Database Connection Pooling & Collation, Search/Context Performance, Commerce/Payment Lifecycle, Workshop QR & Wage Sync, and Backup Readiness.

---

## 1. Three-Domain Authentication Architecture Map

Stage 4 preserves **strict three-domain authorization separation** while unifying session persistence under one shared `AuthSession` table (`auth_sessions`) and lifecycle service (`server/services/authSessionService.ts`):

| Authentication Domain | Login Route(s) | Access Cookie | Refresh Cookie | Middleware Guard | Session Policy |
|---|---|---|---|---|---|
| **Storefront Customer** | `/api/auth/login`, `/api/customer/auth/login`, `/api/auth/verify-otp` | `giriraj_session` (20m JWT, `role: 'CUSTOMER'`) | `gcg_customer_refresh` (`HttpOnly`, `SameSite=Lax`) | `requireAuth` + `requireCustomerSession` | Up to **90 days** sliding / absolute lifetime; 14d inactivity timeout |
| **ERP Staff / Worker / Admin** | `/api/auth/login` (staff path), `/api/erp/login` | `giriraj_session` (20m JWT, staff roles) | `gcg_erp_refresh` (`HttpOnly`, `SameSite=Lax`) | `requireAuth` + `requireStaff` + `requirePermission(...)` | Trusted shop counter IP: **90 days**; Remote staff: **30 days**; 14d inactivity |
| **Commerce Workspace Admin** | `/api/commerce/auth/login` | `gcg_commerce_session` (20m JWT, `scope: 'COMMERCE_ADMIN'`) | `gcg_commerce_refresh` (`HttpOnly`, `SameSite=Lax`) | `requireCommerceAuth` / `requireCommerceWorkspaceAuth` | Up to **30 days** sliding / absolute lifetime; 14d inactivity |

### Key Architecture Principles Verified
- **One Shared Infrastructure, Three Isolated Domains:** Refresh rotation (`/api/auth/refresh`, `/api/customer/auth/refresh`, `/api/commerce/auth/refresh`) validates the exact `actorType` (`CUSTOMER` vs `ERP_STAFF` vs `COMMERCE_ADMIN`). An ERP cookie is rejected on Commerce-only routes and Customer session endpoints, and vice versa.
- **No Raw Refresh Tokens in MariaDB:** Tokens follow `<sessionId>.<secret>` where only the SHA-256 hex digest is persisted in `auth_sessions.refresh_token_hash`.
- **Concurrency & Reuse Protection:** A 15-second concurrent refresh grace window prevents accidental revocation during parallel tab/fetch calls, while stale refresh reuse beyond grace revokes the entire `tokenFamilyId`.

---

## 2. Database & Collation Findings

1. **Hostinger MariaDB Connection Envelope:** `server/prisma.ts` configures MariaDB pooling with `idleTimeout: 30000` and `minimumIdle: 1` alongside graceful `SIGINT`/`SIGTERM` disconnect handling in `server/index.ts`. Test execution against the remote database requires sequential execution (`--no-file-parallelism`) to stay under Hostinger's `500 connections/hour` ceiling.
2. **Collation Mix Errors (`SQLSTATE 1267`):** Case-insensitive searches and phone suffix lookups across mixed collations (`utf8mb4_unicode_ci` vs `utf8mb4_bin`) were eliminated by normalizing raw SQL `LIKE` predicates to `COLLATE utf8mb4_unicode_ci` (`server/index.ts` `/api/customers/search`, `server/repositories/customerRepository.ts`) and switching `CustomerPhone` lookups in `server/services/productionNotificationService.ts` to exact indexed `{ in: [...] }` candidate matching.
3. **Pagination Total Count Accuracy:** Fixed `listCustomers` in `server/repositories/customerRepository.ts` so searched queries compute `total` from the full matched ID set prior to slicing the requested page (`offset`, `limit`).

---

## 3. State Management & Caching Topology

- **Public Storefront TTL Cache:** `server/services/publicCacheService.ts` caches public homepage, category, and catalog reads (`PUBLIC_CACHE_TTL_MS || 90000`) and clears immediately on any mutating admin write (`/cms`, `/site-content`, `/storefront`, `/catalog`, `/catalogue`, `/products`, `/media`, `/categories`, `/collections`, `/editorial`, `/editorials`, `/homepage`, `/banners`, `/faqs`, `/policies`, `/tailoring`) as well as `/api/commerce/admin/catalog/bulk-pricing`.
- **ERP React Context Split:** Extracted UI/navigation/sidebar/toast state (`activeModule`, `currentStep`, `isSidebarCollapsed`, `toastMessage`, `showToast`) into `src/context/ErpUiContext.tsx`, composed inside `OrderProvider` (`src/context/OrderContext.tsx`) with bounded initial customer hydration (`limit: 50`) instead of fetching all records upfront.
