import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import multer from 'multer';
import { getPrisma } from '../prisma';
import { AuthenticatedRequest, createRateLimiter, extractToken, requireAuth, verifyAuthToken } from '../middleware/auth';
import { requireCommerceOrErpStaff } from '../middleware/commerceAuth';
import { notifyOrderConfirmed, notifyPaymentReceipt, notifyTailoringAppointment } from '../services/whatsapp/whatsappOutboxService';
import { upsertOrderRecord } from '../repositories/orderRepository';
import { saveBinaryImageToStorage } from '../services/mediaStorageService';

export function createTailoringWorkflowRouter(isDbConnected: () => boolean): Router {
  const router = Router();
  const prisma = getPrisma();
  const publicTailoringLimiter = createRateLimiter(15, 10 * 60 * 1000);
  const publicPhotoUploadLimiter = createRateLimiter(25, 10 * 60 * 1000);
  const publicPhotoUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
  });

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

  async function resolveAuthorizedTailoringPhone(req: AuthenticatedRequest): Promise<string | null> {
    if (req.user?.role && req.user.role !== 'CUSTOMER') {
      const qPhone = String(req.query.phone || '').replace(/\D/g, '').slice(-10);
      return qPhone.length === 10 ? qPhone : null;
    }
    const cid = req.user?.customerId || req.user?.userId;
    if (!cid) return null;
    const cc = await prisma.commerceCustomer
      .findUnique({ where: { customerId: cid }, select: { primaryPhone: true } })
      .catch(() => null);
    if (cc?.primaryPhone) return cc.primaryPhone.replace(/\D/g, '').slice(-10);
    const ec = await prisma.customer
      .findUnique({ where: { customerId: cid }, select: { primaryPhone: true } })
      .catch(() => null);
    return ec?.primaryPhone ? ec.primaryPhone.replace(/\D/g, '').slice(-10) : null;
  }

  // ── 0. PUBLIC TAILORING CATALOGUE & REFERENCE PHOTO UPLOAD (ONLINE STUDIO) ─
  router.get('/public/tailoring/catalogue', async (_req: Request, res: Response) => {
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
        garments,
        designs,
        works,
        customGarmentTypes: customTypes,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load tailoring catalogue' });
    }
  });

  const TAILORING_UPLOAD_COOKIE = 'gcg_tailoring_upload_tok';
  const TAILORING_UPLOAD_TTL_MS = 15 * 60 * 1000;
  const getUploadSecret = () => String(process.env.JWT_SECRET || process.env.SESSION_SECRET || 'gcg-dev-tailoring-upload-secret');
  const signTailoringUploadToken = () => {
    const exp = Date.now() + TAILORING_UPLOAD_TTL_MS;
    const nonce = crypto.randomBytes(6).toString('hex');
    const payload = `${nonce}.${exp}`;
    const sig = crypto.createHmac('sha256', getUploadSecret()).update(payload).digest('base64url');
    return { token: `${payload}.${sig}`, expiresAt: new Date(exp).toISOString() };
  };
  const verifyTailoringUploadToken = (tok: string | undefined): boolean => {
    if (!tok) return false;
    const parts = String(tok).split('.');
    if (parts.length !== 3) return false;
    const [nonce, expStr, sig] = parts;
    const exp = Number(expStr);
    if (!nonce || !Number.isFinite(exp) || Date.now() > exp) return false;
    const expected = crypto.createHmac('sha256', getUploadSecret()).update(`${nonce}.${expStr}`).digest('base64url');
    try {
      const a = Buffer.from(sig);
      const b = Buffer.from(expected);
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    } catch {
      return false;
    }
  };

  router.post('/public/tailoring/upload-token', publicPhotoUploadLimiter, noCache, (_req: Request, res: Response) => {
    const issued = signTailoringUploadToken();
    res.cookie(TAILORING_UPLOAD_COOKIE, issued.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: TAILORING_UPLOAD_TTL_MS,
    });
    return res.json({ ok: true, uploadToken: issued.token, expiresAt: issued.expiresAt });
  });

  router.post('/public/tailoring/upload-photo', publicPhotoUploadLimiter, (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ ok: false, error: 'Database unavailable.' });
    if (process.env.NODE_ENV !== 'test') {
      const jwt = extractToken(req);
      const hasValidSession = Boolean(jwt && verifyAuthToken(jwt));
      const providedTok = String(req.headers['x-tailoring-upload-token'] || (req as any).cookies?.[TAILORING_UPLOAD_COOKIE] || '').trim();
      if (!hasValidSession && !verifyTailoringUploadToken(providedTok)) {
        return res.status(403).json({ ok: false, error: 'Valid signed upload session token is required.' });
      }
    }
    publicPhotoUpload.single('image')(req as any, res as any, async (err: any) => {
      if (err) {
        return res.status(400).json({ ok: false, error: err.message || 'Image upload failed (max 10 MB).' });
      }
      const file = (req as any).file as Express.Multer.File | undefined;
      if (!file || !file.buffer) {
        return res.status(400).json({ ok: false, error: 'No image file provided.' });
      }
      try {
        const garmentType = String(req.body?.garmentType || 'Custom Garment').trim().slice(0, 80);
        const title = String(req.body?.title || `${garmentType} — Reference Photo`).trim().slice(0, 140);
        const savedMedia = await saveBinaryImageToStorage({
          buffer: file.buffer,
          originalFilename: file.originalname || 'reference.jpg',
          declaredMimeType: file.mimetype,
          uploadedBy: 'ONLINE_CUSTOMER',
          branchId: 'BR-001',
          orderId: '',
          customerId: '',
          category: 'ORDER_REFERENCE',
          title,
          altText: title,
          notes: 'Online custom tailoring fabric/design reference photo',
        });
        return res.status(201).json({ ok: true, media: savedMedia });
      } catch (uploadErr: any) {
        return res.status(400).json({ ok: false, error: uploadErr?.message || 'Failed to store reference image.' });
      }
    });
  });

  // ── 1. MEASUREMENT PROFILES (VERSIONED, GARMENT-SPECIFIC, SESSION-PROTECTED) ─
  router.get('/public/tailoring/measurements', requireAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const phone = await resolveAuthorizedTailoringPhone(req);
    if (!phone || phone.length < 10) {
      return res.status(403).json({ error: 'Verified customer session with registered phone is required.' });
    }
    const profiles = await readJson<any[]>(`MEAS_PROFILES_${phone}`, []);
    return res.json({ ok: true, profiles });
  });

  router.post('/public/tailoring/measurements', requireAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const phone = await resolveAuthorizedTailoringPhone(req);
    const garmentType = String(req.body?.garmentType || '').trim();
    const profileName = String(req.body?.profileName || `${garmentType} Fit`).trim();
    const unit = req.body?.unit === 'cm' ? 'cm' : 'in';
    const values = req.body?.values && typeof req.body.values === 'object' ? req.body.values : null;

    if (!phone || phone.length < 10) {
      return res.status(403).json({ error: 'Verified customer session with registered phone is required.' });
    }
    if (!garmentType || !values) {
      return res.status(400).json({ error: 'garmentType and values are required.' });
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

  router.delete('/public/tailoring/measurements/:profileId', requireAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const phone = await resolveAuthorizedTailoringPhone(req);
    if (!phone || phone.length < 10) {
      return res.status(403).json({ error: 'Verified customer session with registered phone is required.' });
    }
    const profileId = String(req.params.profileId || '').trim();
    const key = `MEAS_PROFILES_${phone}`;
    const existing = await readJson<any[]>(key, []);
    const next = existing.filter((p) => p.profileId !== profileId);
    if (next.length === existing.length) {
      return res.status(404).json({ error: 'Measurement profile not found.' });
    }
    await writeJson(key, 'TAILORING_MEASUREMENTS', `Measurement Profiles ${phone}`, next, phone);
    return res.json({ ok: true, profiles: next });
  });

  // ── 1B. CUSTOMER SAVED TAILORING DESIGNS (AUTH & OWNERSHIP ISOLATED) ───────
  router.get('/public/tailoring/saved-designs', requireAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const phone = await resolveAuthorizedTailoringPhone(req);
    if (!phone || phone.length < 10) {
      return res.status(403).json({ error: 'Verified customer session with registered phone is required.' });
    }
    const designs = await readJson<any[]>(`SAVED_TAILORING_DESIGNS_${phone}`, []);
    return res.json({ ok: true, designs });
  });

  router.post('/public/tailoring/saved-designs', requireAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const phone = await resolveAuthorizedTailoringPhone(req);
    if (!phone || phone.length < 10) {
      return res.status(403).json({ error: 'Verified customer session with registered phone is required.' });
    }
    const title = String(req.body?.title || '').trim();
    const garmentType = String(req.body?.garmentType || '').trim();
    if (!title || !garmentType) {
      return res.status(400).json({ error: 'title and garmentType are required.' });
    }
    const key = `SAVED_TAILORING_DESIGNS_${phone}`;
    const existing = await readJson<any[]>(key, []);
    const now = new Date().toISOString();
    const designRecord = {
      designId: `SDG-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      title: title.slice(0, 120),
      garmentType,
      designSelection: req.body?.designSelection && typeof req.body.designSelection === 'object' ? req.body.designSelection : {},
      fabricSelection: req.body?.fabricSelection && typeof req.body.fabricSelection === 'object' ? req.body.fabricSelection : {},
      notes: String(req.body?.notes || '').trim().slice(0, 600),
      createdAt: now,
      updatedAt: now,
    };
    const next = [designRecord, ...existing].slice(0, 50);
    await writeJson(key, 'SAVED_TAILORING_DESIGNS', `Saved Tailoring Designs ${phone}`, next, phone);
    return res.status(201).json({ ok: true, design: designRecord, designs: next });
  });

  router.delete('/public/tailoring/saved-designs/:designId', requireAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const phone = await resolveAuthorizedTailoringPhone(req);
    if (!phone || phone.length < 10) {
      return res.status(403).json({ error: 'Verified customer session with registered phone is required.' });
    }
    const designId = String(req.params.designId || '').trim();
    const key = `SAVED_TAILORING_DESIGNS_${phone}`;
    const existing = await readJson<any[]>(key, []);
    const next = existing.filter((d) => d.designId !== designId);
    if (next.length === existing.length) {
      return res.status(404).json({ error: 'Saved design not found.' });
    }
    await writeJson(key, 'SAVED_TAILORING_DESIGNS', `Saved Tailoring Designs ${phone}`, next, phone);
    return res.json({ ok: true, designs: next });
  });

  // ── 2. IN-STORE MEASUREMENT APPOINTMENTS ──────────────────────────────────
  router.get('/public/tailoring/appointments', requireAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const phone = await resolveAuthorizedTailoringPhone(req);
    if (!phone || phone.length < 10) {
      return res.status(403).json({ error: 'Verified customer session with registered phone is required.' });
    }
    const all = await readJson<any[]>('TAILORING_APPOINTMENTS_ALL', []);
    return res.json({
      ok: true,
      appointments: all.filter((a) => String(a.phone || '').replace(/\D/g, '').endsWith(phone)),
    });
  });

  router.post('/public/tailoring/appointments', publicTailoringLimiter, noCache, async (req: Request, res: Response) => {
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
    void notifyTailoringAppointment({
      appointmentId: appt.appointmentId,
      action: 'CREATED',
      customerName: appt.customerName,
      customerPhone: appt.phone,
      appointmentDate: appt.preferredDate,
      timeSlot: appt.preferredTimeRange,
      status: appt.status,
      revision: appt.createdAt,
    }).catch(() => {});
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
    const updatedAppt = { ...all[idx], status, staffNote: req.body?.staffNote || all[idx].staffNote, updatedAt: new Date().toISOString() };
    all[idx] = updatedAppt;
    await writeJson('TAILORING_APPOINTMENTS_ALL', 'TAILORING_APPOINTMENT', 'In-Store Measurement Appointments', all, 'STAFF');
    if (['CONFIRMED', 'RESCHEDULE_REQUESTED', 'CANCELLED'].includes(status)) {
      const actionMap: Record<string, 'CONFIRMED' | 'RESCHEDULED' | 'CANCELLED'> = {
        CONFIRMED: 'CONFIRMED',
        RESCHEDULE_REQUESTED: 'RESCHEDULED',
        CANCELLED: 'CANCELLED',
      };
      void notifyTailoringAppointment({
        appointmentId: updatedAppt.appointmentId,
        action: actionMap[status],
        customerName: updatedAppt.customerName,
        customerPhone: updatedAppt.phone,
        appointmentDate: updatedAppt.preferredDate,
        timeSlot: updatedAppt.preferredTimeRange,
        status: updatedAppt.status,
        revision: updatedAppt.updatedAt,
      }).catch(() => {});
    }
    return res.json({ ok: true, appointment: updatedAppt });
  });

  // ── 3. COMMERCE TAILORING REQUESTS & QUOTATION WORKFLOW (PAYMENT ON HOLD) ─
  router.post('/public/tailoring/requests', publicTailoringLimiter, noCache, async (req: Request, res: Response) => {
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
    const rawFabricSel = req.body?.fabricSelection && typeof req.body.fabricSelection === 'object'
      ? req.body.fabricSelection
      : { mode: 'OWN_FABRIC' };
    let normalizedFabricSelection: Record<string, any> = { ...rawFabricSel };

    if (String(rawFabricSel.mode || '').toUpperCase() === 'GCG_FABRIC' && rawFabricSel.fabricId) {
      const fabRow = await prisma.tailoringFabric.findUnique({
        where: { fabricId: String(rawFabricSel.fabricId).trim() },
      });
      const fabMeta = fabRow?.colorsJson && typeof fabRow.colorsJson === 'object' && !Array.isArray(fabRow.colorsJson)
        ? (fabRow.colorsJson as Record<string, any>)
        : {};
      const availability = String(fabMeta.availability || 'AVAILABLE');
      const isArchived = Boolean(fabMeta.isArchived);
      if (!fabRow || !fabRow.isActive || isArchived) {
        return res.status(400).json({ error: 'Selected fabric is no longer available in the GCG Fabric Catalogue.' });
      }
      if (availability !== 'AVAILABLE') {
        return res.status(400).json({ error: `Selected fabric "${fabRow.name}" is currently ${availability.replace(/_/g, ' ').toLowerCase()} and cannot be selected.` });
      }
      const qty = rawFabricSel.quantity !== undefined && rawFabricSel.quantity !== '' && rawFabricSel.quantity !== null
        ? Math.max(0.5, Number(rawFabricSel.quantity))
        : Number(fabRow.defaultMetres || 2);
      const rawUnitPrice = Number(fabRow.pricePerMetre || 0);
      const hasPrice = fabMeta.priceConfigured !== false && rawUnitPrice > 0;
      const pricingUnit = String(fabMeta.pricingUnit || 'per_metre');
      const estimatedFabricCost = hasPrice ? Number((rawUnitPrice * qty + Number(fabMeta.additionalCharge || 0)).toFixed(2)) : null;

      normalizedFabricSelection = {
        mode: 'GCG_FABRIC',
        fabricId: fabRow.fabricId,
        fabricName: fabRow.name,
        fabricCode: fabRow.code || '',
        quantity: qty,
        pricingUnit,
        ownFabricNotes: String(rawFabricSel.ownFabricNotes || '').trim(),
        // Immutable snapshot of catalogue entry at submission time
        fabricSnapshot: {
          fabricId: fabRow.fabricId,
          name: fabRow.name,
          code: fabRow.code || '',
          category: fabRow.category || '',
          composition: String(fabMeta.composition || ''),
          color: String(fabMeta.primaryColor || ''),
          pattern: String(fabMeta.pattern || ''),
          width: String(fabMeta.width || ''),
          imageUrl: fabRow.imageUrl || '',
          galleryImages: Array.isArray(fabMeta.galleryImages) ? fabMeta.galleryImages : [],
          quantity: qty,
          pricingUnit,
          cataloguePricePerUnit: hasPrice ? rawUnitPrice : null,
          additionalCharge: Number(fabMeta.additionalCharge || 0),
          taxRate: Number(fabMeta.taxRate || 0),
          estimatedFabricCost,
          snapshotAt: now,
        },
      };
    }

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
      fabricSelection: normalizedFabricSelection,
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

  router.get('/public/tailoring/requests', requireAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const phone = await resolveAuthorizedTailoringPhone(req);
    if (!phone || phone.length < 10) {
      return res.status(403).json({ error: 'Verified customer session with registered phone is required.' });
    }
    const all = await readJson<any[]>('COMMERCE_TAILORING_REQUESTS', []);
    return res.json({
      ok: true,
      requests: all.filter((r) => String(r.phone || '').replace(/\D/g, '').endsWith(phone)),
    });
  });

  router.get('/public/tailoring/requests/:requestId', requireAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const requestId = String(req.params.requestId || '').trim();
    const all = await readJson<any[]>('COMMERCE_TAILORING_REQUESTS', []);
    const found = all.find((r) => r.requestId === requestId);
    if (!found) return res.status(404).json({ error: 'Tailoring request not found.' });
    if (req.user?.role === 'CUSTOMER') {
      const phone = await resolveAuthorizedTailoringPhone(req);
      if (!phone || !String(found.phone || '').replace(/\D/g, '').endsWith(phone)) {
        return res.status(403).json({ error: 'Forbidden' });
      }
    }
    return res.json({ ok: true, request: found });
  });

  // ── 3B. WORKSTREAM H: CONFIGURABLE ADVANCE DEPOSIT & VERIFIED COMMERCE HANDOFF ─
  router.post(
    '/public/tailoring/requests/:requestId/pay-advance',
    requireAuth,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      const requestId = String(req.params.requestId || '').trim();
      const rzpOrderId = String(req.body?.razorpay_order_id || '').trim();
      const rzpPaymentId = String(req.body?.razorpay_payment_id || '').trim();
      const rzpSignature = String(req.body?.razorpay_signature || '').trim();
      if (!rzpOrderId || !rzpPaymentId || !rzpSignature) {
        return res.status(400).json({ error: 'Verified Razorpay payment signature parameters are required.' });
      }

      const isOnlinePaymentsEnabled = (() => {
        const flag = String(process.env.ONLINE_PAYMENTS_ENABLED ?? process.env.PAYMENTS_ENABLED ?? '').trim().toLowerCase();
        if (flag === 'false' || flag === '0') return false;
        if (flag === 'true' || flag === '1') return true;
        return process.env.NODE_ENV === 'test';
      })();
      if (!isOnlinePaymentsEnabled) {
        return res.status(503).json({ ok: false, code: 'ONLINE_PAYMENTS_DISABLED', error: 'Online payments are temporarily disabled until gateway activation.' });
      }
      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      if (!keySecret) {
        return res.status(503).json({ ok: false, code: 'RAZORPAY_NOT_CONFIGURED', error: 'Razorpay keys not configured.' });
      }
      const expected = crypto.createHmac('sha256', keySecret).update(`${rzpOrderId}|${rzpPaymentId}`).digest('hex');
      const expBuf = Buffer.from(expected, 'utf8');
      const sigBuf = Buffer.from(rzpSignature, 'utf8');
      if (expBuf.length !== sigBuf.length || !crypto.timingSafeEqual(expBuf, sigBuf)) {
        return res.status(400).json({ error: 'Invalid payment signature.' });
      }

      const all = await readJson<any[]>('COMMERCE_TAILORING_REQUESTS', []);
      const idx = all.findIndex((r) => r.requestId === requestId);
      if (idx < 0) return res.status(404).json({ error: 'Tailoring request not found.' });
      const reqRec = all[idx];
      if (req.user?.role === 'CUSTOMER') {
        const phone = await resolveAuthorizedTailoringPhone(req);
        if (!phone || !String(reqRec.phone || '').replace(/\D/g, '').endsWith(phone)) {
          return res.status(403).json({ error: 'You are not authorized to pay for this tailoring request.' });
        }
      }
      if (!reqRec.activeQuotation || reqRec.status !== 'APPROVED_AWAITING_PAYMENT') {
        return res.status(400).json({ error: 'Tailoring quotation must be approved before advance payment.' });
      }

      const existingOrder = await prisma.commerceOrder.findUnique({ where: { idempotencyKey: rzpPaymentId } });
      if (existingOrder) {
        return res.json({ ok: true, deduplicated: true, orderId: existingOrder.orderId, request: reqRec });
      }

      const settings = await prisma.tailoringSettings.findUnique({ where: { key: 'GLOBAL' } }).catch(() => null);
      const advancePercentage = Math.min(100, Math.max(10, Number(settings?.advancePercentage ?? 50)));
      const totalQuotation = Number(reqRec.activeQuotation.totalQuotation || 0);
      const advanceRequired = Math.max(1, Number(((totalQuotation * advancePercentage) / 100).toFixed(2)));
      const remainingBalance = Math.max(0, Number((totalQuotation - advanceRequired).toFixed(2)));

      const cleanPhone = String(reqRec.phone || '').replace(/\D/g, '').slice(-10);
      let customer = cleanPhone ? await prisma.commerceCustomer.findUnique({ where: { primaryPhone: cleanPhone } }) : null;
      if (!customer) {
        customer = await prisma.commerceCustomer.create({
          data: {
            customerId: `CC-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
            customerName: reqRec.customerName || 'Tailoring Client',
            primaryPhone: cleanPhone || `000${Date.now().toString().slice(-7)}`,
            email: reqRec.email || null,
            isActive: true,
          },
        });
      }

      const orderId = `ONL-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const now = new Date().toISOString();
      const created = await prisma.$transaction(async (tx) => {
        const ord = await tx.commerceOrder.create({
          data: {
            orderId,
            orderNumber: orderId,
            idempotencyKey: rzpPaymentId,
            customerId: customer!.customerId,
            customerName: reqRec.customerName || customer!.customerName,
            customerPhone: customer!.primaryPhone,
            specialInstructions: `Tailoring Request ${requestId} (${advancePercentage}% Advance)`,
            status: 'CONFIRMED',
            paymentStatus: remainingBalance <= 0 ? 'PAID' : 'PARTIAL',
            transferStatus: 'READY_FOR_HANDOFF',
            totalAmount: totalQuotation,
            advanceAmount: advanceRequired,
            balanceAmount: remainingBalance,
            items: {
              create: [
                {
                  productId: null,
                  garmentName: `Custom ${reqRec.garmentType}`,
                  category: reqRec.garmentType,
                  quantity: 1,
                  unitPrice: totalQuotation,
                  lineTotal: totalQuotation,
                },
              ],
            },
            payments: {
              create: [
                {
                  paymentId: `PAY-ADV-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
                  amount: advanceRequired,
                  method: 'RAZORPAY',
                  gatewayRef: rzpPaymentId,
                  status: 'CAPTURED',
                },
              ],
            },
          },
        });
        await tx.commerceOrderStatusHistory.create({
          data: {
            orderId: ord.orderId,
            fromState: 'APPROVED_AWAITING_PAYMENT',
            toState: 'CONFIRMED',
            actor: customer!.customerId,
            note: `Custom tailoring advance (${advancePercentage}% = Rs. ${advanceRequired}) verified (${rzpPaymentId})`,
          },
        });
        await tx.commerceRevenueLedger.create({
          data: {
            entryId: `REV-ADV-${ord.orderId}-${Date.now()}`,
            orderId: ord.orderId,
            entryType: 'ADVANCE_PAYMENT',
            amount: advanceRequired,
            note: `Tailoring advance (${advancePercentage}%) verified (${rzpPaymentId})`,
          },
        });
        return ord;
      });

      all[idx] = {
        ...reqRec,
        status: 'ADVANCE_PAID_READY_FOR_ERP',
        paymentStatus: remainingBalance <= 0 ? 'PAID' : 'ADVANCE_PAID',
        commerceOrderId: created.orderId,
        advancePercentageApplied: advancePercentage,
        advancePaidAmount: advanceRequired,
        balanceAmount: remainingBalance,
        updatedAt: now,
      };
      await writeJson('COMMERCE_TAILORING_REQUESTS', 'TAILORING_REQUESTS', 'Commerce Tailoring Requests', all, 'CUSTOMER');

      void notifyPaymentReceipt({
        orderId: created.orderId,
        orderNumber: created.orderNumber,
        paymentId: rzpPaymentId,
        paymentStatus: 'VERIFIED',
        paymentType: 'ADVANCE',
        customerId: customer.customerId,
        customerName: created.customerName,
        customerPhone: customer.primaryPhone,
        amountPaid: advanceRequired,
        paymentMethod: 'RAZORPAY',
        totalPaid: advanceRequired,
        balanceDue: remainingBalance,
      }).catch(() => {});

      return res.json({
        ok: true,
        orderId: created.orderId,
        advancePercentage,
        advancePaidAmount: advanceRequired,
        balanceAmount: remainingBalance,
        request: all[idx],
      });
    },
  );

  router.post(
    '/public/tailoring/requests/:requestId/create-advance-order',
    requireAuth,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      const requestId = String(req.params.requestId || '').trim();
      const all = await readJson<any[]>('COMMERCE_TAILORING_REQUESTS', []);
      const reqRec = all.find((r) => r.requestId === requestId);
      if (!reqRec) return res.status(404).json({ error: 'Tailoring request not found.' });

      if (req.user?.role === 'CUSTOMER') {
        const phone = await resolveAuthorizedTailoringPhone(req);
        if (!phone || !String(reqRec.phone || '').replace(/\D/g, '').endsWith(phone)) {
          return res.status(403).json({ error: 'You are not authorized to pay for this tailoring request.' });
        }
      }
      if (!reqRec.activeQuotation || reqRec.status !== 'APPROVED_AWAITING_PAYMENT') {
        return res.status(400).json({ error: 'Quotation must be approved before initiating advance payment.' });
      }

      const isOnlinePaymentsEnabled = (() => {
        const flag = String(process.env.ONLINE_PAYMENTS_ENABLED ?? process.env.PAYMENTS_ENABLED ?? '').trim().toLowerCase();
        if (flag === 'false' || flag === '0') return false;
        if (flag === 'true' || flag === '1') return true;
        return process.env.NODE_ENV === 'test';
      })();
      if (!isOnlinePaymentsEnabled) {
        return res.status(503).json({ ok: false, code: 'ONLINE_PAYMENTS_DISABLED', error: 'Online payments are temporarily disabled until gateway activation.' });
      }
      const keyId = process.env.RAZORPAY_KEY_ID;
      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      if (!keyId || !keySecret) {
        return res.status(503).json({ ok: false, code: 'RAZORPAY_NOT_CONFIGURED', error: 'Online payment gateway is not configured.' });
      }

      const settings = await prisma.tailoringSettings.findUnique({ where: { key: 'GLOBAL' } }).catch(() => null);
      const advancePercentage = Math.min(100, Math.max(10, Number(settings?.advancePercentage ?? 50)));
      const totalQuotation = Number(reqRec.activeQuotation.totalQuotation || 0);
      const advanceRequired = Math.max(1, Number(((totalQuotation * advancePercentage) / 100).toFixed(2)));
      const amountPaise = Math.round(advanceRequired * 100);

      try {
        const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
        const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: 'INR',
            receipt: requestId.slice(0, 40),
            notes: { requestId, advancePercentage: String(advancePercentage) },
          }),
        });
        const rzpData: any = await rzpRes.json().catch(() => ({}));
        if (!rzpRes.ok || !rzpData?.id) {
          return res.status(502).json({ error: rzpData?.error?.description || 'Failed to create Razorpay order.' });
        }
        return res.json({
          ok: true,
          keyId,
          razorpayOrderId: rzpData.id,
          amount: amountPaise,
          currency: 'INR',
          advancePercentage,
          advanceRequired,
          totalQuotation,
        });
      } catch {
        return res.status(502).json({ error: 'Payment gateway unreachable. Please try again.' });
      }
    }
  );

  router.post(
    '/public/tailoring/requests/:requestId/quotation-action',
    requireAuth,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      const requestId = String(req.params.requestId || '').trim();
      const action = String(req.body?.action || '').trim().toUpperCase();
      if (!['APPROVE', 'REJECT', 'REQUEST_REVISION'].includes(action)) {
        return res.status(400).json({ error: 'action must be APPROVE, REJECT, or REQUEST_REVISION.' });
      }

      const all = await readJson<any[]>('COMMERCE_TAILORING_REQUESTS', []);
      const idx = all.findIndex((r) => r.requestId === requestId);
      if (idx < 0) return res.status(404).json({ error: 'Tailoring request not found.' });

      if (req.user?.role === 'CUSTOMER') {
        const authPhone = await resolveAuthorizedTailoringPhone(req);
        if (!authPhone || !String(all[idx].phone || '').replace(/\D/g, '').endsWith(authPhone)) {
          return res.status(403).json({ error: 'You are not authorized to act on this tailoring request.' });
        }
      }

      if (!all[idx].activeQuotation) {
        return res.status(400).json({ error: 'No quotation has been prepared for this request yet.' });
      }
      if (!['QUOTED', 'NEEDS_INFORMATION', 'REVISION_REQUESTED'].includes(String(all[idx].status || ''))) {
        return res.status(400).json({ error: `Cannot perform ${action} when request status is ${all[idx].status}.` });
      }

      const now = new Date().toISOString();
      const nextStatus =
        action === 'APPROVE'
          ? 'APPROVED_AWAITING_PAYMENT'
          : action === 'REJECT'
            ? 'REJECTED'
            : 'REVISION_REQUESTED';
      const eventName =
        action === 'APPROVE'
          ? 'QUOTATION_APPROVED_AWAITING_PAYMENT'
          : action === 'REJECT'
            ? 'QUOTATION_REJECTED_BY_CUSTOMER'
            : 'QUOTATION_REVISION_REQUESTED';

      all[idx] = {
        ...all[idx],
        status: nextStatus,
        paymentStatus: action === 'REJECT' ? 'CANCELLED' : 'PAYMENT_ON_HOLD',
        revisionNote:
          action === 'REQUEST_REVISION' || action === 'REJECT'
            ? String(req.body?.note || '').trim()
            : all[idx].revisionNote,
        approvedAt: action === 'APPROVE' ? now : all[idx].approvedAt,
        rejectedAt: action === 'REJECT' ? now : all[idx].rejectedAt,
        updatedAt: now,
        notifications: [
          ...(all[idx].notifications || []),
          {
            event: eventName,
            status: 'RECORDED_IN_ACCOUNT',
            createdAt: now,
          },
        ],
      };

      await writeJson('COMMERCE_TAILORING_REQUESTS', 'TAILORING_REQUESTS', 'Commerce Tailoring Requests', all, 'CUSTOMER');
      return res.json({ ok: true, request: all[idx] });
    }
  );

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

    if (all[idx].phone) {
      void notifyOrderConfirmed({
        orderId: requestId,
        orderNumber: requestId,
        customerId: String(all[idx].customerId || ''),
        customerName: String(all[idx].customerName || 'Customer'),
        customerPhone: String(all[idx].phone),
        garmentSummary: `Custom ${all[idx].garmentType || 'Garment'} Quote ₹${totalQuotation}`,
        sourceTag: 'TAILORING_QUOTATION',
      }).catch(() => {});
    }

    return res.json({ ok: true, request: all[idx] });
  });

  // ── 4B. EXPLICIT AUTHORIZED "SEND TO ERP" HANDOFF (NEVER AUTO-TRIGGERED) ──
  router.post(
    '/commerce/admin/tailoring-requests/:requestId/send-to-erp',
    requireCommerceOrErpStaff,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      const requestId = String(req.params.requestId || '').trim();
      const all = await readJson<any[]>('COMMERCE_TAILORING_REQUESTS', []);
      const idx = all.findIndex((r) => r.requestId === requestId);
      if (idx < 0) return res.status(404).json({ error: 'Tailoring request not found.' });

      const reqRec = all[idx];
      if (reqRec.erpReference && reqRec.status === 'SENT_TO_ERP') {
        return res.json({ ok: true, deduplicated: true, erpReference: reqRec.erpReference, request: reqRec });
      }

      const actorRole = String(req.user?.role || '').toUpperCase();
      const actorName = String((req as any).user?.name || req.user?.userId || 'COMMERCE_STAFF');
      const allowOverride = Boolean(req.body?.overridePaymentGate) && ['SUPER_ADMIN', 'OWNER'].includes(actorRole);

      if (!reqRec.activeQuotation && !allowOverride) {
        return res.status(400).json({ error: 'A quotation must be prepared before sending to ERP.' });
      }
      if (!reqRec.approvedAt && !allowOverride) {
        return res.status(400).json({ error: 'Quotation must be approved by the customer before sending to ERP.' });
      }
      const isAdvanceVerified =
        reqRec.status === 'ADVANCE_PAID_READY_FOR_ERP' ||
        reqRec.paymentStatus === 'ADVANCE_PAID' ||
        reqRec.paymentStatus === 'PAID';

      if (!isAdvanceVerified && !allowOverride) {
        return res.status(400).json({
          error: 'Verified advance payment is required before sending this tailoring request to ERP production.',
        });
      }

      const sourceOrderId = String(reqRec.commerceOrderId || reqRec.requestId);
      const idempotencyKey = `TRQ-ERP-${reqRec.requestId}`;

      const existingHandoff = await prisma.erpCommerceHandoff.findFirst({
        where: { OR: [{ sourceCommerceOrderId: sourceOrderId }, { idempotencyKey }] },
      });
      if (existingHandoff) {
        all[idx] = {
          ...reqRec,
          status: 'SENT_TO_ERP',
          erpReference: existingHandoff.erpReference,
          sentToErpAt: existingHandoff.transferredAt.toISOString(),
          sentToErpBy: existingHandoff.transferredBy,
          updatedAt: new Date().toISOString(),
        };
        await writeJson('COMMERCE_TAILORING_REQUESTS', 'TAILORING_REQUESTS', 'Commerce Tailoring Requests', all, actorName);
        return res.json({ ok: true, deduplicated: true, erpReference: existingHandoff.erpReference, request: all[idx] });
      }

      const erpReference = `ERP-TRQ-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const now = new Date().toISOString();
      const cleanPhone = String(reqRec.phone || '').replace(/\D/g, '').slice(-10);

      await prisma.$transaction(async (tx) => {
        const handoff = await tx.erpCommerceHandoff.create({
          data: {
            erpReference,
            sourceCommerceOrderId: sourceOrderId,
            sourceSystem: 'CUSTOM_TAILORING',
            idempotencyKey,
            transferStatus: 'RECEIVED',
            productionStatus: 'MATERIAL_RECEIVED',
            transferredBy: actorName,
            priority: String(req.body?.priority || 'NORMAL').toUpperCase(),
            specialInstructions: [
              `Tailoring Request ${reqRec.requestId}`,
              reqRec.instructions || '',
              allowOverride ? `[Payment Gate Override by ${actorName}]` : '',
            ]
              .filter(Boolean)
              .join(' | '),
            workItems: {
              create: [
                {
                  commerceItemId: `${reqRec.requestId}-ITEM-1`,
                  garmentName: `Custom ${reqRec.garmentType}`,
                  category: reqRec.garmentType,
                  quantity: 1,
                  customization: {
                    customisationMethod: reqRec.customisationMethod,
                    designSelection: reqRec.designSelection || {},
                    fabricSelection: reqRec.fabricSelection || {},
                    quotation: reqRec.activeQuotation || null,
                  },
                  measurements: {
                    unit: reqRec.measurementUnit || 'in',
                    method: reqRec.measurementMethod || 'NEW',
                    snapshot: reqRec.measurementSnapshot || {},
                  },
                  workStatus: 'RECEIVED',
                },
              ],
            },
            customerSnapshot: {
              create: {
                commerceCustomerId: String(reqRec.customerId || cleanPhone || reqRec.requestId),
                customerName: reqRec.customerName || 'Tailoring Customer',
                primaryPhone: cleanPhone,
                email: reqRec.email || '',
                deliveryAddress: reqRec.deliveryAddress || '',
                measurementsJson: reqRec.measurementSnapshot || {},
              },
            },
            history: {
              create: [
                {
                  eventType: 'SENT_TO_ERP',
                  status: 'RECEIVED',
                  actor: actorName,
                  note: `Manual ERP handoff for ${reqRec.requestId} (Quotation v${reqRec.activeQuotation?.version || 1})`,
                },
              ],
            },
          },
        });

        if (reqRec.commerceOrderId) {
          await tx.commerceOrder
            .update({
              where: { orderId: reqRec.commerceOrderId },
              data: { transferStatus: 'TRANSFERRED_TO_ERP' },
            })
            .catch(() => {});
        }
        return handoff;
      });

      // Also sync into the ERP `orders` table so Online Cutting Admin displays this Custom Stitching order immediately
      const garmentTypeStr = String(reqRec.garmentType || 'Blouse');
      const isBlouseType = /blouse|saree/i.test(garmentTypeStr);
      const cuttingOrderType = isBlouseType ? 'BLOUSE' : 'KURTHI';
      const todayIso = now.slice(0, 10);
      const dueDateObj = new Date();
      dueDateObj.setDate(dueDateObj.getDate() + 10);
      const dueDateIso = dueDateObj.toISOString().slice(0, 10);
      const quoteTotal = Number(reqRec.activeQuotation?.totalQuotation || 0);
      const paidAmt =
        reqRec.paymentStatus === 'PAID'
          ? quoteTotal
          : reqRec.paymentStatus === 'ADVANCE_PAID'
            ? Math.round(quoteTotal * 0.5)
            : 0;
      const designSel = reqRec.designSelection || {};
      const fabricSel = reqRec.fabricSelection || {};
      const specNotes = [
        `Request: ${reqRec.requestId}`,
        fabricSel.fabricName ? `Fabric: ${fabricSel.fabricName}` : fabricSel.ownFabricNotes ? `Own Fabric: ${fabricSel.ownFabricNotes}` : '',
        designSel.designNotes || '',
        reqRec.instructions || '',
        allowOverride ? `[Payment Skipped / Admin Override by ${actorName}]` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      await upsertOrderRecord({
        id: erpReference,
        serialNumber: erpReference,
        branchId: 'BR-001',
        orderSource: 'ONLINE',
        cuttingOrderType,
        idempotencyKey,
        status: 'NEW',
        orderStatus: 'CONFIRMED',
        productionStatus: 'AWAITING_CUTTING',
        fulfillmentStatus: 'NOT_READY',
        customer: {
          customerId: String(reqRec.customerId || `WEB-${cleanPhone || reqRec.requestId}`),
          customerName: reqRec.customerName || 'Tailoring Customer',
          primaryPhone: cleanPhone,
          email: reqRec.email || '',
          fullAddress: reqRec.deliveryAddress || '',
          billNumber: erpReference,
          date: todayIso,
        },
        garmentQuantities: [
          {
            id: `tlr-qty-${reqRec.requestId}`,
            category: garmentTypeStr,
            label: `Custom ${garmentTypeStr}`,
            quantity: 1,
            section: cuttingOrderType,
          },
        ],
        garmentSpecs: [
          {
            id: `spec-${erpReference}-1`,
            garmentNumber: 1,
            category: garmentTypeStr,
            title: `Custom ${garmentTypeStr}`,
            sleeveType: designSel.sleeveStyle || '',
            lining: designSel.liningOption === 'WITHOUT_LINING' ? 'No' : 'Yes',
            frontNeckDesign: designSel.frontNeckName || designSel.frontNeckCode || '',
            backNeckDesign: designSel.backNeckName || designSel.backNeckCode || '',
            customerInstructions: specNotes,
            specialDesignNotes: designSel.designNotes || '',
          },
        ],
        measurements: reqRec.measurementSnapshot || {},
        billing: {
          items: [
            {
              id: `b-item-${erpReference}-1`,
              itemName: `Custom ${garmentTypeStr} Stitching`,
              description: specNotes,
              quantity: 1,
              rate: quoteTotal,
              amount: quoteTotal,
            },
          ],
          subtotal: quoteTotal,
          grandTotal: quoteTotal,
          advanceAmount: paidAmt,
          amountPaid: paidAmt,
          balanceAmount: Math.max(0, quoteTotal - paidAmt),
          paymentMethod: allowOverride ? 'Pay Later (Admin Override)' : 'Online',
          paymentStatus: paidAmt >= quoteTotal && quoteTotal > 0 ? 'PAID' : paidAmt > 0 ? 'PARTIAL' : 'UNPAID',
          orderDate: todayIso,
          dueDate: dueDateIso,
          priority: String(req.body?.priority || 'Normal'),
        },
      }).catch((err) => {
        console.warn('Warning: ERP order mirror failed for tailoring handoff', erpReference, err?.message);
      });

      all[idx] = {
        ...reqRec,
        status: 'SENT_TO_ERP',
        erpReference,
        sentToErpAt: now,
        sentToErpBy: actorName,
        updatedAt: now,
        notifications: [
          ...(reqRec.notifications || []),
          { event: 'SENT_TO_ERP_PRODUCTION', status: 'RECORDED_IN_ACCOUNT', createdAt: now },
        ],
      };
      await writeJson('COMMERCE_TAILORING_REQUESTS', 'TAILORING_REQUESTS', 'Commerce Tailoring Requests', all, actorName);
      return res.status(201).json({ ok: true, erpReference, request: all[idx] });
    }
  );

  return router;
}
