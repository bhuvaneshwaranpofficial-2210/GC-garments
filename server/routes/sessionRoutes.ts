import { Router, Request, Response } from 'express';
import { prisma } from '../prisma';
import {
  AuthenticatedRequest,
  requireAuth,
  requireStaff,
  requirePermission,
} from '../middleware/auth';
import {
  AuthDomain,
  REFRESH_COOKIE_NAMES,
  ensureAuthSessionsTable,
  getSessionPolicyDurationsMs,
  getTrustedShopIps,
  saveTrustedShopIps,
  rotateRefreshSession,
  revokeSessionById,
  revokeAllActorSessions,
  cleanupExpiredAuthSessions,
} from '../services/authSessionService';

function serializeSessionRow(s: any, currentSessionId?: string) {
  return {
    id: String(s.id),
    sessionId: s.sessionId,
    actorType: s.actorType,
    actorId: s.actorId,
    deviceLabel: s.deviceLabel,
    userAgent: s.userAgent,
    firstIp: s.firstIp,
    lastIp: s.lastIp,
    isTrustedDevice: Boolean(s.isTrustedDevice),
    isTrustedCounter: Boolean(s.isTrustedCounter),
    createdAt: s.createdAt,
    lastActiveAt: s.lastActiveAt,
    expiresAt: s.expiresAt,
    absoluteExpiresAt: s.absoluteExpiresAt,
    revokedAt: s.revokedAt,
    revokeReason: s.revokeReason,
    isCurrent: currentSessionId ? s.sessionId === currentSessionId : false,
  };
}

