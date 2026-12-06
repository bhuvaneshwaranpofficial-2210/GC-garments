# Giriraj City Garments — Stage 4 Pending Requirements & External Dependencies

**Audit Date:** 2026-12-06  
**Honesty Policy:** No customer records, stock counts, prices, gateway keys, or message deliveries were fabricated during Stage 4. Every unapplied data item or unconfigured integration environment variable is transparently recorded below.

---

## 1. Missing Customer Register Source Data (`BA*` Blouse Letter A Series)

- **Observed Status:** Physical/source spreadsheet or scan data for missing **`BA*`** (Blouse Letter A, including **`Abirami M`**) does **not** exist anywhere in the workspace (`e:\Garments`, `overall_data`, `cust_data_2`, or `src/data/initialCustomers.json`).
- **Completed Prerequisite:**
  - `M314`–`M318` → `CM079`–`CM083` (`Malarvizhi P`, `Monisha. d`, `Manvizhi`, `Meena`, `Madhumathi. S`) **have been synced** to live MariaDB (`UPDATED_OLD_RNO`).
  - Both manual entry (**Register New Customer** with **Old R.No** input) and the new **Bulk Customer Import (Excel / CSV)** workflow (**Customer Details → Import Excel / CSV**, supporting `.xlsx`/`.csv`, dry-run duplicate detection, and issue report CSV download) are ready to ingest the `BA*` records immediately once you upload the spreadsheet or provide the list.

---

## 2. Environment Integration Checks (Observed Boolean Status)

Checked `.env` configuration flags safely via boolean presence checks (no secret values printed):

| Integration / Env Group | Observed Status in `.env` | Runtime Behavior Implemented | Required Owner Action |
|---|---|---|---|
| **SMTP Transactional Email** (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`) | **CONFIGURED (`true`)** | Sends OTPs, order confirmations, abandoned cart emails, and production milestone notifications | Verify sender reputation / deliverability in production |
| **Separate Commerce JWT Secret** (`COMMERCE_JWT_SECRET` distinct from `JWT_SECRET`) | **NOT SEPARATED (`false`)** | Safe in development; in `NODE_ENV=production`, `assertProductionAuthSafety()` **blocks startup** unless `COMMERCE_JWT_SECRET` is ≥32 chars and distinct from `JWT_SECRET` | Add a unique ≥32-char `COMMERCE_JWT_SECRET` to production `.env` |
| **Razorpay Gateway** (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`) | **NOT CONFIGURED (`false`)** | `/api/customer/orders/:orderNumber/retry-payment` and `/api/payment/create` safely return HTTP `503 RAZORPAY_NOT_CONFIGURED` without fabricating captures | Add live/test Razorpay credentials in `.env` |
| **WhatsApp Business Cloud API** (`WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`) | **NOT CONFIGURED (`false`)** | `productionNotificationService.ts` dispatches Email where customer email exists and records `whatsappConfigured: false` in `NotificationLog` without faking WA delivery | Add Meta WhatsApp Cloud API token & phone ID in `.env` when activating automated WhatsApp messaging |

---

## 3. Ready-to-Wear Merchandising Inputs (Admin-Managed)

- Product selling prices, MRPs, custom-quote vs fixed-price toggles, sizes, colours, and per-variant stock quantities for ready-to-wear SKUs remain business inputs entered by Commerce Administrators inside **Commerce Workspace → Catalogue & Listing Health → Bulk Pricing & Stock** (`BulkPricingSpreadsheetEditor`). Zero-price SKUs are enforced to require Custom Quote (`MADE_TO_ORDER`) mode.
