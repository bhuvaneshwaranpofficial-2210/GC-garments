# GIRIRAJ CITY GARMENTS — STAGE 6 AI & AUTOMATION REPORT

**Repository:** `E:\Garments`  
**Implementation Service:** `server/services/aiAssistantService.ts`  
**API Router:** `server/routes/aiAssistantRoutes.ts` (mounted in `server/index.ts`)  

---

## 1. Workstream I — Natural-Language Product Search & Intent Discovery

- **Parser (`parseNaturalLanguageProductQuery`):**
  - Deterministic extraction of Indian ethnic wear categories (`Saree`, `Kurthi`, `Blouse`, `Anarkali`, `Gagra Top`, `Skirt Top`, `Short Top`, `Long Top`, `Jean Top`), fabrics (`silk`, `cotton`, `rayon`, `kanjeevaram`, `banarasi`, `chiffon`, `georgette`, etc.), colors, sizes, occasions, bespoke tailoring intent, and price constraints (`under ...`, `below ...`, `between X and Y`, `above ...`).
- **Grounded Search (`searchCatalogNaturalLanguage` & `GET /api/public/search` / `GET /api/public/assistant/search`):**
  - Filters strictly against `CatalogProduct` (`publicationStatus: 'PUBLISHED'`, `isActive: true`) and live `ProductVariant` rows in MariaDB.
  - Excludes `price <= 0` Custom Quote items from price-bounded ready-to-wear results and explicitly tags them `isCustomQuoteOnly: true`, `purchasable: false`.
  - Never fabricates prices, variants, or stock counts.

---

## 2. Workstream J — Grounded Public Storefront & Tailoring Assistant

- **Endpoint:** `POST /api/public/assistant/query` (rate-limited with `createRateLimiter(30, 5 * 60 * 1000)`).
- **UI Widget:** Lazy-loaded `src/public-site/PublicAssistantWidget.tsx` integrated into `src/public-site/PublicWebsite.tsx` (zero impact on initial homepage LCP bundle).
- **Hard Guardrails & Mutation Refusals (`MUTATION_REFUSAL_RULES`):**
  - Refuses cleanly (`refused: true`, `mutatedDatabase: false`) and returns verified page CTAs + human handoff links whenever asked to:
    1. Confirm or mark payments paid / process refunds
    2. Override or discount catalog/tailoring prices
    3. Promise or guarantee delivery dates
    4. Modify customer measurements in chat
    5. Advance production stages, approve QC, or mark orders `DELIVERED`
- **Grounded Responses:**
  - Tailoring inquiries cite only active `TailoringGarment` rows (`basePrice`, `turnaroundDays`) and `TailoringSettings.advancePercentage`.
  - Policy inquiries link directly to the verified `/policies/*` routes.

---

## 3. Workstream K — Staff Copilot Triage, Copy Drafts & Executive Analytics

1. **Enquiry Intent Classification & Inbox Reply Draft (`POST /api/erp/whatsapp/inbox/conversations/:conversationId/suggest-reply`, `POST /api/erp/ai/classify-inquiry`):**
   - Protected by `requireAuth` and `requireStaff`.
   - Classifies messages into `ORDER_STATUS`, `TAILORING_APPOINTMENT`, `BULK_ENQUIRY`, `RETURN_REFUND`, `PRICING_AVAILABILITY`, or `GENERAL_SUPPORT` and inspects linked `Order` / `CommerceOrder` status.
   - Returns `draftReply`, `autoSent: false`, `requiresStaffApproval: true` — **never sends outbound WhatsApp messages automatically**.
2. **Merchandising Product Copy & SEO Draft (`POST /api/erp/ai/draft-product-copy`):**
   - Protected by `requireAuth` and `requireStaff`.
   - Returns draft `seoTitle`, `metaDescription`, `description`, `highlights`, and `careInstructions` with `autoPublished: false`, `requiresStaffReview: true`.
3. **Owner Executive Summary (`GET /api/erp/analytics/executive-summary`):**
   - Protected by `requireAuth` and `requireStaff`.
   - Aggregates live verified counts & INR totals from `Order`, `CommerceOrder`, `SiteContent` (`TAILORING_REQUEST`), `CatalogProduct`, `NewsletterSubscriber`, and `NotificationLog`.
   - Explicitly flags `financialIntegrity.grossMarginAvailable: false` because SKU `cost_price` (COGS) is unpopulated, preventing invented margin estimates.
