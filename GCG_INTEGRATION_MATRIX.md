# Giriraj City Garments — Integration Matrix (Post-Completion)

**Date:** December 30, 2026

| Integration | Scope | Implementation Status | Live Environment Status | Notes |
|---|---|---|---|---|
| **MariaDB (Hostinger `u728224207_City_garments`)** | Core ERP, Shop, E-Commerce, CMS, Coupons, Wishlists, Carts | **COMPLETE** | **LIVE & VERIFIED** | 103 tables, 16,843 rows verified. |
| **Backblaze B2 (`gc-fashions`)** | Media assets + Encrypted DB backups | **COMPLETE** | **LIVE & VERIFIED** | Encrypted full backup uploaded (`backups/db/2026-12/gcg-full-backup-2026-12-30T11-12-53-598Z.json.gz.enc`) and `HEAD`-verified (`438,051` bytes). |
| **Hostinger SMTP Email** | Worker invites, password resets, email OTPs | **COMPLETE** | **LIVE & VERIFIED** | Tested live in `tests/workerAuthAndPermissions.test.ts` (Test 4 PASS). |
| **Public Storefront ↔ MariaDB Cart & Wishlist** | Authenticated cart mutations (`PUT /api/cart/sync`) & wishlist (`GET/POST/DELETE /api/customer/wishlist`) | **COMPLETE** | **VERIFIED** | Covered by `tests/finalCompletionFeatures.test.ts` & `tests/customerAuthCheckout.test.ts`. |
| **Checkout ↔ Server Coupon Engine** | Coupon CRUD, `/api/public/coupons`, `/api/public/coupons/validate`, Checkout discount persistence | **COMPLETE** | **VERIFIED** | Covered by `tests/finalCompletionFeatures.test.ts`. |
| **Commerce Admin ↔ Public Storefront CMS** | `/api/cms/public` driving Announcement Bar, Website Settings (phone/email/tagline), Promo Banners | **COMPLETE** | **VERIFIED** | Wired in `PublicWebsite.tsx` & `PublicFooter.tsx`. |
| **Commerce Admin ↔ ERP Workshop Handoff** | Manual `Send to ERP` (`ErpCommerceHandoff`) + status sync back to Commerce | **COMPLETE** | **VERIFIED** | Covered by `tests/erpCommerceSeparation.test.ts` (5/5 PASS). |
| **Catalogue Variant Edits ↔ Commerce Inventory** | `PATCH /api/catalog/:productId` auto-upserting `CommerceInventoryItem` | **COMPLETE** | **VERIFIED** | Atomic inside Prisma transaction in `server/routes/erpRoutes.ts`. |
| **Shop Counter Orders ↔ ERP Accounts** | `shopApi.listOrders()` consolidated in `AccountsView.tsx` | **COMPLETE** | **VERIFIED** | Non-destructive read consolidation alongside main ERP totals. |
| **Cash on Delivery (COD)** | Full COD validation, idempotency, order creation, inventory reservation | **COMPLETE** | **DISABLED IN STORE CONFIG** | `codEnabled: false` in live `/api/checkout/config`; enable via Commerce Admin → Store & COD Settings when approved. |
| **Razorpay Online Payments** | Order creation, HMAC verify, webhook, advance pay | **COMPLETE (HELD)** | **INTENTIONALLY DISABLED** | `ONLINE_PAYMENTS_ENABLED=false` per no-online-payment launch policy. |
| **Delhivery Shipping** | Channel `"Giriraj City Garments"`, pickup `GIRIRAJ CITY GARMENTS B2C`, PIN check | **COMPLETE (HELD)** | **INTENTIONALLY DISABLED** | Live API PIN check `641001` verified `HTTP 200`; `DELHIVERY_ENABLED=false` until launch approval. |
| **WAAPI WhatsApp** | Outbox, templates, campaigns, customer consent | **READY (CODE)** | **BLOCKED** | Awaiting live `WAAPI_API_TOKEN` & `WAAPI_INSTANCE_ID`. |
| **MSG91 SMS OTP** | Login/Register/Change-Mobile OTP flow | **READY (CODE)** | **BLOCKED** | UI integrated (`SmsOtpPanel`); requires live MSG91 credentials to send SMS. |
| **Google Sign-In OAuth** | Customer login & account linking | **READY (CODE)** | **BLOCKED** | Awaiting live `GOOGLE_CLIENT_ID`. |
| **PWA Web Push** | Service worker + subscription schema | **PARTIAL** | **BLOCKED** | Awaiting VAPID keys (`VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`). |
| **Gemini AI Image Editor** | `/api/catalog/ai-edit-image` | **READY (CODE)** | **BLOCKED** | Awaiting `GEMINI_API_KEY`. |
