# GIRIRAJ CITY GARMENTS — DATABASE INTEGRITY & ACCOUNT HYGIENE REPORT

**Status:** `Database verified` · `Implemented`  
**Date:** 2026-12-09

---

## 1. Database Environment Verification

| Property | Verified Value |
|---|---|
| `NODE_ENV` | `development` (local workstation connected to remote Hostinger MariaDB) |
| Configured Host | `srv1189.hstgr.io` (`in-mum-web1189.main-hosting.eu`) |
| Database Name | `u728224207_City_garments` |
| Engine Version | `12.3.4-MariaDB-log` |
| Prisma Schema Validation | `npx prisma validate` — **Passed** |

## 2. Table Counts & Referential Integrity

| Table / Model | Live Row Count | Integrity Check |
|---|---:|---|
| `customers` | 4,236 | Preserved intact |
| `orders` | 2 | Preserved intact |
| `production_jobs` | 5 | **0** orphaned `order_id` references |
| `measurement_snapshots` | 2 | **0** orphaned `order_id` references |
| `payments` | 0 | Verified |
| `catalog_products` | 45 | Preserved intact |
| `commerce_orders` | 1 | Preserved intact |
| `notification_logs` | 110 | Historical audit logs preserved |
| `media_assets` (active / total) | 54 active / 81 total | 54 active B2 (`0` mismatches) + 27 soft-deleted |
| `staff_users` | 18 | Audited below |

## 3. Staff Account Hygiene Audit (`18` rows)

### A. Legitimate Bootstrap Super Admins (Preserved Active)
1. `USR-SUPER-MX8E543P` — `boganbhuvanesh2213@gmail.com` (`SUPER_ADMIN`, `ACTIVE`, 46 activity logs, last login `2026-12-09`)
2. `USR-SA-6B09063C` — `girirajcitygarments@gmail.com` (`SUPER_ADMIN`, `ACTIVE`, 6 activity logs, last login `2026-12-09`)

### B. Misspelled Duplicate Super Admin (Safely Deactivated — Not Deleted)
- `USR-SA-0295037B` — `girirajcitygatments@gmail.com` (typo of `girirajcitygarments@gmail.com`)
  - Verified **0 logins** (`lastLoginAt: null`) and **0 activity logs**.
  - **Action Taken:** Deactivated in MariaDB (`staff_users.isActive = false`). Record preserved for audit trail; zero data deleted.

### C. Automated Test / Legacy Accounts (Preserved — Deactivation Recommended for Production DB Cutover)
- `USR-ADMIN-01` (`admin`), `USR-P1-ADMIN` (`p1_admin`, 24 logs), `USR-CMS-ADMIN` (`cms_admin`, 123 logs), `USR-CMS-FD` (`cms_fd`, 15 logs), `USR-CT-FD`, `USR-CT-CUT`, `USR-341249` (`Portal Test Customer`), and `USR-TEST-*` (`sync_admin`, `sync_fd_a`, `sync_fd_b`, `sync_cutting`, `sync_stitching`, `sync_qc`, `sync_dispatch`, `sync_br2`).
- **Why preserved:** These accounts carry historical `activity_logs` attribution and are referenced by automated Vitest integration suites when run against this database. Before final production go-live, run tests only against an isolated staging database and mark non-production test accounts `isActive = false` without deleting their audit history.
