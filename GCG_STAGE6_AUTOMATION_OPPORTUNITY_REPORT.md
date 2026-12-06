# Giriraj City Garments — Stage 6 Phase 0 Customer Experience Automation Opportunity Report

**Audit Mode:** Strictly Read-Only Phase 0.  
**Existing Automation Foundation Verified:** Phases 12–14 already delivered Meta WhatsApp Cloud API Direct (`v27.0`), WATI API v3 secondary adapter, `/erp/whatsapp-inbox`, `WhatsappConsent`, `NotificationLog` outbox, and Cost Dashboard—all currently in safe standby (`WHATSAPP_AUTOMATION_ENABLED=false`, `WHATSAPP_DRY_RUN=true`).

---

## 1. Mandatory 4-Tier Governance Classification Matrix

| Tier | Customer Experience / Business Workflow | Existing Status in Repo | Required Guardrails & Triggers |
| :--- | :--- | :--- | :--- |
| **1. Fully Automated & Safe** | Order confirmation (`billNumber`/`orderNumber`) | **Built (Standby)** | Post-commit only; `WhatsappConsent.transactionalOptIn`; dedupe key |
| **1. Fully Automated & Safe** | Advance / Partial / Final payment receipt | **Built (Standby)** | Trigger ONLY on `Payment.paymentStatus = 'VERIFIED'`, non-refund |
| **1. Fully Automated & Safe** | Production milestone updates (`Cutting` / `Stitching`) | **Built (Standby)** | Suppresses internal QC rework (`isInternalRework: true`) |
| **1. Fully Automated & Safe** | Trial ready, Ready for pickup, Courier dispatch, Delivered | **Built (Standby)** | Mandatory QC approval gate (`isOrderReadyForDispatch`); `STORE_PICKUP` skips courier `DISPATCHED` |
| **1. Fully Automated & Safe** | Tailoring appointment confirmation, reminder, cancellation | **Built (Standby)** | Suppresses reminders if cancelled; cancellation uses `gcg_tailoring_appt_cancelled_v1` |
| **1. Fully Automated & Safe** | Inbound 5-option Support Menu (`Track / Product / Tailoring / Appt / Team`) | **Built (Standby)** | Open 24h window only; Option 1 never leaks order via phone alone; Option 5 escalates & pauses bot |
| **1. Fully Automated & Safe** | Zero-result search telemetry & daily operational alert digests | **Partial (`SeoIntelligencePanel` / scheduler)** | No customer outreach; internal staff metrics only (fix backup daily lock) |
| **2. Automated with Customer Confirmation** | Abandoned-cart recovery nudges (WhatsApp / Email) | **Gap (Not Built)** | Requires server cart tracking + explicit `marketingOptIn` or cart-abandonment confirmation + `STOP` opt-out + Meta template approval |
| **2. Automated with Customer Confirmation** | Custom tailoring quotation approval & deposit link | **Partial (`PAYMENT_ON_HOLD`)** | Automated notification ONLY when staff publishes quote; order enters production **only** after explicit customer click/approval + advance payment |
| **2. Automated with Customer Confirmation** | Reuse of saved measurement profile (`CustomerMeasurement`) | **Built on ERP / Gap on Public** | Customer must explicitly inspect & confirm prior measurements before checkout/stitching submission |
| **2. Automated with Customer Confirmation** | Post-delivery feedback / review invitation | **Gap (Reviews UI broken)** | Triggered 2–3 days post-`DELIVERED` ONLY for consented buyers; links to cookie-auth PDP review form |
| **2. Automated with Customer Confirmation** | Restock notification ("Notify Me when Back in Stock") | **Gap** | Triggered ONLY when customer explicitly subscribed + `ProductVariant.stock` increments > 0 |
| **3. Requires Staff Approval** | Custom tailoring price quotations (complex Aari/Zardosi work) | **Built (Admin review)** | Staff inspects fabric, embroidery complexity & turnaround before issuing binding quote |
| **3. Requires Staff Approval** | Balance-due reminders above custom grace periods / disputes | **Cooldown Built** | Live DB `grandTotal - verifiedPaid > 0` check + Front Desk/Accounts approval for sensitive balances |
| **3. Requires Staff Approval** | Human support escalations & SLA breaches inside `/erp/whatsapp-inbox` | **Built** | `humanHandoffPending` prevents auto-resolve until staff explicitly clears & replies |
| **3. Requires Staff Approval** | Return, Exchange & Refund resolutions (`CommerceReturn`) | **Admin-only endpoint** | Staff inspection of returned garment condition required before restock or Razorpay refund |
| **3. Requires Staff Approval** | Festive / Bridal Repeat-Purchase Broadcasts | **Disabled by default** | Strictly `marketingOptIn = true` + Meta **Marketing** template approval + owner campaign sign-off |
| **4. Must Remain Manual Business Decision** | Setting/changing garment selling prices, MRP, and `cost_price` | **Manual Admin** | Owner/merchandiser decision (`44/45` currently unpriced) |
| **4. Must Remain Manual Business Decision** | Cash-on-Delivery (COD) caps, serviceable PIN rules, advance % rules | **Admin Config** | Owner commercial policy decision |
| **4. Must Remain Manual Business Decision** | Manual payment reconciliation, cash verification, overpayment override | **RBAC Accounts** | Financial audit trail (`AccountsView` + `paymentIntegrityService`) |
| **4. Must Remain Manual Business Decision** | Production stage sign-off, Tailor allocation & QC Pass / Rework pass | **Department ERP** | Cutting, Stitching & QC staff physical inspection only |
| **4. Must Remain Manual Business Decision** | Counter handover (`DELIVERED` signature) & WhatsApp number onboarding/migration | **Manual** | Physical signature + owner Meta Business / Coexistence control |

