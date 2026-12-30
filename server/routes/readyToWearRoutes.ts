import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { getPrisma } from '../prisma';

const DRAFT_TOKEN_COOKIE = 'gcg_chk_draft_tok';
const DRAFT_TOKEN_TTL_MS = 48 * 60 * 60 * 1000;

function getDraftSigningSecret(): string {
  return String(process.env.JWT_SECRET || process.env.SESSION_SECRET || 'gcg-dev-draft-signing-secret');
}

function signDraftToken(draftId: string): string {
  const exp = Date.now() + DRAFT_TOKEN_TTL_MS;
  const payload = `${draftId}.${exp}`;
  const sig = crypto.createHmac('sha256', getDraftSigningSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyDraftToken(token: string | undefined, expectedDraftId: string): boolean {
  if (!token) return false;
  const parts = String(token).split('.');
  if (parts.length !== 3) return false;
  const [draftId, expStr, sig] = parts;
  if (draftId !== expectedDraftId) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expectedSig = crypto.createHmac('sha256', getDraftSigningSecret()).update(`${draftId}.${expStr}`).digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

interface CartInputItem {
  productId: string;
  variantSku?: string;
  size?: string;
  color?: string;
  quantity: number;
}

export function createReadyToWearRouter(isDbConnected: () => boolean): Router {
  const router = Router();
  const prisma = getPrisma();

  const noCache = (_req: Request, res: Response, next: () => void) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    next();
  };

  async function validateCartItems(rawItems: CartInputItem[]) {
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return {
        items: [],
        subtotal: 0,
        warnings: ['Your shopping bag is empty.'],
        hasBlockingError: true,
      };
    }

    const productIds = Array.from(new Set(rawItems.map((i) => String(i.productId || '').trim()).filter(Boolean)));
    const products = await prisma.catalogProduct.findMany({
      where: {
        productId: { in: productIds },
        publicationStatus: 'PUBLISHED',
        isActive: true,
      },
      include: { variants: true },
    });
    const byId = new Map(products.map((p) => [p.productId, p]));

    const validated: any[] = [];
    const warnings: string[] = [];
    let subtotal = 0;
    let hasBlockingError = false;

    for (const raw of rawItems) {
      const pid = String(raw.productId || '').trim();
      const qty = Math.floor(Number(raw.quantity || 0));
      if (!pid || !Number.isFinite(qty) || qty <= 0) {
        hasBlockingError = true;
        warnings.push(`Invalid quantity for product ${pid || 'item'}.`);
        continue;
      }

      const product = byId.get(pid);
      if (!product) {
        hasBlockingError = true;
        warnings.push(`Product ${pid} is no longer available or published.`);
        continue;
      }

      const matchingVariant = (product.variants || []).find((v) => {
        if (raw.variantSku && v.sku === raw.variantSku) return true;
        const sizeMatch = raw.size ? v.size.toLowerCase() === String(raw.size).toLowerCase() : true;
        const colorMatch = raw.color ? v.color.toLowerCase() === String(raw.color).toLowerCase() : true;
        return (raw.size || raw.color) ? sizeMatch && colorMatch : false;
      });

      const isOutOfStock =
        product.availability === 'OUT_OF_STOCK' ||
        (matchingVariant && matchingVariant.availability === 'OUT_OF_STOCK') ||
        (matchingVariant && product.availability === 'IN_STOCK' && Number(matchingVariant.stock) < qty);

      if (isOutOfStock) {
        hasBlockingError = true;
        warnings.push(
          `${product.name}${matchingVariant ? ` (${matchingVariant.size} / ${matchingVariant.color})` : ''} is currently out of stock or has insufficient quantity.`
        );
      }

      const unitPrice = Number(product.price || 0) + Number(matchingVariant?.priceAdjustment || 0);
      if (unitPrice <= 0) {
        hasBlockingError = true;
        warnings.push(`${product.name} requires a custom quotation before checkout.`);
      }
      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;

      validated.push({
        productId: product.productId,
        sku: matchingVariant?.sku || product.sku,
        name: product.name,
        category: product.categoryName,
        size: matchingVariant?.size || raw.size || 'Standard',
        color: matchingVariant?.color || raw.color || '',
        quantity: qty,
        unitPrice,
        lineTotal,
        availability: matchingVariant?.availability || product.availability,
        availableStock: matchingVariant ? Number(matchingVariant.stock) : null,
        inStock: !isOutOfStock,
        imageUrl: product.mainImage,
      });
    }

    return { items: validated, subtotal, warnings, hasBlockingError };
  }

  // ── 1. SERVER-SIDE CART VALIDATION ────────────────────────────────────────
  router.post('/public/cart/validate', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      const result = await validateCartItems(rawItems);
      return res.json({
        ok: !result.hasBlockingError,
        items: result.items,
        subtotal: result.subtotal,
        shippingCharge: 0,
        totalPayable: result.subtotal,
        warnings: result.warnings,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Unable to validate cart.' });
    }
  });

  // ── 2. CHECKOUT PREPARATION DRAFT (PAYMENT ON HOLD — NO PAID ORDER) ──────
  router.post('/public/checkout/prepare', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const customerName = String(req.body?.customerName || '').trim();
      const primaryPhone = String(req.body?.primaryPhone || '').trim();
      const email = String(req.body?.email || '').trim();
      const deliveryAddress = String(req.body?.deliveryAddress || '').trim();
      const notes = String(req.body?.notes || '').trim();
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

      if (!customerName || primaryPhone.replace(/\D/g, '').length < 10) {
        return res.status(400).json({ error: 'Valid customer name and 10-digit mobile number are required.' });
      }
      if (!deliveryAddress || deliveryAddress.length < 8) {
        return res.status(400).json({ error: 'Complete delivery address is required.' });
      }

      const validation = await validateCartItems(rawItems);
      if (validation.hasBlockingError || validation.items.length === 0) {
        return res.status(409).json({
          ok: false,
          error: validation.warnings[0] || 'One or more items are unavailable.',
          warnings: validation.warnings,
          items: validation.items,
        });
      }

      const incomingDraftId = String(req.body?.draftId || '').trim();
      const incomingToken =
        String(req.headers['x-draft-token'] || req.body?.draftToken || (req as any).cookies?.[DRAFT_TOKEN_COOKIE] || '').trim();
      const canReuseIncoming =
        incomingDraftId &&
        incomingDraftId.startsWith('CHK-DRAFT-') &&
        verifyDraftToken(incomingToken, incomingDraftId);
      const draftId = canReuseIncoming
        ? incomingDraftId
        : `CHK-DRAFT-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

      const payload = {
        draftId,
        paymentStatus: 'PAYMENT_ON_HOLD',
        orderStatus: 'CHECKOUT_PREPARATION_ONLY',
        customerName,
        primaryPhone,
        email,
        deliveryAddress,
        notes,
        items: validation.items,
        subtotal: validation.subtotal,
        shippingCharge: 0,
        totalPayable: validation.subtotal,
        updatedAt: new Date().toISOString(),
      };

      const key = `CHECKOUT_DRAFT_${draftId}`;
      await prisma.siteContent.upsert({
        where: { key },
        update: { dataJson: payload as any, updatedBy: 'PUBLIC_CHECKOUT_DRAFT' },
        create: {
          key,
          section: 'CHECKOUT_DRAFT',
          title: `Checkout Draft ${draftId}`,
          dataJson: payload as any,
          updatedBy: 'PUBLIC_CHECKOUT_DRAFT',
        },
      });

      const draftToken = signDraftToken(draftId);
      res.cookie(DRAFT_TOKEN_COOKIE, draftToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: DRAFT_TOKEN_TTL_MS,
      });

      return res.json({ ok: true, draftToken, ...payload });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Unable to prepare checkout draft.' });
    }
  });

  // ── 3. RESUME SAVED CHECKOUT DRAFT ───────────────────────────────────────
  router.get('/public/checkout/draft/:draftId', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const draftId = String(req.params.draftId || '').trim();
    if (!draftId.startsWith('CHK-DRAFT-')) {
      return res.status(400).json({ error: 'Invalid draft reference.' });
    }
    const providedToken = String(
      req.headers['x-draft-token'] || req.query.token || (req as any).cookies?.[DRAFT_TOKEN_COOKIE] || ''
    ).trim();
    if (!verifyDraftToken(providedToken, draftId)) {
      return res.status(403).json({ error: 'Valid signed draft token is required to access this checkout draft.' });
    }
    const row = await prisma.siteContent.findUnique({ where: { key: `CHECKOUT_DRAFT_${draftId}` } });
    if (!row) return res.status(404).json({ error: 'Checkout draft not found.' });
    return res.json({ ok: true, ...(row.dataJson as any) });
  });

  return router;
}
