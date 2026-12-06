# GIRIRAJ CITY GARMENTS — WHATSAPP & WATI ARCHITECTURE (PHASES 2–9)

---

## 1. Single Active Provider Pattern (Rollback-Safe, Zero Silent Failover)

```
 [GCG Business Event] ─► [Post-Commit Dispatcher (whatsappOutboxService.ts)]
                               │
                               ├──► 1. Validate Phone & Idempotency Key (NotificationLog)
                               ├──► 2. Enforce Explicit Opt-In Consent (WhatsappConsent)
                               ├──► 3. Enforce Event Toggle, Dry-Run & Approved Template Check
                               │
                               ▼  (Single env-selected active provider: WHATSAPP_PROVIDER)
                   ┌───────────────────────────┴───────────────────────────┐
                   ▼                                                       ▼
       [WatiApiV3Provider ('wati')]                           [MetaCloudWhatsAppProvider ('meta')]
       POST /messageTemplates/send                            POST /v19.0/{phoneId}/messages
       POST /conversations/messages/text                      Rollback path (preserved intact)
       GET  /conversations/messages/{id}
```

- **Strict Mutual Exclusion:** Only ONE provider (`WHATSAPP_PROVIDER=wati` or `meta`) runs per environment configuration. If `wati` fails due to network timeout or `UNKNOWN_OUTCOME`, the engine NEVER fails over to `meta` to avoid double-messaging customers; instead it records `UNKNOWN_OUTCOME` and calls `provider.getMessageStatus()` before any retry.
- **No Antigravity Runtime Coupling:** Express talks directly to `${WATI_API_HOST}` (`https://live-mt-server.wati.io/api/ext/v3`) using server-side `Authorization: Bearer ${WATI_API_TOKEN}`.

---

## 2. Customer Consent Governance (`whatsapp_consents`)

- Existing `4,236` customers without an explicit consent row are **never assumed opted in** (`canSendWhatsApp()` returns `false` with `NO_CONSENT_RECORDED`).
- Separate boolean flags track **Transactional (`transactionalOptIn`)** vs **Marketing (`marketingOptIn`)**, plus `consentTimestamp`, `consentSource`, `consentPolicyVersion`, `optOutTimestamp`, `optOutSource`, and immutable JSON `auditHistoryJson`.
- **Front Desk (`Page1Customer.tsx`):** Optional unchecked checkbox in Quick Register + live clickable consent status badge (`Consented` / `Not Consented` / `Opted Out`) on selected customer card.
- **Customer Portal (`CustomerWhatsAppConsentPanel.tsx` in `CustomerAccountPage.tsx`):** Independent toggles for Transactional Updates and Marketing Showcase; never required for placing orders.
- **Inbound Opt-Out (`STOP` / `UNSUBSCRIBE` / `OPT OUT`):** Handled in `POST /api/webhooks/wati` -> `recordOptOut()`, immediately suppressing all future applicable automations and scheduled balance reminders.

---

## 3. Outbox State Machine & Webhook Feedback Loop

```
  QUEUED ─► PROCESSING ─► ACCEPTED ─► SENT ─► DELIVERED ─► READ
                │             │
                ├─► SUPPRESSED (NO_CONSENT / OPT_OUT / DRY_RUN / INVALID_TEMPLATE / INVALID_RECIPIENT)
                └─► FAILED (AUTH | PERMISSION | RATE_LIMIT | SERVER_ERROR | UNKNOWN_OUTCOME)
```

- **HTTP `200` Semantics:** WATI HTTP 2xx maps to `ACCEPTED` (never `DELIVERED`). Real delivery/read updates arrive via `POST /api/webhooks/wati` (`sentMessageDELIVERED_v2`, `sentMessageREAD_v2`, `templateMessageFailed`, `message`) with raw-body `HMAC-SHA256` (`timingSafeEqual`) verification (`req.rawBody` captured in `server/index.ts`) and `webhookEventId` deduplication.

---

## 4. Validated Inbound WATI Support Chatbot Design (Phase 9)

Validated directly via `wati_automation__chatbot_flow_validate` (`ok: true`, `errors: []`, `warnings: []`) for non-destructive deployment once production WABA number is active:
- **Start Node (`main_question-gcgQa`):** 5-option GCG menu (`1. Track my order`, `2. Product enquiry`, `3. Custom tailoring`, `4. Appointment assistance`, `5. Speak to our team`, plus `Reply STOP anytime to opt out`).
- **Privacy & Accuracy Enforcement:** Options 1–4 guide customers cleanly to verified account/track (`/account`, `/track-order`), live published catalogue (`/shop`, `/collections`), and custom tailoring portal (`/custom-tailoring`) without exposing unverified phone-based order lookups or collecting measurements/inventing prices in open chat. Option 5 invokes `AssignTeam` (`Default Team`, `6b1510986f6fa2eaa144f260`) without auto-closing the conversation.
