# PROVIDER COMPARISON — WAAPI vs. MSG91 vs. DIRECT META CLOUD API

| Capability | WAAPI (Audited MCP) | MSG91 (Existing GCG) | Direct Meta Cloud API (Existing GCG) |
|---|---|---|---|
| **Official API** | **No** (QR / Pairing-Code WhatsApp Web automation) | **Yes** (Official Meta BSP) | **Yes** (Direct Official Meta Graph API) |
| **Meta Business Portfolio / WABA** | Not supported | Supported (live `919489933756`) | Supported |
| **API Access** | Connected via MCP (`0` instances) | Existing (`msg91Provider.ts`) | Existing (`metaProvider.ts`) |
| **Webhooks** | `waapi_create_webhook_subscription` (no HMAC secret param) | Existing webhook handler | Existing + Meta HMAC `X-Hub-Signature-256` |
| **Incoming Messages** | `message` event / `waapi_fetch_messages` (session-dependent) | Supported | Supported |
| **Outgoing Messages** | `@c.us` / `@lid` free-form only (ban risk for automation) | Supported (Utility & Marketing templates + 24h session) | Supported (Templates + 24h session) |
| **PDF Attachments** | `waapi_send_media_message` (`asDocument: true`) | Supported (`DOCUMENT` header templates & session media) | Supported |
| **Delivery & Read Status** | `message_ack` event (unofficial) | Official Meta webhook statuses (`sent`, `delivered`, `read`, `failed`) | Official Meta webhook statuses |
| **Template Management** | **None** | Existing (API & Dashboard sync; 10 Utility templates submitted) | Existing (Meta Business Manager / Graph API) |
| **Bulk Messaging** | High ban risk (no Meta Marketing/Utility compliance) | Existing (`whatsappCampaignService.ts` + consent gates) | API-based |
| **Customer Inbox** | Separate WAAPI chat polling | Existing native GCG `/erp/whatsapp-inbox` | Existing native GCG `/erp/whatsapp-inbox` |
| **Subscription Charges** | Per-instance monthly fee (advertised ~₹342.20/mo; trial/limits depend on plan) | MSG91 platform / wallet | **No** separate BSP subscription |
| **Message Charges** | Unofficial ("unlimited" ≠ policy-compliant) | Official Meta per-message category rates | Official Meta per-message category rates |
| **Reliability & Ban Risk** | **High Risk** (QR session disconnects, WhatsApp Terms violation) | **High** (Official Meta BSP) | **Highest** (Direct Official Meta) |
