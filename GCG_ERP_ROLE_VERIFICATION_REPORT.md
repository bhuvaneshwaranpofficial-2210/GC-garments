# GIRIRAJ CITY GARMENTS — ERP ROLE VERIFICATION REPORT

**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation`  
**Date:** 7 December 2026

---

## 1. Active Staff Roles Discovered in Database

Queried `staff_users` and `commerce_admin_users` (counts only; no usernames, emails, passwords, or PII exposed):

| Role Code | Active Accounts in DB | Browser-Mode Authorised Credentials Available | Browser-Mode Verification Status | Server-Side RBAC & Workflow Suite Status |
|---|---:|---|---|---|
| `SUPER_ADMIN` | 5 | No plaintext password in `.env` | `/staff/login` UI & form verified; interactive login **BLOCKED IN BROWSER MODE** | Verified in `phase9SeparationAuth.test.ts`, `erpWorkflowCompletion.test.ts`, `stage5WorkflowAndPipeline.test.ts`, `assetManagementConsistency.test.ts` |
| `FRONT_DESK` | 4 | No plaintext password in `.env` | **BLOCKED IN BROWSER MODE** (requires authorised test credentials) | Verified in `mysqlCrossDeviceSync.test.ts`, `orderCuttingTypeRouting.test.ts`, `erpWorkflowCompletion.test.ts` |
| `CUTTING` | 2 | No plaintext password in `.env` | **BLOCKED IN BROWSER MODE** (requires authorised test credentials) | Verified in `orderCuttingTypeRouting.test.ts`, `smartProductionWorkflow.test.ts` (15-stage milestone RBAC) |
| `STITCHING` | 1 | No plaintext password in `.env` | **BLOCKED IN BROWSER MODE** (requires authorised test credentials) | Verified in `smartProductionWorkflow.test.ts`, `stitchingJobCardPrint.test.ts` |
| `QC` | 1 | No plaintext password in `.env` | **BLOCKED IN BROWSER MODE** (requires authorised test credentials) | Verified in `smartProductionWorkflow.test.ts` (QC rework + blockers) |
| `DISPATCH` | 1 | No plaintext password in `.env` | **BLOCKED IN BROWSER MODE** (requires authorised test credentials) | Verified in `smartProductionWorkflow.test.ts`, `workflow.test.ts` |
| `ACCOUNTS` | 0 | No active user & no `.env` credentials | **BLOCKED IN BROWSER MODE** (requires active test account + credentials) | Verified in `stage5Phase1Integrity.test.ts`, `sprint3BusinessIntelligence.test.ts` |
| `BRANCH_MANAGER` | 1 | No plaintext password in `.env` | **BLOCKED IN BROWSER MODE** (requires authorised test credentials) | Verified via `rbac.ts` role permissions (`BRANCHES`, `REPORTS`, `OVERVIEW`) |
| `COMMERCE_SUPER_ADMIN` | 1 | No plaintext password in `.env` | `/commerce/login` UI & form verified; interactive login **BLOCKED IN BROWSER MODE** | Verified in `phase9SeparationAuth.test.ts` (4/4 passed) & `erpCommerceSeparation.test.ts` |

---

## 2. Browser-Mode Checks Completed Without Bypassing Auth

- `/staff/login`: Verified Cacao × Ember × Saffron card rendering, username/password fields, password visibility toggle, and responsive layout across all `6` viewports (`0` overflow).
- `/commerce/login`: Verified independent E-Commerce Admin login screen across all `6` viewports (`0` overflow).
- `/staff/job/JOB-TEST-001`: Verified QR job landing view across all `6` viewports (`0` overflow).

---

## 3. Exact Blocker & Owner Action Needed

- Interactive multi-role ERP click-through in Browser Mode (`Super Admin`, `Front Desk`, `Cutting`, `Stitching`, `QC`, `Dispatch`, `Accounts`) requires authorised test credentials (or temporary test-only `.env` accounts provisioned by the owner on the isolated test DB), because `.env` does not store staff passwords (`HAS_SEED_SUPER_ADMIN_EMAIL=false`, `HAS_SEED_SUPER_ADMIN_PASSWORD=false`) and this verification strictly avoided bypassing auth or resetting hashed DB passwords.
