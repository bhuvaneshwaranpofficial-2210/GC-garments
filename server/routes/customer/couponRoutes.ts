import { Router, Request, Response } from 'express';
import { prisma } from '../../prisma';
import { createRateLimiter } from '../../middleware/auth';
import { requireCommerceOrErpStaff } from '../../middleware/commerceAuth';
import { noCache, readJson, writeJson } from './shared';

export interface CouponRedemptionRecord {
  orderId: string;
  customerPhone: string;
  discountAmount: number;
  usedAt: string;
}

export interface CouponMetaRecord {
  discountType: 'PERCENT' | 'FLAT';
  discountValue: number;
  minOrderValue: number;
  maxDiscount: number;
  usageLimit: number | null;
  perCustomerLimit: number;
  description: string;
  showOnOffers: boolean;
  usedCount: number;
  redemptions: CouponRedemptionRecord[];
}

type CouponMetaMap = Record<string, CouponMetaRecord>;

const COUPON_META_KEY = 'COMMERCE_COUPON_META';

export function normalizeCouponCode(raw: unknown): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
}

async function readCouponMetaMap(): Promise<CouponMetaMap> {
  return readJson<CouponMetaMap>(COUPON_META_KEY, {});
}

async function writeCouponMetaMap(map: CouponMetaMap, actor = 'COMMERCE_ADMIN'): Promise<void> {
  await writeJson(COUPON_META_KEY, 'COUPONS', 'Commerce Coupon Metadata', map, actor);
}

function buildDefaultMeta(row: { discountPct: number; maxAmount: any }): CouponMetaRecord {
  return {
    discountType: 'PERCENT',
    discountValue: Number(row.discountPct || 0),
    minOrderValue: 0,
    maxDiscount: Number(row.maxAmount || 0),
    usageLimit: null,
    perCustomerLimit: 1,
    description: '',
    showOnOffers: true,
    usedCount: 0,
    redemptions: [],
  };
}

export interface CouponValidationResult {
  valid: boolean;
  code: string;
  discountAmount: number;
  finalAmount: number;
  discountType?: 'PERCENT' | 'FLAT';
  discountValue?: number;
  description?: string;
  error?: string;
}

export async function validateAndCalculateCoupon(
  rawCode: unknown,
  subtotal: number,
  customerPhone?: string
): Promise<CouponValidationResult> {
  const code = normalizeCouponCode(rawCode);
  const safeSubtotal = Math.max(0, Math.round(Number(subtotal || 0)));
  if (!code) {
    return { valid: false, code: '', discountAmount: 0, finalAmount: safeSubtotal, error: 'Please enter a coupon code.' };
  }

  const row = await prisma.commerceCoupon.findUnique({ where: { code } });
  if (!row || !row.isActive) {
    return { valid: false, code, discountAmount: 0, finalAmount: safeSubtotal, error: 'Invalid or inactive coupon code.' };
  }
  if (row.expiresAt && new Date(row.expiresAt).getTime() < Date.now()) {
    return { valid: false, code, discountAmount: 0, finalAmount: safeSubtotal, error: 'This coupon has expired.' };
  }

  const metaMap = await readCouponMetaMap();
  const meta = metaMap[code] || buildDefaultMeta(row);

  if (meta.minOrderValue > 0 && safeSubtotal < meta.minOrderValue) {
    return {
      valid: false,
      code,
      discountAmount: 0,
      finalAmount: safeSubtotal,
      error: `Minimum order value of ₹${meta.minOrderValue.toLocaleString('en-IN')} is required for ${code}.`,
    };
  }

  const redemptions = Array.isArray(meta.redemptions) ? meta.redemptions : [];
  const totalUses = Math.max(Number(meta.usedCount || 0), redemptions.length);
  if (meta.usageLimit !== null && meta.usageLimit > 0 && totalUses >= meta.usageLimit) {
    return {
      valid: false,
      code,
      discountAmount: 0,
      finalAmount: safeSubtotal,
      error: 'This coupon has reached its maximum redemption limit.',
    };
  }

  const cleanPhone = String(customerPhone || '').replace(/\D/g, '').slice(-10);
  if (cleanPhone.length === 10 && meta.perCustomerLimit > 0) {
    const customerUses = redemptions.filter((r) => String(r.customerPhone || '').replace(/\D/g, '').slice(-10) === cleanPhone).length;
    if (customerUses >= meta.perCustomerLimit) {
      return {
        valid: false,
        code,
        discountAmount: 0,
        finalAmount: safeSubtotal,
        error: 'You have already redeemed this coupon.',
      };
    }
  }

  let discount = 0;
  if (meta.discountType === 'FLAT') {
    discount = Math.round(Number(meta.discountValue || 0));
  } else {
    const pct = Math.max(0, Math.min(90, Number(meta.discountValue || row.discountPct || 0)));
    discount = Math.round((safeSubtotal * pct) / 100);
    const cap = Number(meta.maxDiscount || row.maxAmount || 0);
    if (cap > 0 && discount > cap) {
      discount = Math.round(cap);
    }
  }
  discount = Math.max(0, Math.min(safeSubtotal, discount));

  return {
    valid: true,
    code,
    discountAmount: discount,
    finalAmount: Math.max(0, safeSubtotal - discount),
    discountType: meta.discountType,
    discountValue: meta.discountValue,
    description: meta.description,
  };
}