---

## 2. Structured Automation Findings

### AUTO-01 — No Server-Side Abandoned Cart Tracking or Opt-In Recovery Workflow
- **Finding ID:** `AUTO-01`
- **Page/module:** `CartDrawer.tsx`, `CheckoutPage.tsx`, `commerce` routes
- **Current behaviour:** Abandoned checkouts leave no queryable server record for ready-to-buy carts, missing high-intent buyer recovery.
- **Expected behaviour:** Logged-in or email/phone-confirmed checkout drafts older than 2 hours trigger at most one opt-in reminder (Email/WhatsApp Marketing-category or user-requested reminder) after verifying stock is still available and customer opted in.
- **Evidence:** Code & schema review (`prisma/schema.prisma` lacks cart/abandonment recovery job).
- **Business impact:** Unrecovered high-intent traffic reduces online conversion and AOV.
- **Technical impact:** Needs server `CartSession` table + consent check + scheduler deduplication.
- **Priority:** `P1`
- **Recommended solution:** Persist active carts server-side (`Phase 6.3`), run idempotent hourly check honoring `WhatsappConsent.marketingOptIn`, and pause immediately upon order placement or `STOP`.
- **Dependencies:** `ECOM-02` (variant checkout), Meta Marketing template approval + explicit customer consent.
- **Estimated complexity:** Medium.

