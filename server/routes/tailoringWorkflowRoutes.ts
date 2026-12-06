import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { getPrisma } from '../prisma';
import { requireCommerceOrErpStaff } from '../middleware/commerceAuth';

export function createTailoringWorkflowRouter(isDbConnected: () => boolean): Router {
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

  const writeJson = async (key: string, section: string, title: string, data: unknown, actor = 'PUBLIC') => {
    try {
      await prisma.siteContent.upsert({
        where: { key },
        update: { dataJson: data as any, updatedBy: actor },
        create: { key, section, title, dataJson: data as any, updatedBy: actor },
      });
    } catch {
      await prisma.siteContent
        .update({ where: { key }, data: { dataJson: data as any, updatedBy: actor } })
        .catch(() => {});
    }
  };

  // ── 1. MEASUREMENT PROFILES (VERSIONED, GARMENT-SPECIFIC) ─────────────────
  router.get('/public/tailoring/measurements', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const phone = String(req.query.phone || '').replace(/\D/g, '').slice(-10);
    if (!phone || phone.length < 10) return res.status(400).json({ error: 'Valid 10-digit phone is required.' });
    const profiles = await readJson<any[]>(`MEAS_PROFILES_${phone}`, []);
    return res.json({ ok: true, profiles });
  });

  router.post('/public/tailoring/measurements', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const phone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
    const garmentType = String(req.body?.garmentType || '').trim();
    const profileName = String(req.body?.profileName || `${garmentType} Fit`).trim();
    const unit = req.body?.unit === 'cm' ? 'cm' : 'in';
    const values = req.body?.values && typeof req.body.values === 'object' ? req.body.values : null;

    if (!phone || phone.length < 10 || !garmentType || !values) {
      return res.status(400).json({ error: 'phone, garmentType, and values are required.' });
    }

    for (const [k, v] of Object.entries(values)) {
      if (v !== '' && v !== null && v !== undefined) {
        const num = Number(v);
        if (!Number.isFinite(num) || num < 0) {
          return res.status(400).json({ error: `Invalid measurement value for ${k}. Negative or non-numeric values are rejected.` });
        }
      }
    }

    const key = `MEAS_PROFILES_${phone}`;
    const existing = await readJson<any[]>(key, []);
    const profileId = String(req.body?.profileId || '').trim();
    const now = new Date().toISOString();

    let savedProfile: any;
    const idx = profileId ? existing.findIndex((p) => p.profileId === profileId) : -1;
    if (idx >= 0) {
      const prev = existing[idx];
      const nextVersion = Number(prev.version || 1) + 1;
      const priorVersions = Array.isArray(prev.versions) ? prev.versions : [];
      priorVersions.unshift({
        version: prev.version || 1,
        unit: prev.unit,
        values: prev.values,
        updatedAt: prev.updatedAt,
      });
      savedProfile = {
        ...prev,
        profileName,
        garmentType,
        unit,
        values,
        version: nextVersion,
        updatedAt: now,
        versions: priorVersions.slice(0, 20),
      };
      existing[idx] = savedProfile;
    } else {
      savedProfile = {
        profileId: `PROF-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        profileName,
        garmentType,
        unit,
        values,
        version: 1,
        createdAt: now,
        updatedAt: now,
        versions: [],
      };
      existing.unshift(savedProfile);
    }

    await writeJson(key, 'TAILORING_MEASUREMENTS', `Measurement Profiles ${phone}`, existing, phone);
    return res.status(idx >= 0 ? 200 : 201).json({ ok: true, profile: savedProfile, profiles: existing });
  });

  // ── 2. IN-STORE MEASUREMENT APPOINTMENTS ──────────────────────────────────
  router.get('/public/tailoring/appointments', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const phone = String(req.query.phone || '').replace(/\D/g, '').slice(-10);
    if (!phone || phone.length < 10) return res.status(400).json({ error: 'Valid 10-digit phone is required.' });
    const all = await readJson<any[]>('TAILORING_APPOINTMENTS_ALL', []);
    return res.json({
      ok: true,
      appointments: all.filter((a) => String(a.phone || '').replace(/\D/g, '').endsWith(phone)),
    });
  });

  router.post('/public/tailoring/appointments', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const customerName = String(req.body?.customerName || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const garmentType = String(req.body?.garmentType || '').trim();
    const preferredDate = String(req.body?.preferredDate || '').trim();
    const preferredTimeRange = String(req.body?.preferredTimeRange || '').trim();
    const notes = String(req.body?.notes || '').trim();

    if (!customerName || phone.replace(/\D/g, '').length < 10 || !garmentType || !preferredDate) {
      return res.status(400).json({ error: 'customerName, 10-digit phone, garmentType, and preferredDate are required.' });
    }

    const all = await readJson<any[]>('TAILORING_APPOINTMENTS_ALL', []);
    const appt = {
      appointmentId: `APPT-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      customerName,
      phone,
      garmentType,
      preferredDate,
      preferredTimeRange: preferredTimeRange || 'Morning (10 AM - 1 PM)',
      notes,
      status: 'REQUESTED',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    all.unshift(appt);
    await writeJson('TAILORING_APPOINTMENTS_ALL', 'TAILORING_APPOINTMENT', 'In-Store Measurement Appointments', all);
    return res.status(201).json({ ok: true, appointment: appt });
  });

  router.patch('/commerce/admin/appointments/:id', requireCommerceOrErpStaff, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const id = String(req.params.id || '').trim();
    const status = String(req.body?.status || '').trim();
    const allowed = ['REQUESTED', 'UNDER_REVIEW', 'CONFIRMED', 'RESCHEDULE_REQUESTED', 'COMPLETED', 'CANCELLED'];
    if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid appointment status.' });

    const all = await readJson<any[]>('TAILORING_APPOINTMENTS_ALL', []);
    const idx = all.findIndex((a) => a.appointmentId === id);
    if (idx < 0) return res.status(404).json({ error: 'Appointment not found.' });
    all[idx] = { ...all[idx], status, staffNote: req.body?.staffNote || all[idx].staffNote, updatedAt: new Date().toISOString() };
    await writeJson('TAILORING_APPOINTMENTS_ALL', 'TAILORING_APPOINTMENT', 'In-Store Measurement Appointments', all, 'STAFF');
    return res.json({ ok: true, appointment: all[idx] });
  });

  // ── 3. COMMERCE TAILORING REQUESTS & QUOTATION WORKFLOW (PAYMENT ON HOLD) ─
  router.post('/public/tailoring/requests', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const idemKey = String(req.header('Idempotency-Key') || req.body?.idempotencyKey || '').trim();
    const all = await readJson<any[]>('COMMERCE_TAILORING_REQUESTS', []);

    if (idemKey) {
      const existing = all.find((r) => r.idempotencyKey === idemKey);
      if (existing) return res.status(200).json({ ok: true, request: existing, deduplicated: true });
    }

    const customerName = String(req.body?.customerName || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const garmentType = String(req.body?.garmentType || '').trim();
    if (!customerName || phone.replace(/\D/g, '').length < 10 || !garmentType) {
      return res.status(400).json({ error: 'customerName, 10-digit phone, and garmentType are required.' });
    }

    const now = new Date().toISOString();
    const requestRecord = {
      requestId: `TRQ-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      idempotencyKey: idemKey || undefined,
      customerName,
      phone,
      email: String(req.body?.email || '').trim(),
      deliveryAddress: String(req.body?.deliveryAddress || '').trim(),
      garmentType,
      customisationMethod: String(req.body?.customisationMethod || 'EXISTING_DESIGN'),
      designSelection: req.body?.designSelection || {},
      fabricSelection: req.body?.fabricSelection || { mode: 'ASSISTANCE' },
      measurementMethod: String(req.body?.measurementMethod || 'NEW'),
      measurementUnit: req.body?.measurementUnit === 'cm' ? 'cm' : 'in',
      // Immutable snapshot copied at submission
      measurementSnapshot: req.body?.measurementSnapshot ? JSON.parse(JSON.stringify(req.body.measurementSnapshot)) : {},
      instructions: String(req.body?.instructions || '').trim(),
      status: 'SUBMITTED',
      paymentStatus: 'PAYMENT_ON_HOLD',
      quotationVersions: [],
      activeQuotation: null,
      notifications: [
        { event: 'REQUEST_SUBMITTED', status: 'RECORDED_IN_ACCOUNT', createdAt: now },
      ],
      createdAt: now,
      updatedAt: now,
    };

    all.unshift(requestRecord);
    await writeJson('COMMERCE_TAILORING_REQUESTS', 'TAILORING_REQUESTS', 'Commerce Tailoring Requests', all, phone);
    return res.status(201).json({ ok: true, request: requestRecord });
  });

  router.get('/public/tailoring/requests', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const phone = String(req.query.phone || '').replace(/\D/g, '').slice(-10);
    if (!phone || phone.length < 10) return res.status(400).json({ error: 'Valid 10-digit phone is required.' });
    const all = await readJson<any[]>('COMMERCE_TAILORING_REQUESTS', []);
    return res.json({
      ok: true,
      requests: all.filter((r) => String(r.phone || '').replace(/\D/g, '').endsWith(phone)),
    });
  });

  router.get('/public/tailoring/requests/:requestId', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const requestId = String(req.params.requestId || '').trim();
    const all = await readJson<any[]>('COMMERCE_TAILORING_REQUESTS', []);
    const found = all.find((r) => r.requestId === requestId);
    if (!found) return res.status(404).json({ error: 'Tailoring request not found.' });
    return res.json({ ok: true, request: found });
  });

  router.post('/public/tailoring/requests/:requestId/quotation-action', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const requestId = String(req.params.requestId || '').trim();
    const action = String(req.body?.action || '').trim().toUpperCase();
    const phone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
    if (!['APPROVE', 'REQUEST_REVISION'].includes(action)) {
      return res.status(400).json({ error: 'action must be APPROVE or REQUEST_REVISION.' });
    }

    const all = await readJson<any[]>('COMMERCE_TAILORING_REQUESTS', []);
    const idx = all.findIndex((r) => r.requestId === requestId);
    if (idx < 0) return res.status(404).json({ error: 'Tailoring request not found.' });
    if (phone && !String(all[idx].phone || '').replace(/\D/g, '').endsWith(phone)) {
      return res.status(403).json({ error: 'You are not authorized to act on this tailoring request.' });
    }
    if (!all[idx].activeQuotation) {
      return res.status(400).json({ error: 'No quotation has been prepared for this request yet.' });
    }

    const now = new Date().toISOString();
    const nextStatus = action === 'APPROVE' ? 'APPROVED_AWAITING_PAYMENT' : 'REVISION_REQUESTED';
    all[idx] = {
      ...all[idx],
      status: nextStatus,
      paymentStatus: 'PAYMENT_ON_HOLD',
      revisionNote: action === 'REQUEST_REVISION' ? String(req.body?.note || '').trim() : all[idx].revisionNote,
      approvedAt: action === 'APPROVE' ? now : all[idx].approvedAt,
      updatedAt: now,
      notifications: [
        ...(all[idx].notifications || []),
        {
          event: action === 'APPROVE' ? 'QUOTATION_APPROVED_AWAITING_PAYMENT' : 'QUOTATION_REVISION_REQUESTED',
          status: 'RECORDED_IN_ACCOUNT',
          createdAt: now,
        },
      ],
    };

    await writeJson('COMMERCE_TAILORING_REQUESTS', 'TAILORING_REQUESTS', 'Commerce Tailoring Requests', all, 'CUSTOMER');
    return res.json({ ok: true, request: all[idx] });
  });

  // ── 4. STAFF QUOTATION MANAGEMENT (COMMERCE WORKSPACE) ────────────────────
  router.get('/commerce/admin/tailoring-requests', requireCommerceOrErpStaff, noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const all = await readJson<any[]>('COMMERCE_TAILORING_REQUESTS', []);
    return res.json({ ok: true, requests: all });
  });

  router.patch('/commerce/admin/tailoring-requests/:requestId/quotation', requireCommerceOrErpStaff, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const requestId = String(req.params.requestId || '').trim();
    const all = await readJson<any[]>('COMMERCE_TAILORING_REQUESTS', []);
    const idx = all.findIndex((r) => r.requestId === requestId);
    if (idx < 0) return res.status(404).json({ error: 'Tailoring request not found.' });

    const garmentCharge = Number(req.body?.garmentCharge || 0);
    const stitchingCharge = Number(req.body?.stitchingCharge || 0);
    const fabricCharge = Number(req.body?.fabricCharge || 0);
    const customisationCharge = Number(req.body?.customisationCharge || 0);
    const otherCharge = Number(req.body?.otherCharge || 0);
    const taxAmount = Number(req.body?.taxAmount || 0);
    const subtotal = garmentCharge + stitchingCharge + fabricCharge + customisationCharge + otherCharge;
    const totalQuotation = subtotal + taxAmount;
    const now = new Date().toISOString();

    const prevVersions = Array.isArray(all[idx].quotationVersions) ? all[idx].quotationVersions : [];
    const nextVersionNumber = prevVersions.length + 1;
    const quotation = {
      version: nextVersionNumber,
      garmentCharge,
      stitchingCharge,
      fabricCharge,
      customisationCharge,
      otherCharge,
      subtotal,
      taxAmount,
      totalQuotation,
      validityDate: String(req.body?.validityDate || ''),
      conditions: String(req.body?.conditions || ''),
      createdBy: (req as any).user?.name || 'COMMERCE_STAFF',
      createdAt: now,
    };

    all[idx] = {
      ...all[idx],
      status: req.body?.needsInformation ? 'NEEDS_INFORMATION' : 'QUOTED',
      activeQuotation: quotation,
      quotationVersions: [quotation, ...prevVersions],
      updatedAt: now,
      notifications: [
        ...(all[idx].notifications || []),
        { event: nextVersionNumber > 1 ? 'QUOTATION_REVISED' : 'QUOTATION_PREPARED', status: 'RECORDED_IN_ACCOUNT', createdAt: now },
      ],
    };

    await writeJson('COMMERCE_TAILORING_REQUESTS', 'TAILORING_REQUESTS', 'Commerce Tailoring Requests', all, 'COMMERCE_STAFF');
    return res.json({ ok: true, request: all[idx] });
  });

  return router;
}
