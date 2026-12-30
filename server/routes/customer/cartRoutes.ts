import { Router, Response } from 'express';
import { prisma } from '../../prisma';
import { AuthenticatedRequest, requireAuth } from '../../middleware/auth';
import { noCache, readJson, writeJson, createRequireCustomerSession } from './shared';

async function syncCommerceCartRow(
  customerId: string,
  items: any[],
  attribution?: Record<string, unknown> | null
) {
  try {
    const subtotal = items.reduce(
      (sum, it) => sum + Math.max(0, Number(it?.unitPrice || 0)) * Math.max(1, Number(it?.quantity || 1)),
      0
    );
    const cust = await prisma.commerceCustomer
      .findUnique({ where: { customerId }, select: { primaryPhone: true } })
      .catch(() => null);
    await prisma.commerceCart.upsert({
      where: { customerId },
      update: {
        itemsJson: items as any,
        subtotal,
        customerPhone: cust?.primaryPhone || '',
        status: items.length > 0 ? 'ACTIVE' : 'CONVERTED',
        ...(attribution ? { attributionJson: attribution as any } : {}),
      },
      create: {
        cartId: `CART_${customerId}`,
        customerId,
        customerPhone: cust?.primaryPhone || '',
        itemsJson: items as any,
        subtotal,
        status: items.length > 0 ? 'ACTIVE' : 'CONVERTED',
        attributionJson: (attribution || null) as any,
      },
    });
  } catch {
    // Non-fatal in test/fallback runs where Customer row may be synthetic
  }
}

function resolveProductVariantPricing(
  product: { price: any; variants?: Array<{ sku: string; size: string; color: string; stock: number; priceAdjustment: any }> },
  rawVariantSku?: string,
  size?: string,
  color?: string
) {
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const matched =
    (rawVariantSku ? variants.find((v) => v.sku === rawVariantSku) : undefined) ||
    variants.find(
      (v) =>
        (!size || size === 'Standard' || v.size === size) &&
        (!color || v.color.toLowerCase() === color.toLowerCase())
    );
  const unitPrice = Number(product.price) + (matched ? Number(matched.priceAdjustment || 0) : 0);
  return { matched, unitPrice };
}