### AUTO-02 — Meta Direct Onboarding & Email Notification Channel Parity Gap
- **Finding ID:** `AUTO-02`
- **Page/module:** Hostinger `.env`, `server/services/whatsapp/`, `server/services/emailService.ts`
- **Current behaviour:** Meta Direct Cloud API + Inbox + WATI fallback code is implemented & tested (`42/42` suites locally), but Hostinger production lacks `META_*` secrets, approved templates, and transactional Email receipt/milestone templates when customers decline WhatsApp opt-in.
- **Expected behaviour:** Customers without WhatsApp opt-in receive transactional order, payment, and tracking confirmation reliably via verified SMTP Email, while opted-in customers receive approved Meta Direct Utility templates at ₹0.115/msg + 18% GST (`₹0` BSP fee).
- **Evidence:** [GCG_STAGE6_PHASE14_RELEASE_READINESS.md](file:///e:/Garments/GCG_STAGE6_PHASE14_RELEASE_READINESS.md), [GCG_STAGE5_FINAL_PRODUCTION_DEPLOYMENT_REPORT.md](file:///e:/Garments/GCG_STAGE5_FINAL_PRODUCTION_DEPLOYMENT_REPORT.md).
- **Business impact:** Customers opting out of WhatsApp risk zero automated digital receipt unless email channel is verified in parallel.
- **Technical impact:** Depends on Hostinger `SMTP_*` + `META_*` secret provisioning & template approvals.
- **Priority:** `P1`
- **Recommended solution:** Verify SMTP credentials alongside Hostinger Stage 5 closure and execute [GCG_META_PRODUCTION_ONBOARDING_GUIDE.md](file:///e:/Garments/GCG_META_PRODUCTION_ONBOARDING_GUIDE.md) (`Phase 6.3`).
- **Dependencies:** Owner Meta Business Manager & Hostinger hPanel.
- **Estimated complexity:** Medium.

### AUTO-03 — Post-Delivery Review Request & Cookie-Auth PDP Review Gap
- **Finding ID:** `AUTO-03`
- **Page/module:** `ProductDetailPage.tsx` (`L164`), `whatsappOutboxService.ts`, `ProductReview` model
- **Current behaviour:** PDP reviews still look for missing `localStorage` auth token instead of HTTP-only session cookies, and there is no automated post-delivery review invitation workflow.
- **Expected behaviour:** Delivered ready-to-wear/tailored customers with consent receive a single polite feedback link 48 hours after `DELIVERED`, posting verified buyer reviews via cookie-authenticated session.
- **Evidence:** [GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md](file:///e:/Garments/GCG_STAGE6_COMMERCE_LAUNCH_READINESS.md) (`ProductDetailPage.tsx:164`).
- **Business impact:** Leaves `ProductReview` empty (hurting social proof and SEO `aggregateRating` rich snippets).
- **Technical impact:** Auth header bug on review endpoint + missing post-delivery scheduler hook.
- **Priority:** `P2`
- **Recommended solution:** Fix PDP review cookie auth (`credentials: 'include'`) in Phase 6.2 and add opt-in post-delivery review invite in Phase 6.3.
- **Dependencies:** `ECOM-10` (cookie auth fix), approved Meta template.
- **Estimated complexity:** Low.

### AUTO-04 — Daily Backup Scheduler Multi-Fire Bug & Missing Transactional Outbox Sweeper
- **Finding ID:** `AUTO-04`
- **Page/module:** `server/services/prioritySchedulerService.ts`, `whatsappOutboxService.ts`
- **Current behaviour:** Morning backup scheduler lacks a daily distributed/DB lock and fires up to 5 times cleanly across `08:30–08:34` dumping 8/87 plaintext tables; failed/retryable `NotificationLog` entries (`nextRetryAt != null`) rely on manual admin `Retry` button rather than an automated bounded sweeper respecting `maxRetryAttempts = 3`.
- **Expected behaviour:** Single atomic daily backup lock; bounded automated retry worker that resolves `UNKNOWN_OUTCOME` before retry and respects `maxRetryAttempts` & `STOP` opt-outs cleanly.
- **Evidence:** [GCG_STAGE6_MASTER_CURRENT_STATE_AUDIT.md](file:///e:/Garments/GCG_STAGE6_MASTER_CURRENT_STATE_AUDIT.md) & `whatsappOutboxService.ts`.
- **Business impact:** Prevents silent notification drops on transient Meta `429` rate limits while protecting DB performance at 08:30 IST.
- **Technical impact:** Scheduler idempotency & retry reliability.
- **Priority:** `P1`
- **Recommended solution:** Add DB idempotency key per daily backup date + scheduled bounded retry processor calling existing `retryWhatsAppNotification()`.
- **Dependencies:** None.
- **Estimated complexity:** Low.
