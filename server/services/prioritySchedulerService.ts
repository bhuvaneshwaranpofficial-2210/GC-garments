import crypto from 'crypto';
import { getPrisma } from '../prisma';
import { calculateOrderPriority } from './productionWorkflowService';
import { dispatchTransactionalEmail, renderBrandedEmailHtml } from './emailOtpService';
import { getIstDateStr, normalizeOrderDateIso } from './erpAnalyticsService';
import { runAbandonedCartRecoverySweep, runPostDeliveryReviewInviteSweep } from './abandonedCartService';
import { runAutomatedBackup } from './backupService';
import { notifyBalanceDueReminder, retryWhatsAppNotification } from './whatsapp/whatsappOutboxService';

const SCHEDULER_LOCK_KEY = 'SPRINT3_PRIORITY_SCHEDULER_LOCK';
const SCHEDULER_LOG_KEY = 'SPRINT3_PRIORITY_SCHEDULER_LOG';
const DAILY_DIGEST_HOUR_IST = Number(process.env.PRIORITY_ESCALATION_HOUR_IST || 8);
const DAILY_DIGEST_MINUTE_IST = Number(process.env.PRIORITY_ESCALATION_MINUTE_IST || 30);

let intervalHandle: NodeJS.Timeout | null = null;

function mapNumPriorityToEnum(priority: 1 | 2 | 3): 'Express' | 'Urgent' | 'Normal' {
  if (priority === 1) return 'Express';
  if (priority === 2) return 'Urgent';
  return 'Normal';
}

function mapEnumToNumPriority(p?: string): 1 | 2 | 3 {
  if (p === 'Express') return 1;
  if (p === 'Urgent') return 2;
  return 3;
}

function getIstHourMinute(now = new Date()): { dateIso: string; hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const val = (t: string) => parts.find((p) => p.type === t)?.value || '00';
  return {
    dateIso: `${val('year')}-${val('month')}-${val('day')}`,
    hour: Number(val('hour')),
    minute: Number(val('minute')),
  };
}

