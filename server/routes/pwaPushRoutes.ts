import { Router, Response } from 'express';
import { prisma } from '../prisma';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';

export interface StoredPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  createdAt: string;
  updatedAt: string;
}

function subKey(customerId: string): string {
  return `PWA_PUSH_SUB_${customerId}`;
}

export function createPwaPushRouter(isDbConnected: () => boolean): Router {
  const router = Router();

  // Public VAPID key endpoint (safe — never exposes private key)
  router.get('/pwa/push/public-key', (_req, res: Response) => {
    const publicKey = String(process.env.VAPID_PUBLIC_KEY || '').trim();
    const configured = Boolean(publicKey && String(process.env.VAPID_PRIVATE_KEY || '').trim());
    res.json({
      ok: true,
      configured,
      publicKey: configured ? publicKey : null,
    });
  });

  // Register or renew a Web Push subscription for the authenticated customer
  router.post('/pwa/push/subscribe', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const customerId = req.user?.customerId || req.user?.userId;
    if (!customerId) return res.status(401).json({ error: 'Authenticated account required' });

    const sub = req.body?.subscription;
    const endpoint = String(sub?.endpoint || '').trim();
    const p256dh = String(sub?.keys?.p256dh || '').trim();
    const auth = String(sub?.keys?.auth || '').trim();

    if (!endpoint.startsWith('https://') || !p256dh || !auth) {
      return res.status(400).json({ error: 'Valid HTTPS push subscription with p256dh and auth keys is required.' });
    }

    try {
      const key = subKey(customerId);
      const existingRow = await prisma.siteContent.findUnique({ where: { key } });
      const currentList: StoredPushSubscription[] = Array.isArray((existingRow?.dataJson as any)?.subscriptions)
        ? [...((existingRow?.dataJson as any).subscriptions as StoredPushSubscription[])]
        : [];

      const nowIso = new Date().toISOString();
      const idx = currentList.findIndex((s) => s.endpoint === endpoint);
      const entry: StoredPushSubscription = {
        endpoint,
        keys: { p256dh, auth },
        userAgent: String(req.headers['user-agent'] || '').slice(0, 200),
        createdAt: idx >= 0 ? currentList[idx].createdAt : nowIso,
        updatedAt: nowIso,
      };
      if (idx >= 0) currentList[idx] = entry;
      else currentList.push(entry);

      // Keep at most 10 active devices per customer
      const trimmed = currentList.slice(-10);

      await prisma.siteContent.upsert({
        where: { key },
        update: { dataJson: { customerId, subscriptions: trimmed } as any, updatedBy: customerId },
        create: { key, dataJson: { customerId, subscriptions: trimmed } as any, updatedBy: customerId },
      });

      res.status(201).json({ ok: true, subscribed: true, deviceCount: trimmed.length });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to save push subscription' });
    }
  });

  // Remove a Web Push subscription on opt-out or logout
  router.post('/pwa/push/unsubscribe', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const customerId = req.user?.customerId || req.user?.userId;
    if (!customerId) return res.status(401).json({ error: 'Authenticated account required' });

    const endpoint = String(req.body?.endpoint || '').trim();
    try {
      const key = subKey(customerId);
      const existingRow = await prisma.siteContent.findUnique({ where: { key } });
      const currentList: StoredPushSubscription[] = Array.isArray((existingRow?.dataJson as any)?.subscriptions)
        ? ((existingRow?.dataJson as any).subscriptions as StoredPushSubscription[])
        : [];

      const nextList = endpoint ? currentList.filter((s) => s.endpoint !== endpoint) : [];
      await prisma.siteContent.upsert({
        where: { key },
        update: { dataJson: { customerId, subscriptions: nextList } as any, updatedBy: customerId },
        create: { key, dataJson: { customerId, subscriptions: nextList } as any, updatedBy: customerId },
      });

      res.json({ ok: true, subscribed: nextList.length > 0, deviceCount: nextList.length });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to remove push subscription' });
    }
  });

  return router;
}
