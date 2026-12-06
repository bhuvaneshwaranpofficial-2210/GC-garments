# Giriraj City Garments — Existing System Audit

## Architecture Summary
- **Backend:** Express 5 (`server/index.ts`) with modular routers in `server/routes/` (`erpRoutes.ts`, `commerceRoutes.ts`, `commerceAuthRoutes.ts`, `commerceOpsRoutes.ts`, `customerAuthCheckoutRoutes.ts`, `readyToWearRoutes.ts`, `tailoringWorkflowRoutes.ts`, `productionWorkflowRoutes.ts`, `cmsRoutes.ts`, `mediaRoutes.ts`, `seoGrowthRoutes.ts`).
- **Database:** Hostinger MariaDB/MySQL via Prisma 7 (`@prisma/adapter-mariadb` in `server/prisma.ts`, schema in `prisma/schema.prisma`).
- **Frontend:** React 19 + Vite (`src/App.tsx` ERP workspace + `src/public-site/PublicWebsite.tsx` luxury storefront).
- **Separation:** ERP staff sessions (`giriraj_session`) and Commerce admin sessions (`gcg_commerce_session`) and Customer sessions (`gcg_customer_session`) are strictly isolated (`tests/phase9SeparationAuth.test.ts`, `tests/erpCommerceSeparation.test.ts`).

## Key Audit Findings & Fixes Applied
1. **Product Click Blank Page (`HomePage.tsx`, `PublicWebsite.tsx`):**
   - `HomePage.tsx` read `p.id` / `p.basePrice` while `/api/catalog` returns `productId` / `price`. Normalized to `p.id || p.productId || p._id` and `p.basePrice ?? p.price ?? 0`, plus guarded `PublicWebsite.tsx` so `PRODUCT` without an ID falls back to `ShopPage`.
2. **Product Gallery & Lightbox (`ProductDetailPage.tsx`):**
   - Replaced 2-column gallery with left vertical thumbnail strip + large main image, increased typography readability, and added floating zoomable lightbox (`Zoom In`, `Zoom Out`, `Reset`, `Close`, prev/next).
3. **Test Suite DB Client Race (`tests/phase9SeparationAuth.test.ts`, `tests/premiumVisualExperience.test.ts`, `tests/erpCommerceSeparation.test.ts`):**
   - Replaced early `const prisma = getPrisma()` captures (which held stale clients across `disconnectPrisma()`) with the live `prisma` Proxy from `server/prisma.ts`. All 32 test files (171/171 tests) pass.
4. **Remaining Gaps Being Closed:**
   - Mobile-number login fallback to verified Email OTP in `POST /api/auth/login`.
   - Visual 3-step checkout progress bar + Razorpay button & Step 3 confirmation card in `CheckoutPage.tsx`.
   - ERP Admin UI in `SettingsView.tsx` for Serviceable PIN Codes, COD Configuration, and honest External Integration Status (`SMTP`, `Razorpay`, `WhatsApp`).
