# GIRIRAJ CITY GARMENTS — WHATSAPP & WATI PRODUCTION ACTIVATION GUIDE

> **Safe Staged Activation:** Keep `WHATSAPP_AUTOMATION_ENABLED=false` and `WHATSAPP_DRY_RUN=true` until Steps 1–5 below are completed and verified on the business owner's test phone.

---

## Step 1 — Complete WATI Channel & Template Prerequisites
1. **Connect Production WABA Number in WATI (Workspace `10308319`):** Transition from `Wati Sandbox` (`14798024855`) to the verified Giriraj City Garments WhatsApp Business number (note digits-only number without `+`, e.g. `91...`).
2. **Approve & Submit GCG Templates:** Review the 10 `UTILITY` templates in [GCG_WATI_TEMPLATE_MAPPING.md](file:///e:/Garments/GCG_WATI_TEMPLATE_MAPPING.md) and submit them via WATI MCP (`wati_create_template`) or WATI Dashboard. Wait until Meta marks them `APPROVED`.
3. **Register WATI Webhook Endpoint:** Add subscription pointing to `https://girirajcitygarments.com/api/webhooks/wati` with events: `message`, `sentMessageDELIVERED_v2`, `sentMessageREAD_v2`, `templateMessageFailed`, `sessionMessageFailed`, and copy the generated webhook secret securely. (Do not disturb any needed existing hooks until `/api/webhooks/wati` is confirmed healthy.)

## Step 2 — Apply Migration & Configure Hostinger Production Environment
1. Take a fresh native SQL backup of `u728224207_City_garments` (as established in Stage 5 Blocker B-3).
2. Run non-destructive Prisma migration on production:
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```
   *(Adds `whatsapp_consents` table + `notification_logs` outbox columns with zero data loss.)*
3. Configure Hostinger Node.js environment variables safely (never expose tokens in Git or client code):
   ```env
   WHATSAPP_PROVIDER=wati
   WHATSAPP_AUTOMATION_ENABLED=false
   WHATSAPP_DRY_RUN=true
   WATI_API_HOST=https://live-mt-server.wati.io/api/ext/v3
   WATI_API_TOKEN=<YOUR_SCOPED_WATI_BEARER_TOKEN>
   WATI_CHANNEL_PHONE_NUMBER=<DIGITS_ONLY_CHANNEL_NUMBER>
   WATI_WEBHOOK_SECRET=<YOUR_WATI_WEBHOOK_SECRET>
   ```

## Step 3 — Verify Connectivity & Mark Approved Templates in ERP Settings
1. Log in as `SUPER_ADMIN` -> open **ERP Settings** (`WATI & WhatsApp Business Automation Controls`).
2. Click **Test Connection** -> confirm `Connected cleanly to https://live-mt-server.wati.io/api/ext/v3`.
3. Mark only Meta-approved template names as `approved: true` via `/api/erp/whatsapp/config` (`PUT`), leaving unapproved templates blocked.
4. Keep **DRY RUN ON** first and perform 1–2 test ERP order saves / customer consent toggles to verify `SUPPRESSED (Dry-run mode)` preview rows appear with clean parameter snapshots.

## Step 4 — Controlled Single-Recipient Owner Live Test
1. On **ERP Settings** or **Front Desk**, record explicit transactional opt-in ONLY on the business owner's verified test phone number (ensure WATI Sandbox opt-in is active if testing with `14798024855`).
2. Temporarily set `WHATSAPP_AUTOMATION_ENABLED=true` and `WHATSAPP_DRY_RUN=false` in `.env` (restart Hostinger Node process).
3. Use **Safe Resend** (`gcg_order_confirmation_v1`) to send **one** previewed message strictly to the verified owner test number and confirm:
   - WhatsApp arrives cleanly with real variables.
   - `NotificationLog` updates from `ACCEPTED` -> `DELIVERED` -> `READ` via `/api/webhooks/wati`.
   - Replying `STOP` triggers webhook opt-out (`WhatsappConsent.optOutTimestamp` set, next message suppressed).

## Step 5 — Controlled Production Rollout & Rollback
1. **Enable Transactional Alerts Only:** Keep `marketingOptIn` and promotional broadcasts strictly disabled until dedicated campaigns are separately consented and approved. Customers without recorded consent are automatically excluded.
2. **Enable Optional Inbound Support Chatbot:** Publish the validated `GCG Customer Support Menu v1` flow (`1..5` menu -> `Default Team`) via WATI MCP once reviewed.
3. **Instant Rollback Switch:**
   - **Pause all WhatsApp sends immediately:** Set `WHATSAPP_AUTOMATION_ENABLED=false` or click **DRY RUN ON** in ERP Settings.
   - **Revert to Meta Cloud API:** Set `WHATSAPP_PROVIDER=meta` (ensuring `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET` exist). Never activate both providers simultaneously.
