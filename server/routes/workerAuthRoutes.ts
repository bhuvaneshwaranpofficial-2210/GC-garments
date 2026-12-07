import { Router, Request, Response } from 'express';
import {
  AuthenticatedRequest,
  createRateLimiter,
  requireAuth,
  requireStaff,
  requireSuperAdmin,
  requireTabPermission,
  signAuthToken,
} from '../middleware/auth';
import {
  WorkerAuthError,
  activateAdminAccount,
  approveWorker,
  authenticateWorkerByEmail,
  getWorkerProfile,
  listRoleTemplates,
  listWorkers,
  registerWorkerAccount,
  rejectWorker,
  requestWorkerPasswordReset,
  resetWorkerPassword,
  setWorkerLifecycleStatus,
  updateWorkerRoleAndPermissions,
  upsertCustomRoleTemplate,
  verifyWorkerEmailToken,
  ERP_TAB_KEYS,
} from '../services/workerAuthService';
import { issuePersistentSession } from '../services/authSessionService';

export function createWorkerAuthRouter(isDbConnected: () => boolean): Router {
  const router = Router();
  const authRateLimiter = createRateLimiter(15, 15 * 60 * 1000);

  const noCache = (_req: Request, res: Response, next: () => void) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    next();
  };

  const MAX_AUTH_BODY_BYTES = 64 * 1024;
  const rejectOversizedAuthPayload = (req: Request, res: Response, next: () => void) => {
    const contentLen = Number(req.headers['content-length'] || 0);
    const rawLen = typeof (req as any).rawBody === 'string' ? Buffer.byteLength((req as any).rawBody, 'utf8') : 0;
    if (contentLen > MAX_AUTH_BODY_BYTES || rawLen > MAX_AUTH_BODY_BYTES) {
      return res.status(413).json({ error: 'Authentication payload exceeds maximum allowed size (64KB).' });
    }
    next();
  };

  const handleError = (res: Response, err: any, fallback: string) => {
    if (err instanceof WorkerAuthError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    const msg = process.env.NODE_ENV === 'production' ? fallback : (err?.message || fallback);
    return res.status(500).json({ error: msg });
  };

  // ── PUBLIC WORKER LOGIN, SELF-REGISTRATION, VERIFICATION & PASSWORD RECOVERY ─

  router.post('/worker-auth/login', rejectOversizedAuthPayload, authRateLimiter, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const email = String(req.body?.email || '').trim();
      const password = String(req.body?.password || '');
      const payload = await authenticateWorkerByEmail(email, password);
      const token = signAuthToken(payload);
      const sessionMeta = await issuePersistentSession({
        req,
        res,
        domain: 'ERP_STAFF',
        actorId: payload.userId,
        actorName: payload.fullName,
        actorRole: payload.role,
        accessToken: token,
        rememberMe: req.body?.rememberMe !== false,
      });
      return res.json({ user: payload, token, session: sessionMeta });
    } catch (err: any) {
      return handleError(res, err, 'Worker login failed');
    }
  });

  router.post('/worker-auth/register', rejectOversizedAuthPayload, authRateLimiter, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const result = await registerWorkerAccount(req.body || {});
      return res.status(201).json({ ok: true, ...result });
    } catch (err: any) {
      return handleError(res, err, 'Worker registration failed');
    }
  });

  router.post('/worker-auth/verify-email', rejectOversizedAuthPayload, authRateLimiter, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const result = await verifyWorkerEmailToken(String(req.body?.token || ''));
      return res.json(result);
    } catch (err: any) {
      return handleError(res, err, 'Email verification failed');
    }
  });

  router.post('/worker-auth/forgot-password', rejectOversizedAuthPayload, authRateLimiter, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const result = await requestWorkerPasswordReset(String(req.body?.email || ''));
      return res.json(result);
    } catch (err: any) {
      return handleError(res, err, 'Password reset request failed');
    }
  });

  router.post('/worker-auth/reset-password', rejectOversizedAuthPayload, authRateLimiter, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const result = await resetWorkerPassword(
        String(req.body?.token || ''),
        String(req.body?.newPassword || '')
      );
      return res.json(result);
    } catch (err: any) {
      return handleError(res, err, 'Password reset failed');
    }
  });

  router.post('/worker-auth/activate-admin', rejectOversizedAuthPayload, authRateLimiter, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const result = await activateAdminAccount(
        String(req.body?.token || ''),
        String(req.body?.newPassword || '')
      );
      return res.json(result);
    } catch (err: any) {
      return handleError(res, err, 'Admin activation failed');
    }
  });

  // ── TAB-LEVEL PERMISSION VERIFICATION ENDPOINT ─────────────────────────────

  router.get(
    '/worker-auth/tab-access/:tabKey/:action',
    requireAuth,
    requireStaff,
    noCache,
    (req: AuthenticatedRequest, res: Response, next) => {
      const tabKey = String(req.params.tabKey || '').toUpperCase();
      const action = String(req.params.action || 'view').toLowerCase() as any;
      return requireTabPermission(tabKey, action)(req, res, next);
    },
    (req: AuthenticatedRequest, res: Response) => {
      return res.json({ ok: true, allowed: true, userId: req.user?.userId });
    }
  );

  // ── SUPER ADMIN WORKER & ROLE MANAGEMENT ───────────────────────────────────

  router.get(
    '/admin/workers',
    requireAuth,
    requireStaff,
    requireSuperAdmin,
    noCache,
    async (_req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const workers = await listWorkers();
        return res.json({ ok: true, workers, tabKeys: ERP_TAB_KEYS });
      } catch (err: any) {
        return handleError(res, err, 'Failed to list workers');
      }
    }
  );

  router.get(
    '/admin/workers/:userId',
    requireAuth,
    requireStaff,
    requireSuperAdmin,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const worker = await getWorkerProfile(String(req.params.userId || '').trim());
        return res.json({ ok: true, worker, tabKeys: ERP_TAB_KEYS });
      } catch (err: any) {
        return handleError(res, err, 'Failed to load worker profile');
      }
    }
  );

  router.post(
    '/admin/workers/:userId/approve',
    requireAuth,
    requireStaff,
    requireSuperAdmin,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const worker = await approveWorker(
          String(req.params.userId || '').trim(),
          req.body || {},
          { userId: req.user!.userId, fullName: req.user!.fullName, role: req.user!.role }
        );
        return res.json({ ok: true, worker });
      } catch (err: any) {
        return handleError(res, err, 'Failed to approve worker');
      }
    }
  );

  router.post(
    '/admin/workers/:userId/reject',
    requireAuth,
    requireStaff,
    requireSuperAdmin,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const worker = await rejectWorker(
          String(req.params.userId || '').trim(),
          String(req.body?.reason || ''),
          { userId: req.user!.userId, fullName: req.user!.fullName, role: req.user!.role }
        );
        return res.json({ ok: true, worker });
      } catch (err: any) {
        return handleError(res, err, 'Failed to reject worker');
      }
    }
  );

  router.post(
    '/admin/workers/:userId/suspend',
    requireAuth,
    requireStaff,
    requireSuperAdmin,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const worker = await setWorkerLifecycleStatus(
          String(req.params.userId || '').trim(),
          'SUSPENDED',
          String(req.body?.reason || ''),
          { userId: req.user!.userId, fullName: req.user!.fullName, role: req.user!.role }
        );
        return res.json({ ok: true, worker });
      } catch (err: any) {
        return handleError(res, err, 'Failed to suspend worker');
      }
    }
  );

  router.post(
    '/admin/workers/:userId/reactivate',
    requireAuth,
    requireStaff,
    requireSuperAdmin,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const worker = await setWorkerLifecycleStatus(
          String(req.params.userId || '').trim(),
          'ACTIVE',
          String(req.body?.reason || 'Reactivated by Super Admin'),
          { userId: req.user!.userId, fullName: req.user!.fullName, role: req.user!.role }
        );
        return res.json({ ok: true, worker });
      } catch (err: any) {
        return handleError(res, err, 'Failed to reactivate worker');
      }
    }
  );

  router.post(
    '/admin/workers/:userId/deactivate',
    requireAuth,
    requireStaff,
    requireSuperAdmin,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const worker = await setWorkerLifecycleStatus(
          String(req.params.userId || '').trim(),
          'DEACTIVATED',
          String(req.body?.reason || 'Deactivated by Super Admin'),
          { userId: req.user!.userId, fullName: req.user!.fullName, role: req.user!.role }
        );
        return res.json({ ok: true, worker });
      } catch (err: any) {
        return handleError(res, err, 'Failed to deactivate worker');
      }
    }
  );

  router.put(
    '/admin/workers/:userId/permissions',
    requireAuth,
    requireStaff,
    requireSuperAdmin,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const worker = await updateWorkerRoleAndPermissions(
          String(req.params.userId || '').trim(),
          req.body || {},
          { userId: req.user!.userId, fullName: req.user!.fullName, role: req.user!.role }
        );
        return res.json({ ok: true, worker });
      } catch (err: any) {
        return handleError(res, err, 'Failed to update worker permissions');
      }
    }
  );

  router.get(
    '/admin/roles',
    requireAuth,
    requireStaff,
    requireSuperAdmin,
    noCache,
    async (_req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const roles = await listRoleTemplates();
        return res.json({ ok: true, roles, tabKeys: ERP_TAB_KEYS });
      } catch (err: any) {
        return handleError(res, err, 'Failed to load roles');
      }
    }
  );

  router.post(
    '/admin/roles',
    requireAuth,
    requireStaff,
    requireSuperAdmin,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const role = await upsertCustomRoleTemplate(req.body || {}, {
          userId: req.user!.userId,
          fullName: req.user!.fullName,
          role: req.user!.role,
        });
        return res.status(201).json({ ok: true, role });
      } catch (err: any) {
        return handleError(res, err, 'Failed to create role');
      }
    }
  );

  router.put(
    '/admin/roles/:roleCode',
    requireAuth,
    requireStaff,
    requireSuperAdmin,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const role = await upsertCustomRoleTemplate(
          { ...(req.body || {}), roleCode: String(req.params.roleCode || '') },
          { userId: req.user!.userId, fullName: req.user!.fullName, role: req.user!.role }
        );
        return res.json({ ok: true, role });
      } catch (err: any) {
        return handleError(res, err, 'Failed to update role');
      }
    }
  );

  return router;
}
