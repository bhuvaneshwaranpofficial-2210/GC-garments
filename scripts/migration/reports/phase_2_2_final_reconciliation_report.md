# Phase 2.2 Final Reconciliation Report

**Generated:** 2026-12-03T01:00:35+05:30 (`2026-12-02T19:30:35Z`)  
**Source:** MongoDB Atlas (`giriraj_garments`)  
**Target:** Hostinger MariaDB 11.8.9 (`u728224207_City_garments`)

---

## Summary Status

- **Baseline Full Reconciliation (`2026-12-02T18:49:11.099Z` in `reconciliation_report.json`):** **PASS (100% Parity)**
- **Live MongoDB Atlas Delta Check (`2026-12-02T19:27:48Z`):** **PASS (Zero Drift — 4,395 documents unchanged)**
- **Fresh MariaDB `u728224207_City_garments` Query (`2026-12-02T19:27:30Z`):** **BLOCKED (Hourly Rate Limit `ER_USER_LIMIT_REACHED 1226`)**

---

## Collection & Financial Parity

| Collection / Metric | Baseline Mongo (`18:49:11Z`) | Baseline MariaDB (`18:49:11Z`) | Live Mongo (`19:27:48Z`) | Drift |
| :--- | :---: | :---: | :---: | :---: |
| `branches` | 1 | 1 | 1 | 0 |
| `users` | 1 | 1 | 1 | 0 |
| `customers` | 4,227 | 4,227 | 4,227 | 0 |
| `orders` | 13 | 13 | 13 | 0 |
| `payments` | 2 | 2 | 2 | 0 |
| `catalogproducts` | 45 | 45 | 45 | 0 |
| `media_assets` | 69 | 69 | 69 | 0 |
| `tailors` | 4 | 4 | 4 | 0 |
| `production_jobs` | 1 | 1 | 1 | 0 |
| `orderchecklisttasks` | 14 | 14 | 14 | 0 |
| `operationalalerts` | 18 | 18 | 18 | 0 |
| **Total Documents** | **4,395** | **4,395** | **4,395** | **0** |
| **Orders `grandTotal`** | ₹46,400 | ₹46,400 | — | ₹0 |
| **Orders `amountPaid`** | ₹30,150 | ₹30,150 | — | ₹0 |

---

## Operational Finding: Hostinger `max_connections_per_hour = 500`

Executing `npx tsx scripts/migration/reconcileData.ts` at `2026-12-02T19:27:20Z` failed against `u728224207_City_garments` with:

```text
ERR: ER_USER_LIMIT_REACHED 1226 (conn:4474235, no: 1226, SQLState: 42000)
User 'u728224207_City_garments' has exceeded the 'max_connections_per_hour' resource (current value: 500)
```

**Action Required:**
1. Re-run `npx tsx scripts/migration/reconcileData.ts` after the 1-hour Hostinger MariaDB connection window resets.
2. In production (`girirajcitygarments.com`), ensure `server/prisma.ts` runs with a single shared connection pool (no per-request client instantiation) so traffic stays well under Hostinger's `500 connections/hour` user limit.
