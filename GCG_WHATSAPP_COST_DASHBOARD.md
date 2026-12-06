# Giriraj City Garments — Native WhatsApp Usage & Cost Dashboard

**Date:** 2026-12-07  
**Backend Service:** `server/services/whatsapp/whatsappCostService.ts`  
**Database Model:** `WhatsappRateCard` (`whatsapp_rate_cards`)  
**API Endpoints:** `GET /api/erp/whatsapp/cost-summary`, `PUT /api/erp/whatsapp/rate-cards` (`SUPER_ADMIN`)  
**UI Location:** ERP Settings (`src/components/ErpWhatsAppSettingsPanel.tsx`)

---

## 1. Cost Architecture & Savings Rationale

By switching GCG's primary provider to **Meta WhatsApp Cloud API Direct**, recurring third-party SaaS/BSP platform charges drop to **₹0.00/month**, leaving only direct Meta wholesale per-delivered-message rates plus applicable Indian GST.

---

## 2. Versioned Rate Card Design (Not Hardcoded)

Historical rates are never permanently hardcoded; every tariff lives in `whatsapp_rate_cards` with explicit `effective_from`, optional `effective_to`, `currency`, `tax_rate_percent`, `free_service_monthly_quota`, and `bsp_platform_fee_monthly`.

**Default Seeded Card (`META-IN-2026-V1`, effective `2026-01-01`, INR):**
- **Marketing:** ₹0.8631 / delivered *(Marketing automation remains **disabled** by default in GCG).*
- **Utility:** ₹0.1150 / delivered *(Transactional order, payment, QC/pickup, appointment updates).*
- **Authentication:** ₹0.1150 / delivered
- **Service (24h customer window replies):** First **`1,000` delivered/month free**, then ₹0.1150 / delivered.
- **GST Tax Rate:** `18.00%`
- **BSP / Platform Fee:** **`₹0.00/month`** when active provider is `meta` (configurable if using WATI/BSP).

---

## 3. Metrics & Charge Breakdown Reported

- **Delivered vs Attempted:** Total Delivered (`DELIVERED`/`READ`), Accepted/Sent awaiting delivery webhook, Failed Messages, Suppressed Messages.
- **Category Breakdown:** Utility Count, Service Count (including Free Quota Used & Billable Service Count), Marketing Count (disabled banner), Authentication Count.
- **Separated Charge Lines:**
  - `metaChargesInr` (sum of category wholesale charges)
  - `gstTaxInr` (tax percentage applied over Meta wholesale charges)
  - `bspPlatformChargesInr` (`0.00` on Meta Direct; optional fee on BSP)
  - `estimatedTotalInr` (`metaChargesInr + gstTaxInr + bspPlatformChargesInr`)
