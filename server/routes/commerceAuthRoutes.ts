import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { getPrisma } from '../prisma';
import { createRateLimiter, hashPassword, verifyPassword } from '../middleware/auth';
import {
  CommerceAdminRole,
  CommerceAuthenticatedRequest,
  requireCommerceAuth,
  signCommerceAuthToken,
} from '../middleware/commerceAuth';
import {
  renderBrandedEmailHtml,
  sendSmtpMail,
  validateStrongPassword,
} from '../services/emailOtpService';
import { BOOTSTRAP_SUPER_ADMIN_EMAILS } from '../services/workerAuthService';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_SECTION = 'COMMERCE_RESET';

function getResetKey(adminId: string): string {
  return `COMMERCE_RESET_${adminId}`;
}

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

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

  const commerceLoginRateLimit = createRateLimiter(12, 15 * 60 * 1000);
  const commerceAuthWriteRateLimit = createRateLimiter(10, 15 * 60 * 1000);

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

  // ── E-COMMERCE ADMIN SIGN UP (RESTRICTED: Bootstrap only or Authenticated Super Admin) ──
  router.post('/commerce/auth/register', noCache, commerceAuthWriteRateLimit, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const existingCount = await prisma.commerceAdminUser.count();
      if (existingCount > 0) {
        // Require authenticated COMMERCE_SUPER_ADMIN or ERP SUPER_ADMIN / OWNER to provision additional admins
        const { extractCommerceToken, verifyCommerceAuthToken } = await import('../middleware/commerceAuth');
        const { extractToken, verifyAuthToken } = await import('../middleware/auth');
        const commPayload = verifyCommerceAuthToken(extractCommerceToken(req) || '');
        const erpPayload = verifyAuthToken(extractToken(req) || '');
        const isAuthorizedProvisioner =
          commPayload?.role === 'COMMERCE_SUPER_ADMIN' ||
          erpPayload?.role === 'SUPER_ADMIN' ||
          erpPayload?.role === 'OWNER';
        if (!isAuthorizedProvisioner) {
          return res.status(403).json({
            error: 'Self-registration is disabled. Only an authenticated Super Admin can create E-Commerce Admin accounts.',
          });
        }
      }

      const fullName = String(req.body?.fullName || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const rawUsername = String(req.body?.username || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      if (fullName.length < 2) {
        return res.status(400).json({ error: 'Full name is required (at least 2 characters).' });
      }
      if (!EMAIL_RE.test(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }

      const username = rawUsername
        ? rawUsername.replace(/[^a-z0-9._@-]/g, '')
        : email;
      if (username.length < 3) {
        return res.status(400).json({ error: 'Username must be at least 3 characters.' });
      }

      const pwCheck = validateStrongPassword(password);
      if (!pwCheck.valid) {
        return res.status(400).json({ error: `Password policy failed: ${pwCheck.errors.join(' ')}` });
      }

      const existing = await prisma.commerceAdminUser.findFirst({
        where: { OR: [{ email }, { username }] },
      });
      if (existing) {
        return res.status(409).json({
          error: existing.email === email
            ? 'An E-Commerce account with this email already exists. Please sign in or reset your password.'
            : 'This username is already taken. Please choose another username.',
        });
      }

      const isBootstrap = (BOOTSTRAP_SUPER_ADMIN_EMAILS as readonly string[]).includes(email);
      const roleCode: CommerceAdminRole = existingCount === 0 || isBootstrap
        ? 'COMMERCE_SUPER_ADMIN'
        : 'COMMERCE_MANAGER';

      const adminId = `CMA-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
      const passwordHash = await hashPassword(password);

      const created = await prisma.commerceAdminUser.create({
        data: {
          adminId,
          username,
          email,
          fullName,
          passwordHash,
          roleCode,
          isActive: true,
          tokenVersion: 0,
          lastLoginAt: new Date(),
        },
      });

      const userPayload = {
        adminId: created.adminId,
        username: created.username,
        email: created.email,
        fullName: created.fullName,
        role: created.roleCode as CommerceAdminRole,
        tokenVersion: created.tokenVersion,
      };
      const token = signCommerceAuthToken(userPayload);
      const { issuePersistentSession } = await import('../services/authSessionService');
      const sessionMeta = await issuePersistentSession({
        req,
        res,
        domain: 'COMMERCE_ADMIN',
        actorId: created.adminId,
        actorName: created.fullName,
        actorRole: created.roleCode,
        accessToken: token,
        rememberMe: true,
      });

      return res.status(201).json({
        ok: true,
        user: { ...userPayload, scope: 'COMMERCE_ADMIN' },
        token,
        session: sessionMeta,
      });
    } catch (err: any) {
      const traceId = (req as any).traceId || 'COMM-REG';
      console.error(`[${traceId}] Commerce register error:`, err?.message || err);
      return res.status(500).json({ error: 'Unable to create E-Commerce account right now. Please try again.', traceId });
    }
  });

  // ── E-COMMERCE FORGOT PASSWORD (SEND 6-DIGIT RESET CODE) ───────────────────
  router.post('/commerce/auth/forgot-password', noCache, commerceAuthWriteRateLimit, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const identifier = String(req.body?.email || req.body?.username || '').trim().toLowerCase();
      if (!identifier) {
        return res.status(400).json({ error: 'Please enter your E-Commerce email or username.' });
      }

      const genericMsg = 'If an E-Commerce account exists for this email, a 6-digit password reset code has been sent.';
      const admin = await prisma.commerceAdminUser.findFirst({
        where: {
          isActive: true,
          OR: [{ email: identifier }, { username: identifier }],
        },
      });
      if (!admin) {
        return res.json({ ok: true, message: genericMsg });
      }

      const resetCode = String(crypto.randomInt(100000, 999999));
      const codeHash = sha256(resetCode);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      const resetKey = getResetKey(admin.adminId);

      await prisma.siteContent.upsert({
        where: { key: resetKey },
        create: {
          key: resetKey,
          section: RESET_SECTION,
          title: `Commerce Password Reset (${admin.email})`,
          dataJson: {
            adminId: admin.adminId,
            email: admin.email,
            codeHash,
            expiresAt,
            createdAt: new Date().toISOString(),
          },
          isPublished: false,
          updatedBy: admin.email,
        },
        update: {
          dataJson: {
            adminId: admin.adminId,
            email: admin.email,
            codeHash,
            expiresAt,
            createdAt: new Date().toISOString(),
          },
          updatedBy: admin.email,
        },
      });

      const base = process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`;
      const resetLink = `${base}/commerce/login?action=reset&email=${encodeURIComponent(admin.email)}&code=${encodeURIComponent(resetCode)}`;

      await sendSmtpMail({
        to: admin.email,
        subject: 'Giriraj City Garments — E-Commerce Password Reset Code',
        html: renderBrandedEmailHtml({
          title: 'Reset Your E-Commerce Password',
          greeting: `Hello ${admin.fullName},`,
          bodyHtml: `<p>A password reset was requested for your E-Commerce Management account. Enter this 6-digit code within 30 minutes:</p>
            <p style="font-size:24px;font-weight:800;letter-spacing:0.2em;color:#080808;background:#F5EBD0;border:1px solid #D6B66B;display:inline-block;padding:10px 18px;border-radius:8px;">${resetCode}</p>
            <p style="margin-top:14px;"><a href="${resetLink}" style="display:inline-block;padding:10px 18px;background:#D6B66B;color:#080808;text-decoration:none;border-radius:7px;font-weight:700;">Reset Password</a></p>`,
        }),
        eventType: 'COMMERCE_PASSWORD_RESET_REQUEST',
      });

      if (process.env.NODE_ENV !== 'production') {
        console.log(`[COMMERCE_RESET] Reset code for ${admin.email}: ${resetCode}`);
      }

      return res.json({
        ok: true,
        message: genericMsg,
        ...(process.env.NODE_ENV === 'test' ? { resetCodeForTestOnly: resetCode } : {}),
      });
    } catch (err: any) {
      const traceId = (req as any).traceId || 'COMM-FORGOT';
      console.error(`[${traceId}] Commerce forgot-password error:`, err?.message || err);
      return res.status(500).json({ error: 'Unable to send password reset code right now. Please try again.', traceId });
    }
  });

  // ── E-COMMERCE RESET PASSWORD (VERIFY 6-DIGIT CODE & UPDATE PASSWORD) ──────
  router.post('/commerce/auth/reset-password', noCache, commerceAuthWriteRateLimit, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const identifier = String(req.body?.email || req.body?.username || '').trim().toLowerCase();
      const code = String(req.body?.code || req.body?.token || '').trim();
      const newPassword = String(req.body?.newPassword || '');

      if (!identifier || !code) {
        return res.status(400).json({ error: 'Email and 6-digit reset code are required.' });
      }

      const pwCheck = validateStrongPassword(newPassword);
      if (!pwCheck.valid) {
        return res.status(400).json({ error: `Password policy failed: ${pwCheck.errors.join(' ')}` });
      }

      const admin = await prisma.commerceAdminUser.findFirst({
        where: {
          isActive: true,
          OR: [{ email: identifier }, { username: identifier }],
        },
      });
      if (!admin) {
        return res.status(400).json({ error: 'Invalid or expired reset code.' });
      }

      const resetKey = getResetKey(admin.adminId);
      const record = await prisma.siteContent.findUnique({
        where: { key: resetKey },
      });
      const payload = (record?.dataJson || {}) as { codeHash?: string; expiresAt?: string };
      if (!record || !payload.codeHash || payload.codeHash !== sha256(code)) {
        return res.status(400).json({ error: 'Invalid or already used reset code.' });
      }
      if (payload.expiresAt && Date.now() > Date.parse(payload.expiresAt)) {
        return res.status(400).json({ error: 'Reset code has expired. Please request a new code.' });
      }

      const newHash = await hashPassword(newPassword);
      await prisma.commerceAdminUser.update({
        where: { adminId: admin.adminId },
        data: {
          passwordHash: newHash,
          tokenVersion: { increment: 1 },
        },
      });

      await prisma.siteContent.delete({
        where: { key: resetKey },
      }).catch(() => {});

      const { revokeAllActorSessions } = await import('../services/authSessionService');
      await revokeAllActorSessions('COMMERCE_ADMIN', admin.adminId, 'PASSWORD_RESET').catch(() => {});

      return res.json({
        ok: true,
        message: 'Password updated successfully. Please sign in with your new password.',
      });
    } catch (err: any) {
      const traceId = (req as any).traceId || 'COMM-RESET';
      console.error(`[${traceId}] Commerce reset-password error:`, err?.message || err);
      return res.status(500).json({ error: 'Unable to reset password right now. Please try again.', traceId });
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
