# GIRIRAJ CITY GARMENTS — MARIADB IMAGE BINARY CLEANUP REPORT

**Status:** `Database verified` (Zero BLOBs / Zero Base64 payloads across entire schema)  
**Date:** 2026-12-09  
**Database:** `u728224207_City_garments` on `in-mum-web1189.main-hosting.eu` (`12.3.4-MariaDB-log`)

---

## 1. Full Schema Binary Column Audit

Queried `information_schema.COLUMNS` across the entire `u728224207_City_garments` schema for `blob`, `mediumblob`, `longblob`, `tinyblob`, `binary`, and `varbinary` data types:

- **Binary / BLOB columns found:** **`0`**

## 2. Full Schema Base64 (`data:image/`) Text Column Scan

Scanned all **`121`** `text`, `mediumtext`, and `longtext` columns across every table in `u728224207_City_garments` using collation-safe `CAST(col AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci LIKE '%data:image/%'`:

- **Text columns scanned:** **`121`**
- **Base64 `data:image/` hits found:** **`0`**

## 3. Conclusion & Preservation Compliance

- MariaDB stores **only** business records, media metadata, SHA-256 checksums, and Backblaze B2 object keys (`file_key`).
- **Zero** embedded image binaries or Base64 image payloads exist anywhere in MariaDB; therefore, no destructive column drops or data purges were required.
- All historical orders, customers, measurements, and `media_assets` metadata rows remain 100% intact.