export function registerCartRoutes(router: Router, isDbConnected: () => boolean): void {
  const requireCustomerSession = createRequireCustomerSession(isDbConnected);

  router.get('/cart', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    const cid = req.user?.customerId!;
    const dbCart = await prisma.commerceCart.findUnique({ where: { customerId: cid } }).catch(() => null);
    if (dbCart && Array.isArray(dbCart.itemsJson)) {
      return res.json({ ok: true, items: dbCart.itemsJson as any[], subtotal: Number(dbCart.subtotal || 0), status: dbCart.status });
    }
    const items = await readJson<any[]>(`CUSTOMER_CART_${cid}`, []);
    return res.json({ ok: true, items });
  });

  router.post('/cart/merge', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    const cid = req.user?.customerId!;
    const incoming = Array.isArray(req.body?.items) ? req.body.items : [];
    const items = await readJson<any[]>(`CUSTOMER_CART_${cid}`, []);
    for (const raw of incoming) {
      const productId = String(raw?.productId || '').trim();
      if (!productId) continue;
      const quantity = Math.max(1, Math.floor(Number(raw?.quantity || 1)));
      const size = String(raw?.size || 'Standard');
      const color = String(raw?.color || '');
      const variantSku = String(raw?.variantSku || '').trim();
      const product = await prisma.catalogProduct.findUnique({
        where: { productId },
        include: { variants: true },
      });
      if (!product || product.publicationStatus !== 'PUBLISHED' || !product.isActive) continue;
      const { matched, unitPrice } = resolveProductVariantPricing(product, variantSku, size, color);
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) continue;
      const itemId = `${productId}__${matched?.size || size}__${matched?.color || color}`;
      const idx = items.findIndex((i) => i.id === itemId);
      if (idx >= 0) {
        items[idx].quantity = Math.max(Number(items[idx].quantity || 1), quantity);
        items[idx].unitPrice = unitPrice;
        items[idx].variantSku = matched?.sku || variantSku || items[idx].variantSku || '';
      } else {
        items.push({
          id: itemId,
          productId,
          variantSku: matched?.sku || variantSku || '',
          name: product.name,
          size: matched?.size || size,
          color: matched?.color || color,
          quantity,
          unitPrice,
          imageUrl: product.mainImage,
        });
      }
    }
    await writeJson(`CUSTOMER_CART_${cid}`, 'CUSTOMER_CART', `Cart ${cid}`, items, cid);
    await syncCommerceCartRow(cid, items, req.body?.attribution || null);
    return res.json({ ok: true, items });
  });

  // Authoritative sync for authenticated cart add/update/remove/clear mutations
  router.put('/cart/sync', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const incoming = Array.isArray(req.body?.items) ? req.body.items : [];
    const nextItems: any[] = [];
    for (const raw of incoming) {
      const productId = String(raw?.productId || '').trim();
      if (!productId) continue;
      const quantity = Math.max(1, Math.floor(Number(raw?.quantity || 1)));
      const size = String(raw?.size || 'Standard');
      const color = String(raw?.color || '');
      const variantSku = String(raw?.variantSku || '').trim();
      const product = await prisma.catalogProduct.findUnique({
        where: { productId },
        include: { variants: true },
      });
      if (!product || product.publicationStatus !== 'PUBLISHED' || !product.isActive) continue;
      const { matched, unitPrice } = resolveProductVariantPricing(product, variantSku, size, color);
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) continue;
      const itemId = `${productId}__${matched?.size || size}__${matched?.color || color}`;
      nextItems.push({
        id: itemId,
        productId,
        variantSku: matched?.sku || variantSku || '',
        name: product.name,
        size: matched?.size || size,
        color: matched?.color || color,
        quantity,
        unitPrice,
        imageUrl: product.mainImage,
      });
    }
    await writeJson(`CUSTOMER_CART_${cid}`, 'CUSTOMER_CART', `Cart ${cid}`, nextItems, cid);
    await syncCommerceCartRow(cid, nextItems, req.body?.attribution || null);
    return res.json({ ok: true, items: nextItems });
  });

  router.post('/cart/items', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const productId = String(req.body?.productId || '').trim();
    const quantity = Math.max(1, Math.floor(Number(req.body?.quantity || 1)));
    const size = String(req.body?.size || 'Standard');
    const color = String(req.body?.color || '');
    const variantSku = String(req.body?.variantSku || '').trim();
    const product = await prisma.catalogProduct.findUnique({
      where: { productId },
      include: { variants: true },
    });
    if (!product || product.publicationStatus !== 'PUBLISHED' || !product.isActive) {
      return res.status(404).json({ error: 'Product unavailable' });
    }
    const { matched, unitPrice } = resolveProductVariantPricing(product, variantSku, size, color);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      return res.status(400).json({
        error: `${product.name} is a Custom Quote garment and cannot be added for instant online checkout.`,
        code: 'CUSTOM_QUOTE_REQUIRED',
      });
    }
    if (matched && Number(matched.stock) < quantity) {
      return res.status(400).json({
        error: `Insufficient stock for ${product.name} (${matched.size}${matched.color ? `, ${matched.color}` : ''}). Only ${matched.stock} available.`,
        code: 'INSUFFICIENT_VARIANT_STOCK',
      });
    }
    const items = await readJson<any[]>(`CUSTOMER_CART_${cid}`, []);
    const itemId = `${productId}__${matched?.size || size}__${matched?.color || color}`;
    const idx = items.findIndex((i) => i.id === itemId);
    if (idx >= 0) {
      items[idx].quantity += quantity;
      items[idx].unitPrice = unitPrice;
      items[idx].variantSku = matched?.sku || variantSku || items[idx].variantSku || '';
    } else {
      items.push({
        id: itemId,
        productId,
        variantSku: matched?.sku || variantSku || '',
        name: product.name,
        size: matched?.size || size,
        color: matched?.color || color,
        quantity,
        unitPrice,
        imageUrl: product.mainImage,
      });
    }
    await writeJson(`CUSTOMER_CART_${cid}`, 'CUSTOMER_CART', `Cart ${cid}`, items, cid);
    await syncCommerceCartRow(cid, items, req.body?.attribution || null);
    return res.status(201).json({ ok: true, items });
  });

  router.put('/cart/items/:id', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const itemId = decodeURIComponent(String(req.params.id));
    const quantity = Math.floor(Number(req.body?.quantity || 0));
    let items = await readJson<any[]>(`CUSTOMER_CART_${cid}`, []);
    if (quantity <= 0) items = items.filter((i) => i.id !== itemId);
    else items = items.map((i) => (i.id === itemId ? { ...i, quantity } : i));
    await writeJson(`CUSTOMER_CART_${cid}`, 'CUSTOMER_CART', `Cart ${cid}`, items, cid);
    await syncCommerceCartRow(cid, items);
    return res.json({ ok: true, items });
  });

  router.delete('/cart/items/:id', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const itemId = decodeURIComponent(String(req.params.id));
    const items = (await readJson<any[]>(`CUSTOMER_CART_${cid}`, [])).filter((i) => i.id !== itemId);
    await writeJson(`CUSTOMER_CART_${cid}`, 'CUSTOMER_CART', `Cart ${cid}`, items, cid);
    await syncCommerceCartRow(cid, items);
    return res.json({ ok: true, items });
  });
}
