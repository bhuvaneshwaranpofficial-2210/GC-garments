# Giriraj City Garments — Stage 6 Phase 0 Business Growth Strategy

**Audit Mode:** Strictly Read-Only Phase 0.  
**Core Distinction:** Initiatives are strictly separated into **(A) Direct Revenue & Conversion Drivers** vs **(B) Visual Polish & Brand Perception**, with realistic operational KPIs and zero fabricated conversion/traffic forecasts.

---

## 1. Revenue-Driving Initiatives vs Visual Polish

| Classification | Initiative | Mechanism & Measured Commercial KPI |
| :--- | :--- | :--- |
| **REVENUE DRIVER** | **1. Price Ready-to-Buy SKUs & Fix Variant/Razorpay Checkout (`ECOM-02`, `03`, `05`, `08`)** | Converts the **44/45** currently unpurchasable (`₹0 Custom Quote`) SKUs into checkout-enabled products with real variant stock, accurate price adjustments, and working Razorpay verification/retry. **KPI:** Checkout completion rate & online revenue (`CommerceRevenueLedger`). |
| **REVENUE DRIVER** | **2. Repair Custom Tailoring Funnel & Online Quote-to-Advance Flow (`ECOM-06`, `07`)** | Fixes hardcoded Long Dress form (`TailoringPage.tsx:260`) and links staff quotations -> Razorpay Advance deposit -> ERP `CWH-*` handoff cleanly. **KPI:** Custom tailoring submission rate, quotation acceptance %, advance collections. |
| **REVENUE DRIVER** | **3. Enable Tracking Across Online Orders + Customer Account Stability (`ECOM-04`, `10`)** | Eliminates `404` on `/api/public/track` for `ONL-*` orders and broken retry-payment handlers, capturing repeat visits cleanly. **KPI:** Failed-payment recovery rate & support deflection. |
| **REVENUE DRIVER** | **4. Cost-Zero Direct WhatsApp Notifications (`Phase 14 Meta Direct + Inbox`)** | Cuts recurring BSP SaaS subscription fees to **₹0/month** while boosting pickup speed, balance collections, and boutique enquiries at ₹0.115/Utility message. **KPI:** Customer reply SLA, pickup turnaround, balance recovery rate. |
| **REVENUE DRIVER** | **5. Server Cart Persistence & Opt-In Abandoned-Cart / Repeat Retention (`ECOM-09`, `AUTO-01`)** | Syncs carts cross-device and enables consented reminders + curated post-delivery tailoring cross-sell (matching blouse/dupatta). **KPI:** Abandoned cart recovery rate & 90-day repeat buyer rate. |
| **REVENUE DRIVER** | **6. Populate `cost_price` & Merchant Product Slugs/Schemas (`ECOM-08`, `SEO-01`, `SEO-03`)** | Unlocks gross margin visibility per category (`0%` today) and qualifies products for Google Merchant Center (`/policies/*` 200 OK + INR pricing). **KPI:** Gross margin % by category & Merchant feed eligibility %. |
| **APPEARANCE / BRAND POLISH** | **7. 8 Category Banner Visuals (`banner_media_id`) & Storefront Font/LCP Polish (`SEO-04`)** | Eliminates hero pulse flicker and blank category banners, strengthening bridal luxury perception. **KPI:** Mobile `LCP` (seconds), `CLS`, above-the-fold bounce rate. |
| **APPEARANCE / BRAND POLISH** | **8. Authentic Editorial Stories & Regional Tailoring Pages (`SEO-02`, `AI-04`)** | Builds search authority & bridal trust across Chennai/Erode/Coimbatore/Madurai with real craftsmanship photography. **KPI:** Organic impressions, branded vs non-branded clicks in Google Search Console. |

---

## 2. Structured Growth Findings

