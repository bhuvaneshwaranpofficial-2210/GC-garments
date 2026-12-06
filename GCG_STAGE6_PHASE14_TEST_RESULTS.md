# Giriraj City Garments — Stage 6 Phase 14 Test & Build Results

**Date:** 2026-12-07  
**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation`  
**Database Isolation:** All test execution targeted `TEST_DATABASE_URL` (`srv1189.hstgr.io:3306/u728224207_City_test`); **zero tests or migrations executed against production `u728224207_City_garments`**. Zero real WhatsApp messages were dispatched (Graph API & WATI HTTP requests mocked cleanly).

---

## 1. Latest Verification Summary

| Check | Scope | Command | Result |
| :--- | :--- | :--- | :--- |
| **Isolated Phase 14 Suite** | `tests/metaWhatsAppDirectAndInbox.test.ts` (`5` comprehensive test blocks) | `node .../run_vitest_isolated.mjs tests/metaWhatsAppDirectAndInbox.test.ts` | **Passed — 5/5 tests (`15.13s`)** |
| **Full Regression Suite** | All `42` test files across ERP, E-Commerce, Security, Auth, Media, WATI & Meta Direct | `node .../run_vitest_isolated.mjs` (`vitest run --no-file-parallelism`) | **Passed — 42/42 test files, 249/249 tests (`215.99s`)** |
| **WATI Secondary Adapter Suite** | `tests/watiWhatsAppAutomation.test.ts` (`12` blocks / `27` scenarios preserved) | Included in 42/42 isolated run | **Passed — 12/12 blocks (`16.22s`)** |
| **TypeScript Static Check** | Entire backend, frontend & test workspace | `npx tsc --noEmit` | **Passed — exit code `0`** |
| **Production Build** | `prisma generate && tsc && vite build` | `npm run build` | **Passed — exit code `0` (`14.10s`, `2281` modules transformed)** |

---

## 2. Phase 14 Coverage Verified (`tests/metaWhatsAppDirectAndInbox.test.ts`)

1. **Meta Direct Provider & Error Handling:** Graph API `v27.0` endpoint URL formation, `getProviderHealth()`, `sendTemplateMessage()`, `sendSessionMessage()` (image/text), missing credentials fail-closed (`NOT_CONFIGURED`), startup validator warnings, Meta error codes `190` (`AUTH`), `130429` (`RATE_LIMIT`), `131047` (`WINDOW_EXPIRED`).
2. **Meta Webhook Challenge & Signature Verification:** `GET /api/webhooks/meta` (`200` challenge echo vs `403` invalid token), raw-body `X-Hub-Signature-256` HMAC-SHA256 verification (`401` reject on tampered/bad signature, `200` on valid signature), duplicate `webhookEventId` deduplication, out-of-order monotonic protection (`READ` retained when late `delivered` arrives), inbound `UNSUBSCRIBE`/`STOP` opt-out.
3. **Appointment Cancellation & No Duplicate Replay:** `notifyTailoringAppointment({ action: 'CANCELLED' })` uses `gcg_tailoring_appt_cancelled_v1`; `UNKNOWN_OUTCOME` checks `getMessageStatus()`; `ACCEPTED` notifications are never replayed.
4. **Native Inbox, Support Menu, Privacy & RBAC:**
   - Inbound `"1"` opens 24-hour customer service window and replies with `/track-order` / `/account` links **without exposing orders by phone matching alone**.
   - `INTERNAL_NOTE` never invokes `fetch`/provider APIs and marks internal notes strictly staff-only.
   - Open 24h window permits free-form `TEXT` reply; expired window enforces `409 SERVICE_WINDOW_EXPIRED`; unapproved templates return `400`.
   - Conversation assignment + Option `5` sets `humanHandoffPending: true` and blocks accidental `RESOLVED` (`409 HUMAN_HANDOFF_PENDING`).
   - `CUTTING` role receives redacted order list (`orderAccessGranted: false`, `0` orders), while `FRONT_DESK` sees linked orders when authorized.
5. **Cost Dashboard & WATI -> Meta Provider Migration:**
   - Distinguishes `metaChargesInr`, `gstTaxInr` (`18%`), and `bspPlatformChargesInr` (`₹0` on Meta Direct), with `marketingAutomationEnabled: false` and `SUPER_ADMIN`-only versioned rate cards.
   - Switching `wati` <-> `meta` enforces `SUPER_ADMIN` (`403` for `FRONT_DESK`) and `confirmProviderSwitch: true` (`400` without confirmation) while preserving legacy `WATI` `NotificationLog` rows untouched.
