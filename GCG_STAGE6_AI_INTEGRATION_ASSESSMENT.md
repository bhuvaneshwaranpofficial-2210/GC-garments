# Giriraj City Garments — Stage 6 Phase 0 AI Integration Assessment

**Audit Mode:** Strictly Read-Only Phase 0.  
**Core Principle:** Every AI capability must query authoritative Giriraj City Garments MariaDB records (`CatalogProduct`, `ProductVariant`, `Category`, `Order`, `WhatsappConversation`) using low-cost hybrid retrieval or optional lightweight API inference, avoiding expensive recurring SaaS subscriptions.

---

## 1. Non-Negotiable AI Safety & Operational Guardrails

Giriraj City Garments **MUST NEVER** permit any AI assistant or automation to independently:
1. Confirm or settle payments (`Payment` / `CommercePayment`).
2. Modify product selling prices, MRP, discounts, or `cost_price`.
3. Promise unverified delivery dates or manufacturing capacity overrides.
4. Alter customer measurements (`CustomerMeasurement` / `Order.measurementSnapshot`) without explicit customer confirmation.
5. Advance or revert production stages (`Cutting`, `Stitching`, `QC`, `Dispatch`).
6. Approve or fail Quality Control (`QC`).
7. Mark orders `DELIVERED` or authorize refunds/cancellations.

---

## 2. Cost-Efficient AI Architecture Options

| Approach | Recurring Cost | Latency & Reliability | Best Fit for GCG |
| :--- | :--- | :--- | :--- |
| **Tier A: Deterministic + Hybrid Search (Zero Extra SaaS Cost)** | **₹0/month** (uses existing MariaDB full-text + 9 Tamil/Indian garment synonym groups + structured intent parsing) | `< 30 ms`, 100% factual (zero hallucination risk) | Natural-language garment attribute extraction (occasion, fabric, price band, category), WhatsApp 5-option menu routing, order/appointment lookup links, sales/margin SQL summaries. |
| **Tier B: Lightweight Pay-Per-Use LLM (e.g., Gemini Flash / Flash-Lite)** | Minimal pay-per-token (only triggered for ambiguous long queries, admin draft copy, or complex inbox reply drafts) | `300–800 ms`, server-side structured JSON output schema | Complex natural-language discovery queries mapped strictly onto verified `CatalogProduct` IDs, staff inbox draft replies inside `/erp/whatsapp-inbox`, admin product description drafts (staff-reviewed). |

---

## 3. Structured AI Opportunity Findings

