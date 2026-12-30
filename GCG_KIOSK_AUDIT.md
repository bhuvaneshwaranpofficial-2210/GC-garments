# GIRIRAJ CITY GARMENTS — KIOSK & TABLET ORDERING AUDIT

**Date:** December 30, 2026  
**Target Hardware:** Lenovo Idea Tab Pro (Landscape & Portrait) + Lenovo Smart Pen  
**Files Audited:** `src/App.tsx`, `src/components/Header.tsx`, `src/pages/Page1Customer.tsx`, `src/components/OrderIntakeGarmentSelector.tsx`, `src/components/DesignFirstAssignmentPanel.tsx`, `src/components/NeckDesignCatalogueModal.tsx`, `src/components/PenNotesCanvas.tsx`, `server/routes/walkinIntakeRoutes.ts`.

---

## 1. Kiosk Capability Audit

| Requirement | Status | Evidence & Remediation Applied Dec 30 |
|---|---|---|
| **Lenovo Idea Tab Pro Layout (Landscape & Portrait)** | **COMPLETE** | Responsive `<picture>` welcome hero (`kiosk-welcome-bg-portrait.jpg` vs `kiosk-welcome-bg.jpg`), `lg:grid-cols-12` (9-col main + 3-col sticky summary in landscape, collapsible on portrait), Step 4 full-width 2-pane studio, and `PenNotesCanvas` stylus support. |
| **Touch Targets** | **COMPLETE** | Welcome CTA `min-h-[80px]`, step pills `min-h-[60px]–[64px]`, inputs `h-[64px]`, primary buttons `min-h-[56px]–[64px]`, design assignment cards `min-h-[62px]–[68px]`. |
| **Customer Data Isolation (Kiosk Lock)** | **COMPLETE (Fixed Dec 30)** | **Previously BROKEN:** `App.tsx` did not pass `isKioskLocked` to `Page1Customer`, leaving `Find Customer` (`CustomerSearchModal`) and unauthenticated `Exit Customer Tablet Mode (Staff)` exposed.<br>**Fixed Dec 30:** `App.tsx` passes `isKioskLocked` to `Page1Customer` and blocks `CustomerSearchModal` while locked; `Page1Customer` enforces `customerMode = true` and hides unauthenticated Staff Mode exit buttons while locked (staff must unlock via Header password/PIN). Backend `POST /api/erp/walkin-intake/customer-lookup` now enforces `requireStaff` and fixes the broken `Customer.areaLocation` Prisma select. |
| **Session Inactivity Timeout** | **COMPLETE (Fixed Dec 30)** | Added a **3-minute inactivity auto-reset timer** in `Page1Customer.tsx` during locked/customer tablet mode across Steps 1–5 (resets order draft, clears PII/photos, returns to Step 1), complementing the existing 30s post-submission auto-reset and 4-hour server session TTL. |
| **Duplicate Submission Prevention** | **COMPLETE** | Client `isSubmittingOrder` lock, `OrderContext.submitOrder()` `idempotencyKey` enforced by DB `@unique`, and `POST /api/erp/walkin-intake/sessions/:id/confirm` idempotent confirmation. Verified by `tests/walkinOrderIntake.test.ts` (5/5 tests pass). |
| **Connection to ERP Order Intake & MariaDB** | **COMPLETE (Note Dual-Table Architecture)** | Walk-In Kiosk (`Page1Customer.tsx:851`) persists directly to MariaDB `orders` & `customers` (appears immediately in **Existing Order Book** & **Online Cutting Admin**). Counter Intake (`OrderIntakeQuickPage.tsx`) persists to isolated `shop_orders` & `shop_customers` (appears in **Shop Dashboard / Shop Orders / Shop Cutting Admin / Shop Delivery / Shop Audit**). |
| **Fullscreen Browser API** | **PARTIALLY IMPLEMENTED** | Kiosk Lock hides `SidebarNav` and Header chrome; browser address bar is hidden when installed/launched via Android PWA Standalone Mode (`display: "standalone"` in `manifest.webmanifest`), though an explicit `document.documentElement.requestFullscreen()` toggle button is not yet wired. |
