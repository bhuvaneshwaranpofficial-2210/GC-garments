import { Router, Request, Response } from 'express';
import { getPrisma } from '../prisma';
import { createRateLimiter, verifyPassword } from '../middleware/auth';
import {
  COMMERCE_SESSION_COOKIE_NAME,
  CommerceAdminRole,
  CommerceAuthenticatedRequest,
  requireCommerceAuth,
  signCommerceAuthToken,
} from '../middleware/commerceAuth';

export function createCommerceAuthRouter(isDbConnected: () => boolean): Router {
  const router = Router();
  const prisma = new Proxy({} as ReturnType<typeof getPrisma>, {
    get(_target, prop) {
      const client = getPrisma() as any;
      const val = client[prop];
      return typeof val === 'function' ? val.bind(client) : val;
    },
  });

  const noCache = (_req: Request, res: Response, next: () => void) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  };

  const isProd = process.env.NODE_ENV === 'production';
  const cookieOptions = {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax' as const,
    maxAge: 12 * 60 * 60 * 1000,
    path: '/',
  };

  const commerceLoginRateLimit = createRateLimiter(12, 15 * 60 * 1000);

  router.post('/commerce/auth/login', noCache, commerceLoginRateLimit, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const identifier = String(req.body?.username || req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      if (!identifier || !password) {
        return res.status(400).json({ error: 'Username or email and password are required' });
      }
      const admin = await prisma.commerceAdminUser.findFirst({
        where: {
          isActive: true,
          OR: [{ username: identifier }, { email: identifier }],
        },
      });
      if (!admin) {
        return res.status(401).json({ error: 'Invalid E-commerce credentials' });
      }
      const valid = await verifyPassword(password, admin.passwordHash);
      if (!valid) {
        return res.status(401).json({ error: 'Invalid E-commerce credentials' });
      }
      await prisma.commerceAdminUser.update({
        where: { adminId: admin.adminId },
        data: { lastLoginAt: new Date() },
      });

      const userPayload = {
        adminId: admin.adminId,
        username: admin.username,
        email: admin.email,
        fullName: admin.fullName,
        role: admin.roleCode as CommerceAdminRole,
        tokenVersion: admin.tokenVersion,
      };
      const token = signCommerceAuthToken(userPayload);
      const { issuePersistentSession } = await import('../services/authSessionService');
      const sessionMeta = await issuePersistentSession({
        req,
        res,
        domain: 'COMMERCE_ADMIN',
        actorId: admin.adminId,
        actorName: admin.fullName,
        actorRole: admin.roleCode,
        accessToken: token,
        rememberMe: req.body?.rememberMe !== false,
      });
      return res.json({ user: { ...userPayload, scope: 'COMMERCE_ADMIN' }, token, session: sessionMeta });
    } catch (err: any) {
      const traceId = (req as any).traceId || 'COMM-AUTH';
      console.error(`[${traceId}] Commerce login error:`, err?.message || err);
      return res.status(500).json({ error: 'Unable to complete E-commerce sign-in right now. Please try again.', traceId });
    }
  });

  router.get('/commerce/auth/me', noCache, requireCommerceAuth, (req: CommerceAuthenticatedRequest, res: Response) => {
    return res.json({ user: req.commerceUser });
  });

  router.post('/commerce/auth/logout', noCache, async (req: Request, res: Response) => {
    // Only clears gcg_commerce_session & commerce refresh — never terminates ERP giriraj_session.
    const { revokeCurrentCookieSession } = await import('../services/authSessionService');
    await revokeCurrentCookieSession(req, res, 'COMMERCE_ADMIN', 'COMMERCE_LOGOUT');
    return res.json({ ok: true });
  });

  return router;
}
