# GIRIRAJ CITY GARMENTS — STAGE 6 OWNER DECISIONS REGISTER

These 18 business, financial, legal, and external-provider decisions are **strictly reserved for the business owner / authorized management**. Technical code in Stage 6 preserves safe defaults (test DB only, `WHATSAPP_AUTOMATION_ENABLED=false`, `WHATSAPP_DRY_RUN=true`, `[DRAFT PENDING OWNER APPROVAL]` policy markers, zero fabricated pricing/stock/COGS/NAP).

---

## DEC-01 — Ready-to-Wear Selling Prices (`price`)
- **Why it is needed:** `44/45` published products currently have `price = 0` (`Custom Quote`) and only `1` has a numeric variant price; Stage 6 blocks `₹0` items from instant bag/checkout.
- **Available options:** (A) Populate fixed INR selling prices for ready-to-wear SKUs via Commerce Admin (`EcommerceManagementView`); (B) Keep genuine made-to-order couture at `₹0` so customers route through Custom Quote / Tailoring requests.
- **Risk of delaying it:** Online instant checkout remains unavailable for most catalog items (`CUSTOM_QUOTE_REQUIRED`), limiting self-serve revenue.
- **Exact owner action required:** Review published SKUs in ERP E-Commerce Catalog and enter verified selling prices (`price > 0`) for every purchasable Ready-to-Wear product.
- **Related Pending Work IDs:** `PWR-05`, `PWR-18`, `PWR-20`

## DEC-02 — Compare-at MRP (`mrp`)
- **Why it is needed:** Storefront discount badges and merchant feeds require authentic `mrp >= price` values.
- **Available options:** Enter true printed MRP alongside selling `price`, or leave `mrp` unset (`null`) when no strikethrough discount applies.
- **Risk of delaying it:** Merchandising comparisons remain hidden or incomplete.
- **Exact owner action required:** Confirm MRP values for discounted SKUs alongside **DEC-01**.
- **Related Pending Work IDs:** `PWR-05`

## DEC-03 — SKU Cost Prices / COGS (`cost_price`)
- **Why it is needed:** Owner Executive Analytics (`GET /api/erp/analytics/executive-summary`) intentionally sets `grossMarginAvailable: false` because `cost_price` is `0` across active SKUs.
- **Available options:** Populate true unit procurement/stitching `cost_price` per SKU, or defer margin BI reporting until accounting provides cost sheets.
- **Risk of delaying it:** Executive dashboard reports gross revenue/collections only and cannot compute net product gross margins.
- **Exact owner action required:** Supply verified COGS / `cost_price` values per SKU in Commerce Catalog/Inventory.
- **Related Pending Work IDs:** `PWR-12`

## DEC-04 — Variant Inventory Stock (`ProductVariant.stock`)
- **Why it is needed:** Atomic checkout and cart guards decrement `ProductVariant.stock`; zero stock blocks `IN_STOCK` orders with `409 INSUFFICIENT_STOCK`.
- **Available options:** Enter physical stock per size/color variant and set `IN_STOCK` vs `MADE_TO_ORDER` availability accurately.
- **Risk of delaying it:** Valid ready-to-wear purchases may be blocked at checkout or oversold if availability is mismatched.
- **Exact owner action required:** Audit warehouse quantities and update size/color variant stock counts before public launch.
- **Related Pending Work IDs:** `PWR-05`, `PWR-20`

## DEC-05 — Category Banner Images (`banner_media_id`)
- **Why it is needed:** All `8` collection categories currently have `banner_media_id: null`.
- **Available options:** Upload bespoke boutique photography in Website Management / Central Media Studio and assign banners to each category, or retain default fallback styling temporarily.
- **Risk of delaying it:** Collection landing pages display generic headers rather than high-converting brand visuals.
- **Exact owner action required:** Select or provide approved photography for each category and assign via Admin Media Studio.
- **Related Pending Work IDs:** `PWR-12`

## DEC-06 — Legal Policy Text Approval (`/policies/*`)
- **Why it is needed:** All `6` SSR/SPA policy pages (`privacy-policy`, `terms-and-conditions`, `shipping-policy`, `return-and-refund-policy`, `cancellation-policy`, `custom-tailoring-policy`) currently carry `[DRAFT PENDING OWNER APPROVAL]`.
- **Available options:** Approve or edit exact legal clauses (return eligibility window, custom tailoring non-refundable terms after cutting, grievance officer email, governing jurisdiction).
- **Risk of delaying it:** Customer disputes, Razorpay compliance review, and consumer-law risk if unapproved draft text goes live.
- **Exact owner action required:** Review all 6 policy texts with legal advisor and supply final approved copy to replace draft markers.
- **Related Pending Work IDs:** `PWR-06`

