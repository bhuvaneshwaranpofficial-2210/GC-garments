# GCG Super Admin & Role Management

**Status:** `IMPLEMENTED` & `TESTED`.

---

## 1. Bootstrap Super Admin Seeding (`scripts/seedSuperAdmins.ts`)

Authorized bootstrap `SUPER_ADMIN` email addresses (`BOOTSTRAP_SUPER_ADMIN_EMAILS`):
1. `boganbhuvanesh2213@gmail.com`
2. `girirajcitygatments@gmail.com` *(exact spelling preserved)*

### Seeding Guarantees
- **Idempotent execution**: Verified via `npx tsx scripts/seedSuperAdmins.ts` (run 1: `boganbhuvanesh2213@gmail.com` reconciled, `girirajcitygatments@gmail.com` created; run 2: both reconciled with exit code `0`).
- **No hardcoded passwords**: Uses time-limited cryptographic activation tokens (`activateAdminAccount`) rather than predictable default passwords.
- **Non-destructive reconciliation**: Preserves existing `passwordHash`, personal info, and historical records on repeat runs; never downgrades existing Super Admins.

## 2. Super Admin Worker Lifecycle & Role APIs (`server/routes/workerAuthRoutes.ts`)

Protected by `requireAuth`, `requireStaff`, and `requireSuperAdmin` (`server/middleware/auth.ts`):
- `GET /api/admin/workers` — Lists worker accounts, statuses, roles, and permissions.
- `GET /api/admin/workers/:userId` — Retrieves single worker profile and effective permissions.
- `POST /api/admin/workers/:userId/approve` — Approves `PENDING_APPROVAL` worker, assigns `roleCode` and `tabPermissions`, sets status to `ACTIVE`.
- `POST /api/admin/workers/:userId/reject` — Rejects pending worker registration.
- `POST /api/admin/workers/:userId/suspend` — Suspends worker account and blocks subsequent logins (`403 ACCOUNT_SUSPENDED`).
- `POST /api/admin/workers/:userId/reactivate` — Reactivates suspended worker account.
- `PUT /api/admin/workers/:userId/permissions` — Updates worker role and granular `tabPermissions` matrix, incrementing `tokenVersion` to immediately invalidate stale sessions.
- `GET /api/admin/roles` & `POST /api/admin/roles` — Lists built-in/custom role templates and creates/updates custom role templates (`upsertCustomRoleTemplate`).

## 3. Super Admin UI (`src/modules/admin/WorkerManagementView.tsx`)

Integrated into ERP navigation (`WORKER_MANAGEMENT` tab in `ErpUiContext.tsx`, `SidebarNav.tsx`, `Header.tsx`, `App.tsx`, `seoConfig.ts`):
- **Workers Table**: Displays worker name, email, department, account status, assigned role, and lifecycle actions (Approve, Reject, Suspend, Reactivate, Edit Permissions).
- **Permission Matrix Modal**: Interactive per-tab checkbox grid (`View`, `Create`, `Edit`, `Delete`, `Approve`, `Export`) with role preset loading.
- **Custom Roles Tab**: Create and manage reusable custom role templates.