### GROW-01 — `97.8%` of Published Catalogue Blocked From Online Checkout (`₹0` Pricing)
- **Finding ID:** `GROW-01`
- **Page/module:** `CatalogProduct`, `ShopPage`, `ProductDetailPage`, `CheckoutPage`
- **Current behaviour:** `44/45` published garments have `price = 0` (`Custom Quote`) and `46/46` have `cost_price = 0`. Only `1` SKU has an INR price and `1` `ProductVariant` exists in DB.
- **Expected behaviour:** Owner defines direct-buy INR prices, MRP, cost price, and variant stock for flagship ready-to-wear & standard stitched SKUs, leaving only true bespoke bridal couture on Custom Quote.
- **Evidence:** [GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md](file:///e:/Garments/GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md).
- **Business impact:** Directly caps maximum possible online GMV and leaves zero margin telemetry (`cost_price = 0`) for discounting decisions.
- **Technical impact:** Requires clean bulk CSV/ERP pricing & variant stock import alongside unified `CommerceInventoryItem` sync.
- **Priority:** `P1`
- **Recommended solution:** Provide owner pricing/cost workbook upload in Phase 6.2 and enable direct checkout on priced SKUs post-`ECOM-02`/`ECOM-05`.
- **Dependencies:** Business owner commercial pricing & cost data.
- **Estimated complexity:** Medium.

### GROW-02 — Zero Repeat-Purchase, Cross-Sell, or Tailoring Retention Loops
- **Finding ID:** `GROW-02`
- **Page/module:** `ProductDetailPage.tsx`, `CustomerAccountPage.tsx`, `whatsappOutboxService.ts`
- **Current behaviour:** PDPs show static category matches with no occasion/fabric pairing (`Saree` -> matching `Custom Bridal Blouse` CTA); delivered online customers receive no post-delivery care tips, review invitation, or saved measurement reuse prompt.
- **Expected behaviour:** Delivered Saree buyers see consented care/styling or matching custom blouse tailoring links; returning users reuse saved measurement profiles smoothly across orders; marketing broadcasts remain gated cleanly behind explicit `marketingOptIn`.
- **Evidence:** Inspection of `ProductDetailPage.tsx`, `CustomerAccountPage.tsx`, and `whatsappOutboxService.ts`.
- **Business impact:** Misses highest-margin customer segment (repeat bridal/festive custom blouse & ensemble orders from existing `4,236` customers).
- **Technical impact:** Needs relational cross-category tag pairing + `AUTO-03` post-delivery consented review/followup hook.
- **Priority:** `P2`
- **Recommended solution:** Add rule-based category cross-sell (`Saree` <-> `Tailoring Blouse` / `Skirt Top` <-> `Short Top`) + consented post-delivery follow-up in Phase 6.3/6.4.
- **Dependencies:** `ECOM-06` (working garment tailoring flow), `ECOM-10` (review auth fix), explicit customer consent.
- **Estimated complexity:** Medium.

### GROW-03 — No Attribution Tracking From Search, Campaigns & WhatsApp Links
- **Finding ID:** `GROW-03`
- **Page/module:** Storefront checkout, `/api/public/search`, `whatsappSupportService.ts`
- **Current behaviour:** Storefront orders and enquiries do not record lightweight UTM/channel source (`ORGANIC`, `DIRECT`, `WHATSAPP_SUPPORT`, `TAILORING_LANDING`), making ROI measurement across channels invisible.
- **Expected behaviour:** First-touch/session attribution (`utm_source`, `utm_medium`, referrer) is persisted cleanly on checkout drafts and enquiries (cookie-less `sessionStorage` + explicit `sourceChannel` field).
- **Evidence:** `prisma/schema.prisma` (`CommerceOrder`, `Enquiry`) inspection.
- **Business impact:** Owner cannot tell which collections, regional pages, or WhatsApp support interactions generate profitable orders.
- **Technical impact:** Additive nullable `attributionSource` field on storefront leads/orders (`Phase 6.3`).
- **Priority:** `P3`
- **Recommended solution:** Capture lightweight privacy-safe `sourceChannel` on enquiries and online orders to power `ReportsView` & `AI-05`.
- **Dependencies:** Stage 5 release deployment.
- **Estimated complexity:** Low.
