# WAAPI MCP CAPABILITY & CONNECTION AUDIT

**Project:** Giriraj City Garments (`E:\Garments`)  
**MCP Server Name:** `waapi`  
**Live Instance Check (`waapi_list_instances`):** `[]` (0 active instances connected)  
**Connection Classification:** **C. QR-Code / Pairing-Code WhatsApp Web Linked-Device Automation (Unofficial)**

---

## 1. Technical Evidence of Unofficial WhatsApp Web Automation
Direct inspection of the connected `waapi` MCP tool schemas (`C:\Users\bogan\.gemini\antigravity\mcp\waapi\*.json`) establishes that WAAPI operates a browser/WhatsApp-Web session automation engine (consistent with `whatsapp-web.js`), **not** the official Meta WhatsApp Cloud API or an official Meta Business Solution Provider (BSP):

1. **QR / Pairing-Code Authentication:**
   - `waapi_retrieve_qr_code`: *"Retrieve the QR code for authenticating an instance. The instance must be in 'qr' status."*
   - `waapi_request_pairing_code`: Phone-number linked-device pairing code flow.
   - `waapi_reboot` / `waapi_logout` / `waapi_client_status_of_instance`.
2. **WhatsApp Web Chat IDs & Session Lifecycle Events:**
   - `waapi_send_text_message_to_chat` and `waapi_send_media_message` require `chatId` in `@c.us`, `@lid`, or `@g.us` format (WhatsApp Web internal JIDs, not E.164 Cloud API phone numbers).
   - `waapi_create_webhook_subscription` exposes `loading_screen`, `qr`, `authenticated`, `auth_failure`, `ready`, `disconnected`, `message`, `message_ack`, `change_state`, `call` — classic WhatsApp Web client lifecycle events.
3. **Absence of Official Meta WABA / BSP Primitives:**
   - **No** Meta Business Portfolio / WABA ID binding.
   - **No** Meta Template submission, Meta category (`UTILITY` / `MARKETING` / `AUTHENTICATION`) or approval-status tools.
   - **No** 24-hour Customer Service Window enforcement or template-required fallback outside 24 hours.

---

## 2. Discovered Capabilities vs. Limitations
| Area | Discovered Tool Support | Production Limitation for GCG |
|---|---|---|
| **Instance Management** | `waapi_list_instances`, `waapi_create_instance`, `waapi_retrieve_instance`, `waapi_delete_instance`, `waapi_reboot` | Currently `0` instances (`[]`); relies on persistent linked-device browser session |
| **Sending Messages** | `waapi_send_text_message_to_chat`, `waapi_send_media_message` (`mediaUrl`, `mediaBase64`, `asDocument`, `asSticker`, `asVoice`), `waapi_create_poll` | Free-form sending without Meta template approval risks automated WhatsApp spam/ban enforcement |
| **Receiving & Inbox** | `waapi_get_chats`, `waapi_fetch_messages`, `waapi_download_media`, `waapi_send_seen` | Session drops (`disconnected` / `auth_failure`) halt incoming & outgoing sync |
| **Webhooks** | `waapi_create_webhook_subscription` (`url` must be public internet, `events[]`, `source`) | Schema has **no** HMAC signing secret / signature verification parameter |
| **Templates & Bulk** | None | **No** official Meta template management or BSP bulk-campaign compliance tooling |
| **Delivery Tracking** | `message_ack` webhook event, `waapi_get_request_status` | No official Meta WABA error-code telemetry (e.g., `131047`, `131026`) |
