# GIRIRAJ CITY GARMENTS — CUSTOMER DESIGN RESEARCH (PHASE 1)

**Repository:** `E:\Garments`  
**Target Domain:** Indian Luxury Ethnic Wear & Bespoke Ladies Tailoring (`https://girirajcitygarments.com/`)  

---

## 1. Integration Status & Tool Observations

- **Mobbin MCP (`mobbin_mobbin`):** **DEFERRED (Paid-Plan Restriction).** Invoked in Phase 1 (`search_sections`, `search_screens`) and re-verified on 2026-12-07 via `list_collections`; all endpoints returned *"Mobbin MCP requires a paid plan. Upgrade at https://mobbin.com/pricing."* Per project rules, no subscription was purchased and no access restriction was bypassed. Google Stitch remains the authoritative visual design reference.
- **Figma Dev Mode MCP (`figma_figma`):** Connected via `whoami` (`user_id: 1487800676400405152`, handle `bhuvi`, `specs_enabled: true`). No external Figma file URL or node ID was provided in the prompt, so Google Stitch serves as the active visual design source of truth.
- **Google Stitch MCP (`stitch`):** Connected and active (`projects/13977689577202610486`).

---

## 2. Modern Luxury Indian Fashion UX Principles Applied

1. **Editorial Imagery First, Quiet Chrome:** Large portrait photography (`3:4` / `4:5` ratios) framed on `#F7F5EF` Warm Ivory and `#EEEAE1` Soft Cream surfaces with subtle `#E5E0D5` borders.
2. **Clear Typography Hierarchy:** `EB Garamond` reserved exclusively for editorial headings (`h1`–`h3`, hero titles, collection titles) paired with `DM Sans` for body copy, INR pricing (`tabular-nums`), measurement inputs, filter chips, and uppercase `0.12em` micro-labels.
3. **Structured Bento Discovery:** Category discovery and tailoring value propositions arranged in clean, balanced Bento grids (`12–16px` panel radius) with zero clutter or floating gimmicks.
4. **High-Trust Indian E-Commerce Flows:**
   - Instant visual distinction between fixed-price Ready-to-Wear SKUs and `Custom Quote` couture (`price <= 0`).
   - Clear variant swatches, live stock indicators, PIN serviceability validation, and Razorpay/COD clarity.
   - Guided 4-step Bespoke Tailoring workflow preserving saved master measurements.
