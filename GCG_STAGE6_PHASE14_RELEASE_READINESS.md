# Giriraj City Garments — Stage 6 Phase 14 Release Readiness Report

**Date:** 2026-12-07  
**Repository:** `E:\Garments` (Branch `feat/wati-whatsapp-automation`; frozen Stage 5 release tag preserved at `v5.0.0-rc1-20261206` / `7fbf5ff`)  
**Target Domain:** `https://girirajcitygarments.com/`  
**Primary Provider Ready in Code:** Meta WhatsApp Cloud API Direct (`v27.0`) + Native `/erp/whatsapp-inbox`

---

## 1. Release Readiness Classification

> **`READY FOR SANDBOX TESTING & CONTROLLED CODE RELEASE`**  
> *(Live customer WhatsApp automation **REMAINS DISABLED** (`WHATSAPP_AUTOMATION_ENABLED=false`, `WHATSAPP_DRY_RUN=true`) pending Stage 5 Hostinger closure, production DB migrations, and owner Meta Business onboarding.)*

---

## 2. Stage 5 Production Blockers & Required Migration Sequence (Visible Gate)

Per [GCG_STAGE5_FINAL_PRODUCTION_DEPLOYMENT_REPORT.md](file:///e:/Garments/GCG_STAGE5_FINAL_PRODUCTION_DEPLOYMENT_REPORT.md), the following production prerequisites remain visible and **MUST** be executed in order before any live Phase 14 activation:

1. **Stage 5 Blocker B-3 — Verify Native SQL Backup & Disposable Restore:**
   - Fresh SQL dump of production `u728224207_City_garments` and disposable restore check prior to applying new schema changes.
   - Archive Hostinger server-side `MEDIA_STORAGE_ROOT` (protecting the live `3` `ORDER_REFERENCE` uploads outside `/hbuilds/` and `/public_html/`).
2. **Stage 5 Blocker B-1 — Production `.env` Parity on Hostinger:**
   - Verify `NODE_ENV=production`, `JWT_SECRET` (`>= 32` chars), distinct `COMMERCE_JWT_SECRET` (`>= 32` chars), `DATABASE_URL`, `ALLOWED_ORIGINS`, and persistent `MEDIA_STORAGE_ROOT`.
3. **Production Prisma Migration Sequence on `u728224207_City_garments` (Exact Order):**
   - Step A: Confirm `20261206000003_auth_sessions` already reconciled as applied (`prisma migrate status`).
   - Step B: Apply `20261207000001_wati_whatsapp_automation` (creates `whatsapp_consents` and `notification_logs` columns).
   - Step C: Apply `20261207000002_meta_native_inbox_and_cost` (creates `whatsapp_conversations`, `whatsapp_messages`, and `whatsapp_rate_cards`).
   *(Currently migrations B and C have been applied ONLY to isolated test DB `u728224207_City_test`.)*
4. **Stage 5 Blocker B-4 — Deploy Release & Verify Startup Health:** Deploy release build to Hostinger (`dist/` clean, zero boot security abort) with `WHATSAPP_AUTOMATION_ENABLED=false` & `WHATSAPP_DRY_RUN=true`.

---

## 3. Meta Account Actions Requiring Business Owner Participation

Before switching `WHATSAPP_AUTOMATION_ENABLED=true` or `WHATSAPP_DRY_RUN=false`:

1. Verify **Meta Business Portfolio** and Giriraj City Garments business entity + attach a valid **WhatsApp Billing Payment Method**.
2. Confirm **WhatsApp Business Account (WABA)** & register/safely migrate business phone number without disconnecting live WhatsApp Business App/WATI traffic prematurely.
3. Generate permanent **System User Access Token** (`META_WHATSAPP_ACCESS_TOKEN`) with `whatsapp_business_messaging`, `whatsapp_business_management`, `business_management`.
4. Provision Hostinger `.env` with `WHATSAPP_PROVIDER=meta`, `META_GRAPH_API_VERSION=v27.0`, `META_WHATSAPP_ACCESS_TOKEN`, `META_WHATSAPP_PHONE_NUMBER_ID`, `META_WHATSAPP_BUSINESS_ACCOUNT_ID`, `META_APP_SECRET`, and `META_WEBHOOK_VERIFY_TOKEN`.
5. Configure Developer App webhook URL `https://girirajcitygarments.com/api/webhooks/meta` + subscribe to `messages`.
6. Submit and obtain Meta **`APPROVED`** status for the **11 Utility templates** and mark approved flags inside ERP Settings.
7. Execute end-to-end verification using internal test phones in `/erp/whatsapp-inbox` before enabling customer sends.

---

## 4. Phase 14 Deliverable Index

- [GCG_META_CLOUD_API_AUDIT.md](file:///e:/Garments/GCG_META_CLOUD_API_AUDIT.md)
- [GCG_META_DIRECT_PROVIDER_IMPLEMENTATION.md](file:///e:/Garments/GCG_META_DIRECT_PROVIDER_IMPLEMENTATION.md)
- [GCG_META_WEBHOOK_SECURITY_REPORT.md](file:///e:/Garments/GCG_META_WEBHOOK_SECURITY_REPORT.md)
- [GCG_NATIVE_WHATSAPP_INBOX_SPEC.md](file:///e:/Garments/GCG_NATIVE_WHATSAPP_INBOX_SPEC.md)
- [GCG_WHATSAPP_CUSTOMER_SUPPORT_WORKFLOW.md](file:///e:/Garments/GCG_WHATSAPP_CUSTOMER_SUPPORT_WORKFLOW.md)
- [GCG_WHATSAPP_COST_DASHBOARD.md](file:///e:/Garments/GCG_WHATSAPP_COST_DASHBOARD.md)
- [GCG_META_PRODUCTION_ONBOARDING_GUIDE.md](file:///e:/Garments/GCG_META_PRODUCTION_ONBOARDING_GUIDE.md)
- [GCG_STAGE6_PHASE14_TEST_RESULTS.md](file:///e:/Garments/GCG_STAGE6_PHASE14_TEST_RESULTS.md)
- [GCG_STAGE6_PHASE14_RELEASE_READINESS.md](file:///e:/Garments/GCG_STAGE6_PHASE14_RELEASE_READINESS.md)
