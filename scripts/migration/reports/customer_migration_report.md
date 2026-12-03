# Customer Migration Report

**Generated At:** 2026-12-03T06:12:18.517Z  
**Source:** MongoDB Atlas `giriraj_garments.customers` (snapshot exported 2026-12-03)  
**Target:** Hostinger MariaDB 11.8.9 `u728224207_City_garments` (`customers`, `customer_phones`, `customer_addresses`, `customer_measurements`, `customer_history`)

## Summary Counts

| Metric | Count |
|---|---:|
| Actual MongoDB Customer Count | 4227 |
| MySQL Customer Count (Reconciled) | 4227 |
| Active Customers | 4227 |
| Archived Customers | 0 |
| Failed Records | 0 |
| Duplicate `customerId` Identifiers | 0 |
| Shared Household Phone Groups | 1133 |
| Customers with Missing Address Fields | 4227 |
| Customers with Legacy `oldRNo` | 4227 |
| Customers with Master Measurements | 2 |
| Customers with Conversion Worksheets | 0 |
| Total Customer History Entries | 1823 |

## Parity & Integrity Verification

- **Record-Count Parity:** 100% MATCH (4227 MongoDB / 4227 MySQL)
- **Identifier Preservation:** 100% preserved (`customerId` used directly as `VARCHAR(48)` primary key; zero regenerated IDs).
- **Shared Household Numbers:** 1133 shared phone groups preserved separately via composite key `(customer_id, normalized_10)` in `customer_phones`; zero automatic merges performed.
- **Measurement & History Parity:** All `longDressMeasurements`, `conversionWorksheet`, `measurementUnit`, and `history` entries mapped to `customer_measurements` and `customer_history`.