## DEC-07 — COD Limits & Serviceable Pin Codes
- **Why it is needed:** Server checkout enforces configurable COD min/max order amounts (`codConfig.minOrderValue`, `maxOrderValue`) and serviceable delivery pin codes.
- **Available options:** Enable or disable COD, set INR min/max caps, and upload approved local/regional pin codes in E-Commerce Settings.
- **Risk of delaying it:** Customers may encounter unexpected COD rejections or unserviceable pin errors at checkout.
- **Exact owner action required:** Confirm final COD rules, shipping fees, and serviceable PIN list in Admin Settings.
- **Related Pending Work IDs:** `PWR-07`

## DEC-08 — Verified Store NAP, Studio Hours & Contact Info
- **Why it is needed:** Placeholder phone (`+91 98400 00000`), address, and studio hours currently appear across Footer, `/contact`, policy pages, and `LocalBusiness` JSON-LD.
- **Available options:** Provide exact legal business Name, Street Address, Google Business Profile phone, support WhatsApp number, official email, GSTIN, and operating hours.
- **Risk of delaying it:** Incorrect customer visits/calls and mismatched Google Local SEO NAP citations.
- **Exact owner action required:** Provide verified NAP & business hours sheet before production launch.
- **Related Pending Work IDs:** `PWR-08`, `PWR-19`

## DEC-09 — Razorpay Live Credentials & Webhook Secret
- **Why it is needed:** Stage 6 checkout/webhook verification uses `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` from production environment variables.
- **Available options:** Activate Razorpay live keys after KYC/policy approval (**DEC-06**), or launch initially in Razorpay Test Mode during closed internal QA.
- **Risk of delaying it:** Public online card/UPI payments cannot settle real customer orders.
- **Exact owner action required:** Configure live Razorpay API keys + Webhook Secret (pointing webhook to `https://girirajcitygarments.com/api/webhooks/meta`? No — `https://girirajcitygarments.com/api/payment/webhook` with `payment.captured` & `payment.failed` events!).
- **Related Pending Work IDs:** `PWR-02`, `PWR-07`

## DEC-10 — Tailoring Advance Deposit Percentage (`TailoringSettings.advancePercentage`)
- **Why it is needed:** Stage 6 `/api/public/tailoring/requests/:requestId/pay-advance` reads configurable `TailoringSettings.advancePercentage` (default `50%`).
- **Available options:** Keep `50%` standard advance or adjust percentage (e.g., `30%` / `40%` / `100%`) and optional `deliveryCharge` in Tailoring Settings.
- **Risk of delaying it:** Incorrect deposit ratio collected on approved custom tailoring quotes.
- **Exact owner action required:** Confirm desired advance deposit percentage for online bespoke tailoring bookings.
- **Related Pending Work IDs:** `PWR-07`

## DEC-11 — Meta Business Portfolio Verification
- **Why it is needed:** Meta Cloud API production messaging tiers require verified Business Portfolio legal documents in Meta Business Manager.
- **Available options:** Complete Meta Business Verification directly in business.facebook.com, or continue using WATI temporarily only if preferred as bridge (not recommended due to extra subscription cost).
- **Risk of delaying it:** WhatsApp live notifications stay capped/disabled (`WHATSAPP_AUTOMATION_ENABLED=false`).
- **Exact owner action required:** Submit business GST/incorporation proof in Meta Business Manager and confirm verification approval.
- **Related Pending Work IDs:** `PWR-10`, `PWR-11`

## DEC-12 — WABA Billing & Payment Method
- **Why it is needed:** Meta Cloud API utility/marketing templates require an active Meta Business billing card / payment line for per-conversation Meta charges.
- **Available options:** Attach corporate credit/debit card directly in Meta WhatsApp Manager Billing.
- **Risk of delaying it:** Meta rejects outbound paid template sends in production even with valid tokens.
- **Exact owner action required:** Add and verify active billing method on the WhatsApp Business Account (WABA).
- **Related Pending Work IDs:** `PWR-10`

