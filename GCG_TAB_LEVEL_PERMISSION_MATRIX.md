# GCG Tab-Level Permission Matrix

**Status:** `IMPLEMENTED` & `TESTED`.

---

## 1. Permission Model

Each worker's effective authorization is governed by a structured `tabPermissions` matrix keyed by `ERP_TAB_KEYS` (`server/services/workerAuthService.ts`), where each tab grants or denies 6 granular actions:

- `view`
- `create`
- `edit`
- `delete`
- `approve`
- `export`

## 2. Enforcement Architecture

### Backend (`server/middleware/auth.ts`)
- `requireAuth`: Loads live `isActive`, `tokenVersion`, `roleCode`, `email`, `allowedModules`, and `tabPermissions` from the database on every authenticated request (never trusts stale JWT claims alone).
- `requireSuperAdmin`: Restricts `/api/admin/workers*` and `/api/admin/roles*` to `SUPER_ADMIN`.
- `requireTabPermission(tabKey, action)`: Enforces granular per-tab action authorization; returns `403` when the action is not permitted.
- **Immediate Session Revocation**: Updating a worker's role or `tabPermissions` increments `tokenVersion`, causing prior JWTs to fail `requireAuth` with `401`.

### Frontend (`src/utils/rbac.ts`, `src/context/ErpUiContext.tsx`, `src/components/SidebarNav.tsx`, `src/App.tsx`)
- Sidebar and navigation tabs filter visibility based on `tabPermissions` (`view` access) and `allowedModules`.
- Direct route/tab navigation to unauthorized tabs renders an Access Denied panel in `src/App.tsx`.
- Action-level helpers (`src/utils/rbac.ts`) expose per-tab `view`/`create`/`edit`/`delete`/`approve`/`export` checks for ERP modules.

## 3. Verification Coverage
Verified in `tests/workerAuthAndPermissions.test.ts` (Test 3):
- Worker assigned `ORDERS: { view: true, create: true, edit: false, delete: false, approve: false, export: false }`:
  - `GET /api/worker-auth/tab-access/ORDERS/view` -> `200`
  - `GET /api/worker-auth/tab-access/ORDERS/create` -> `200`
  - `GET /api/worker-auth/tab-access/ORDERS/edit` -> `403`
  - `GET /api/worker-auth/tab-access/INVENTORY/view` -> `403`
  - `GET /api/admin/workers` -> `403`
- After `PUT /api/admin/workers/:userId/permissions`, prior `workerToken` -> `401`.
