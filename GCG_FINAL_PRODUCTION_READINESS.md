# GCG Final Production Readiness

## 1. Readiness Assessment
**Overall Status:** **Ready for Staging / Controlled Cutover** (with 2 minor non-blocking items documented below).

### Verified Criteria
- **Visually inspected:** Public storefront (`/`, `/shop`, `/collections`, `/custom-tailoring`, `/account` across `1920×1080`, `768×1024`, `390×844`, `360×800`) and all 13 ERP modules + QC + Incoming E-commerce (`1440×900`, `768×1024`, `390×844`).
- **Functionally tested:** Order Intake Phases 1–6, Front/Back Neck (`22`, `23`) for Kurthi/Tops, mandatory measurement gate, 800ms auto-save, garment-isolated Cutting cards, direct-iframe printing (`printHtmlDocument.ts`).
- **Database verified:** Live MariaDB (`12.3.4-MariaDB-log`) connected via Prisma `v7.10.1` (`4,236` customers, `2` walk-in orders, `45` products, `81` media assets).
- **Security tested:** Protected ERP endpoints return `401` unauthenticated; `/favicon.ico` `500` repaired to `200`; `stage03SeoAndHeaders.test.ts` (`10/10` passed).

### Remaining Items Before Full Production Cutover
1. **Migrate Remaining `27` `FILESYSTEM` Media Assets** (`TD-02`) to `BACKBLAZ_B2` before turning off `legacyFallbackEnabled`.
2. **Update `tests/stage02Security.test.ts:81`** (`TD-01`) to use a high-entropy `JWT_SECRET` so `COMMERCE_JWT_SECRET` assertion runs as intended.
3. **Physical HP Smart Tank 585 Driver Check** (`Not verified`): Install the official HP Full Feature Driver on the shop workstation so Windows exposes `A6 (105×148mm)` in Chrome's Paper Size dropdown.
