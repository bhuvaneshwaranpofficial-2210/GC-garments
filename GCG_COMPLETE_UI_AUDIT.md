# GIRIRAJ CITY GARMENTS — COMPLETE UI AUDIT

**Date:** 2026-12-07  
**Branch:** `feat/wati-whatsapp-automation`  
**Scope:** Complete Digital Experience (Public Website + Ecommerce + Customer Portal + ERP)

## 1. Discovered Route & Component Inventory
- **Public Website & Ecommerce (`src/public-site/`):** `/`, `/shop`, `/collections`, `/collections/:slug`, `/product/:id`, `/cart`, `/checkout`, `/wishlist`, `/track-order`, `/custom-tailoring`, `/design-studio`, `/tailoring-appointment`, `/about`, `/contact`, `/bulk-orders`, `/faq`, `/policies/:slug`.
- **Customer Portal (`src/public-site/CustomerAccountPage.tsx`):** Login, Registration, OTP Verification, Profile, Address Book, Orders, Tailoring Requests, Measurements, Security Sessions, WhatsApp Consent.
- **Internal ERP & Commerce Admin (`src/modules/`, `src/pages/`, `src/components/`):** Staff Login (`/staff/login`), Commerce Login (`/commerce/login`), Dashboard (`ManagementOverviewDashboard.tsx`), Front Desk / 5-Step Order Creation (`Page1Customer.tsx`–`Page4Printing.tsx`), Orders Management (`OrdersManagementView.tsx`, `OnlineOrdersManagementView.tsx`, `OrderDetailPage.tsx`), Customer Management (`CustomerManagementView.tsx`, `CustomerDetailPage.tsx`), Cutting (`CuttingDashboard.tsx`), Stitching (`StitchingDashboard.tsx`, `TailorMasterView.tsx`), QC (`QCDashboard.tsx`), Dispatch (`DispatchDashboard.tsx`), Inventory (`InventoryView.tsx`), Accounts (`AccountsView.tsx`), Reports (`ReportsView.tsx`), Branches (`BranchManagementView.tsx`), Website Studio (`WebsiteManagementView.tsx`), Ecommerce Admin (`CommerceWorkspaceView.tsx`, `EcommerceManagementView.tsx`), WhatsApp (`WhatsAppInboxView.tsx`), Settings & Activity Logs (`SettingsView.tsx`, `ActivityLogsView.tsx`).

## 2. Legacy Defects Identified & Migrated
- Prohibited navy (`#0F172A`, `#1E293B`), corporate blue (`#2563EB`), purple-blue AI (`#A78BFA`, `#11131B`), ivory (`#F7F5EF`), champagne (`#C8B88A`), and `EB Garamond` body text tokens replaced across `index.html`, `src/styles/tokens.css`, `src/styles/erp-theme.css`, `src/styles/index.css`, `src/public-site/luxuryTheme.css`, and **122 / 125** active UI files.
- Operational print layouts (`src/components/print/**`, `*Print.tsx`, `*Print.ts`) explicitly excluded and preserved.