export async function recordCouponRedemption(
  rawCode: string,
  orderId: string,
  customerPhone: string,
  discountAmount: number
): Promise<void> {
  const code = normalizeCouponCode(rawCode);
  if (!code) return;
  const row = await prisma.commerceCoupon.findUnique({ where: { code } }).catch(() => null);
  const metaMap = await readCouponMetaMap();
  const meta = metaMap[code] || buildDefaultMeta(row || { discountPct: 0, maxAmount: 0 });
  const redemptions = Array.isArray(meta.redemptions) ? [...meta.redemptions] : [];
  if (redemptions.some((r) => r.orderId === orderId)) return;
  redemptions.push({
    orderId,
    customerPhone: String(customerPhone || '').replace(/\D/g, '').slice(-10),
    discountAmount: Math.round(Number(discountAmount || 0)),
    usedAt: new Date().toISOString(),
  });
  metaMap[code] = {
    ...meta,
    usedCount: Math.max(Number(meta.usedCount || 0) + 1, redemptions.length),
    redemptions: redemptions.slice(-500),
  };
  await writeCouponMetaMap(metaMap, 'CHECKOUT_REDEMPTION');
}

export function registerCouponRoutes(router: Router, isDbConnected: () => boolean): void {
  const couponLimiter = createRateLimiter(40, 5 * 60 * 1000);

  // Public list of active non-expired offers
  router.get('/public/coupons', noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const now = new Date();
      const [rows, metaMap] = await Promise.all([
        prisma.commerceCoupon.findMany({
          where: {
            isActive: true,
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          orderBy: { code: 'asc' },
        }),
        readCouponMetaMap(),
      ]);
      const offers = rows
        .map((r) => {
          const meta = metaMap[r.code] || buildDefaultMeta(r);
          return {
            code: r.code,
            discountType: meta.discountType,
            discountValue: meta.discountValue,
            discountPct: r.discountPct,
            maxDiscount: Number(meta.maxDiscount || r.maxAmount || 0),
            minOrderValue: Number(meta.minOrderValue || 0),
            description: meta.description || (meta.discountType === 'FLAT' ? `Flat ₹${meta.discountValue} off` : `${meta.discountValue}% off`),
            expiresAt: r.expiresAt,
            showOnOffers: meta.showOnOffers !== false,
          };
        })
        .filter((o) => o.showOnOffers);
      return res.json({ ok: true, coupons: offers });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load offers' });
    }
  });

  // Public server-side coupon validation
  router.post('/public/coupons/validate', couponLimiter, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const result = await validateAndCalculateCoupon(
        req.body?.code,
        Number(req.body?.subtotal || 0),
        req.body?.customerPhone || req.body?.primaryPhone
      );
      if (!result.valid) {
        return res.status(400).json({ ok: false, ...result });
      }
      return res.json({ ok: true, ...result });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to validate coupon' });
    }
  });

  // Admin: list all coupons with redemption analytics
  router.get('/commerce/admin/coupons', requireCommerceOrErpStaff, noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const [rows, metaMap] = await Promise.all([
        prisma.commerceCoupon.findMany({ orderBy: { code: 'asc' } }),
        readCouponMetaMap(),
      ]);
      const coupons = rows.map((r) => {
        const meta = metaMap[r.code] || buildDefaultMeta(r);
        const redemptions = Array.isArray(meta.redemptions) ? meta.redemptions : [];
        const totalDiscountGiven = redemptions.reduce((s, x) => s + Number(x.discountAmount || 0), 0);
        return {
          code: r.code,
          isActive: r.isActive,
          expiresAt: r.expiresAt,
          discountType: meta.discountType,
          discountValue: meta.discountValue,
          discountPct: r.discountPct,
          maxDiscount: Number(meta.maxDiscount || r.maxAmount || 0),
          minOrderValue: Number(meta.minOrderValue || 0),
          usageLimit: meta.usageLimit,
          perCustomerLimit: meta.perCustomerLimit,
          description: meta.description,
          showOnOffers: meta.showOnOffers !== false,
          usedCount: Math.max(Number(meta.usedCount || 0), redemptions.length),
          totalDiscountGiven,
          recentRedemptions: redemptions.slice(-10).reverse(),
        };
      });
      return res.json({ ok: true, coupons });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load coupons' });
    }
  });

  // Admin: create coupon
  router.post('/commerce/admin/coupons', requireCommerceOrErpStaff, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const code = normalizeCouponCode(req.body?.code);
      if (!code || code.length < 3) {
        return res.status(400).json({ error: 'Coupon code must be at least 3 alphanumeric characters.' });
      }
      const existing = await prisma.commerceCoupon.findUnique({ where: { code } });
      if (existing) {
        return res.status(409).json({ error: `Coupon code "${code}" already exists.` });
      }
      const discountType: 'PERCENT' | 'FLAT' = String(req.body?.discountType || 'PERCENT').toUpperCase() === 'FLAT' ? 'FLAT' : 'PERCENT';
      const discountValue = Math.max(1, Math.round(Number(req.body?.discountValue ?? req.body?.discountPct ?? 10)));
      if (discountType === 'PERCENT' && discountValue > 90) {
        return res.status(400).json({ error: 'Percentage discount cannot exceed 90%.' });
      }
      const maxDiscount = Math.max(0, Number(req.body?.maxDiscount ?? req.body?.maxAmount ?? 0));
      const minOrderValue = Math.max(0, Number(req.body?.minOrderValue ?? 0));
      const usageLimit = req.body?.usageLimit !== undefined && req.body?.usageLimit !== '' && req.body?.usageLimit !== null
        ? Math.max(1, Math.round(Number(req.body.usageLimit)))
        : null;
      const perCustomerLimit = Math.max(0, Math.round(Number(req.body?.perCustomerLimit ?? 1)));
      const expiresAt = req.body?.expiresAt ? new Date(String(req.body.expiresAt)) : null;
      if (expiresAt && Number.isNaN(expiresAt.getTime())) {
        return res.status(400).json({ error: 'Invalid expiry date.' });
      }

      const created = await prisma.commerceCoupon.create({
        data: {
          code,
          discountPct: discountType === 'PERCENT' ? discountValue : 0,
          maxAmount: discountType === 'FLAT' ? discountValue : maxDiscount,
          isActive: req.body?.isActive !== false,
          expiresAt,
        },
      });
      const metaMap = await readCouponMetaMap();
      metaMap[code] = {
        discountType,
        discountValue,
        minOrderValue,
        maxDiscount,
        usageLimit,
        perCustomerLimit,
        description: String(req.body?.description || '').trim().slice(0, 200),
        showOnOffers: req.body?.showOnOffers !== false,
        usedCount: 0,
        redemptions: [],
      };
      await writeCouponMetaMap(metaMap);
      return res.status(201).json({ ok: true, coupon: { ...created, ...metaMap[code] } });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to create coupon' });
    }
  });

  // Admin: edit / toggle coupon
  router.put('/commerce/admin/coupons/:code', requireCommerceOrErpStaff, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const code = normalizeCouponCode(req.params.code);
      const existing = await prisma.commerceCoupon.findUnique({ where: { code } });
      if (!existing) return res.status(404).json({ error: 'Coupon not found.' });

      const metaMap = await readCouponMetaMap();
      const prevMeta = metaMap[code] || buildDefaultMeta(existing);
      const discountType: 'PERCENT' | 'FLAT' =
        req.body?.discountType !== undefined
          ? (String(req.body.discountType).toUpperCase() === 'FLAT' ? 'FLAT' : 'PERCENT')
          : prevMeta.discountType;
      const discountValue =
        req.body?.discountValue !== undefined
          ? Math.max(1, Math.round(Number(req.body.discountValue)))
          : prevMeta.discountValue;
      if (discountType === 'PERCENT' && discountValue > 90) {
        return res.status(400).json({ error: 'Percentage discount cannot exceed 90%.' });
      }
      const maxDiscount =
        req.body?.maxDiscount !== undefined ? Math.max(0, Number(req.body.maxDiscount)) : prevMeta.maxDiscount;
      const minOrderValue =
        req.body?.minOrderValue !== undefined ? Math.max(0, Number(req.body.minOrderValue)) : prevMeta.minOrderValue;
      const usageLimit =
        req.body?.usageLimit !== undefined
          ? (req.body.usageLimit === '' || req.body.usageLimit === null ? null : Math.max(1, Math.round(Number(req.body.usageLimit))))
          : prevMeta.usageLimit;
      const perCustomerLimit =
        req.body?.perCustomerLimit !== undefined ? Math.max(0, Math.round(Number(req.body.perCustomerLimit))) : prevMeta.perCustomerLimit;
      const expiresAt =
        req.body?.expiresAt !== undefined
          ? (req.body.expiresAt ? new Date(String(req.body.expiresAt)) : null)
          : existing.expiresAt;

      const updated = await prisma.commerceCoupon.update({
        where: { code },
        data: {
          discountPct: discountType === 'PERCENT' ? discountValue : 0,
          maxAmount: discountType === 'FLAT' ? discountValue : maxDiscount,
          ...(typeof req.body?.isActive === 'boolean' ? { isActive: req.body.isActive } : {}),
          expiresAt,
        },
      });
      metaMap[code] = {
        ...prevMeta,
        discountType,
        discountValue,
        minOrderValue,
        maxDiscount,
        usageLimit,
        perCustomerLimit,
        description: req.body?.description !== undefined ? String(req.body.description).trim().slice(0, 200) : prevMeta.description,
        showOnOffers: req.body?.showOnOffers !== undefined ? Boolean(req.body.showOnOffers) : prevMeta.showOnOffers,
      };
      await writeCouponMetaMap(metaMap);
      return res.json({ ok: true, coupon: { ...updated, ...metaMap[code] } });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to update coupon' });
    }
  });

  // Admin: delete coupon
  router.delete('/commerce/admin/coupons/:code', requireCommerceOrErpStaff, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const code = normalizeCouponCode(req.params.code);
      await prisma.commerceCoupon.delete({ where: { code } }).catch(() => null);
      const metaMap = await readCouponMetaMap();
      if (metaMap[code]) {
        delete metaMap[code];
        await writeCouponMetaMap(metaMap);
      }
      return res.json({ ok: true, deleted: code });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to delete coupon' });
    }
  });
}