export async function runScheduledPriorityEscalation(options: {
  source?: 'SCHEDULER' | 'MANUAL' | 'API';
  actor?: string;
  force?: boolean;
} = {}) {
  const prisma = getPrisma();
  const source = options.source || 'SCHEDULER';
  const actor = options.actor || 'PRIORITY_SCHEDULER';
  const runDateIso = getIstDateStr();
  const instanceId = `INST-${process.pid}-${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date();

  // DB-backed lock in SiteContent to prevent concurrent/duplicate multi-instance execution
  const existingLock = await prisma.siteContent.findUnique({ where: { key: SCHEDULER_LOCK_KEY } }).catch(() => null);
  const lockData = (existingLock?.dataJson && typeof existingLock.dataJson === 'object'
    ? existingLock.dataJson
    : {}) as Record<string, any>;

  const lockActive = lockData.lockedUntil && new Date(lockData.lockedUntil).getTime() > now.getTime();
  if (lockActive && !options.force) {
    return {
      ok: true,
      skipped: true,
      reason: 'Concurrent execution prevented by active DB lock',
      lastRunDateIso: lockData.lastRunDateIso || null,
    };
  }
  if (!options.force && source === 'SCHEDULER' && lockData.lastRunDateIso === runDateIso) {
    return {
      ok: true,
      skipped: true,
      reason: `Daily recalculation already completed for ${runDateIso} (Asia/Kolkata)`,
      lastRunDateIso: runDateIso,
    };
  }

  await prisma.siteContent.upsert({
    where: { key: SCHEDULER_LOCK_KEY },
    update: {
      dataJson: {
        ...lockData,
        holder: instanceId,
        lockedAt: now.toISOString(),
        lockedUntil: new Date(now.getTime() + 10 * 60 * 1000).toISOString(),
      },
      updatedBy: actor.slice(0, 80),
    },
    create: {
      key: SCHEDULER_LOCK_KEY,
      section: 'AUTOMATION',
      title: 'Priority Escalation Distributed Lock',
      dataJson: {
        holder: instanceId,
        lockedAt: now.toISOString(),
        lockedUntil: new Date(now.getTime() + 10 * 60 * 1000).toISOString(),
      },
      isPublished: false,
      updatedBy: actor.slice(0, 80),
    },
  });

  try {
    const orders = await prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
    });
    const wfRows = await prisma.siteContent.findMany({
      where: { section: 'PRODUCTION_WORKFLOW' },
    });
    const wfMap = new Map<string, any>();
    for (const r of wfRows) {
      wfMap.set(r.key.replace(/^PROD_WF_/, ''), r.dataJson);
    }

    let evaluatedCount = 0;
    let changedCount = 0;
    let alertsCreated = 0;
    const changes: Array<{
      orderId: string;
      billNumber: string;
      previousPriority: string;
      newPriority: string;
      reason: string;
      overdue: boolean;
    }> = [];

    for (const ord of orders) {
      const st = String(ord.status || '').toUpperCase();
      if (st === 'CANCELLED' || st === 'DELIVERED' || String(ord.fulfillmentStatus).toUpperCase() === 'DELIVERED') {
        continue;
      }
      evaluatedCount += 1;
      const wf = wfMap.get(ord.id);
      const qcd = (ord.qcDetailsJson && typeof ord.qcDetailsJson === 'object' ? ord.qcDetailsJson : {}) as Record<string, any>;
      const prevSnap = (ord.prioritySnapshotJson && typeof ord.prioritySnapshotJson === 'object'
        ? ord.prioritySnapshotJson
        : {}) as Record<string, any>;

      const evalRes = calculateOrderPriority({
        dueDateStr: ord.dueDateStr,
        currentStageIndex: Number(wf?.currentStageIndex || ord.currentStep || 1),
        reworkActive: Boolean(qcd.reworkRequired) || (wf?.reworkHistory?.length || 0) > 0 || String(ord.productionStatus).includes('REWORK'),
        blocked: Boolean(wf?.blocked) || Boolean(wf?.onHold),
        isDelivered: false,
        now,
      });

      const targetEnum = mapNumPriorityToEnum(evalRes.priority);
      const prevEnum = ord.priority || 'Normal';
      const prevNumeric = mapEnumToNumPriority(prevEnum);
      const manualPinned = Boolean(prevSnap.manualOverride && prevSnap.manualPinned);

      if (!manualPinned && targetEnum !== prevEnum) {
        changedCount += 1;
        const ts = now.toISOString();
        const prevHistory = Array.isArray(prevSnap.history) ? prevSnap.history : [];
        const historyEntry = {
          previousPriority: prevEnum,
          newPriority: targetEnum,
          previousNumeric: prevNumeric,
          newNumeric: evalRes.priority,
          reason: evalRes.reason,
          source,
          actor,
          timestamp: ts,
        };

        await prisma.order.update({
          where: { id: ord.id },
          data: {
            priority: targetEnum,
            prioritySnapshotJson: {
              ...prevSnap,
              priority: evalRes.priority,
              label: evalRes.label,
              reason: evalRes.reason,
              lastEscalatedAt: ts,
              lastEscalatedBy: `${source}:${actor}`,
              history: [historyEntry, ...prevHistory].slice(0, 30),
            },
          },
        });

        await prisma.activityLog.create({
          data: {
            actorName: actor,
            actorRole: source,
            branchId: ord.branchId || 'BR-001',
            entityType: 'ORDER_PRIORITY',
            entityId: ord.id,
            action: evalRes.priority < prevNumeric ? 'PRIORITY_ESCALATED' : 'PRIORITY_RECALCULATED',
            detailsJson: historyEntry,
          },
        });

        changes.push({
          orderId: ord.id,
          billNumber: ord.billNumber || ord.id,
          previousPriority: prevEnum,
          newPriority: targetEnum,
          reason: evalRes.reason,
          overdue: evalRes.overdue,
        });
      }

      // Deduplicated Manager Operational Alerts for P1, Overdue, Delivery Risk & Rework Risk
      const alertTriggers: Array<{ type: string; title: string; reason: string }> = [];
      if (evalRes.overdue) {
        alertTriggers.push({
          type: 'OVERDUE_ORDER',
          title: `Overdue Order #${ord.billNumber || ord.id}`,
          reason: evalRes.reason,
        });
      } else if (evalRes.priority === 1) {
        alertTriggers.push({
          type: 'P1_CRITICAL',
          title: `Priority 1 Escalation: #${ord.billNumber || ord.id}`,
          reason: evalRes.reason,
        });
      }
      if (evalRes.stageRisk === 'HIGH' && !evalRes.overdue) {
        alertTriggers.push({
          type: 'DELIVERY_RISK',
          title: `Delivery Risk: #${ord.billNumber || ord.id}`,
          reason: evalRes.reason,
        });
      }
      if (qcd.reworkRequired && evalRes.daysRemaining !== null && evalRes.daysRemaining <= 4) {
        alertTriggers.push({
          type: 'REWORK_DELIVERY_RISK',
          title: `Rework Risk: #${ord.billNumber || ord.id}`,
          reason: `QC rework pending with ${evalRes.daysRemaining} day(s) remaining`,
        });
      }

      for (const trig of alertTriggers) {
        const alertKey = `${trig.type}:${ord.id}:${runDateIso}`.slice(0, 80);
        const existingAlert = await prisma.operationalAlert.findUnique({ where: { alertKey } }).catch(() => null);
        if (!existingAlert) {
          await prisma.operationalAlert.create({
            data: {
              alertKey,
              orderId: ord.id,
              department: 'MANAGEMENT',
              type: trig.type,
              title: trig.title.slice(0, 180),
              reason: trig.reason,
              isRead: false,
            },
          });
          alertsCreated += 1;
        }
      }
    }

    const logRow = await prisma.siteContent.findUnique({ where: { key: SCHEDULER_LOG_KEY } }).catch(() => null);
    const prevLogs = Array.isArray((logRow?.dataJson as any)?.runs) ? ((logRow?.dataJson as any).runs as any[]) : [];
    const runRecord = {
      runDateIso,
      executedAt: now.toISOString(),
      source,
      actor,
      evaluatedCount,
      changedCount,
      alertsCreated,
      status: 'COMPLETED',
    };

    await prisma.siteContent.upsert({
      where: { key: SCHEDULER_LOG_KEY },
      update: { dataJson: { runs: [runRecord, ...prevLogs].slice(0, 60) }, updatedBy: actor.slice(0, 80) },
      create: {
        key: SCHEDULER_LOG_KEY,
        section: 'AUTOMATION',
        title: 'Scheduled Priority Escalation Execution Log',
        dataJson: { runs: [runRecord] },
        isPublished: false,
        updatedBy: actor.slice(0, 80),
      },
    });

    await prisma.siteContent.update({
      where: { key: SCHEDULER_LOCK_KEY },
      data: {
        dataJson: {
          holder: instanceId,
          lastRunDateIso: runDateIso,
          lastRunAt: now.toISOString(),
          lockedUntil: null,
        },
        updatedBy: actor.slice(0, 80),
      },
    });

    return {
      ok: true,
      skipped: false,
      runDateIso,
      evaluatedCount,
      changedCount,
      alertsCreated,
      changes,
    };
  } catch (err: any) {
    await prisma.siteContent
      .update({
        where: { key: SCHEDULER_LOCK_KEY },
        data: {
          dataJson: { ...lockData, lockedUntil: null, lastError: err?.message || 'Unknown error' },
        },
      })
      .catch(() => {});
    throw err;
  }
}

