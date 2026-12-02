# GIRIRAJ CITY GARMENTS — STAGE 01: MASTER DISCOVERY AUDIT
**Mode:** Read-Only Discovery Audit (No code, DB, DNS, or hosting modifications performed)  
**Date:** December 2, 2026  
**Official Domain:** `https://girirajcitygarments.com/`  
**Legacy Reference:** `https://garments-u131.onrender.com/`  
**Repository:** `e:\Garments` (`bhuvaneshwaranpofficial-2210/GC-garments`, branch `main` at `75e78b7`)

---

## 1. Live Deployment & Infrastructure Verification (Evidence-Based)

| Check | Observed Evidence | Status |
| :--- | :--- | :--- |
| **Apex Domain (`https://girirajcitygarments.com/`)** | `HTTP/1.1 200 OK`, `Server: hcdn`, `platform: hostinger`, `panel: hpanel`, `X-Powered-By: Express`, `Content-Security-Policy: upgrade-insecure-requests` | Live on Hostinger |
| **DNS Resolution** | `girirajcitygarments.com` SOA: `pixel.dns-parking.com` / `dns.hostinger.com`; `www.girirajcitygarments.com` CNAME → `www.girirajcitygarments.com.cdn.hstgr.net` | Verified |
| **Preferred Domain (`www` vs apex)** | `https://www.girirajcitygarments.com/` returns `HTTP/1.1 301 Moved Permanently` → `Location: https://girirajcitygarments.com/` | Apex (`non-www`) enforced |
| **Database Health (`/api/health`)** | `HTTP/1.1 200 OK`, `{"status":"ok","database":{"connected":true,"readyState":1,"host":"ac-t88c2ke-shard-00-01.2hlq3mi.mongodb.net","name":"giriraj_garments",...}}` | Connected to MongoDB Atlas |
| **Legacy Render Deployment (`https://garments-u131.onrender.com/api/health`)** | `HTTP/1.1 200 OK`, `Server: cloudflare`, `x-render-origin-server: Render`, `database.connected: true` (`giriraj_garments`) | **STILL ACTIVE (Duplicate Site Risk)** |
| **Live App vs Repository Match** | Live `/tailoring` returns `301` → `/custom-tailoring` and `/non-existent-stage01-test` returns `404` + `X-Robots-Tag: noindex, nofollow`, confirming Hostinger is running commit `75e78b7`. | Matches repo `main` |

---

## 2. Database & Image Storage Audit

### Persistence Architecture
- **Database:** MongoDB Atlas (`giriraj_garments`, Mongoose ODM v9.12.1 + native MongoDB driver v7.9.0 in `server/db.ts` and `server/index.ts`).
- **Active Collections / Models (`server/models/`):**
  - `Order` (`Order.ts`), `Customer` (`Customer.ts`), `User` (`User.ts`), `Branch` (`Branch.ts`), `CatalogProduct` (`CatalogProduct.ts`), `TailoringCatalogue` (`TailoringCatalogue.ts`), `Inventory` (`Inventory.ts`), `Payment` (`Payment.ts`), `ProductionJob` (`ProductionJob.ts`), `OrderChecklistTask` (`OrderChecklistTask.ts`), `ChecklistTemplate` (`ChecklistTemplate.ts`), `SavedDesign` (`SavedDesign.ts`), `Enquiry` (`Enquiry.ts`), `ProductReview` (`ProductReview.ts`), `Tailor` (`Tailor.ts`), `NotificationLog` (`NotificationLog.ts`), `OperationalAlert` (`OperationalAlert.ts`), `SareeConversion` (`SareeConversion.ts`), `KurthiConversion` (`KurthiConversion.ts`), `MediaAsset` (`MediaAsset.ts`).
