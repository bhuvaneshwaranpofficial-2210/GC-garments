import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { prisma } from '../prisma';
import {
  AuthenticatedRequest,
  requireAuth,
  requireStaff,
  requirePermission,
  canAccessBranch,
} from '../middleware/auth';
import {
  getExecutiveDashboardAnalytics,
  getCustomerIntelligence,
  getClvSettings,
  saveClvSettings,
  getProductionCapacityAnalytics,
  getTailorCapacityConfig,
  saveTailorCapacityConfig,
  getFinanceAndGstAnalytics,
  resolveAllowedBranchIds,
  isSuperRole,
} from '../services/erpAnalyticsService';
import { generateMultiSheetExcelReport } from '../services/excelReportService';
import {
  runScheduledPriorityEscalation,
  runDailyManagementDigest,
  getAutomationStatus,
} from '../services/prioritySchedulerService';
import { runAbandonedCartRecoverySweep } from '../services/abandonedCartService';
import {
  getBackupStatus,
  runAutomatedBackup,
  verifyBackupIntegrity,
} from '../services/backupService';
import { ORDER_INCLUDE, toOrderDTO } from '../repositories/orderRepository';
import { PaymentIntegrityError, recordVerifiedOrderPayment } from '../services/paymentIntegrityService';

const SAVED_VIEWS_KEY = 'SPRINT3_ORDER_SAVED_VIEWS';

const BUILTIN_ORDER_VIEWS = [
  { id: 'all', name: 'All Orders', builtIn: true, shared: true, filter: { key: 'ALL' } },
  { id: 'overdue_p1', name: 'Overdue P1 Orders', builtIn: true, shared: true, filter: { key: 'OVERDUE_P1' } },
  { id: 'priority_2', name: 'Priority 2 Orders', builtIn: true, shared: true, filter: { key: 'PRIORITY_2' } },
  { id: 'ready_qc', name: 'Ready for QC', builtIn: true, shared: true, filter: { key: 'READY_FOR_QC' } },
  { id: 'pending_qc', name: 'Pending QC', builtIn: true, shared: true, filter: { key: 'PENDING_QC' } },
  { id: 'rework', name: 'Rework Orders', builtIn: true, shared: true, filter: { key: 'REWORK' } },
  { id: 'ready_delivery', name: 'Ready for Delivery', builtIn: true, shared: true, filter: { key: 'READY_FOR_DELIVERY' } },
  { id: 'pending_payments', name: 'Pending Payments', builtIn: true, shared: true, filter: { key: 'PENDING_PAYMENTS' } },
  { id: 'due_today', name: 'Orders Due Today', builtIn: true, shared: true, filter: { key: 'DUE_TODAY' } },
  { id: 'due_week', name: 'Orders Due This Week', builtIn: true, shared: true, filter: { key: 'DUE_THIS_WEEK' } },
  { id: 'branch_scope', name: 'Branch-Specific Orders', builtIn: true, shared: true, filter: { key: 'BRANCH' } },
];