export async function runDailyManagementDigest(options: {
  source?: 'SCHEDULER' | 'MANUAL';
  actor?: string;
  recipientEmails?: string[];
  force?: boolean;
} = {}) {
  const prisma = getPrisma();
  const dateIso = getIstDateStr();
  const source = options.source || 'MANUAL';

  const [orders, staffUsers] = await Promise.all([
    prisma.order.findMany(),
    prisma.staffUser.findMany({ where: { isActive: true } }),
  ]);

  const activeOrders = orders.filter(
    (o) => !['CANCELLED', 'DELIVERED'].includes(String(o.status).toUpperCase()) && String(o.fulfillmentStatus).toUpperCase() !== 'DELIVERED'
  );
  const overdueOrders = activeOrders.filter((o) => {
    const due = normalizeOrderDateIso(o.dueDateStr);
    return Boolean(due && due < dateIso);
  });
  const dueTodayOrders = activeOrders.filter((o) => normalizeOrderDateIso(o.dueDateStr) === dateIso);
  const p1Orders = activeOrders.filter((o) => o.priority === 'Express');
  const pendingQcOrders = activeOrders.filter((o) => ['READY_FOR_QC', 'IN_QC'].includes(String(o.status).toUpperCase()));
  const reworkOrders = activeOrders.filter((o) => String(o.productionStatus).toUpperCase().includes('REWORK'));
  const pendingDeliveries = activeOrders.filter((o) => ['READY_FOR_DISPATCH', 'READY_FOR_TRIAL'].includes(String(o.status).toUpperCase()));
  const unpaidReadyForDelivery = pendingDeliveries.filter((o) => Number(o.balanceAmount || 0) > 0);
  const totalOutstanding = activeOrders.reduce((s, o) => s + Math.max(0, Number(o.balanceAmount || 0)), 0);

  const summary = {
    dateIso,
    overdueCount: overdueOrders.length,
    p1Count: p1Orders.length,
    dueTodayCount: dueTodayOrders.length,
    pendingQcCount: pendingQcOrders.length,
    reworkCount: reworkOrders.length,
    pendingDeliveryCount: pendingDeliveries.length,
    deliveryOutstandingCount: unpaidReadyForDelivery.length,
    totalOutstandingBalance: Number(totalOutstanding.toFixed(2)),
  };

  const managers = staffUsers.filter(
    (u) => ['SUPER_ADMIN', 'OWNER', 'MANAGER', 'STORE_MANAGER'].includes(u.roleCode) && u.email && u.email.includes('@')
  );
  const targets =
    options.recipientEmails && options.recipientEmails.length > 0
      ? options.recipientEmails
      : Array.from(new Set(managers.map((m) => m.email)));

  const results: Array<{ recipient: string; status: string; skippedDuplicate?: boolean }> = [];

  for (const email of targets) {
    const idempotencyKey = `MGMT_DIGEST:${dateIso}:${email.toLowerCase()}`;
    const existing = await prisma.notificationLog.findUnique({ where: { idempotencyKey } }).catch(() => null);
    if (existing && !options.force) {
      results.push({ recipient: email, status: existing.status, skippedDuplicate: true });
      continue;
    }

    const html = renderBrandedEmailHtml({
      title: `Daily Operations Summary — ${dateIso}`,
      greeting: 'Dear Management Team,',
      bodyHtml: `
        <p style="font-size:14px;line-height:1.6;">Automated daily operational summary (Asia/Kolkata):</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin:12px 0;">
          <tr><td style="padding:6px 0;border-bottom:1px solid #E8E4DC;">Overdue Orders</td><td style="text-align:right;font-weight:700;">${summary.overdueCount}</td></tr>
          <tr><td style="padding:6px 0;border-bottom:1px solid #E8E4DC;">Priority 1 Orders</td><td style="text-align:right;font-weight:700;">${summary.p1Count}</td></tr>
          <tr><td style="padding:6px 0;border-bottom:1px solid #E8E4DC;">Orders Due Today</td><td style="text-align:right;font-weight:700;">${summary.dueTodayCount}</td></tr>
          <tr><td style="padding:6px 0;border-bottom:1px solid #E8E4DC;">Pending Quality Control</td><td style="text-align:right;font-weight:700;">${summary.pendingQcCount}</td></tr>
          <tr><td style="padding:6px 0;border-bottom:1px solid #E8E4DC;">Rework Orders</td><td style="text-align:right;font-weight:700;">${summary.reworkCount}</td></tr>
          <tr><td style="padding:6px 0;border-bottom:1px solid #E8E4DC;">Ready for Delivery</td><td style="text-align:right;font-weight:700;">${summary.pendingDeliveryCount} (${summary.deliveryOutstandingCount} with due balance)</td></tr>
          <tr><td style="padding:6px 0;">Total Active Balance Due</td><td style="text-align:right;font-weight:700;">₹${summary.totalOutstandingBalance.toLocaleString('en-IN')}</td></tr>
        </table>
      `,
      securityNote: `Generated by GCG Automation (${source}) for authorized management personnel.`,
    });

    let emailRes = { delivered: false, status: 'FAILED', provider: 'SMTP' };
    try {
      emailRes = await dispatchTransactionalEmail({
        to: email,
        subject: `[GCG ERP] Daily Operations Digest (${dateIso}) — ${summary.overdueCount} Overdue, ${summary.p1Count} P1`,
        html,
        eventType: 'DAILY_MANAGEMENT_DIGEST',
      });
    } catch (err: any) {
      emailRes = { delivered: false, status: `FAILED: ${err?.message || 'Dispatch error'}`, provider: 'SMTP' };
    }

    const notifId = `NTF-DIG-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    if (!existing) {
      await prisma.notificationLog
        .create({
          data: {
            notificationId: notifId,
            channel: 'EMAIL',
            eventType: 'DAILY_MANAGEMENT_DIGEST',
            recipient: email.slice(0, 64),
            templateName: 'daily_management_digest_v1',
            messageBody: JSON.stringify(summary),
            idempotencyKey,
            status: emailRes.status.slice(0, 24),
          },
        })
        .catch(() => {});
    }
    results.push({ recipient: email, status: emailRes.status });
  }

  return {
    ok: true,
    summary,
    whatsappPrepared: Boolean(
      (process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) ||
        (process.env.WATI_API_TOKEN && process.env.WATI_CHANNEL_PHONE_NUMBER),
    ),
    dispatches: results,
  };
}

export async function runScheduledBalanceDueSweep() {
  const prisma = getPrisma();
  const candidates = await prisma.order.findMany({
    where: {
      status: { notIn: ['CANCELLED', 'DELIVERED'] },
      balanceAmount: { gt: 0 },
    },
    select: { id: true },
    take: 50,
  });
  const results = [];
  for (const ord of candidates) {
    results.push(await notifyBalanceDueReminder(ord.id).catch((e) => ({ ok: false, error: e?.message })));
  }
  return results;
}

export async function getAutomationStatus() {
  const prisma = getPrisma();
  const [lockRow, logRow, recentAlerts, recentNotifs] = await Promise.all([
    prisma.siteContent.findUnique({ where: { key: SCHEDULER_LOCK_KEY } }).catch(() => null),
    prisma.siteContent.findUnique({ where: { key: SCHEDULER_LOG_KEY } }).catch(() => null),
    prisma.operationalAlert.findMany({ orderBy: { createdAt: 'desc' }, take: 15 }),
    prisma.notificationLog.findMany({ orderBy: { createdAt: 'desc' }, take: 15 }),
  ]);

  return {
    ok: true,
    timezone: 'Asia/Kolkata',
    scheduledDailyTimeIst: `${String(DAILY_DIGEST_HOUR_IST).padStart(2, '0')}:${String(DAILY_DIGEST_MINUTE_IST).padStart(2, '0')} IST`,
    lockState: lockRow?.dataJson || null,
    runs: Array.isArray((logRow?.dataJson as any)?.runs) ? (logRow?.dataJson as any).runs : [],
    recentAlerts,
    recentNotifications: recentNotifs,
  };
}

async function runDailyBackupWithLock(dateIso: string) {
  const prisma = getPrisma();
  const lockKey = `DAILY_BACKUP_LOCK_${dateIso}`;
  try {
    await prisma.siteContent.create({
      data: {
        key: lockKey,
        section: 'STAGE6_LOCKS',
        title: `Daily Backup Lock ${dateIso}`,
        dataJson: { dateIso, lockedAt: new Date().toISOString() },
        updatedBy: 'CRON_IST',
      },
    });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return { skipped: true, reason: 'ALREADY_RAN_TODAY' };
    }
    throw err;
  }
  return runAutomatedBackup({ source: 'SCHEDULER', actor: 'CRON_IST' });
}

export async function runNotificationRetrySweep(limit = 20): Promise<{
  ok: boolean;
  scanned: number;
  retried: number;
  succeeded: number;
}> {
  const prisma = getPrisma();
  const due = await prisma.notificationLog
    .findMany({
      where: {
        status: 'FAILED',
        attempts: { lt: 3 },
        nextRetryAt: { lte: new Date() },
      },
      orderBy: { nextRetryAt: 'asc' },
      take: limit,
    })
    .catch(() => []);

  let retried = 0;
  let succeeded = 0;
  for (const row of due) {
    try {
      const r = await retryWhatsAppNotification(row.notificationId);
      retried++;
      if (r.ok && !r.skipped) succeeded++;
    } catch {
      // non-fatal per-item retry
    }
  }
  return { ok: true, scanned: due.length, retried, succeeded };
}

export function startSprint3Scheduler(): void {
  if (process.env.NODE_ENV === 'test' || intervalHandle) return;
  intervalHandle = setInterval(() => {
    const { hour, minute, dateIso } = getIstHourMinute();
    runNotificationRetrySweep().catch((err) => {
      console.warn('Scheduled notification retry sweep error:', err?.message || err);
    });
    if (hour === DAILY_DIGEST_HOUR_IST && minute >= DAILY_DIGEST_MINUTE_IST && minute < DAILY_DIGEST_MINUTE_IST + 5) {
      runScheduledPriorityEscalation({ source: 'SCHEDULER', actor: 'CRON_IST' }).catch((err) => {
        console.warn('Scheduled priority escalation error:', err?.message || err);
      });
      runDailyManagementDigest({ source: 'SCHEDULER', actor: 'CRON_IST' }).catch((err) => {
        console.warn('Scheduled daily digest error:', err?.message || err);
      });
      runAbandonedCartRecoverySweep({ source: 'SCHEDULER' }).catch((err) => {
        console.warn('Scheduled abandoned cart sweep error:', err?.message || err);
      });
      runPostDeliveryReviewInviteSweep({ source: 'SCHEDULER' }).catch((err) => {
        console.warn('Scheduled review invite sweep error:', err?.message || err);
      });
      runDailyBackupWithLock(dateIso).catch((err) => {
        console.warn('Scheduled daily backup error:', err?.message || err);
      });
      runScheduledBalanceDueSweep().catch((err) => {
        console.warn('Scheduled balance due reminder error:', err?.message || err);
      });
    }
  }, 60 * 1000);
}