export function createSessionRouter(isDbConnected: () => boolean): Router {
  const router = Router();
  const noCache = (_req: Request, res: Response, next: () => void) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    next();
  };

  // ── Explicit Silent Refresh Endpoints per Independent Domain ─────────────────
  router.post('/auth/refresh', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const result = await rotateRefreshSession({ req, res, domain: 'ERP_STAFF' });
    if (!result.ok) return res.status(401).json({ ok: false, error: 'Refresh session invalid or expired', reason: result.reason });
    return res.json({ ok: true, user: result.authUser, token: result.accessToken });
  });

  router.post('/customer/auth/refresh', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const result = await rotateRefreshSession({ req, res, domain: 'CUSTOMER' });
    if (!result.ok) return res.status(401).json({ ok: false, error: 'Refresh session invalid or expired', reason: result.reason });
    return res.json({ ok: true, user: result.authUser });
  });

  router.post('/commerce/auth/refresh', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const result = await rotateRefreshSession({ req, res, domain: 'COMMERCE_ADMIN' });
    if (!result.ok) return res.status(401).json({ ok: false, error: 'Refresh session invalid or expired', reason: result.reason });
    return res.json({ ok: true, user: result.commerceUser, token: result.accessToken });
  });

  // ── Customer Portal: My Active Sessions ─────────────────────────────────────
  router.get('/customer/sessions', requireAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    await ensureAuthSessionsTable();
    const currentSid = String(req.cookies?.[REFRESH_COOKIE_NAMES.CUSTOMER] || '').split('.')[0] || undefined;
    const rows = await prisma.authSession.findMany({
      where: { actorType: 'CUSTOMER', actorId: cid, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastActiveAt: 'desc' },
      take: 25,
    });
    return res.json({ ok: true, sessions: rows.map((r) => serializeSessionRow(r, currentSid)) });
  });

  router.delete('/customer/sessions/:sessionId', requireAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const target = await prisma.authSession.findUnique({ where: { sessionId: String(req.params.sessionId) } });
    if (!target || target.actorType !== 'CUSTOMER' || target.actorId !== cid) {
      return res.status(404).json({ error: 'Session not found' });
    }
    await revokeSessionById(target.sessionId, 'CUSTOMER_REVOKED');
    return res.json({ ok: true });
  });

  router.post('/customer/sessions/revoke-all', requireAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const currentSid = String(req.cookies?.[REFRESH_COOKIE_NAMES.CUSTOMER] || '').split('.')[0] || '';
    const keepCurrent = req.body?.keepCurrent !== false;
    if (keepCurrent && currentSid) {
      const r = await prisma.authSession.updateMany({
        where: { actorType: 'CUSTOMER', actorId: cid, revokedAt: null, sessionId: { not: currentSid } },
        data: { revokedAt: new Date(), revokeReason: 'CUSTOMER_REVOKE_OTHERS' },
      });
      return res.json({ ok: true, revokedCount: r.count });
    }
    const revokedCount = await revokeAllActorSessions('CUSTOMER', cid, 'CUSTOMER_LOGOUT_ALL');
    return res.json({ ok: true, revokedCount });
  });

  // ── ERP Admin: Active Sessions, Trusted Shop IPs & Security Events ──────────
  router.get('/erp/sessions', requireAuth, requireStaff, requirePermission('admin'), noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    await ensureAuthSessionsTable();
    const actorType = req.query.actorType ? String(req.query.actorType).toUpperCase() : undefined;
    const search = req.query.search ? String(req.query.search).trim().toLowerCase() : '';
    const includeRevoked = req.query.includeRevoked === 'true';

    const where: any = {};
    if (actorType && ['CUSTOMER', 'ERP_STAFF', 'COMMERCE_ADMIN'].includes(actorType)) {
      where.actorType = actorType;
    }
    if (!includeRevoked) {
      where.revokedAt = null;
      where.expiresAt = { gt: new Date() };
    }

    const rows = await prisma.authSession.findMany({
      where,
      orderBy: { lastActiveAt: 'desc' },
      take: 250,
    });

    const filtered = search
      ? rows.filter((r) =>
          [r.actorId, r.deviceLabel, r.firstIp, r.lastIp, r.sessionId].some((f) =>
            String(f || '').toLowerCase().includes(search)
          )
        )
      : rows;

    const currentSid = String(req.cookies?.[REFRESH_COOKIE_NAMES.ERP_STAFF] || '').split('.')[0] || undefined;
    return res.json({
      ok: true,
      policy: getSessionPolicyDurationsMs(),
      sessions: filtered.map((r) => serializeSessionRow(r, currentSid)),
    });
  });

  router.delete('/erp/sessions/:sessionId', requireAuth, requireStaff, requirePermission('admin'), noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const target = await prisma.authSession.findUnique({ where: { sessionId: String(req.params.sessionId) } });
    if (!target) return res.status(404).json({ error: 'Session not found' });
    await revokeSessionById(target.sessionId, `ADMIN_REVOKED_BY_${req.user?.username || 'ADMIN'}`);
    return res.json({ ok: true });
  });

  router.post('/erp/sessions/revoke-actor', requireAuth, requireStaff, requirePermission('admin'), noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const actorType = String(req.body?.actorType || '').toUpperCase() as AuthDomain;
    const actorId = String(req.body?.actorId || '').trim();
    if (!['CUSTOMER', 'ERP_STAFF', 'COMMERCE_ADMIN'].includes(actorType) || !actorId) {
      return res.status(400).json({ error: 'Valid actorType and actorId are required' });
    }
    const revokedCount = await revokeAllActorSessions(actorType, actorId, `ADMIN_REVOKE_ALL_${req.user?.username || 'ADMIN'}`);
    return res.json({ ok: true, revokedCount });
  });

  router.post('/erp/sessions/cleanup', requireAuth, requireStaff, requirePermission('admin'), noCache, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cleaned = await cleanupExpiredAuthSessions();
    return res.json({ ok: true, cleaned });
  });

  router.get('/erp/security/trusted-ips', requireAuth, requireStaff, requirePermission('admin'), noCache, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const ips = await getTrustedShopIps();
    return res.json({ ok: true, ips, policy: getSessionPolicyDurationsMs() });
  });

  router.put('/erp/security/trusted-ips', requireAuth, requireStaff, requirePermission('admin'), noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const ips = Array.isArray(req.body?.ips)
      ? req.body.ips
      : String(req.body?.ipsText || '').split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
    const saved = await saveTrustedShopIps(ips, req.user?.username || 'ADMIN');
    return res.json({ ok: true, ips: saved });
  });

  router.get('/erp/security/events', requireAuth, requireStaff, requirePermission('admin'), noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '60'), 10) || 60));
      const offset = Math.max(0, parseInt(String(req.query.offset || '0'), 10) || 0);
      const [rows, total] = await Promise.all([
        prisma.activityLog.findMany({
          where: { entityType: 'SECURITY' },
          orderBy: { createdAt: 'desc' },
          skip: offset,
          take: limit,
        }),
        prisma.activityLog.count({ where: { entityType: 'SECURITY' } }),
      ]);
      const events = rows.map((e) => ({
        id: String(e.id),
        actorId: e.actorId || null,
        actorName: e.actorName || '',
        actorRole: e.actorRole || '',
        branchId: e.branchId || null,
        entityType: e.entityType,
        entityId: e.entityId || '',
        action: e.action,
        detailsJson: e.detailsJson ?? null,
        createdAt: e.createdAt instanceof Date ? e.createdAt.toISOString() : String(e.createdAt),
      }));
      return res.json({ ok: true, events, total, limit, offset });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to fetch security events' });
    }
  });

  return router;
}
