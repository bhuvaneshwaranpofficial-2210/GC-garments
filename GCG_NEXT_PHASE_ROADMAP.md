# GIRIRAJ CITY GARMENTS — NEXT PHASE ROADMAP

**Baseline:** Stage 6 Master Implementation completed locally and verified on isolated test DB `u728224207_City_test` (`43/43` Vitest files, `257/257` tests, clean `tsc` & `vite build`).  
**Cross-Reference:** Every item below maps directly to [GCG_STAGE6_PENDING_WORK_REGISTER.md](file:///e:/Garments/GCG_STAGE6_PENDING_WORK_REGISTER.md).

---

## 1. Immediate (Remaining P0 — Release, Financial, Security & Compliance Blockers)

Execute strictly in sequence before public e-commerce cutover:
1. **`PWR-01` — Production Backup & Media Archive:** Dump `u728224207_City_garments`, verify clean restore on a disposable DB, and archive `MEDIA_STORAGE_ROOT` uploads.
2. **`PWR-02` — Production `.env` Parity:** Provision `COMMERCE_JWT_SECRET`, `JWT_SECRET`, `ALLOWED_ORIGINS`, `SMTP_*`, and backed-up `BACKUP_ENCRYPTION_KEY`.
3. **`PWR-03` — Sequential Production Migrations:** Apply `20261206000003` -> `20261207000001` -> `20261207000002` -> `20261207000003` to `u728224207_City_garments`.
4. **`PWR-04` — Hostinger Deployment & Smoke Verification:** Deploy build cleanly (`dist/` + Node backend) and verify `/api/health`, `/policies/*`, `/llms.txt`, `/api/public/track`, and `/api/public/assistant/query`.
5. **`PWR-06` & `PWR-08` — Owner Legal Policies & Verified NAP:** Replace `[DRAFT PENDING OWNER APPROVAL]` policy copy and placeholder NAP/store hours across Footer, `/contact`, and `LocalBusiness` JSON-LD.
6. **`PWR-05` & `PWR-07` — Live Catalog Pricing, Stock & Razorpay Cutover:** Populate selling prices/MRPs/variant stock for Ready-to-Wear SKUs, set COD bounds, and configure live Razorpay keys + webhook URL.
7. **`PWR-09` — Historical Accounting Resolution:** Record owner-approved disposition for Order `#021226001` (`₹650` excess payment).

---

## 2. Short-Term (Remaining P1 — ERP, E-Commerce, WhatsApp & Security Polish)

1. **`PWR-10` & `PWR-11` — Meta Cloud API Direct Go-Live:** Complete Meta Business Verification, WABA billing, permanent System User token, safe phone number strategy, approve the 11 utility templates, and run controlled cutover (`WHATSAPP_AUTOMATION_ENABLED=true`, `WHATSAPP_DRY_RUN=false`).
2. **`PWR-16` — Automated Lint & Playwright E2E Suite:** Add `eslint` (`npm run lint`) and headless Playwright end-to-end tests covering checkout, tailoring quote -> advance pay, and ERP production transitions against staging.
3. **`PWR-13` — Legacy Token Retirement:** Disable OTP-bypass legacy customer login fallback and remove `giriraj_staff_auth_token` `localStorage` persistence once cookie-only parity is verified live.
4. **`PWR-14` — Full-DB Front Desk Customer Search:** Upgrade Front Desk customer search query in `OrderContext.tsx` from 50 cached rows to paginated backend search across `4,236+` customers with duplicate phone alerts.
5. **`PWR-15` — ERP QC, Refunds & Wage Accounting:** Block pre-QC `READY_FOR_TRIAL` transitions, add refund/overpayment UI in `AccountsView.tsx`, fix payment-date grouping in `ReportsView.tsx`, and migrate `localStorage` tailor wages to MariaDB tables.
6. **`PWR-12` — SKU `cost_price` & Category Banners:** Populate COGS to unlock gross margin metrics in `/api/erp/analytics/executive-summary` and upload all `8` category banners.

---

## 3. Growth (P2 — SEO, Conversion & Operational Scale)

1. **`PWR-17` — Workforce & Portal Governance:** Apply owner decision on tailors `T-001`–`T-004` (`active: 0`) and `/commerce/*` access scope.
2. **`PWR-18` — Canonical Slug `301` Redirects:** Backfill SEO slugs across existing catalog rows and add `301` redirects from `/products/:productId` to `/products/:slug`.
3. **`PWR-19` — Storefront WOFF2 Fonts, Size Guides & Local SEO Pages:** Self-host webfont WOFF2 assets, add category measurement size charts, and publish Tamil Nadu bespoke tailoring landing pages.
4. **`PWR-20` — Seller Central Inventory Reconciliation UI:** Add admin views comparing `ProductVariant.stock` vs `CommerceInventoryItem.onHandQty` with audit history.

---

## 4. Future Enhancements (P3 — Optional Roadmap)

1. **`PWR-21` — Optional LLM Intent Fallback for Long-Tail Search:** Wire an optional low-cost Gemini JSON intent parser fallback in `aiAssistantService.ts` while retaining deterministic MariaDB catalog grounding and strict zero-mutation guardrails.