- **Image Binary Storage Audit:**
  - **Order Reference Images (`/api/media/order-reference`):** Confirmed stored as actual binaries in MongoDB Atlas (`media_assets` BSON `Buffer` for `<= 8 MB`, `media_gridfs` `GridFSBucket` for `> 8 MB` up to `15 MB`) via `server/services/mediaStorageService.ts` with magic-byte validation (`JPG/PNG/WEBP`).
  - **Migrated Storefront/Catalog Images:** 66 images from `public/assets` and `public/images` were migrated to `media_assets` and served via `createLegacyMediaFallbackHandler`.
  - **Architectural Gap Confirmed (P1):** `POST /api/catalog/upload` in `server/routes/erpRoutes.ts` (lines 1441–1487) still uses `multer.diskStorage` writing to `public/uploads/catalog` on local/ephemeral disk rather than `mediaStorageService` (MongoDB Atlas).

---

## 3. Security & Performance Discovery

### Confirmed Security Findings
1. **P0 — `TEMPORARY_BYPASS_AUTH = true` & `TEMPORARY_BYPASS_STAFF_LOGIN = true` Active in Production:**
   - **Evidence:** `server/middleware/auth.ts:129` (`TEMPORARY_BYPASS_AUTH = true`) and `src/App.tsx:314` (`TEMPORARY_BYPASS_STAFF_LOGIN = true`).
   - **Impact:** Any visitor can access `/erp/*`, `/api/orders`, `/api/customers`, and private customer reference images (`/api/media/:fileId`) as `SUPER_ADMIN` without authentication.
2. **P0 — Unprotected Tailor Mutation Routes:**
   - **Evidence:** `server/index.ts:702` (`PUT /api/tailors/:id`) and `server/index.ts:720` (`DELETE /api/tailors/:id`) lack `requireAuth`, `requireStaff`, and `requirePermission` middleware.
3. **P1 — Public `/api/health` Exposes Database Username & Cluster Host:**
   - **Evidence:** Live `GET https://girirajcitygarments.com/api/health` returns `uriMasked` containing `boganbhuvanesh2213_db_user` and shard host `ac-t88c2ke-shard-00-01.2hlq3mi.mongodb.net`.
4. **P2 — Missing Security Headers & `X-Powered-By` Disclosure:**
   - **Evidence:** Live responses expose `X-Powered-By: Express` and omit `X-Frame-Options`, `Referrer-Policy`, `Strict-Transport-Security`, and `X-Content-Type-Options: nosniff` on HTML responses.

### Confirmed Performance Findings
1. **P1 — Main JS Bundle Oversized (`1,759.25 kB` / `181.65 kB` gzip):**
   - **Evidence:** Latest `npm run build` output shows `dist/assets/index-DfrEWVIE.js` is `1,759.25 kB`.
   - **Root Cause:** `src/data/initialCustomers.json` (`1.76 MB`) is statically imported by `OrderContext.tsx` / `initialCustomers.ts` into the entry chunk, forcing public storefront visitors to download 2,599 internal customer records on first load. (Also a **P0/P1 Privacy Risk**: internal customer names/phones/addresses in `initialCustomers.json` are bundled into client-side JS!).
2. **Core Web Vitals (LCP / INP / CLS):** `NOT EXECUTED` (no live Lighthouse / CrUX run performed during Stage 01 read-only discovery).

---

## 4. ERP Business Logic Dependencies (Preserved)
- Customer Master (`CustomerModel`) is strictly separate from Order Entry (`OrderModel`).
- Historical measurement snapshots are preserved on each order.
- Blouse (`saree_conversions` / `__WORKSHEET__`) and Kurthi (`kurthi_conversions` / `__WORKSHEET_KURTHI__`) conversions remain manual and isolated.
- Product Management (`CatalogProductModel`) and Inventory (`InventoryModel`) are separate models and modules.
- Production milestones (`milestoneService.ts`) remain independent from checklist tasks (`OrderChecklistTask.ts`).
- Printouts (3-Fold A4 Booking Form, Measurement Chart, Blouse/Kurthi A4 Conversion, A6 2-Fold Stitching Slip, 4×6 Job Card) remain functional.