### AI-01 — Limited Keyword Matching Without Natural-Language Attribute Parsing
- **Finding ID:** `AI-01`
- **Page/module:** `/api/public/search` (`ShopPage.tsx`), WebMCP search tools
- **Current behaviour:** Live production returns `404` on `/api/public/search`; local Stage 5 search matches keywords + 9 Tamil/Indian synonym groups (`kurthi/kurti`, `gagra/ghagra`), but cannot parse compound shopper intent such as `"silk bridal blouse stitching under 5000"` or `"lightweight festive anarkali ready to ship"`.
- **Expected behaviour:** Hybrid query parser extracts structured facets (`category`, `fabric`, `occasion`, `maxPrice`, `availability = IN_STOCK`) and queries live `CatalogProduct` + `ProductVariant` strictly from MariaDB—returning verified items or exact alternative categories without inventing prices or stock.
- **Evidence:** [GCG_STAGE6_SEO_AEO_GEO_GROWTH_PLAN.md](file:///e:/Garments/GCG_STAGE6_SEO_AEO_GEO_GROWTH_PLAN.md) (`9` synonym groups); live `404` probe on `/api/public/search?q=blouse`.
- **Business impact:** Higher search-to-PDP click-through rate and fewer zero-result exits on multi-word bridal/festive queries.
- **Technical impact:** Lightweight attribute parser + optional Gemini Flash fallback strictly returning SQL filter JSON (no free-text invention).
- **Priority:** `P2`
- **Recommended solution:** Add deterministic attribute/price/availability extractor ahead of full-text query in `/api/public/search` (Phase 6.4), optionally backed by structured JSON LLM parsing when `GEMINI_API_KEY` is configured.
- **Dependencies:** Stage 5 deploy (`ECOM-01`) + owner product pricing/fabric tags (`ECOM-08`).
- **Estimated complexity:** Medium.

### AI-02 — Grounded AI Shopping & Tailoring Guidance Assistant Missing
- **Finding ID:** `AI-02`
- **Page/module:** Storefront assistant & `TailoringPage.tsx` / `whatsappSupportService.ts`
- **Current behaviour:** `whatsappSupportService.ts` provides a deterministic 5-option menu on WhatsApp, while public web visitors lack an interactive discovery/tailoring guide to recommend the right garment type (`Gagra Top` vs `Kurthi` vs `Anarkali`), explain care/fabric notes, or direct customers to secure tailoring intake.
- **Expected behaviour:** Assistant answers using **only** verified published `CatalogProduct`, `TailoringGarment`, `TailoringFabric`, and policy FAQs—refusing to collect body measurements in unencrypted free-chat or invent custom prices/turnaround dates, and routing seamlessly to `/tailoring` or `/erp/whatsapp-inbox` human agents.
- **Evidence:** `server/services/whatsapp/whatsappSupportService.ts` + `src/public-site/PublicWebsite.tsx` inspection.
- **Business impact:** Guides undecided bridal/custom shoppers to appropriate collections or tailoring consultations without requiring constant live agent presence.
- **Technical impact:** Retrieval-augmented prompt over published Prisma entities + strict citation/ID validation before rendering cards.
- **Priority:** `P2`
- **Recommended solution:** Expose read-only grounded assistant endpoint returning clickable verified `CatalogProduct` cards & `/tailoring` deep-links (Phase 6.4), capped by rate limits & optional API budget guard.
- **Dependencies:** `SEO-01` (policy copy), `ECOM-06` (fixed tailoring category flow), `ECOM-08` (pricing/variants).
- **Estimated complexity:** Medium.

### AI-03 — Staff WhatsApp Inbox Triage & Reply Draft Suggestions
- **Finding ID:** `AI-03`
- **Page/module:** `/erp/whatsapp-inbox` (`WhatsAppInboxView.tsx`, `whatsappSupportService.ts`)
- **Current behaviour:** Phase 14 built a clean 3-panel inbox with internal notes, templates, and human escalation, but Front Desk staff type every custom reply manually without automated intent classification (`URGENT_TRIAL`, `PRICING_QUOTE`, `ORDER_STATUS`, `ALTERATION`) or pre-drafted polite responses.
- **Expected behaviour:** Inbound messages automatically tag enquiry intent for queue sorting and optionally generate an editable **draft reply** inside the staff composer—**never auto-sending without explicit staff click**.
- **Evidence:** `src/modules/whatsapp/WhatsAppInboxView.tsx` & `server/services/whatsapp/whatsappSupportService.ts`.
- **Business impact:** Reduces average Front Desk response time during bridal peak seasons while keeping 100% human control over customer commitments.
- **Technical impact:** Keyword + optional LLM classifier storing tag metadata without modifying core outbound send gates.
- **Priority:** `P3`
- **Recommended solution:** Add deterministic/LLM enquiry classification + optional `"Suggest Draft Reply"` button in `WhatsAppInboxView.tsx` (Phase 6.4).
- **Dependencies:** Meta Direct onboarding & active `/erp/whatsapp-inbox` adoption (`Phase 6.3`).
- **Estimated complexity:** Low–Medium.

### AI-04 — Manual Product Description & SEO Metadata Authoring Bottleneck
- **Finding ID:** `AI-04`
- **Page/module:** `EcommerceManagementView.tsx`, `WebsiteManagementView.tsx`
- **Current behaviour:** Merchandisers write product descriptions, care instructions, fabric notes, and alt text manually across 46+ products, leading to sparse catalog descriptions and generic alt text.
- **Expected behaviour:** Admin `"Generate Draft Copy"` button uses actual SKU attributes (`name`, `categoryName`, `fabric`, `occasion`, `embellishment`) to propose concise English + tasteful Indian couture descriptions & alt text for **merchandiser review & save**—never inventing discounts, ratings, or fake craftsmanship claims.
- **Evidence:** DB catalog audit (`46` products) & `EcommerceManagementView.tsx`.
- **Business impact:** Improves PDP conversion clarity and organic search richness once `SEO_PAGE_METADATA` is wired (`SEO-03`).
- **Technical impact:** Admin-only draft helper saving zero records until staff edits & clicks Save.
- **Priority:** `P3`
- **Recommended solution:** Add admin-gated description/alt-text draft endpoint triggered manually in catalog editor (Phase 6.4).
- **Dependencies:** `SEO-03` + owner brand tone review.
- **Estimated complexity:** Low.

### AI-05 — Missing Executive Sales, Margin & Production Bottleneck Summaries
- **Finding ID:** `AI-05`
- **Page/module:** `ReportsView.tsx`, `ManagementOverviewDashboard.tsx`, `CommerceWorkspaceView.tsx`
- **Current behaviour:** Analytics tables exist cleanly across ERP and Commerce, but owners have no concise automated weekly executive digest highlighting overdue orders, slow-moving collections, zero-result search queries, and category gross margins (currently blocked by `cost_price: 0`).
- **Expected behaviour:** Server computes verified SQL metrics (revenue, collections by payment date, conversion funnel drop-off, overdue jobs, category margin once `cost_price > 0`) and renders a clean natural-language summary strictly echoing verified numbers.
- **Evidence:** [GCG_STAGE6_MASTER_CURRENT_STATE_AUDIT.md](file:///e:/Garments/GCG_STAGE6_MASTER_CURRENT_STATE_AUDIT.md) (`46/46` at `cost_price: 0`; `ReportsView` period bug).
- **Business impact:** Surfacing true profitability by category & bottleneck delays directly guides stock buying and tailor capacity planning.
- **Technical impact:** Fix `ReportsView` `THIS_QUARTER`/payment-date SQL first (`Phase 6.2`), then summarize computed numbers deterministically/via LLM (`Phase 6.4`).
- **Priority:** `P3`
- **Recommended solution:** Repair reporting SQL accuracy first, collect `cost_price`, then layer factual executive digest cards in `ManagementOverviewDashboard`.
- **Dependencies:** `ECOM-08` (`cost_price > 0`) & reporting SQL fixes.
- **Estimated complexity:** Medium.
