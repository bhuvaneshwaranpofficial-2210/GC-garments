import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { getPrisma } from '../prisma';
import { AuthenticatedRequest, requireAuth, requireStaff } from '../middleware/auth';

export function createWalkinIntakeRouter(isDbConnected: () => boolean): Router {
  const router = Router();
  const prisma = getPrisma();

  const noCache = (_req: Request, res: Response, next: () => void) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    next();
  };

  const readJson = async <T,>(key: string, fallback: T): Promise<T> => {
    try {
      const row = await prisma.siteContent.findUnique({ where: { key } });
      if (row?.dataJson !== undefined && row?.dataJson !== null) return row.dataJson as T;
    } catch {}
    return fallback;
  };

  const writeJson = async (key: string, section: string, title: string, data: unknown, actor = 'STAFF') => {
    await prisma.siteContent.upsert({
      where: { key },
      update: { dataJson: data as any, updatedBy: actor },
      create: { key, section, title, dataJson: data as any, updatedBy: actor },
    });
  };

  const verifyIntakeTokenOrStaff = async (
    req: AuthenticatedRequest,
    sessionId: string
  ): Promise<{ ok: boolean; session?: any; isStaff?: boolean; error?: string; status?: number }> => {
    const token = String(req.header('X-Intake-Token') || '').trim();
    const session = await readJson<any | null>(`WALKIN_SESSION_${sessionId}`, null);
    if (!session) return { ok: false, status: 404, error: 'Walk-in intake session not found.' };
    if (session.expiresAt && new Date(session.expiresAt).getTime() < Date.now()) {
      return { ok: false, status: 401, error: 'Walk-in intake session expired. Please ask staff to start a new session.' };
    }
    if (req.user && req.user.role && req.user.role !== 'CUSTOMER') {
      return { ok: true, session, isStaff: true };
    }
    if (token && session.sessionToken && token === session.sessionToken) {
      return { ok: true, session, isStaff: false };
    }
    return { ok: false, status: 403, error: 'Authorized staff or valid walk-in intake session token required.' };
  };

  // 1. Unified Shared Catalogue for Walk-In Order Intake (read from DB)
  router.get('/erp/walkin-intake/catalogue', requireAuth, requireStaff, noCache, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const [garments, designs, works, customTypes] = await Promise.all([
        prisma.tailoringGarment.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
        prisma.tailoringDesign.findMany({ where: { isActive: true }, orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }] }),
        prisma.tailoringWork.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
        readJson<any[]>('CUSTOM_GARMENT_TYPES', []),
      ]);
      return res.json({
        ok: true,
        garments: garments.map((g) => ({
          id: g.garmentId,
          name: g.name,
          category: g.category,
          basePrice: Number(g.basePrice || 0),
        })),
        designs: designs.map((d) => ({
          id: d.designId,
          name: d.name,
          code: d.code,
          designCategory: d.designCategory,
          imageUrl: d.imageUrl,
          compatibleGarments: Array.isArray(d.compatibleGarmentsJson) ? d.compatibleGarmentsJson : [],
        })),
        works: works.map((w) => ({
          id: w.workId,
          name: w.name,
          pricingMethod: w.pricingMethod,
          price: Number(w.price || 0),
          compatibleGarments: Array.isArray(w.compatibleGarmentsJson) ? w.compatibleGarmentsJson : [],
        })),
        customGarmentTypes: Array.isArray(customTypes) ? customTypes : [],
      });
    } catch (e: any) {
      return res.status(500).json({ error: e.message || 'Failed to load walk-in catalogue.' });
    }
  });

  // 2. Staff Starts a Short-Lived Customer Self-Service Walk-In Intake Session
  router.post('/erp/walkin-intake/sessions', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const sessionId = `WKI-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const sessionToken = crypto.randomBytes(24).toString('hex');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString(); // 4 hours
    const actor = req.user?.fullName || req.user?.userId || 'STAFF';

    const sessionRecord = {
      sessionId,
      sessionToken,
      status: 'IN_PROGRESS',
      branchId: String(req.body?.branchId || req.user?.branchIds?.[0] || 'BR-001'),
      createdBy: actor,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      expiresAt,
      draft: req.body?.draft || {},
    };

    await writeJson(`WALKIN_SESSION_${sessionId}`, 'WALKIN_INTAKE', `Walk-in Intake ${sessionId}`, sessionRecord, actor);
    await prisma.activityLog
      .create({
        data: {
          actorId: req.user?.userId || 'SYSTEM',
          actorName: actor,
          actorRole: req.user?.role || 'STAFF',
          entityType: 'WALKIN_INTAKE',
          entityId: sessionId,
          action: 'SESSION_STARTED',
          branchId: sessionRecord.branchId,
          detailsJson: { expiresAt } as any,
        },
      })
      .catch(() => {});

    return res.status(201).json({ ok: true, session: sessionRecord });
  });

  // 3. Get / Save Draft for a Walk-In Intake Session
  router.get('/erp/walkin-intake/sessions/:sessionId', requireAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const sessionId = String(req.params.sessionId || '').trim();
    const auth = await verifyIntakeTokenOrStaff(req, sessionId);
    if (!auth.ok) return res.status(auth.status || 403).json({ error: auth.error });
    const { sessionToken: _hidden, ...safeSession } = auth.session;
    return res.json({ ok: true, session: safeSession });
  });

  router.put('/erp/walkin-intake/sessions/:sessionId', requireAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const sessionId = String(req.params.sessionId || '').trim();
    const auth = await verifyIntakeTokenOrStaff(req, sessionId);
    if (!auth.ok) return res.status(auth.status || 403).json({ error: auth.error });
    if (auth.session.status === 'CONFIRMED') {
      return res.status(409).json({ error: 'This walk-in intake session has already been confirmed into an ERP order.' });
    }
    const nextStatus = req.body?.status === 'CUSTOMER_SUBMITTED' ? 'CUSTOMER_SUBMITTED' : auth.session.status;
    const updated = {
      ...auth.session,
      status: nextStatus,
      draft: req.body?.draft !== undefined ? req.body.draft : auth.session.draft,
      updatedAt: new Date().toISOString(),
    };
    await writeJson(`WALKIN_SESSION_${sessionId}`, 'WALKIN_INTAKE', `Walk-in Intake ${sessionId}`, updated, auth.isStaff ? 'STAFF' : 'CUSTOMER_KIOSK');
    const { sessionToken: _hidden, ...safeSession } = updated;
    return res.json({ ok: true, session: safeSession });
  });

  // 4. Minimal Existing-Customer Lookup by Mobile Number (Staff-only; no full DB dump / no internal notes)
  router.post('/erp/walkin-intake/customer-lookup', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cleanPhone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
    if (cleanPhone.length < 10) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
    }

    const rawMatches = await prisma.customer.findMany({
      where: {
        isArchived: false,
        OR: [
          { primaryPhone: { endsWith: cleanPhone } },
          { secondaryPhone: { endsWith: cleanPhone } },
        ],
      },
      select: {
        customerId: true,
        customerName: true,
        primaryPhone: true,
        addresses: {
          take: 1,
          select: { areaLocation: true, city: true },
        },
      },
      take: 5,
    });

    const matches = rawMatches.map((m) => ({
      customerId: m.customerId,
      customerName: m.customerName,
      primaryPhone: m.primaryPhone,
      areaLocation: m.addresses?.[0]?.areaLocation || m.addresses?.[0]?.city || '',
    }));

    return res.json({ ok: true, matches });
  });

  // 5. Staff Review & Confirmation (Idempotent)
  router.post('/erp/walkin-intake/sessions/:sessionId/confirm', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const sessionId = String(req.params.sessionId || '').trim();
    const session = await readJson<any | null>(`WALKIN_SESSION_${sessionId}`, null);
    if (!session) return res.status(404).json({ error: 'Walk-in intake session not found.' });
    if (session.status === 'CONFIRMED') {
      return res.json({ ok: true, deduplicated: true, erpOrderId: session.erpOrderId, session });
    }
    const actor = req.user?.fullName || req.user?.userId || 'STAFF';
    const updated = {
      ...session,
      status: 'CONFIRMED',
      erpOrderId: String(req.body?.erpOrderId || ''),
      confirmedBy: actor,
      confirmedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await writeJson(`WALKIN_SESSION_${sessionId}`, 'WALKIN_INTAKE', `Walk-in Intake ${sessionId}`, updated, actor);
    await prisma.activityLog
      .create({
        data: {
          actorId: req.user?.userId || 'SYSTEM',
          actorName: actor,
          actorRole: req.user?.role || 'STAFF',
          entityType: 'WALKIN_INTAKE',
          entityId: sessionId,
          action: 'CONFIRMED_TO_ERP',
          branchId: session.branchId || 'BR-001',
          detailsJson: { erpOrderId: updated.erpOrderId } as any,
        },
      })
      .catch(() => {});

    return res.json({ ok: true, session: updated });
  });

  return router;
}
