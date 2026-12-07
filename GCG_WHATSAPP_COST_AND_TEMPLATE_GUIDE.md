# GCG WhatsApp Cost & Template Policy Guide

## 1. Rate-Card Cost Estimation (`WhatsappRateCard`)
All estimates are computed dynamically from the active `WhatsappRateCard` row (`MSG91-IN-2026-V1` for MSG91 or `META-IN-2026-V1` for Meta) and labeled:

> **ESTIMATED COST — NOT FINAL INVOICE**

Configurable India baseline rates stored in `WhatsappRateCard`:
- **Utility Rate:** `₹0.1150` per message
- **Marketing Rate:** `₹0.8631` per message
- **Authentication Rate:** `₹0.1150` per message
- **MSG91 Titan Platform Fee:** `₹500.00 / month`
- **GST:** `18.00%`

Always verify rates against the active MSG91 account billing and Meta India rate card.

## 2. Meta Template Classification & Consent Rules
- **Approved Templates Only:** Templates with status `PENDING`, `REJECTED`, or `PAUSED` are blocked from campaign creation and sending.
- **No Forced Utility Classification:** Promotional keywords (e.g., discounts, offers, sales, new collections, shop visits) and promotional purposes (`NEW_COLLECTION`, `FESTIVAL_GREETING`, `PROMOTIONAL_OFFER`) are blocked from `UTILITY` and must use an approved `MARKETING` template.
- **Consent Separation (`WhatsappConsent`):**
  - `MARKETING` campaigns require `marketingOptIn === true` and `optOutTimestamp === null`.
  - `UTILITY` campaigns require `transactionalOptIn === true` and `optOutTimestamp === null`.
  - Uploading a CSV/Excel contact list **never** grants marketing consent.
