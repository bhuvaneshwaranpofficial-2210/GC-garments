# GIRIRAJ CITY GARMENTS — E-COMMERCE ADMINISTRATION & CMS AUDIT

**Date:** December 30, 2026  
**Scope:** `/commerce/*` Commerce Admin Workspace (`CommerceLoginView.tsx`, `CommerceWorkspaceView.tsx`, `EcommerceManagementView.tsx`, `BulkPricingSpreadsheetEditor.tsx`, `WebsiteManagementView.tsx`, `StorefrontControlPanel.tsx`, `CollectionsManagerPanel.tsx`, `EditorialManagerPanel.tsx`, `SeoIntelligencePanel.tsx`, `TailoringCatalogueAdmin.tsx`, `FabricCatalogueAdminPanel.tsx`, `MediaPickerModal.tsx`, `EcommerceAdminSettingsPanel.tsx`) and backend routes (`commerceAuthRoutes.ts`, `commerceRoutes.ts`, `commerceOpsRoutes.ts`, `cmsRoutes.ts`, `seoGrowthRoutes.ts`, `commerceAutomationRoutes.ts`, `delhiveryRoutes.ts`).

---

## 1. Admin Authentication & Session Isolation

- **Cookie Isolation:** Uses dedicated `gcg_commerce_session` + `gcg_commerce_refresh` cookies separate from ERP (`giriraj_session`) and Customer sessions.
- **Critical Fix Applied (Dec 30):** `POST /api/commerce/auth/register` was previously publicly open and granted active `COMMERCE_MANAGER` roles. It is now restricted to initial bootstrap (`count === 0`) or authenticated `COMMERCE_SUPER_ADMIN` / `SUPER_ADMIN` / `OWNER`, and the public "Sign Up" tab was removed from `CommerceLoginView.tsx`.
- **Remaining Security Hardening:** Add DB `tokenVersion` + `isActive` check inside `verifyCommerceAuthToken` middleware (`server/middleware/commerceAuth.ts`) for immediate access-token revocation on password reset.

---

## 2. Capability Matrix (Checklist 111–140)

| Module / Capability | Status | Evidence & Fixes Applied Dec 30 |
|---|---|---|
| Admin Login, Forgot & Reset Password | **COMPLETE** | `CommerceLoginView.tsx`, `commerceAuthRoutes.ts` (public self-signup locked). |
| Overview Dashboard & KPIs | **COMPLETE** | `CommerceWorkspaceView.tsx` (`OVERVIEW`), `GET /api/commerce/ops/overview`. |
| Product CRUD, Variants & Safe Archiving | **COMPLETE** | `EcommerceManagementView.tsx`, `/api/catalog*`. Soft-archives (`ARCHIVED`, `isActive: false`), rejects base64, invalidates public cache. |
| Bulk Pricing Spreadsheet | **COMPLETE** | `BulkPricingSpreadsheetEditor.tsx`, `/api/commerce/admin/catalog/bulk-pricing`. Syncs variant stock & invalidates cache. |
| Inventory & Inbound POs | **COMPLETE (Fixed Dec 30)** | Fixed `CommerceWorkspaceView.tsx` to read backend `healthFlags`, `sales30d`, and `RECEIVED`/`CLOSED` inbound statuses (previously blank due to `healthStatus`/`velocity`/`COMPLETED` mismatch). |
| Listing Health | **COMPLETE (Fixed Dec 30)** | Fixed `undefined%` score display in `CommerceWorkspaceView.tsx:1389`. |
| Media Library & Uploads | **COMPLETE (Fixed Dec 30)** | Fixed `ReferenceError: PUBLIC_MEDIA_CATEGORIES is not defined` in `cmsRoutes.ts:1323`; allowed `requireCommerceOrErpStaff` on `POST /api/media/upload` (`mediaRoutes.ts`) so Storefront & Fabric uploads no longer 401 for Commerce Admins; fixed B2 false positives in `auditMediaReferences()`. |
| Online Orders, Fulfillment & Returns | **PARTIALLY IMPLEMENTED (Fixed Key Bugs Dec 30)** | Fixed `deliveryAddress` (`addresses[0]`) and `lineTotal` in Order Detail & Print Slip (`CommerceWorkspaceView.tsx`); fixed ERP->Commerce sync crash on override tailoring handoffs & `DELIVERED` mapping (`commerceRoutes.ts:747-792`). Remaining: add `SENT_TO_ERP`/`PAID`/`REFUNDED` to status dropdown and required-SKU validation hint on returns modal. |
| Collections & Editorial Manager | **COMPLETE** | `CollectionsManagerPanel.tsx`, `EditorialManagerPanel.tsx`. Fixed `/collections/:slug` client route reload (`seoConfig.ts`). |
| Website CMS Studio | **PARTIALLY IMPLEMENTED** | Hero slides, categories, collections, bespoke banner, and heritage story sync live to MariaDB and reflect on `HomePage.tsx`. Promo banners, announcements, homepage section toggles, navigation editor, and website contact settings save to MariaDB but are not yet consumed by `HomePage.tsx`/`PublicHeader.tsx`/`PublicFooter.tsx`. |
| SEO Intelligence Panel & SSR Overrides | **COMPLETE (Fixed Dec 30)** | Added `credentials: 'include'` to `PUT /api/admin/seo/{pages,synonyms}`, fixed unreadable black-on-black inputs in `SeoIntelligencePanel.tsx`, fixed `SEO_PAGE_METADATA` array parsing & JSON-LD XSS escaping & `/commerce` non-indexable rule in `seoService.ts`. |
| Store Config (COD & PINs) | **PARTIALLY IMPLEMENTED (Fixed Dec 30)** | Fixed `PUT /api/commerce/admin/cod-config` (`checkoutRoutes.ts`) to persist `minOrderValue`/`maxOrderValue`, and allowed Commerce Admins on `/api/erp/integrations/status`. Remaining: mount `EcommerceAdminSettingsPanel` directly inside Commerce Workspace (currently in ERP Settings). |
| Coupons / Discounts, Subcategories, Featured Flag | **NOT IMPLEMENTED** | `CommerceCoupon` schema exists with 0 routes/UI; flat `Category` model has no `parentId`; `CatalogProduct` has no `isFeatured` flag. |
| Shipping (Delhivery) & Commerce Automations UI | **BLOCKED / PARTIALLY IMPLEMENTED** | Delhivery backend (`delhiveryRoutes.ts`) updated to allow `requireCommerceOrErpStaff`, remains intentionally disabled (`DELHIVERY_ENABLED=false`). Newsletter/Abandoned-Cart/Review-Invite admin endpoints exist in `commerceAutomationRoutes.ts` without UI tabs yet. |

---

## 3. Admin -> MariaDB -> Storefront & ERP Integration Status

- **Products, Bulk Pricing, Publishing, Hero Slides, Categories, Collections, Bespoke Banner, Heritage Story, Tailoring Fabrics/Garments/Works:** Persist to MariaDB, auto-invalidate public cache, and reflect live on `girirajcitygarments.com`.
- **Online Order -> ERP Handoff (`POST /api/commerce/admin/orders/:id/send-to-erp`):** Verified passing in `tests/erpCommerceSeparation.test.ts` (5/5 tests pass) — transfers order to `ErpCommerceHandoff` + mirrors to ERP `orders` without duplicating Commerce revenue into ERP finance, and syncs production status updates back to Commerce!
