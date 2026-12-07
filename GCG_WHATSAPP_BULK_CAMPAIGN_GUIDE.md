# GCG WhatsApp Bulk Campaign Guide

## 1. Two Independent Communication Systems
- **Workflow A — Automated Order Notifications:** Triggered automatically by order/production/billing lifecycle events (`NotificationLog`).
- **Workflow B — Manual Bulk WhatsApp Campaigns:** Initiated manually by authorised staff (`SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`) under **ERP → Customer Communication → Create Campaign**.

## 2. 7-Step Bulk Campaign Wizard
1. **Campaign Info:** Name, description, purpose (Store announcement, Location update, Business-hours update, Holiday announcement, Customer service notice, New collection, Festival greeting, Promotional offer, Other), category (`UTILITY` / `MARKETING` / `AUTHENTICATION`), language, provider (`MSG91`), and Send Now or Schedule.
2. **Customer Selection & CSV Upload:**
   - Select **All Eligible Consented Customers**, **Filter Customers** (search, garment category, previous purchase), or **Upload CSV** (`customer_id,customer_name,mobile_number`).
   - Uploaded numbers are validated for Indian mobile format and duplicates, matched against existing ERP customers, and checked against `WhatsappConsent`.
3. **Recipient Summary & Exclusions:** Displays exact DB counts (`Matching Selection`, `Valid Mobiles`, `Consent Missing`, `Opted Out`, `Duplicates`, `Final Eligible`) and lists exclusion reasons.
4. **Message Composition & Preview:** Select an approved template, fill parameters (`{{1}}` Customer Name, `{{2}}`, `{{3}}`, optional media header URL), and inspect multi-recipient live previews.
5. **Category Policy Validation:** Ensures template approval status is `APPROVED`, category matches, and promotional language is not forced into `UTILITY`.
6. **Cost Estimation:** Shows live rate-card estimate (`ESTIMATED COST — NOT FINAL INVOICE`) with `100`, `300`, `500`, and `1,000` recipient size tiers.
7. **Approval & Dispatch:** Campaigns exceeding the large-campaign threshold (`200` recipients) created by non-`SUPER_ADMIN` roles enter `PENDING_APPROVAL` until approved by `SUPER_ADMIN` or `OWNER`.

## 3. Campaign Controls & Reporting
- **Pause / Resume / Cancel:** Pause running batches, resume paused campaigns, or cancel unsent `QUEUED` recipients.
- **Safe Retry:** Retries only confirmed `FAILED` recipients; `UNKNOWN` timeout outcomes are never blindly retried.
- **Sanitized Export:** Export recipient delivery reports with masked phone numbers (`******1234`).
