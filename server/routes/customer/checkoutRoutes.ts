import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { prisma } from '../../prisma';
import { createRateLimiter } from '../../middleware/auth';
import { requireCommerceOrErpStaff } from '../../middleware/commerceAuth';
import { notifyOrderConfirmed } from '../../services/whatsapp/whatsappOutboxService';
import {
  applyOrderInventoryAndLedgerTx,
  noCache,
  readJson,
  writeJson,
  verifyCartAndPin,
  DEFAULT_PINCODES,
  DEFAULT_COD_CONFIG,
} from './shared';
import { validateAndCalculateCoupon, recordCouponRedemption } from './couponRoutes';

export function registerCheckoutRoutes(router: Router, isDbConnected: () => boolean): void {
  const checkoutLimiter = createRateLimiter(20, 5 * 60 * 1000);
  const isOnlinePaymentsEnabled = (): boolean => {
    const flag = String(process.env.ONLINE_PAYMENTS_ENABLED ?? process.env.PAYMENTS_ENABLED ?? '').trim().toLowerCase();
    if (flag === 'false' || flag === '0') return false;
    if (flag === 'true' || flag === '1') return true;
    return process.env.NODE_ENV === 'test';
  };

  router.get('/checkout/config', noCache, async (_req: Request, res: Response) => {
    const codConfig = await readJson('COMMERCE_COD_CONFIG', DEFAULT_COD_CONFIG);
    const razorpayKeysPresent = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
    const razorpayConfigured = isOnlinePaymentsEnabled() && razorpayKeysPresent;
    return res.json({
      ok: true,
      razorpayConfigured,
      onlinePaymentsEnabled: isOnlinePaymentsEnabled(),
      codEnabled: Boolean(codConfig.enabled),
      minCodOrderValue: Number(codConfig.minOrderValue || 0),
      maxCodOrderValue: Number(codConfig.maxOrderValue || 999999),
      paymentOnHold: !razorpayConfigured,
    });
  });

  router.post('/serviceability/check', noCache, async (req: Request, res: Response) => {
    const pinCode = String(req.body?.pinCode || '').trim();
    if (!/^\d{6}$/.test(pinCode)) {
      return res.status(400).json({ ok: false, serviceable: false, message: 'Please enter a valid 6-digit PIN code.' });
    }
    const [list, codConfig] = await Promise.all([
      readJson<any[]>('COMMERCE_SERVICEABLE_PINCODES', DEFAULT_PINCODES),
      readJson('COMMERCE_COD_CONFIG', DEFAULT_COD_CONFIG),
    ]);
    const match = list.find((p) => String(p.pinCode) === pinCode && p.active !== false);
    if (!match) {
      return res.json({
        ok: true,
        serviceable: false,
        codAvailable: false,
        pinCode,
        message: 'Sorry! We currently do not deliver to this PIN code.',
      });
    }
    return res.json({
      ok: true,
      serviceable: true,
      codAvailable: Boolean(codConfig.enabled),
      estimatedDays: '5–7 business days',
      madeToOrderDays: '7–10 business days',
      pinCode,
      area: match.area,
      city: match.city,
      district: match.district,
      state: match.state,
      message: 'Great! Delivery is available in your area.',
    });
  });

  router.get('/commerce/admin/serviceable-pincodes', requireCommerceOrErpStaff, noCache, async (_req, res) => {
    const pincodes = await readJson<any[]>('COMMERCE_SERVICEABLE_PINCODES', DEFAULT_PINCODES);
    return res.json({ ok: true, pincodes });
  });

  router.post('/commerce/admin/serviceable-pincodes', requireCommerceOrErpStaff, noCache, async (req, res) => {
    const pinCode = String(req.body?.pinCode || '').trim();
    if (!/^\d{6}$/.test(pinCode)) return res.status(400).json({ error: '6-digit pinCode is required.' });
    const list = await readJson<any[]>('COMMERCE_SERVICEABLE_PINCODES', DEFAULT_PINCODES);
    const entry = {
      pinCode,
      area: String(req.body?.area || '').trim(),
      city: String(req.body?.city || '').trim(),
      district: String(req.body?.district || '').trim(),
      state: String(req.body?.state || '').trim(),
      active: req.body?.active !== false,
    };
    const next = [entry, ...list.filter((p) => String(p.pinCode) !== pinCode)];
    await writeJson('COMMERCE_SERVICEABLE_PINCODES', 'SERVICEABILITY', 'Serviceable PIN Codes', next, 'COMMERCE_ADMIN');
    return res.status(201).json({ ok: true, pincodes: next });
  });

  router.put('/commerce/admin/serviceable-pincodes/:pinCode', requireCommerceOrErpStaff, noCache, async (req, res) => {
    const pinCode = String(req.params.pinCode || '').trim();
    const list = await readJson<any[]>('COMMERCE_SERVICEABLE_PINCODES', DEFAULT_PINCODES);
    const idx = list.findIndex((p) => String(p.pinCode) === pinCode);
    if (idx < 0) return res.status(404).json({ error: 'PIN code not found.' });
    const { area, city, district, state, active } = req.body || {};
    list[idx] = {
      ...list[idx],
      ...(area !== undefined ? { area: String(area).trim() } : {}),
      ...(city !== undefined ? { city: String(city).trim() } : {}),
      ...(district !== undefined ? { district: String(district).trim() } : {}),
      ...(state !== undefined ? { state: String(state).trim() } : {}),
      ...(active !== undefined ? { active: active !== false } : {}),
      pinCode,
    };
    await writeJson('COMMERCE_SERVICEABLE_PINCODES', 'SERVICEABILITY', 'Serviceable PIN Codes', list, 'COMMERCE_ADMIN');
    return res.json({ ok: true, pincode: list[idx] });
  });

  router.delete('/commerce/admin/serviceable-pincodes/:pinCode', requireCommerceOrErpStaff, noCache, async (req, res) => {
    const pinCode = String(req.params.pinCode || '').trim();
    const list = await readJson<any[]>('COMMERCE_SERVICEABLE_PINCODES', DEFAULT_PINCODES);
    const next = list.filter((p) => String(p.pinCode) !== pinCode);
    await writeJson('COMMERCE_SERVICEABLE_PINCODES', 'SERVICEABILITY', 'Serviceable PIN Codes', next, 'COMMERCE_ADMIN');
    return res.json({ ok: true, pincodes: next });
  });

  router.get('/commerce/admin/cod-config', requireCommerceOrErpStaff, noCache, async (_req, res) => {
    const config = await readJson('COMMERCE_COD_CONFIG', DEFAULT_COD_CONFIG);
    return res.json({ ok: true, config });
  });

  router.put('/commerce/admin/cod-config', requireCommerceOrErpStaff, noCache, async (req, res) => {
    const current = await readJson('COMMERCE_COD_CONFIG', DEFAULT_COD_CONFIG);
    const body = req.body || {};
    const rawMin = body.minOrderValue !== undefined ? Number(body.minOrderValue) : Number(body.minOrderAmount);
    const rawMax = body.maxOrderValue !== undefined ? Number(body.maxOrderValue) : Number(body.maxOrderAmount);
    const next = {
      ...current,
      ...(typeof body.enabled === 'boolean' ? { enabled: body.enabled } : {}),
      ...(Number.isFinite(rawMin) && rawMin >= 0 ? { minOrderValue: rawMin, minOrderAmount: rawMin } : {}),
      ...(Number.isFinite(rawMax) && rawMax >= 0 ? { maxOrderValue: rawMax, maxOrderAmount: rawMax } : {}),
      ...(typeof body.codFee === 'number' && Number.isFinite(body.codFee) ? { codFee: body.codFee } : {}),
      ...(typeof body.note === 'string' ? { note: body.note.trim() } : {}),
    };
    await writeJson('COMMERCE_COD_CONFIG', 'SERVICEABILITY', 'COD Configuration', next, 'COMMERCE_ADMIN');
    return res.json({ ok: true, config: next });
  });

  router.post('/checkout/validate', checkoutLimiter, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const pinCode = String(req.body?.pinCode || '').trim();
    const check = await verifyCartAndPin(req.body?.items || [], pinCode);
    if (!check.ok) return res.status(check.status || 400).json(check);
    const subtotal = Number(check.totalAmount || 0);
    let discountAmount = 0;
    let appliedCouponCode: string | null = null;
    let couponError: string | null = null;
    const rawCoupon = String(req.body?.couponCode || '').trim();
    if (rawCoupon) {
      const couponRes = await validateAndCalculateCoupon(rawCoupon, subtotal, req.body?.primaryPhone);
      if (couponRes.valid) {
        discountAmount = couponRes.discountAmount;
        appliedCouponCode = couponRes.code;
      } else {
        couponError = couponRes.error || 'Invalid coupon code.';
      }
    }
    const finalTotal = Math.max(0, subtotal - discountAmount);
    const codConfig = await readJson('COMMERCE_COD_CONFIG', DEFAULT_COD_CONFIG);
    const codAvailable =
      Boolean(codConfig.enabled) &&
      finalTotal >= Number(codConfig.minOrderValue || 0) &&
      finalTotal <= Number(codConfig.maxOrderValue || 999999);
    return res.json({
      ok: true,
      ...check,
      subtotal,
      discountAmount,
      couponCode: appliedCouponCode,
      couponError,
      totalAmount: finalTotal,
      codAvailable,
    });
  });

  router.post('/checkout/create-order', checkoutLimiter, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const paymentMethod = String(req.body?.paymentMethod || 'COD').toUpperCase();
    if (paymentMethod !== 'COD') {
      return res.status(400).json({ error: 'Online payments must use /api/payment/create and /api/payment/verify.' });
    }
    const codConfig = await readJson('COMMERCE_COD_CONFIG', DEFAULT_COD_CONFIG);
    if (!codConfig.enabled) {
      return res.status(403).json({ error: 'Cash on Delivery (COD) is currently disabled by store administration.' });
    }
    const check = await verifyCartAndPin(req.body?.items || [], String(req.body?.pinCode || ''));
    if (!check.ok) return res.status(check.status || 400).json(check);

    const customerPhone = String(req.body?.primaryPhone || '').replace(/\D/g, '').slice(-10);
    const customerName = String(req.body?.customerName || '').trim();
    if (!customerName || customerPhone.length < 10) {
      return res.status(400).json({ error: 'Customer name and 10-digit mobile number are required.' });
    }

    const subtotal = Number(check.totalAmount || 0);
    let discountAmount = 0;
    let appliedCouponCode = '';
    const rawCoupon = String(req.body?.couponCode || '').trim();
    if (rawCoupon) {
      const couponRes = await validateAndCalculateCoupon(rawCoupon, subtotal, customerPhone);
      if (!couponRes.valid) {
        return res.status(400).json({ error: couponRes.error || 'Invalid coupon code.' });
      }
      discountAmount = couponRes.discountAmount;
      appliedCouponCode = couponRes.code;
    }

    const total = Math.max(0, subtotal - discountAmount);
    if (total < Number(codConfig.minOrderValue || 0) || total > Number(codConfig.maxOrderValue || 999999)) {
      return res.status(400).json({
        error: `COD is available only for orders between ₹${codConfig.minOrderValue} and ₹${codConfig.maxOrderValue}.`,
      });
    }

    const idemKey = String(req.header('Idempotency-Key') || req.body?.idempotencyKey || '').trim();
    if (idemKey) {
      const existing = await prisma.commerceOrder.findUnique({ where: { idempotencyKey: idemKey } });
      if (existing) return res.json({ ok: true, orderId: existing.orderId, deduplicated: true });
    }

    // 60-second rapid-duplicate COD order guard (protects against refresh/double-click even without Idempotency-Key)
    const recentDup = await prisma.commerceOrder.findFirst({
      where: {
        customerPhone,
        totalAmount: total,
        createdAt: { gte: new Date(Date.now() - 60_000) },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (recentDup) {
      return res.status(200).json({ ok: true, orderId: recentDup.orderId, deduplicated: true });
    }
    let customer = await prisma.commerceCustomer.findUnique({ where: { primaryPhone: customerPhone } });
    if (!customer) {
      customer = await prisma.commerceCustomer.create({
        data: {
          customerId: `CC-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          customerName,
          primaryPhone: customerPhone,
          email: req.body?.email ? String(req.body.email).trim().toLowerCase() : null,
          isActive: true,
        },
      });
    }

    const orderId = `ONL-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    let created: any;
    try {
      created = await prisma.$transaction(async (tx) => {
        const ord = await tx.commerceOrder.create({
          data: {
            orderId,
            orderNumber: orderId,
            idempotencyKey: idemKey || undefined,
            customerId: customer!.customerId,
            customerName,
            customerPhone: customer!.primaryPhone,
            specialInstructions: String(req.body?.deliveryAddress || ''),
            attributionSource: req.body?.attribution?.source ? String(req.body.attribution.source).slice(0, 64) : null,
            attributionMedium: req.body?.attribution?.medium ? String(req.body.attribution.medium).slice(0, 64) : null,
            attributionCampaign: req.body?.attribution?.campaign
              ? String(req.body.attribution.campaign).slice(0, 120)
              : null,
            landingPage: req.body?.attribution?.landingPage ? String(req.body.attribution.landingPage).slice(0, 255) : null,
            status: 'NEW',
            paymentStatus: 'PENDING',
            totalAmount: total,
            discountAmount,
            advanceAmount: 0,
            balanceAmount: total,
            items: {
              create: (check.verifiedItems || []).map((it: any) => ({
                productId: it.productId,
                garmentName: `${it.name} (${it.size}${it.color ? ` / ${it.color}` : ''})`,
                category: it.category,
                quantity: it.quantity,
                unitPrice: it.unitPrice,
                lineTotal: it.lineTotal,
              })),
            },
          },
        });
        await applyOrderInventoryAndLedgerTx(tx, {
          orderId: ord.orderId,
          orderStatus: 'NEW',
          paymentStatus: 'PENDING',
          total,
          customerName,
          customerPhone: customer!.primaryPhone,
          deliveryAddress: String(req.body?.deliveryAddress || ''),
          pinCode: String(req.body?.pinCode || ''),
          pinMatch: check.pinMatch,
          verifiedItems: check.verifiedItems || [],
          actor: customer!.customerId,
          statusNote: 'COD order placed',
        });
        return ord;
      });
    } catch (err: any) {
      if (String(err?.message || '').startsWith('CONCURRENT_OUT_OF_STOCK:')) {
        return res.status(409).json({
          ok: false,
          code: 'INSUFFICIENT_STOCK',
          error: `Insufficient stock for ${String(err.message).split(':')[1] || 'selected item'}.`,
        });
      }
      throw err;
    }
    if (appliedCouponCode) {
      await recordCouponRedemption(appliedCouponCode, created.orderId, customer.primaryPhone, discountAmount).catch(() => {});
    }
    void notifyOrderConfirmed({
      orderId: created.orderId,
      orderNumber: created.orderNumber,
      customerId: customer.customerId,
      customerName,
      customerPhone: customer.primaryPhone,
      garmentSummary: (check.verifiedItems || []).map((it: any) => `${it.name} x${it.quantity}`).join(', '),
      sourceTag: 'COMMERCE_COD',
    }).catch(() => {});

    return res.status(201).json({
      ok: true,
      orderId: created.orderId,
      paymentStatus: 'PENDING',
      subtotal,
      discountAmount,
      couponCode: appliedCouponCode || null,
      totalAmount: total,
    });
  });
}
