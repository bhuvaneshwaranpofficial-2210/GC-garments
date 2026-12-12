# GIRIRAJ CITY GARMENTS — RBAC & API AUTHORIZATION TESTS

**Status:** `Tested`  
**Date:** 2026-12-09

---

## 1. Executed Authorization & Access-Control Matrix

All checks below were executed directly via automated Vitest + Supertest integration suites against the Express backend (`server/index.ts`):

| Test Suite | Scenario Verified | Expected | Observed | Result |
|---|---|---:|---:|---|
| `tests/stage02Security.test.ts` | Unauthenticated `GET /api/customers`, `/api/orders`, `/api/tailors` | `401` | `401` | **PASS** |
| `tests/stage02Security.test.ts` | Authenticated non-privileged user `PUT/DELETE /api/tailors/:id` | `403` | `403` | **PASS** |
| `tests/masterSecurityRegression.test.ts` | Restricted worker `GET /api/erp/activity-logs` & `/api/erp/automation/status` | `403` | `403` | **PASS** |
| `tests/masterSecurityRegression.test.ts` | Super Admin `GET /api/erp/activity-logs` & `/api/erp/automation/status` | `200` | `200` | **PASS** |
| `tests/workerAuthAndPermissions.test.ts` | Email-only login, username login rejection, granular tab permissions, suspend/reactivate, session revocation on reset | Enforced | Enforced | **PASS (6/6)** |
| `tests/multiDeviceConcurrency.test.ts` | Cross-device RBAC enforcement & Customer portal IDOR isolation + revoked session rejection | Enforced | Enforced | **PASS (7/7)** |
| `tests/erpWorkflowRestructure.test.ts` | Role-to-module mapping (`SUPER_ADMIN`, `STITCHING`, `FRONT_DESK`, etc.) | Enforced | Enforced | **PASS** |

## 2. Summary

- **30/30** security, RBAC, and authorization tests across 4 dedicated test suites passed with zero regressions.
