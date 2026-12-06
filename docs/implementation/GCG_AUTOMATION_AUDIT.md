# Giriraj City Garments — Automation & Scheduler Audit

**Updated:** 2026-12-06  
**Service:** [prioritySchedulerService.ts](file:///e:/Garments/server/services/prioritySchedulerService.ts)  
**API Controller:** [erpAnalyticsRoutes.ts](file:///e:/Garments/server/routes/erpAnalyticsRoutes.ts)

---

## 1. Automated Priority Escalation Scheduler
- **Entrypoint:** `startSprint3Scheduler()` is started on Express boot (`app.listen`) in [server/index.ts](file:///e:/Garments/server/index.ts). Automatically disabled when `NODE_ENV === 'test'`.
- **Schedule Window:** Runs daily in **`Asia/Kolkata`** timezone, defaulting to **`08:30 IST`** (configurable via `PRIORITY_ESCALATION_HOUR_IST` and `PRIORITY_ESCALATION_MINUTE_IST`), checking on a 60-second interval within a 5-minute trigger window (`08:30–08:34 IST`).
- **Distributed Database Lock:** Uses `SiteContent` record `SPRINT3_PRIORITY_SCHEDULER_LOCK` (`section: 'AUTOMATION'`) with a 10-minute lock lease (`lockedUntil`) and `lastRunDateIso` guard to prevent duplicate/concurrent execution across restarts or multi-instance workers.
- **Execution Logic (`runScheduledPriorityEscalation`):**
  1. Evaluates active orders via `calculateOrderPriority()` from `productionWorkflowService.ts`.
  2. Preserves existing fields inside `Order.prioritySnapshotJson` (notably `gstPercent` and `gstAmount`) by spreading the existing JSON object when updating `priority` and recording `previousPriority`, `recalculatedAt`, and `recalculationSource`.
  3. Writes audit trail entries in `ActivityLog` (`action: 'PRIORITY_ESCALATED'`) for changed priorities.
  4. Inserts deduplicated `OperationalAlert` entries and appends run summaries to `SiteContent['SPRINT3_PRIORITY_SCHEDULER_LOG']`.

---

## 2. Daily Management Digest & Notifications (`runDailyManagementDigest`)
- **Aggregated Metrics:** Computes overdue orders, Priority 1 orders, orders due today, pending QC orders, rework orders, ready-for-delivery orders (and count with due balance), and total active balance due in `Asia/Kolkata`.
- **Idempotency Guarantee:** Enforces unique key `MGMT_DIGEST:<YYYY-MM-DD>:<lowercaseEmail>` in `NotificationLog.idempotencyKey`. Unless `force: true` is passed by an authorized admin manual trigger, duplicate dispatches for the same recipient and IST date are skipped (`skippedDuplicate: true`).
- **Delivery Channel:** Dispatches branded Luxury HTML emails via `dispatchTransactionalEmail` + `renderBrandedEmailHtml` (`emailOtpService.ts`).
- **WhatsApp Business Status:** `whatsappPrepared` reports `Boolean(process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID)`. No fake WhatsApp deliveries are logged when unconfigured.

---

## 3. Manual Controls & RBAC Verification
- `GET /api/erp/automation/status`: Authenticated staff can view scheduler IST schedule, DB lock state, run log, recent `OperationalAlert` rows, and recent `NotificationLog` rows.
- `POST /api/erp/automation/priority-recalculate`: Restricted to `SUPER_ADMIN`, `OWNER`, `MANAGER`, and `STORE_MANAGER` (`403 Forbidden` otherwise).
- `POST /api/erp/automation/daily-summary`: Restricted to `SUPER_ADMIN`, `OWNER`, `MANAGER`, and `STORE_MANAGER` (`403 Forbidden` otherwise).
- **Verified in `tests/sprint3BusinessIntelligence.test.ts`:** Scheduler lock updates cleanly, GST fields inside `prioritySnapshotJson` remain intact after escalation, and RBAC denies unauthorized export/admin triggers.
