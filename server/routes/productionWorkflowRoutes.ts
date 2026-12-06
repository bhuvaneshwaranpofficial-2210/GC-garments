import { Router, Request, Response } from 'express';
import { getPrisma } from '../prisma';
import {
  AuthenticatedRequest,
  requireAuth,
  requireStaff,
  requirePermission,
} from '../middleware/auth';
import {
  MASTER_PRODUCTION_STAGES,
  getOrInitWorkflow,
  attachComputedSummary,
  completeWorkflowStage,
  rejectQcWithRework,
  completeReworkAndReturnToQc,
  setStageBlocker,
  resolveStageBlocker,
  setManualPriorityOverride,
} from '../services/productionWorkflowService';
import { dispatchProductionEventNotification } from '../services/productionNotificationService';

export function createProductionWorkflowRouter(isDbConnected: () => boolean): Router {
  const router = Router();
  const prisma = getPrisma();

  const noCache = (_req: Request, res: Response, next: () => void) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    next();
  };

  // ── 1. LIST ORDERS WITH PRIORITY & 15-STAGE WORKFLOW SUMMARY ──────────────
  router.get('/production/orders', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const orders = await prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 150,
      });

      const wfRows = await prisma.siteContent.findMany({
        where: { section: 'PRODUCTION_WORKFLOW' },
      });
      const wfMap = new Map<string, any>();
      for (const r of wfRows) {
        const oid = r.key.replace(/^PROD_WF_/, '');
        wfMap.set(oid, r.dataJson);
      }

      const enriched = await Promise.all(
        orders.map(async (ord) => {
          const existing = wfMap.get(ord.id);
          const wf = existing
            ? attachComputedSummary(existing, ord)
            : await getOrInitWorkflow(ord.id);
          return {
            orderId: ord.id,
            serialNumber: ord.serialNumber,
            billNumber: ord.billNumber,
            branchId: ord.branchId,
            customerName: ord.customerNameSnap,
            customerPhone: ord.customerPhoneSnap,
            orderDate: ord.orderDateStr,
            dueDate: ord.dueDateStr,
            status: ord.status,
            workflow: wf,
          };
        })
      );

      // Deterministic sorting: Priority 1 -> 2 -> 3, then earliest due date / overdue, then stage risk
      enriched.sort((a, b) => {
        const pa = a.workflow?.priorityInfo?.priority ?? 3;
        const pb = b.workflow?.priorityInfo?.priority ?? 3;
        if (pa !== pb) return pa - pb;
        const da = a.workflow?.priorityInfo?.daysRemaining ?? 9999;
        const db = b.workflow?.priorityInfo?.daysRemaining ?? 9999;
        if (da !== db) return da - db;
        return String(a.orderId).localeCompare(String(b.orderId));
      });

      return res.json({ ok: true, stages: MASTER_PRODUCTION_STAGES, orders: enriched });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load production orders' });
    }
  });

  // ── 2. PRODUCTION DASHBOARD & DEPARTMENT WORKLOAD ─────────────────────────
  router.get('/production/dashboard', requireAuth, requireStaff, noCache, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const orders = await prisma.order.findMany({ take: 200 });
      const wfRows = await prisma.siteContent.findMany({ where: { section: 'PRODUCTION_WORKFLOW' } });
      const wfMap = new Map<string, any>(wfRows.map((r) => [r.key.replace(/^PROD_WF_/, ''), r.dataJson]));

      const summaries = await Promise.all(
        orders.map(async (o) => {
          const raw = wfMap.get(o.id);
          return raw ? attachComputedSummary(raw, o) : await getOrInitWorkflow(o.id);
        })
      );

      const active = summaries.filter((w) => w && !w.isDelivered);
      const departmentWorkload: Record<string, number> = {};
      for (const s of MASTER_PRODUCTION_STAGES) {
        departmentWorkload[s.department] = active.filter((w) => w.currentStageId === s.id).length;
      }

      return res.json({
        ok: true,
        summary: {
          totalActiveOrders: active.length,
          priority1Orders: active.filter((w) => w.priorityInfo?.priority === 1).length,
          priority2Orders: active.filter((w) => w.priorityInfo?.priority === 2).length,
          priority3Orders: active.filter((w) => w.priorityInfo?.priority === 3).length,
          overdueOrders: active.filter((w) => w.priorityInfo?.overdue).length,
          dueTodayOrders: active.filter((w) => w.priorityInfo?.dueToday).length,
          ordersInQc: active.filter((w) => w.currentStageId === 'QC' || w.currentStageId === 'QC_APPROVAL').length,
          ordersAwaitingRework: active.filter((w) => w.reworkActive).length,
          ordersBlocked: active.filter((w) => w.blocked).length,
          ordersReadyForDispatch: active.filter((w) => w.currentStageId === 'DISPATCH' || w.currentStageId === 'PACKING').length,
        },
        departmentWorkload,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to compute production dashboard' });
    }
  });

  // ── 3. GET 15-STAGE WORKFLOW FOR SINGLE ORDER (AND QR JOB DETAILS) ──────────
  router.get('/production/orders/:orderId', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const orderId = String(req.params.orderId || '').trim();
    const ord = await prisma.order.findUnique({ where: { id: orderId } });
    if (!ord) return res.status(404).json({ error: 'Order not found' });
    const workflow = await getOrInitWorkflow(orderId);
    const stages: any[] = Array.isArray(workflow?.stages) ? workflow.stages : [];
    const nextPendingStage = stages.find((s: any) => s.status !== 'COMPLETED') || null;
    return res.json({
      ok: true,
      order: {
        orderId: ord.id,
        billNumber: ord.billNumber,
        serialNumber: ord.serialNumber,
        customerName: ord.customerNameSnap,
        customerPhone: ord.customerPhoneSnap,
        dueDate: ord.dueDateStr,
        status: ord.status,
        grandTotal: Math.max(
          0,
          Number(ord.subtotal || 0) +
            Number(ord.stitchingCharges || 0) +
            Number(ord.materialCharges || 0) +
            Number(ord.designCharges || 0) +
            Number(ord.otherCharges || 0) +
            Number(ord.prioritySurcharge || 0) -
            Number(ord.discount || 0)
        ),
        amountPaid: Number(ord.advanceAmount || 0),
        balanceDue: Number(ord.balanceAmount || 0),
      },
      workflow,
      nextPendingStage,
    });
  });

  router.get('/orders/:orderId/workflow', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const wf = await getOrInitWorkflow(String(req.params.orderId));
    if (!wf) return res.status(404).json({ error: 'Order not found' });
    return res.json({ ok: true, workflow: wf });
  });

  // ── 4. MARK STAGE AS COMPLETED (ATOMIC + IDEMPOTENT) ──────────────────────
  router.post(
    '/orders/:orderId/workflow/complete-stage',
    requireAuth,
    requireStaff,
    requirePermission('production'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const orderId = String(req.params.orderId);
        const stageId = String(req.body?.stageId || '');
        const result = await completeWorkflowStage(orderId, {
          stageId,
          notes: req.body?.notes ? String(req.body.notes) : undefined,
          assignedStaff: req.body?.assignedStaff ? String(req.body.assignedStaff) : undefined,
          tailorName: req.body?.tailorName ? String(req.body.tailorName) : undefined,
          branchNote: req.body?.branchNote ? String(req.body.branchNote) : undefined,
          materials: Array.isArray(req.body?.materials) ? req.body.materials : undefined,
          actor: req.user?.name || req.user?.username || 'STAFF',
          idempotencyKey: req.header('Idempotency-Key') || req.body?.idempotencyKey,
        });
        const upperStage = stageId.toUpperCase();
        if (upperStage.includes('TRIAL')) {
          void dispatchProductionEventNotification({ orderId, eventType: 'TRIAL_READY' }).catch(() => {});
        } else if (upperStage.includes('QC') || upperStage.includes('READY')) {
          void dispatchProductionEventNotification({ orderId, eventType: 'READY_FOR_DELIVERY' }).catch(() => {});
          void dispatchProductionEventNotification({ orderId, eventType: 'BALANCE_DUE' }).catch(() => {});
        } else if (upperStage.includes('DISPATCH') || upperStage.includes('DELIVER')) {
          void dispatchProductionEventNotification({
            orderId,
            eventType: 'DISPATCHED',
            trackingNote: req.body?.notes ? String(req.body.notes) : undefined,
          }).catch(() => {});
        }
        return res.json({ ok: true, ...result });
      } catch (err: any) {
        return res.status(400).json({ ok: false, error: err?.message || 'Unable to complete stage' });
      }
    }
  );

  // ── 5. QC REJECTION & REWORK MANAGEMENT ───────────────────────────────────
  router.post(
    '/orders/:orderId/workflow/qc-reject',
    requireAuth,
    requireStaff,
    requirePermission('production'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      const problemDescription = String(req.body?.problemDescription || '').trim();
      const responsibleDepartment = String(req.body?.responsibleDepartment || '').trim();
      if (!problemDescription || !responsibleDepartment) {
        return res.status(400).json({ error: 'problemDescription and responsibleDepartment are required.' });
      }
      try {
        const workflow = await rejectQcWithRework(String(req.params.orderId), {
          problemDescription,
          problemCategory: String(req.body?.problemCategory || 'Stitching'),
          responsibleDepartment,
          assignedStaff: req.body?.assignedStaff ? String(req.body.assignedStaff) : undefined,
          instructions: req.body?.instructions ? String(req.body.instructions) : undefined,
          priority: req.body?.priority ? String(req.body.priority) : 'Priority 1',
          dueDate: req.body?.dueDate ? String(req.body.dueDate) : undefined,
          actor: req.user?.name || req.user?.username || 'QC_STAFF',
        });
        return res.json({ ok: true, workflow });
      } catch (err: any) {
        return res.status(400).json({ ok: false, error: err?.message || 'Unable to reject QC' });
      }
    }
  );

  router.post(
    '/orders/:orderId/workflow/rework-complete',
    requireAuth,
    requireStaff,
    requirePermission('production'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const workflow = await completeReworkAndReturnToQc(String(req.params.orderId), {
          reworkId: String(req.body?.reworkId || ''),
          resolutionNotes: req.body?.resolutionNotes ? String(req.body.resolutionNotes) : undefined,
          actor: req.user?.name || req.user?.username || 'STAFF',
        });
        return res.json({ ok: true, workflow });
      } catch (err: any) {
        return res.status(400).json({ ok: false, error: err?.message || 'Unable to complete rework' });
      }
    }
  );

  // ── 6. BLOCKER / DELAY MANAGEMENT ─────────────────────────────────────────
  router.post(
    '/orders/:orderId/workflow/block',
    requireAuth,
    requireStaff,
    requirePermission('production'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const workflow = await setStageBlocker(String(req.params.orderId), {
          stageId: String(req.body?.stageId || ''),
          reason: String(req.body?.reason || '').trim() || 'Production delay',
          responsibleDepartment: String(req.body?.responsibleDepartment || 'Production'),
          description: req.body?.description ? String(req.body.description) : undefined,
          assignedPerson: req.body?.assignedPerson ? String(req.body.assignedPerson) : undefined,
          expectedResolutionDate: req.body?.expectedResolutionDate ? String(req.body.expectedResolutionDate) : undefined,
          actor: req.user?.name || req.user?.username || 'STAFF',
        });
        return res.json({ ok: true, workflow });
      } catch (err: any) {
        return res.status(400).json({ ok: false, error: err?.message || 'Unable to block stage' });
      }
    }
  );

  router.post(
    '/orders/:orderId/workflow/unblock',
    requireAuth,
    requireStaff,
    requirePermission('production'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const workflow = await resolveStageBlocker(String(req.params.orderId), {
          blockerId: String(req.body?.blockerId || ''),
          resolutionNote: req.body?.resolutionNote ? String(req.body.resolutionNote) : undefined,
          actor: req.user?.name || req.user?.username || 'STAFF',
        });
        return res.json({ ok: true, workflow });
      } catch (err: any) {
        return res.status(400).json({ ok: false, error: err?.message || 'Unable to resolve blocker' });
      }
    }
  );

  // ── 7. MANUAL PRIORITY OVERRIDE (MANAGER / ADMIN ONLY) ────────────────────
  router.post(
    '/orders/:orderId/workflow/priority-override',
    requireAuth,
    requireStaff,
    requirePermission('admin'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const rawP = req.body?.priority;
        const priority = rawP === null || rawP === 'AUTO' ? null : (Number(rawP) as 1 | 2 | 3);
        if (priority !== null && ![1, 2, 3].includes(priority)) {
          return res.status(400).json({ error: 'priority must be 1, 2, 3, or null for AUTO.' });
        }
        const workflow = await setManualPriorityOverride(String(req.params.orderId), {
          priority,
          reason: req.body?.reason ? String(req.body.reason) : undefined,
          actor: req.user?.name || req.user?.username || 'MANAGER',
        });
        return res.json({ ok: true, workflow });
      } catch (err: any) {
        return res.status(400).json({ ok: false, error: err?.message || 'Unable to update priority' });
      }
    }
  );

  // ── 8. CUSTOMER NOTIFICATION RETRY ────────────────────────────────────────
  router.post(
    '/orders/:orderId/workflow/notifications/:notifId/retry',
    requireAuth,
    requireStaff,
    requirePermission('production'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      const orderId = String(req.params.orderId);
      const notifId = String(req.params.notifId);
      const key = `PROD_WF_${orderId}`;
      const row = await prisma.siteContent.findUnique({ where: { key } });
      if (!row?.dataJson) return res.status(404).json({ error: 'Workflow not found' });
      const wf: any = row.dataJson;
      const n = (wf.notifications || []).find((x: any) => x.id === notifId);
      if (!n) return res.status(404).json({ error: 'Notification not found' });
      n.retriedAt = new Date().toISOString();
      n.retryCount = Number(n.retryCount || 0) + 1;
      n.status = 'QUEUED_FOR_PORTAL';
      await prisma.siteContent.update({ where: { key }, data: { dataJson: wf, updatedBy: 'STAFF_RETRY' } });
      return res.json({ ok: true, notification: n });
    }
  );

  return router;
}