## DEC-13 — Permanent Meta System User Token (`META_WHATSAPP_ACCESS_TOKEN`)
- **Why it is needed:** Temporary 24-hour Graph API tokens expire daily; production requires a non-expiring System User token with `whatsapp_business_messaging` and `whatsapp_business_management`.
- **Available options:** Generate System User token inside Meta Business Settings and place in Hostinger `.env` (alongside `META_APP_SECRET`, `META_WHATSAPP_PHONE_NUMBER_ID`, `META_WEBHOOK_VERIFY_TOKEN`).
- **Risk of delaying it:** Live outbound WhatsApp integration remains off in dry-run mode.
- **Exact owner action required:** Generate permanent System User token and coordinate secure insertion into production `.env`.
- **Related Pending Work IDs:** `PWR-10`

## DEC-14 — Approval of the 11 WhatsApp Utility Templates
- **Why it is needed:** Meta requires exact template names/parameters/language to carry `APPROVED` status before live utility sends succeed.
- **Available options:** Approve the wording documented in `GCG_WATI_TEMPLATE_MAPPING.md` / WhatsApp Config, submit all 11 Utility templates in Meta Manager (and optionally marketing review-invite template if desired), or trim optional milestones.
- **Risk of delaying it:** Outbound template sends fail provider validation or remain suppressed.
- **Exact owner action required:** Review template wording, submit to Meta WhatsApp Manager, and confirm `APPROVED` status before enabling live sends.
- **Related Pending Work IDs:** `PWR-11`

## DEC-15 — Active WhatsApp Number Migration / Coexistence Decision
- **Why it is needed:** Live store operations already use a primary WhatsApp number; disconnecting an active number without coexistence/clean migration risks disrupting daily customer chats.
- **Available options:** (A) Register a dedicated API number for automated transactional updates while keeping walk-in WhatsApp separate; OR (B) Use Meta WhatsApp Business App Coexistence / controlled migration plan after backup.
- **Risk of delaying it / rushing it:** Rushing risks losing phone access on the WhatsApp Business mobile app; delaying holds automated notifications in dry-run.
- **Exact owner action required:** Decide between dedicated notification number vs controlled coexistence/porting of the studio number.
- **Related Pending Work IDs:** `PWR-11`

## DEC-16 — Historical ₹650 Excess Payment on Order `#021226001`
- **Why it is needed:** Production audit surfaced a historical `₹650` excess payment recorded against ERP Order `#021226001` (`balanceAmount` negative / overpayment).
- **Available options:** (A) Record formal customer refund entry once accounting confirms cash/UPI refund occurred; (B) Apply credit adjustment to customer ledger / documented alteration charge.
- **Risk of delaying it:** Ongoing payment reconciliation variance in Accounts BI reports.
- **Exact owner action required:** Inspect paper bill `#021226001` and instruct Accounting whether `₹650` is a refund, tip/extra alteration, or customer credit.
- **Related Pending Work IDs:** `PWR-09`

## DEC-17 — Reactivation Decision for Tailors `T-001` to `T-004`
- **Why it is needed:** Legacy tailor profiles `T-001` through `T-004` are currently flagged `active: 0` in the database.
- **Available options:** Reactivate active tailors in Tailor Master for stitching job assignment, or leave permanently archived.
- **Risk of delaying it:** Active tailors missing from assignment dropdowns if still working, or inactive records accidentally reused if re-enabled unchecked.
- **Exact owner action required:** Confirm employment/active status of tailors `T-001`..`T-004` with workshop supervisor.
- **Related Pending Work IDs:** `PWR-17`

## DEC-18 — `/commerce/*` Route & Portal Exposure Timing + Backup Key
- **Why it is needed:** Determine whether E-Commerce Admin (`/commerce/*`) launches simultaneously with the public storefront upgrade, plus confirm off-server storage of the 64-hex `BACKUP_ENCRYPTION_KEY`.
- **Available options:** Enable `/commerce/*` exclusively for authenticated Commerce Admins immediately upon Hostinger deployment, or keep Commerce Admin restricted behind internal VPN/IP allowlist during initial rollout.
- **Risk of delaying it:** Unclear operational ownership of online catalog/order fulfillment desk at go-live; unbacked `BACKUP_ENCRYPTION_KEY` risks unrecoverable encrypted snapshots if `.env` is lost.
- **Exact owner action required:** Approve `/commerce/*` go-live access scope and confirm password-manager storage of `BACKUP_ENCRYPTION_KEY`.
- **Related Pending Work IDs:** `PWR-02`, `PWR-17`
