# Giriraj City Garments — Native ERP WhatsApp Support Inbox Specification

**Date:** 2026-12-07  
**Route:** `/erp/whatsapp-inbox`  
**UI Component:** `src/modules/whatsapp/WhatsAppInboxView.tsx`  
**Backend Service:** `server/services/whatsapp/whatsappInboxService.ts`

---

## 1. Workspace Layout & Role Access

- **Allowed ERP Roles (`src/utils/rbac.ts`):** `SUPER_ADMIN`, `OWNER`, `BRANCH_MANAGER`, `FRONT_DESK`.
- **Three-Panel Light Design (`#F8FAFC` / `#FFFFFF` / `#0F172A` / `#E2E8F0`):**
  1. **Left Panel (Queues):** `All Conversations`, `Unread`, `Open`, `Assigned to me`, `Unassigned`, `Waiting for customer`, `Resolved`.
  2. **Middle Panel (List & Search):** Customer name, E.164 `+phone`, last message snippet, timestamp, unread count pill, status badge, assigned staff/team label, and live search bar.
  3. **Right Panel (Thread, Customer Summary & Composer):**
     - **Message Thread:** Customer inbound bubbles, outbound messages with `SENT`/`DELIVERED`/`READ` icons, and distinct amber **Internal Staff Notes** (`Not Sent to Customer`).
     - **24-Hour Window Banner:** Shows live open/expired status computed from `serviceWindowExpiresAt`.
     - **Four-Tab Composer:** `Service Reply` (text), `Approved Template`, `Image / Doc` attachment, and `Internal Note`.
     - **Right Sidebar Summary:** Customer profile details + permission-gated **Associated GCG Orders** (`Bill #`, status, live balance).

---

## 2. Operational & Security Rules Enforced

1. **24-Hour Customer Service Window Rule:** Free-form text, image, and document replies (`mode: TEXT | IMAGE | DOCUMENT`) are rejected server-side with `409 SERVICE_WINDOW_EXPIRED` unless `serviceWindowExpiresAt > now`. Staff must switch to the **Approved Template** tab once closed.
2. **Approved-Template Gate:** Template replies (`mode: TEMPLATE`) check `runtimeConfig.templates` (`approved === true`, non-Marketing, and valid `WhatsappConsent`), rejecting unapproved templates with `400 UNAPPROVED_TEMPLATE`.
3. **Internal Notes Privacy:** `mode: INTERNAL_NOTE` persists locally (`isInternalNote: true`, `direction: 'INTERNAL_NOTE'`, `deliveryStatus: 'INTERNAL'`) and **never invokes any external messaging provider**.
4. **Human Handoff Protection:** Conversations flagged with `humanHandoffPending: true` return `409 HUMAN_HANDOFF_PENDING` if someone attempts to mark them `RESOLVED` without explicitly clearing the handoff flag (`clearHumanHandoff: true`).
5. **Order & Financial RBAC Redaction:** Associated customer & order records are surfaced ONLY when `req.user.role` is in `['SUPER_ADMIN', 'OWNER', 'ADMIN', 'FRONT_DESK', 'MANAGER']` and a verified `customerId` is linked on the conversation.

---

## 3. Database Models (`prisma/schema.prisma`)

- `WhatsappConversation` (`whatsapp_conversations`)
- `WhatsappMessage` (`whatsapp_messages`, cascade FK on `conversation_id`)
