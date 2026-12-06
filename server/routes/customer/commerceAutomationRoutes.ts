import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { getPrisma } from '../../prisma';
import { createRateLimiter } from '../../middleware/auth';
import { requireCommerceOrErpStaff } from '../../middleware/commerceAuth';
import {
  runAbandonedCartRecoverySweep,
  runPostDeliveryReviewInviteSweep,
} from '../../services/abandonedCartService';

export function createCommerceAutomationRouter(isDbConnected: () => boolean): Router {
  const router = Router();
  const prisma = getPrisma();
  const subscribeLimiter = createRateLimiter(15, 15 * 60 * 1000);

  const noCache = (_req: Request, res: Response, next: () => void) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  };

  // POST /api/public/newsletter/subscribe
  router.post('/public/newsletter/subscribe', noCache, subscribeLimiter, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      const source = String(req.body?.source || 'FOOTER').slice(0, 60);
      const existing = await prisma.newsletterSubscriber.findUnique({ where: { email } });
      if (existing) {
        const updated = await prisma.newsletterSubscriber.update({
          where: { email },
          data: {
            status: 'SUBSCRIBED',
            source,
            unsubscribedAt: null,
            consentTimestamp: new Date(),
          },
        });
        return res.status(200).json({
          ok: true,
          alreadySubscribed: existing.status === 'SUBSCRIBED',
          subscriberId: updated.subscriberId,
          status: updated.status,
          message: 'Thank you for subscribing to Giriraj City Garments updates.',
        });
      }

      const created = await prisma.newsletterSubscriber.create({
        data: {
          subscriberId: `NS-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
          email,
          status: 'SUBSCRIBED',
          source,
          unsubscribeToken: crypto.randomBytes(24).toString('hex'),
        },
      });
      return res.status(201).json({
        ok: true,
        alreadySubscribed: false,
        subscriberId: created.subscriberId,
        status: created.status,
        message: 'Thank you for subscribing to Giriraj City Garments updates.',
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Unable to subscribe' });
    }
  });

  // GET /api/public/newsletter/unsubscribe/:token
  router.get('/public/newsletter/unsubscribe/:token', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const token = String(req.params.token || '').trim();
    if (!token) return res.status(400).json({ error: 'Unsubscribe token required' });
    const row = await prisma.newsletterSubscriber.findUnique({ where: { unsubscribeToken: token } });
    if (!row) return res.status(404).json({ error: 'Subscription record not found' });
    await prisma.newsletterSubscriber.update({
      where: { unsubscribeToken: token },
      data: { status: 'UNSUBSCRIBED', unsubscribedAt: new Date() },
    });
    return res.json({ ok: true, status: 'UNSUBSCRIBED', message: 'You have been unsubscribed from Giriraj newsletters.' });
  });

  // GET /api/commerce/admin/newsletter/subscribers
  router.get('/commerce/admin/newsletter/subscribers', noCache, requireCommerceOrErpStaff, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const subscribers = await prisma.newsletterSubscriber.findMany({
      orderBy: { createdAt: 'desc' },
      take: 250,
    });
    return res.json({ ok: true, subscribers });
  });

  // POST /api/commerce/admin/automation/abandoned-carts/run
  router.post('/commerce/admin/automation/abandoned-carts/run', noCache, requireCommerceOrErpStaff, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const olderThanHours = Number(req.body?.olderThanHours || 24);
    const result = await runAbandonedCartRecoverySweep({ source: 'API', olderThanHours });
    return res.json(result);
  });

  // POST /api/commerce/admin/automation/review-invites/run
  router.post('/commerce/admin/automation/review-invites/run', noCache, requireCommerceOrErpStaff, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const delayHours = Number(req.body?.delayHours || 48);
    const result = await runPostDeliveryReviewInviteSweep({ source: 'API', delayHours });
    return res.json(result);
  });

  return router;
}
