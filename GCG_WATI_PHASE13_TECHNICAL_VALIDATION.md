# Giriraj City Garments — Stage 6 Phase 13 Technical Validation Report

**Date:** 2026-12-07  
**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation` (Baseline Stage 5 tag preserved at `v5.0.0-rc1-20261206` / `7fbf5ff`)  
**WATI Tenant / Workspace:** `10308319` (`Wati Sandbox`, channel `14798024855`)  
**Production Domain:** `https://girirajcitygarments.com/`

---

## 1. Executive Summary

Stage 6 — Phase 13 inspected the Phase 12 WATI WhatsApp automation codebase, verified actual WATI API v3 & webhook contracts against official documentation and live WATI MCP metadata, corrected five material technical defects, extended automated regression coverage in `tests/watiWhatsAppAutomation.test.ts`, and validated typechecking, tests, and production bundling.

Safe runtime defaults remain intact (`WHATSAPP_AUTOMATION_ENABLED=false`, `WHATSAPP_DRY_RUN=true`), existing WATI webhook `6b15963eda45aa04dc15381e` was NOT modified, no real customer messages were dispatched, and no production database migrations or Hostinger deployments were executed.

---

## 2. Verified Defects Found & Corrected

### Defect 1 — Unsupported `x-hub-signature-256` HMAC Assumption on Ordinary WATI Webhooks
- **Phase 12 Assumption:** `POST /api/webhooks/wati` and `WatiApiV3Provider.verifyWebhook()` assumed ordinary WATI WhatsApp webhooks sign payloads with `x-hub-signature-256` using `WATI_WEBHOOK_SECRET`.
- **Root Cause Verification:** Inspecting live WATI webhook `6b15963eda45aa04dc15381e` (`wati_get_webhook`) and MCP subscription tools (`wati_subscribe`, `wati_update_webhook`) confirmed that ordinary WATI WhatsApp webhooks accept only `{ url, event_types, status }` (`Enabled`/`Disabled`). They do **not** configure a shared secret or emit an `x-hub-signature-256` HMAC signature (unlike WATI Astra Gateway webhooks). Keeping `x-hub-signature-256` would reject all real WATI delivery/status callbacks in production.
- **Fix Implemented:**
  - Replaced ordinary WATI webhook auth with a fail-closed high-entropy **Secret URL Token** route: `POST /api/webhooks/wati/:webhookToken` alongside explicit fail-closed `401` on bare `POST /api/webhooks/wati`.
  - Validated `webhookToken` against `WATI_WEBHOOK_URL_TOKEN` (`>= 32` characters) via SHA-256 digest + `crypto.timingSafeEqual` in `WatiApiV3Provider.verifyWebhook()` (`server/services/whatsapp/watiProvider.ts`).
  - Added per-IP rate limiting (`createRateLimiter(120, 60 * 1000)`) on WATI webhook routes (`server/routes/whatsappAutomationRoutes.ts`).
  - Redacted `:webhookToken` paths (`$1[REDACTED]`) in `server/middleware/errorHandler.ts` so secrets never leak into logs.
  - Updated startup validator (`server/services/whatsapp/whatsappConfig.ts`) and `.env.example` to check `WATI_WEBHOOK_URL_TOKEN` (`>= 32` chars). Preserved `MetaCloudWhatsAppProvider`'s independent `x-hub-signature-256` HMAC verification.

### Defect 2 — Incomplete V2/BSUID Webhook Normalization, Correlation, Error Capture & Status Downgrade Risk
- **Root Cause:** Out-of-order callbacks or `_v2` / `_bsuid` WATI payloads needed uniform identifier extraction (`localMessageId`, `whatsappMessageId`, `watiId`, `conversationId`, `ticketId`, `channelId`, `bsuid`, `waId`), monotonic status guard, and `failedCode`/`failedDetail` persistence.
- **Fix Implemented:**
  - Exported `normalizeWatiWebhookPayload()` in `server/routes/whatsappAutomationRoutes.ts` handling legacy (`sentMessageDELIVERED`), V2 (`templateMessageSent_v2`, `sentMessageDELIVERED_v2`, `sentMessageREAD_v2`, `templateMessageFailed`, `sessionMessageFailed`), and BSUID (`_bsuid`) events.
  - Correlates `NotificationLog` by `localMessageId` (`notificationId`), `providerMessageId`, or normalized recipient + latest outbound log.
  - Enforces monotonic progression (`READ > DELIVERED > SENT > ACCEPTED`) via `STATUS_RANK`, preventing stale `DELIVERED` callbacks from downgrading `READ`.
  - Records `failedCode` and `failedDetail` in `lastError` and `providerPayloadJson`.
  - Preserves replay deduplication via `webhookEventId` and inbound `STOP` opt-out handling.

