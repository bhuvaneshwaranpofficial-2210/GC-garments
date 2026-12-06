import { Router, Response } from 'express';
import { prisma } from '../../prisma';
import { AuthenticatedRequest, requireAuth } from '../../middleware/auth';
import { noCache, readJson, writeJson, createRequireCustomerSession } from './shared';

export function registerCartRoutes(router: Router, isDbConnected: () => boolean): void {
  const requireCustomerSession = createRequireCustomerSession(isDbConnected);

  router.get('/cart', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    const cid = req.user?.customerId!;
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
      const product = await prisma.catalogProduct.findUnique({ where: { productId } });
      if (!product || product.publicationStatus !== 'PUBLISHED' || !product.isActive) continue;
      const itemId = `${productId}__${size}__${color}`;
      const idx = items.findIndex((i) => i.id === itemId);
      if (idx >= 0) {
        items[idx].quantity = Math.max(Number(items[idx].quantity || 1), quantity);
        items[idx].unitPrice = Number(product.price);
      } else {
        items.push({
          id: itemId,
          productId,
          name: product.name,
          size,
          color,
          quantity,
          unitPrice: Number(product.price),
          imageUrl: product.mainImage,
        });
      }
    }
    await writeJson(`CUSTOMER_CART_${cid}`, 'CUSTOMER_CART', `Cart ${cid}`, items, cid);
    return res.json({ ok: true, items });
  });

  router.post('/cart/items', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const productId = String(req.body?.productId || '').trim();
    const quantity = Math.max(1, Math.floor(Number(req.body?.quantity || 1)));
    const size = String(req.body?.size || 'Standard');
    const color = String(req.body?.color || '');
    const product = await prisma.catalogProduct.findUnique({ where: { productId } });
    if (!product || product.publicationStatus !== 'PUBLISHED' || !product.isActive) {
      return res.status(404).json({ error: 'Product unavailable' });
    }
    const items = await readJson<any[]>(`CUSTOMER_CART_${cid}`, []);
    const itemId = `${productId}__${size}__${color}`;
    const idx = items.findIndex((i) => i.id === itemId);
    if (idx >= 0) items[idx].quantity += quantity;
    else {
      items.push({
        id: itemId,
        productId,
        name: product.name,
        size,
        color,
        quantity,
        unitPrice: Number(product.price),
        imageUrl: product.mainImage,
      });
    }
    await writeJson(`CUSTOMER_CART_${cid}`, 'CUSTOMER_CART', `Cart ${cid}`, items, cid);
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
    return res.json({ ok: true, items });
  });

  router.delete('/cart/items/:id', requireAuth, requireCustomerSession, noCache, async (req: AuthenticatedRequest, res: Response) => {
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    const itemId = decodeURIComponent(String(req.params.id));
    const items = (await readJson<any[]>(`CUSTOMER_CART_${cid}`, [])).filter((i) => i.id !== itemId);
    await writeJson(`CUSTOMER_CART_${cid}`, 'CUSTOMER_CART', `Cart ${cid}`, items, cid);
    return res.json({ ok: true, items });
  });
}