export function createErpAnalyticsRouter(isDbConnected: () => boolean): Router {
  const router = Router();

  // ── 1. EXECUTIVE BUSINESS INTELLIGENCE DASHBOARD ───────────────────────────
  router.get('/erp/analytics/dashboard', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const data = await getExecutiveDashboardAnalytics({
        user: req.user!,
        period: req.query.period ? String(req.query.period) : undefined,
        startDate: req.query.startDate ? String(req.query.startDate) : undefined,
        endDate: req.query.endDate ? String(req.query.endDate) : undefined,
        branchId: req.query.branchId ? String(req.query.branchId) : undefined,
      });
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to compute executive analytics' });
    }
  });

  // ── 2. CUSTOMER LIFETIME VALUE & SEGMENTATION ──────────────────────────────
  router.get('/erp/analytics/customers', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const data = await getCustomerIntelligence({
        user: req.user!,
        search: req.query.search ? String(req.query.search) : undefined,
        branchId: req.query.branchId ? String(req.query.branchId) : undefined,
        segment: req.query.segment ? String(req.query.segment) : undefined,
        minOrders: req.query.minOrders ? Number(req.query.minOrders) : undefined,
        minSpend: req.query.minSpend ? Number(req.query.minSpend) : undefined,
        minLtv: req.query.minLtv ? Number(req.query.minLtv) : undefined,
        inactiveOnly: req.query.inactiveOnly === 'true',
      });
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to compute customer intelligence' });
    }
  });

  router.get('/erp/analytics/customer-segments/config', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const settings = await getClvSettings();
      res.json({ ok: true, settings });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to read segment settings' });
    }
  });

  router.put('/erp/analytics/customer-segments/config', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!req.user || !['SUPER_ADMIN', 'OWNER', 'MANAGER', 'STORE_MANAGER'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Manager or Admin role required' });
    }
    try {
      const settings = await saveClvSettings(req.body || {}, req.user.username || 'STAFF');
      res.json({ ok: true, settings });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to save segment settings' });
    }
  });

  // ── 3. PRODUCTION CAPACITY & TAILOR WORKLOAD ANALYTICS ──────────────────────
  router.get('/erp/analytics/production-capacity', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const data = await getProductionCapacityAnalytics({
        user: req.user!,
        branchId: req.query.branchId ? String(req.query.branchId) : undefined,
        department: req.query.department ? String(req.query.department) : undefined,
      });
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to compute production capacity analytics' });
    }
  });

  router.get('/erp/analytics/tailor-capacity/config', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const config = await getTailorCapacityConfig();
    res.json({ ok: true, config });
  });

  router.put('/erp/analytics/tailor-capacity/config', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!req.user || !['SUPER_ADMIN', 'OWNER', 'MANAGER', 'STORE_MANAGER'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Manager or Admin role required' });
    }
    try {
      const config = await saveTailorCapacityConfig(req.body || {}, req.user.username || 'STAFF');
      res.json({ ok: true, config });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to update capacity settings' });
    }
  });

  // ── 4. ADVANCED ACCOUNTS, GST & PAYMENT RECONCILIATION ─────────────────────
  router.get(
    '/erp/analytics/finance',
    requireAuth,
    requireStaff,
    requirePermission('financial'),
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const data = await getFinanceAndGstAnalytics({
          user: req.user!,
          period: req.query.period ? String(req.query.period) : undefined,
          startDate: req.query.startDate ? String(req.query.startDate) : undefined,
          endDate: req.query.endDate ? String(req.query.endDate) : undefined,
          branchId: req.query.branchId ? String(req.query.branchId) : undefined,
        });
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to load finance analytics' });
      }
    }
  );

  // ── 5. MULTI-SHEET EXCEL WORKBOOK EXPORT ────────────────────────────────────
  router.get(
    '/erp/reports/excel',
    requireAuth,
    requireStaff,
    requirePermission('financial'),
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const result = await generateMultiSheetExcelReport({
          user: req.user!,
          period: req.query.period ? String(req.query.period) : undefined,
          startDate: req.query.startDate ? String(req.query.startDate) : undefined,
          endDate: req.query.endDate ? String(req.query.endDate) : undefined,
          branchId: req.query.branchId ? String(req.query.branchId) : undefined,
        });
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
        res.setHeader('Cache-Control', 'no-store');
        res.send(result.buffer);
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to generate Excel report' });
      }
    }
  );

  // ── 6. ORDER BOOK SAVED FILTER VIEWS ────────────────────────────────────────
  router.get('/erp/order-views', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const row = await prisma.siteContent.findUnique({ where: { key: SAVED_VIEWS_KEY } });
      const custom = Array.isArray((row?.dataJson as any)?.views) ? ((row?.dataJson as any).views as any[]) : [];
      const visibleCustom = custom.filter((v) => v.shared || v.ownerUserId === req.user?.userId);
      res.json({ ok: true, views: [...BUILTIN_ORDER_VIEWS, ...visibleCustom] });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to load saved views' });
    }
  });

  router.post('/erp/order-views', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const name = String(req.body?.name || '').trim();
      const filter = req.body?.filter && typeof req.body.filter === 'object' ? req.body.filter : {};
      const shared = Boolean(req.body?.shared) && ['SUPER_ADMIN', 'OWNER', 'MANAGER', 'STORE_MANAGER'].includes(req.user!.role);
      if (!name) return res.status(400).json({ error: 'View name is required' });

      const row = await prisma.siteContent.findUnique({ where: { key: SAVED_VIEWS_KEY } });
      const existing = Array.isArray((row?.dataJson as any)?.views) ? ((row?.dataJson as any).views as any[]) : [];
      const newView = {
        id: `VIEW-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        name: name.slice(0, 60),
        builtIn: false,
        shared,
        ownerUserId: req.user!.userId,
        ownerName: req.user!.fullName || req.user!.username,
        filter,
        createdAt: new Date().toISOString(),
      };
      const updated = [newView, ...existing].slice(0, 100);
      await prisma.siteContent.upsert({
        where: { key: SAVED_VIEWS_KEY },
        update: { dataJson: { views: updated }, updatedBy: req.user!.username },
        create: {
          key: SAVED_VIEWS_KEY,
          section: 'ERP_WORKSPACE',
          title: 'Order Book Saved Filter Views',
          dataJson: { views: updated },
          isPublished: false,
          updatedBy: req.user!.username,
        },
      });
      res.status(201).json({ ok: true, view: newView });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to save filter view' });
    }
  });

  router.delete('/erp/order-views/:id', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const viewId = String(req.params.id || '');
      const row = await prisma.siteContent.findUnique({ where: { key: SAVED_VIEWS_KEY } });
      const existing = Array.isArray((row?.dataJson as any)?.views) ? ((row?.dataJson as any).views as any[]) : [];
      const target = existing.find((v) => v.id === viewId);
      if (!target) return res.status(404).json({ error: 'Saved view not found' });
      if (target.ownerUserId !== req.user?.userId && !isSuperRole(req.user?.role)) {
        return res.status(403).json({ error: 'Forbidden: Only creator or Super Admin may delete this view' });
      }
      const nextViews = existing.filter((v) => v.id !== viewId);
      await prisma.siteContent.update({
        where: { key: SAVED_VIEWS_KEY },
        data: { dataJson: { views: nextViews }, updatedBy: req.user?.username || 'STAFF' },
      });
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to delete saved view' });
    }
  });

  // ── 7. ORDER DRAWER TRANSACTIONAL PAYMENT COLLECTION ───────────────────────
  router.post(
    '/erp/orders/:id/collect-payment',
    requireAuth,
    requireStaff,
    requirePermission('financial'),
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const orderId = String(req.params.id || '').trim();
        const idempotencyKey =
          String(req.headers['idempotency-key'] || req.body?.idempotencyKey || '').trim() || undefined;

        const result = await recordVerifiedOrderPayment({
          orderId,
          amount: Number(req.body?.amount),
          paymentType: String(req.body?.paymentType || 'INSTALLMENT'),
          paymentMethod: String(req.body?.paymentMethod || 'CASH'),
          provider: 'MANUAL',
          transactionReference: String(req.body?.transactionReference || '').trim(),
          idempotencyKey,
          notes: String(req.body?.notes || '').trim(),
          allowOverpayment: Boolean(req.body?.allowOverpayment),
          overpaymentReason: String(req.body?.overpaymentReason || '').trim(),
          user: req.user!,
        });

        return res.status(result.duplicatePrevented ? 200 : 201).json({
          ok: true,
          duplicatePrevented: result.duplicatePrevented,
          payment: result.payment,
          order: result.order,
        });
      } catch (err: any) {
        if (err instanceof PaymentIntegrityError) {
          return res.status(err.status).json({ error: err.message, code: err.code });
        }
        return res.status(500).json({ error: err?.message || 'Failed to collect payment' });
      }
    }
  );

  // ── 8. SERVER-SIDE PAGINATED ACTIVITY LOGS & CSV EXPORT ─────────────────────
  async function buildActivityLogWhere(req: AuthenticatedRequest) {
    const branches = await prisma.branch.findMany({ select: { branchId: true } });
    const { scopedBranches } = resolveAllowedBranchIds(
      req.user!,
      branches.map((b) => b.branchId),
      req.query.branchId ? String(req.query.branchId) : undefined
    );

    const where: any = {
      branchId: { in: scopedBranches },
    };

    const startDate = String(req.query.startDate || '').trim();
    const endDate = String(req.query.endDate || '').trim();
    if (startDate || endDate) {
      where.createdAt = {};
      if (/^\d{4}-\d{2}-\d{2}$/.test(startDate)) where.createdAt.gte = new Date(`${startDate}T00:00:00.000+05:30`);
      if (/^\d{4}-\d{2}-\d{2}$/.test(endDate)) where.createdAt.lte = new Date(`${endDate}T23:59:59.999+05:30`);
    }

    if (req.query.entityType && req.query.entityType !== 'ALL') {
      where.entityType = String(req.query.entityType);
    }
    if (req.query.action && req.query.action !== 'ALL') {
      where.action = String(req.query.action);
    }

    const actorFilter = String(req.query.actor || '').trim().toLowerCase();
    const moduleFilter = String(req.query.module || '').trim().toUpperCase();
    const search = String(req.query.search || '').trim().toLowerCase();

    return { where, actorFilter, moduleFilter, search };
  }

  function matchesActivityLogTextFilters(
    r: any,
    actorFilter: string,
    moduleFilter: string,
    search: string
  ): boolean {
    if (actorFilter && !`${r.actorName} ${r.actorId || ''} ${r.actorRole}`.toLowerCase().includes(actorFilter)) {
      return false;
    }
    if (moduleFilter && moduleFilter !== 'ALL' && !String(r.entityType || '').toUpperCase().includes(moduleFilter)) {
      return false;
    }
    if (search) {
      const hay = `${r.entityId} ${r.entityType} ${r.action} ${r.actorName} ${JSON.stringify(r.detailsJson || {})}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  }

  function mapActivityLogRow(r: any) {
    return {
      id: String(r.id),
      actorId: r.actorId,
      actorName: r.actorName,
      actorRole: r.actorRole,
      branchId: r.branchId,
      entityType: r.entityType,
      entityId: r.entityId,
      action: r.action,
      details: r.detailsJson || null,
      ipAddress: r.ipAddress || null,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    };
  }

  function canAccessAnalyticsOrAudit(user: AuthenticatedRequest['user']): boolean {
    if (!user) return false;
    if (['SUPER_ADMIN', 'OWNER', 'BRANCH_MANAGER', 'MANAGER', 'STORE_MANAGER'].includes(user.role)) {
      return true;
    }
    return Boolean(user.tabPermissions?.REPORTS?.view || user.tabPermissions?.SETTINGS?.view);
  }

  router.get('/erp/activity-logs', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!canAccessAnalyticsOrAudit(req.user)) {
      return res.status(403).json({ error: 'Forbidden: Reports or Admin permission required to view activity logs' });
    }
    try {
      const page = Math.max(1, Number(req.query.page || 1));
      const pageSize = Math.min(100, Math.max(5, Number(req.query.pageSize || 25)));
      const { where, actorFilter, moduleFilter, search } = await buildActivityLogWhere(req);
      const hasTextFilter = Boolean(actorFilter || (moduleFilter && moduleFilter !== 'ALL') || search);

      if (!hasTextFilter) {
        const total = await prisma.activityLog.count({ where });
        const totalPages = Math.max(1, Math.ceil(total / pageSize));
        const safePage = Math.min(page, totalPages);
        const rows = await prisma.activityLog.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (safePage - 1) * pageSize,
          take: pageSize,
        });
        return res.json({
          ok: true,
          page: safePage,
          pageSize,
          total,
          totalPages,
          items: rows.map(mapActivityLogRow),
        });
      }

      const rawRows = await prisma.activityLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 5000,
      });
      const filtered = rawRows
        .filter((r) => matchesActivityLogTextFilters(r, actorFilter, moduleFilter, search))
        .map(mapActivityLogRow);
      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const safePage = Math.min(page, totalPages);
      const items = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

      res.json({
        ok: true,
        page: safePage,
        pageSize,
        total,
        totalPages,
        items,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to load activity logs' });
    }
  });

  router.get('/erp/activity-logs/export', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const canExportAudit =
      req.user &&
      (['SUPER_ADMIN', 'OWNER', 'BRANCH_MANAGER', 'MANAGER', 'STORE_MANAGER'].includes(req.user.role) ||
        Boolean(req.user.tabPermissions?.REPORTS?.export));
    if (!canExportAudit) {
      return res.status(403).json({ error: 'Forbidden: Authorized manager or admin required to export audit logs' });
    }
    try {
      const { where, actorFilter, moduleFilter, search } = await buildActivityLogWhere(req);
      const rawRows = await prisma.activityLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 10000,
      });
      const rows = rawRows
        .filter((r) => matchesActivityLogTextFilters(r, actorFilter, moduleFilter, search))
        .map(mapActivityLogRow);
      const esc = (v: unknown) => {
        let s = String(v ?? '');
        // Prevent CSV formula injection in spreadsheet software (Excel/LibreOffice)
        if (/^[=+\-@\t\r]/.test(s)) {
          s = `'${s}`;
        }
        return `"${s.replace(/"/g, '""')}"`;
      };
      const header = ['ID', 'Timestamp', 'Actor', 'Role', 'Branch', 'EntityType', 'EntityID', 'Action', 'Details'].join(',');
      const lines = rows.map((r) =>
        [
          esc(r.id),
          esc(r.createdAt),
          esc(r.actorName),
          esc(r.actorRole),
          esc(r.branchId),
          esc(r.entityType),
          esc(r.entityId),
          esc(r.action),
          esc(r.details ? JSON.stringify(r.details) : ''),
        ].join(',')
      );
      const csv = [header, ...lines].join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="GCG_Activity_Logs.csv"');
      res.send(csv);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to export activity logs' });
    }
  });

  // ── 9. PRIORITY ESCALATION & AUTOMATION SCHEDULER CONTROLS ──────────────────
  router.get('/erp/automation/status', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!canAccessAnalyticsOrAudit(req.user)) {
      return res.status(403).json({ error: 'Forbidden: Reports or Settings permission required to view automation status' });
    }
    try {
      const status = await getAutomationStatus();
      res.json(status);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to fetch automation status' });
    }
  });

  router.post('/erp/automation/priority-recalculate', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!req.user || !['SUPER_ADMIN', 'OWNER', 'MANAGER', 'STORE_MANAGER'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Manager or Admin role required' });
    }
    try {
      const result = await runScheduledPriorityEscalation({
        source: 'MANUAL',
        actor: req.user.username || req.user.userId,
        force: req.body?.force !== false,
      });
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Priority escalation run failed' });
    }
  });

  router.post('/erp/automation/daily-summary', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!req.user || !['SUPER_ADMIN', 'OWNER', 'MANAGER', 'STORE_MANAGER'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Manager or Admin role required' });
    }
    try {
      const result = await runDailyManagementDigest({
        source: 'MANUAL',
        actor: req.user.username || req.user.userId,
        recipientEmails: Array.isArray(req.body?.recipients) ? req.body.recipients : undefined,
        force: Boolean(req.body?.force),
      });
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Daily summary notification run failed' });
    }
  });

  router.post('/erp/automation/abandoned-carts/run', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!req.user || !['SUPER_ADMIN', 'OWNER', 'MANAGER', 'STORE_MANAGER'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Manager or Admin role required' });
    }
    try {
      const result = await runAbandonedCartRecoverySweep({
        source: 'MANUAL',
        olderThanHours: req.body?.olderThanHours ? Number(req.body.olderThanHours) : undefined,
      });
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Abandoned cart recovery run failed' });
    }
  });

  router.get('/erp/backups/status', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!req.user || !['SUPER_ADMIN', 'OWNER', 'MANAGER', 'STORE_MANAGER'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Admin or Manager role required' });
    }
    try {
      const status = await getBackupStatus();
      return res.json(status);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to read backup status' });
    }
  });

  router.post('/erp/backups/run', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!req.user || !['SUPER_ADMIN', 'OWNER'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Super Admin or Owner role required' });
    }
    try {
      const result = await runAutomatedBackup({
        source: 'MANUAL',
        actor: req.user.username || req.user.userId,
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Backup execution failed' });
    }
  });

  router.post('/erp/backups/:backupId/verify', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!req.user || !['SUPER_ADMIN', 'OWNER', 'MANAGER', 'STORE_MANAGER'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Admin or Manager role required' });
    }
    try {
      const verification = await verifyBackupIntegrity(String(req.params.backupId || ''));
      return res.status(verification.ok ? 200 : 400).json(verification);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Backup verification failed' });
    }
  });

  return router;
}