### Defect 3 — `WatiApiV3Provider` API v3 Request Correlation & Partial/Logical Rejection Handling
- **Root Cause:** `POST /api/ext/v3/messageTemplates/send` can return HTTP `200` with `result: false`, top-level `error`, or `receivers[0].isValidWhatsAppNumber === false` / `receivers[0].errors[]`.
- **Fix Implemented:**
  - Added `localMessageId?: string` (`notificationId`) to `SendTemplateMessageRequest` (`server/services/whatsapp/types.ts`), transmitted in `WatiApiV3Provider.sendTemplateMessage()` (`server/services/whatsapp/watiProvider.ts`) and `whatsappOutboxService.ts`.
  - Hardened `normalizeProviderResponse()` to inspect top-level `result===false || success===false || ok===false || error`, `receivers[0].isValidWhatsAppNumber === false` (`INVALID_RECIPIENT`, non-retryable), and `receivers[0].errors[]`.
  - Never upgrades HTTP `200` acceptance to `DELIVERED` (`status: 'ACCEPTED'`).
  - Treats HTTP `5xx`/`504`/network timeouts as `unknownOutcome: true`, triggering `getMessageStatus()` reconciliation inside `retryWhatsAppNotification()` before any retry (no blind duplicate send, no silent Meta failover).

### Defect 4 — Internal Database `Order.id` Used Instead of Customer-Facing Bill / Order Number
- **Root Cause:** Several order notification call sites passed internal DB PK `Order.id` without preferring `Order.billNumber` or `CommerceOrder.orderNumber`.
- **Fix Implemented:**
  - Added `resolveCustomerOrderNumber()` in `server/services/whatsapp/whatsappOutboxService.ts` and updated all 8 order helpers (`notifyOrderConfirmed`, `notifyPaymentReceipt`, `notifyProductionProgress`, `notifyTrialReady`, `notifyReadyForPickup`, `notifyOrderDispatched`, `notifyOrderDelivered`, `notifyBalanceDueReminder`).
  - Updated call sites across `server/index.ts`, `server/routes/erpRoutes.ts`, `server/services/paymentIntegrityService.ts`, `server/services/productionNotificationService.ts`, and `server/routes/customer/paymentRoutes.ts` to supply `orderNumber` (`billNumber` / `orderNumber`).

### Defect 5 — Store Pickup vs Courier Dispatch Lifecycle Conflation
- **Root Cause:** Walk-in counter orders have no courier shipment, yet dispatch helpers risked emitting courier `DISPATCHED` messages.
- **Fix Implemented:**
  - Updated `notifyReadyForPickup` and `notifyOrderDispatched` to accept `deliveryMode: 'STORE_PICKUP' | 'COURIER'`.
  - `STORE_PICKUP` orders emit `READY_FOR_PICKUP` (`in-store pickup` copy) and `DELIVERED` at counter handover, while `notifyOrderDispatched` skips courier `DISPATCHED` with reason `'Store pickup orders do not emit courier DISPATCHED notice; send DELIVERED at counter handover.'`.
  - `COURIER` orders (or explicit tracking dispatch) emit `DISPATCHED` -> `DELIVERED`, preserving the mandatory QC approval gate (`isOrderReadyForDispatch`).

---

## 3. Verification Results (Latest Runs)

| Check | Scope / Target | Command | Result |
| :--- | :--- | :--- | :--- |
| TypeScript check | Entire repository | `npx tsc --noEmit` | **Passed** (exit code `0`) |
| Isolated test suite | `u728224207_City_test` (`--no-file-parallelism`) | `node .../run_vitest_isolated.mjs` | **Passed — 41/41 test files, 244/244 tests** (`232.67s`) |
| WATI automation suite | `tests/watiWhatsAppAutomation.test.ts` (27 scenarios in 12 blocks) | Included in 41/41 isolated run | **Passed — 12/12 blocks** (`18.83s`) |
| Production bundle | Prisma Client + Vite client build | `npm run build` | **Passed** (exit code `0`, `dist/` built in `8.88s`, 2280 modules) |

---

## 4. Modified Implementation & Test Files

- `server/services/whatsapp/types.ts`
- `server/services/whatsapp/watiProvider.ts`
- `server/services/whatsapp/whatsappConfig.ts`
- `server/services/whatsapp/whatsappOutboxService.ts`
- `server/routes/whatsappAutomationRoutes.ts`
- `server/middleware/errorHandler.ts`
- `server/index.ts`, `server/routes/erpRoutes.ts`, `server/services/paymentIntegrityService.ts`, `server/services/productionNotificationService.ts`, `server/routes/customer/paymentRoutes.ts`
- `.env.example`
- `tests/watiWhatsAppAutomation.test.ts`
