# GIRIRAJ CITY GARMENTS — MSG91 12 WHATSAPP UTILITY TEMPLATES REPORT

**Integrated Number:** `919489933756`  
**Provider:** MSG91 WhatsApp Business API  
**Language:** English (`en`)  
**Intended Category:** `UTILITY`

## 1. Live Submission & Meta Status Verification

| Template | Submitted | Meta Status | Approved Category | Rejection Reason / API Note |
|---|---|---|---|---|
| `gcg_order_received` | Yes (`1932280434228544`) | `pending` | `UTILITY` (pending Meta review) | — |
| `gcg_sent_for_cutting` | Yes (`1855788345747097`) | `pending` | `UTILITY` (pending Meta review) | — |
| `gcg_cutting_completed` | Yes (`1140199485461336`) | `pending` | `UTILITY` (pending Meta review) | Previously submitted in English; confirmed present on MSG91 |
| `gcg_sent_for_stitching` | Yes (`3009321976136963`) | `pending` | `UTILITY` (pending Meta review) | — |
| `gcg_stitching_completed` | Yes (`2048677465825907`) | `pending` | `UTILITY` (pending Meta review) | — |
| `gcg_qc_completed` | Yes (`29512820178370121`) | `pending` | `UTILITY` (pending Meta review) | — |
| `gcg_final_bill_generated` | Yes (`1493078319440262`) | `pending` | `UTILITY` (pending Meta review) | — |
| `gcg_payment_received` | Yes (`1909811816844039`) | `pending` | `UTILITY` (pending Meta review) | — |
| `gcg_payment_receipt_pdf` | No (`400`) | Not submitted | — | Meta requires an uploaded PDF media sample handle (`header_handle`) for `DOCUMENT` headers |
| `gcg_final_invoice_pdf` | No (`400`) | Not submitted | — | Meta requires an uploaded PDF media sample handle (`header_handle`) for `DOCUMENT` headers |
| `gcg_ready_for_delivery` | Yes (`1457225886580761`) | `pending` | `UTILITY` (pending Meta review) | — |
| `gcg_temporary_collection_location` | Yes (`4178084712322810`) | `pending` | `UTILITY` (pending Meta review) | — |

## 2. Next Steps
1. For `gcg_payment_receipt_pdf` and `gcg_final_invoice_pdf`: upload a sample PDF in **MSG91 Dashboard → WhatsApp → Templates → Create Template** (Header: `Document`, Category: `Utility`, Language: `English`, Body & sample values from `gcg_msg91_whatsapp_templates.json`).
2. Once Meta changes the `pending` templates to `approved`, click **Sync Templates** in **ERP → Customer Communication → Templates** to map them to live order, billing, and collection events.
