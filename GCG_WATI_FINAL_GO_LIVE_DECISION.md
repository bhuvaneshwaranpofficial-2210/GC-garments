# Giriraj City Garments — WATI Final Go-Live Readiness Decision

**Date:** 2026-12-07  
**Scope:** Stage 6 — Phase 13 WATI Production Integration Validation (`E:\Garments`, branch `feat/wati-whatsapp-automation`)  
**WATI Tenant Inspected:** `10308319` (`Wati Sandbox`, channel `14798024855`)

---

## Final Readiness Classification

> **`READY FOR SANDBOX TESTING`**  
> *(Explicitly **NOT** `READY FOR APPROVED CUSTOMER ROLLOUT` at this stage.)*

---

## 1. Basis for Classification

### Why It IS `READY FOR SANDBOX TESTING`
1. **Webhook Security & Payload Contract Verified:** Replaced unsupported `x-hub-signature-256` HMAC assumption with fail-closed Secret URL Token validation (`POST /api/webhooks/wati/:webhookToken` checked against `WATI_WEBHOOK_URL_TOKEN >= 32` chars via SHA-256 + `crypto.timingSafeEqual`), per-IP rate limiting (`120/min`), error log token redaction (`[REDACTED]`), monotonic status rank guard (`READ > DELIVERED > SENT > ACCEPTED`), replay deduplication, `failedCode`/`failedDetail` capture, and legacy/V2/BSUID payload normalization.
2. **WATI API v3 Outbox Contract Hardened:** `WatiApiV3Provider` sends `localMessageId` (`notificationId`), enforces `result`/`success`/`error` and `receivers[0].isValidWhatsAppNumber === false` validation, records HTTP `200` as `ACCEPTED` (never premature `DELIVERED`), and reconciles `UNKNOWN_OUTCOME` via `getMessageStatus()` before retry.
3. **Business Lifecycle Accuracy Fixed:** All 8 order notifications render customer-facing `Order.billNumber` / `CommerceOrder.orderNumber` instead of internal DB `Order.id`, and `STORE_PICKUP` orders no longer emit misleading courier `DISPATCHED` notifications.
4. **Full Engineering Verification Green:**
   - `npx tsc --noEmit` -> exited `0`
   - `node .../run_vitest_isolated.mjs` -> **`41/41` test suites passed, `244/244` tests passed** (`232.67s`) against isolated `u728224207_City_test` (including all 12 test blocks / 27 scenarios in `tests/watiWhatsAppAutomation.test.ts`)
   - `npm run build` -> exited `0` (`dist/` built cleanly in `8.88s`, 2280 modules transformed)

### Why It Is NOT Yet `READY FOR APPROVED CUSTOMER ROLLOUT`
1. **Zero GCG Approved Templates in WATI (`10308319`):** Live WATI workspace currently contains only `30` WATI demo templates and **`0` GCG business templates**; all 10 runtime template entries remain fail-closed (`approved: false`, `PENDING_OWNER_REVIEW`).
2. **Sandbox WABA Number Only:** Active WATI channel in tenant `10308319` is `Wati Sandbox` (`14798024855`), not Giriraj City Garments' verified production WhatsApp Business number.
3. **Production Webhook Target Pending Cutover:** Existing WATI webhook `6b15963eda45aa04dc15381e` remains untouched pointing to `https://girirajcitygarments.com/` and has not yet been updated to `/api/webhooks/wati/<WATI_WEBHOOK_URL_TOKEN>` post-deployment.
4. **Production DB & Deployment Pending Owner Release:** Migration `20261207000001_wati_whatsapp_automation` has only been applied to isolated test DB `u728224207_City_test` (not `u728224207_City_garments`), and Stage 5 Hostinger `.env`/media/deployment parity remains pending owner release execution.

---

## 2. Companion Phase 13 Reports

- [GCG_WATI_PHASE13_TECHNICAL_VALIDATION.md](file:///e:/Garments/GCG_WATI_PHASE13_TECHNICAL_VALIDATION.md)
- [GCG_WATI_WEBHOOK_SECURITY_VERIFICATION.md](file:///e:/Garments/GCG_WATI_WEBHOOK_SECURITY_VERIFICATION.md)
- [GCG_WATI_TEMPLATE_FINAL_APPROVAL.md](file:///e:/Garments/GCG_WATI_TEMPLATE_FINAL_APPROVAL.md)
- [GCG_WATI_CUSTOMER_NOTIFICATION_MAPPING.md](file:///e:/Garments/GCG_WATI_CUSTOMER_NOTIFICATION_MAPPING.md)
- [GCG_WATI_PRODUCTION_ONBOARDING_CHECKLIST.md](file:///e:/Garments/GCG_WATI_PRODUCTION_ONBOARDING_CHECKLIST.md)
