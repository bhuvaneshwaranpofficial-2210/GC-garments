import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { getPrisma } from '../prisma';
import {
  AuthenticatedRequest,
  requireAuth,
  requireStaff,
  requirePermission,
} from '../middleware/auth';
import { requireCommerceWorkspaceAuth } from '../middleware/commerceAuth';
import { invalidatePublicCache } from '../services/publicCacheService';
import { notifyOrderDispatched, notifyOrderDelivered } from '../services/whatsapp/whatsappOutboxService';

const INBOUND_STATUSES = [
  'DRAFT',
  'ORDERED',
  'SHIPPED',
  'PARTIALLY_RECEIVED',
  'RECEIVED',
  'INSPECTED',
  'CLOSED',
] as const;

const FULFILLMENT_STATUSES = [
  'NEW',
  'PICKING',
  'PICKED',
  'PACKING',
  'PACKED',
  'READY_TO_SHIP',
  'SHIPPED',
  'DELIVERED',
] as const;

const RETURN_STATUSES = [
  'REQUESTED',
  'APPROVED',
  'PICKUP_PENDING',
  'RECEIVED',
  'INSPECTING',
  'ACCEPTED',
  'REJECTED',
  'REFUND_PENDING',
  'REFUNDED',
  'CLOSED',
] as const;

export function createCommerceOpsRouter(isDbConnected: () => boolean): Router {
  const router = Router();
  const prisma = new Proxy({} as ReturnType<typeof getPrisma>, {
    get(_target, prop) {
      const client = getPrisma() as any;
      const val = client[prop];
      return typeof val === 'function' ? val.bind(client) : val;
    },
  });

  const noCache = (_req: Request, res: Response, next: () => void) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  };

  const jsonSafe = <T,>(val: T): T =>
    JSON.parse(JSON.stringify(val, (_k, v) => (typeof v === 'bigint' ? Number(v) : v)));

  const resolveDateRange = (range?: string, from?: string, to?: string): { start: Date; end: Date } => {
    const now = new Date();
    const end = to ? new Date(to) : now;
    let start = new Date(now);
    switch (range) {
      case 'today':
        start.setHours(0, 0, 0, 0);
        break;
      case 'yesterday':
        start.setDate(start.getDate() - 1);
        start.setHours(0, 0, 0, 0);
        break;
      case '7d':
        start.setDate(start.getDate() - 7);
        break;
      case '90d':
        start.setDate(start.getDate() - 90);
        break;
      case 'this_month':
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case 'prev_month':
        start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        break;
      case 'custom':
        if (from) start = new Date(from);
        else start.setDate(start.getDate() - 30);
        break;
      default:
        start.setDate(start.getDate() - 30);
        break;
    }
    return { start, end };
  };

  // ── 1. EXECUTIVE OVERVIEW & ACTION CENTRE ─────────────────────────────────
  router.get('/commerce/ops/overview', requireCommerceWorkspaceAuth, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const { start, end } = resolveDateRange(
        String(req.query.range || '30d'),
        req.query.from ? String(req.query.from) : undefined,
        req.query.to ? String(req.query.to) : undefined
      );

      const [orders, payments, refunds, settlements, inventoryItems, returnsPending, inboundOpen, shipmentsPending, totalCustomers, activeProducts] = await Promise.all([
        prisma.commerceOrder.findMany({
          where: { createdAt: { gte: start, lte: end } },
          include: { items: true },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.commercePayment.findMany({ where: { paidAt: { gte: start, lte: end } } }),
        prisma.commerceRefund.findMany({ where: { refundedAt: { gte: start, lte: end } } }),
        prisma.commerceGatewaySettlement.findMany({ orderBy: { settledAt: 'desc' }, take: 20 }),
        prisma.commerceInventoryItem.findMany(),
        prisma.commerceReturn.count({ where: { status: { in: ['REQUESTED', 'RECEIVED', 'INSPECTING', 'REFUND_PENDING'] } } }),
        prisma.commerceInboundShipment.count({ where: { status: { in: ['ORDERED', 'SHIPPED', 'PARTIALLY_RECEIVED'] } } }),
        prisma.commerceShipment.count({ where: { fulfillmentStatus: { in: ['PICKING', 'PACKING', 'READY_TO_SHIP'] } } }),
        prisma.commerceCustomer.count(),
        prisma.catalogProduct.findMany({ where: { isActive: true }, select: { mainImage: true, description: true, price: true } }),
      ]);

      const eligibleOrders = orders.filter((o) => o.status !== 'CANCELLED');
      const grossSales = eligibleOrders.reduce((s, o) => s + Number(o.totalAmount), 0);
      const refundTotal = refunds.reduce((s, r) => s + Number(r.amount), 0);
      const netSales = Math.max(0, grossSales - refundTotal);
      const ordersReceived = eligibleOrders.length;
      const unitsSold = eligibleOrders.reduce((s, o) => s + o.items.reduce((acc, it) => acc + Number(it.quantity || 0), 0), 0);
      const ordersConfirmed = eligibleOrders.filter((o) => o.status === 'CONFIRMED').length;
      const averageOrderValue = ordersReceived > 0 ? Math.round((grossSales / ordersReceived) * 100) / 100 : 0;
      const paymentsCollected = payments.reduce((s, p) => s + Number(p.amount), 0);
      const pendingPayments = eligibleOrders.reduce((s, o) => s + Number(o.balanceAmount), 0);
      const ordersAwaitingAction = eligibleOrders.filter((o) => o.status === 'NEW' || (o.status === 'CONFIRMED' && o.transferStatus === 'NOT_SENT')).length;
      const listingIssues = activeProducts.filter((p) => !p.mainImage || !p.description || Number(p.price) <= 0).length;

      let availableStockValue = 0;
      let inventoryUnits = 0;
      let reservedUnits = 0;
      let incomingUnits = 0;
      let lowStockProducts = 0;
      let outOfStockProducts = 0;
      for (const item of inventoryItems) {
        const avail = Math.max(0, item.onHandQty - item.reservedQty - item.damagedQty);
        inventoryUnits += avail;
        reservedUnits += item.reservedQty;
        incomingUnits += item.incomingQty;
        availableStockValue += avail * Number(item.unitCost || 0);
        if (avail === 0) outOfStockProducts++;
        else if (avail <= item.minStockLevel) lowStockProducts++;
      }

      const statusDist: Record<string, number> = {};
      const productPerfMap = new Map<string, { sku: string; name: string; units: number; revenue: number }>();
      const dailyMap = new Map<string, { date: string; orders: number; revenue: number }>();

      for (const o of eligibleOrders) {
        statusDist[o.status] = (statusDist[o.status] || 0) + 1;
        const day = o.createdAt.toISOString().slice(0, 10);
        const cur = dailyMap.get(day) || { date: day, orders: 0, revenue: 0 };
        cur.orders += 1;
        cur.revenue += Number(o.totalAmount);
        dailyMap.set(day, cur);

        for (const it of o.items) {
          const skuKey = it.sku || it.garmentName;
          const p = productPerfMap.get(skuKey) || { sku: skuKey, name: it.garmentName, units: 0, revenue: 0 };
          p.units += it.quantity;
          p.revenue += Number(it.lineTotal);
          productPerfMap.set(skuKey, p);
        }
      }

      const pendingSettlementsCount = settlements.filter((s) => s.status === 'PENDING').length;

      return res.json(
        jsonSafe({
          kpis: {
            grossSales,
            netSales,
            ordersReceived,
            unitsSold,
            ordersConfirmed,
            averageOrderValue,
            paymentsCollected,
            pendingPayments,
            refunds: refundTotal,
            availableStockValue,
            inventoryUnits,
            totalSkus: inventoryItems.length,
            reservedUnits,
            incomingUnits,
            lowStockProducts,
            outOfStockProducts,
            fulfilmentPendingCount: shipmentsPending,
            returnsPendingCount: returnsPending,
            inboundReceivingCount: inboundOpen,
            pendingSettlementsCount,
            totalCustomers,
            ordersAwaitingAction,
          },
          actionCentre: {
            pendingConfirmation: eligibleOrders.filter((o) => o.status === 'NEW').length,
            awaitingErpTransfer: eligibleOrders.filter((o) => o.status === 'CONFIRMED' && o.transferStatus === 'NOT_SENT').length,
            shipmentsPending,
            lowStockAlerts: lowStockProducts + outOfStockProducts,
            returnsPending,
            listingIssues,
            inboundAwaitingReceipt: inboundOpen,
          },
          salesTrend: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
          orderStatusDistribution: statusDist,
          topSellingProducts: Array.from(productPerfMap.values())
            .sort((a, b) => b.revenue - a.revenue)
            .slice(0, 8)
            .map((p) => ({
              ...p,
              contributionPct: grossSales > 0 ? Math.round((p.revenue / grossSales) * 1000) / 10 : 0,
            })),
          recentOrders: orders.slice(0, 8),
          settlementsOverview: {
            settledTotal: settlements.filter((s) => s.status === 'SETTLED').reduce((sum, s) => sum + Number(s.netSettled), 0),
            pendingTotal: settlements.filter((s) => s.status === 'PENDING').reduce((sum, s) => sum + Number(s.netSettled), 0),
          },
        })
      );
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load commerce operations overview' });
    }
  });

  // ── 2. INVENTORY HEALTH, PERFORMANCE & GUARDED STOCK MUTATIONS ────────────
  router.get('/commerce/ops/inventory', requireCommerceWorkspaceAuth, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const agedDays = Math.max(1, Number(req.query.agedDays || 90));
      const slowDays = Math.max(1, Number(req.query.slowDays || 30));
      const now = Date.now();
      const d90 = new Date(now - 90 * 86400000);

      const [items, recentOrderItems] = await Promise.all([
        prisma.commerceInventoryItem.findMany({ orderBy: { updatedAt: 'desc' } }),
        prisma.commerceOrderItem.findMany({
          where: { order: { createdAt: { gte: d90 } } },
          include: { order: { select: { createdAt: true } } },
        }),
      ]);

      const salesBySku = new Map<string, { d7: number; d30: number; d60: number; d90: number }>();
      for (const oi of recentOrderItems) {
        const key = oi.sku || oi.garmentName;
        const cur = salesBySku.get(key) || { d7: 0, d30: 0, d60: 0, d90: 0 };
        const ageDays = (now - oi.order.createdAt.getTime()) / 86400000;
        if (ageDays <= 7) cur.d7 += oi.quantity;
        if (ageDays <= 30) cur.d30 += oi.quantity;
        if (ageDays <= 60) cur.d60 += oi.quantity;
        cur.d90 += oi.quantity;
        salesBySku.set(key, cur);
      }

      const enriched = items.map((item) => {
        const availableQty = Math.max(0, item.onHandQty - item.reservedQty - item.damagedQty);
        const sales = salesBySku.get(item.sku) || { d7: 0, d30: 0, d60: 0, d90: 0 };
        const stockAgeDays = Math.floor((now - item.stockReceivedAt.getTime()) / 86400000);
        const hasSalesHistory = sales.d90 > 0;
        const avgDailySales = hasSalesHistory ? Math.round((sales.d30 / 30) * 100) / 100 : null;
        const daysOfCover = avgDailySales && avgDailySales > 0 ? Math.round(availableQty / avgDailySales) : null;
        const sellThroughRate =
          item.onHandQty + sales.d30 > 0 ? Math.round((sales.d30 / (item.onHandQty + sales.d30)) * 100) : 0;

        const flags: string[] = [];
        if (availableQty === 0) flags.push('OUT_OF_STOCK');
        else if (availableQty <= item.minStockLevel) flags.push('LOW_STOCK');
        if (item.damagedQty > 0) flags.push('DAMAGED');
        if (item.reservedQty > 0) flags.push('RESERVED');
        if (availableQty > item.maxStockLevel) flags.push('EXCESS');
        if (stockAgeDays >= agedDays && sales.d30 === 0) flags.push('AGED');
        else if (stockAgeDays >= slowDays && sales.d30 <= 1) flags.push('SLOW_MOVING');
        if (flags.length === 0) flags.push('HEALTHY');

        const suggestedReplenishment =
          availableQty <= item.reorderPoint ? Math.max(0, item.maxStockLevel - availableQty) : 0;

        return {
          ...item,
          id: Number(item.id),
          unitCost: Number(item.unitCost),
          availableQty,
          stockAgeDays,
          sales7d: sales.d7,
          sales30d: sales.d30,
          sales60d: sales.d60,
          sales90d: sales.d90,
          avgDailySales,
          daysOfCover,
          sellThroughRate,
          forecastNote: hasSalesHistory ? null : 'Insufficient sales history',
          suggestedReplenishment,
          healthFlags: flags,
        };
      });

      return res.json(jsonSafe({ items: enriched }));
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load inventory health' });
    }
  });

  router.post('/commerce/ops/inventory/upsert', requireCommerceWorkspaceAuth, requirePermission('inventory'), noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const sku = String(req.body?.sku || '').trim();
      if (!sku) return res.status(400).json({ error: 'sku is required' });
      const onHandQty = Math.max(0, Number(req.body?.onHandQty ?? 0));
      const minStockLevel = Math.max(0, Number(req.body?.minStockLevel ?? 3));
      const maxStockLevel = Math.max(minStockLevel, Number(req.body?.maxStockLevel ?? 100));
      const reorderPoint = Math.max(0, Number(req.body?.reorderPoint ?? 5));
      const unitCost = Math.max(0, Number(req.body?.unitCost ?? 0));

      const item = await prisma.$transaction(async (tx) => {
        const existing = await tx.commerceInventoryItem.findUnique({ where: { sku } });
        const saved = await tx.commerceInventoryItem.upsert({
          where: { sku },
          update: {
            title: String(req.body?.title || existing?.title || sku),
            category: String(req.body?.category || existing?.category || ''),
            productId: req.body?.productId ?? existing?.productId ?? null,
            onHandQty,
            minStockLevel,
            maxStockLevel,
            reorderPoint,
            unitCost,
          },
          create: {
            sku,
            title: String(req.body?.title || sku),
            category: String(req.body?.category || ''),
            productId: req.body?.productId || null,
            onHandQty,
            minStockLevel,
            maxStockLevel,
            reorderPoint,
            unitCost,
          },
        });
        const delta = onHandQty - (existing?.onHandQty || 0);
        if (delta !== 0 || !existing) {
          await tx.commerceInventoryLedger.create({
            data: {
              sku,
              movementType: existing ? 'ADJUSTMENT' : 'INITIAL_STOCK',
              qtyDelta: delta,
              actor: req.user?.username || 'ADMIN',
              note: String(req.body?.note || 'SKU inventory initialized/updated'),
            },
          });
        }
        return saved;
      });
      return res.status(201).json(jsonSafe({ ok: true, item }));
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to upsert inventory item' });
    }
  });

  router.post('/commerce/ops/inventory/adjust', requireCommerceWorkspaceAuth, requirePermission('inventory'), noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const sku = String(req.body?.sku || '').trim();
      const onHandDelta = Number(req.body?.onHandDelta || 0);
      const damagedDelta = Number(req.body?.damagedDelta || 0);
      const note = String(req.body?.note || 'Manual administrator adjustment');
      if (!sku) return res.status(400).json({ error: 'sku is required' });

      const updated = await prisma.$transaction(async (tx) => {
        const cur = await tx.commerceInventoryItem.findUnique({ where: { sku } });
        if (!cur) throw new Error('SKU_NOT_FOUND');
        const nextOnHand = cur.onHandQty + onHandDelta;
        const nextDamaged = cur.damagedQty + damagedDelta;
        if (nextOnHand < cur.reservedQty + nextDamaged || nextDamaged < 0 || nextOnHand < 0) {
          throw new Error('INVALID_STOCK_LEVEL');
        }
        const saved = await tx.commerceInventoryItem.update({
          where: { sku },
          data: { onHandQty: nextOnHand, damagedQty: nextDamaged },
        });
        await tx.commerceInventoryLedger.create({
          data: {
            sku,
            movementType: damagedDelta !== 0 ? 'DAMAGED' : 'ADJUSTMENT',
            qtyDelta: onHandDelta,
            damagedDelta,
            actor: req.user?.username || 'ADMIN',
            note,
          },
        });
        return saved;
      });
      return res.json(jsonSafe({ ok: true, item: updated }));
    } catch (err: any) {
      if (err?.message === 'SKU_NOT_FOUND') return res.status(404).json({ error: 'SKU not found' });
      if (err?.message === 'INVALID_STOCK_LEVEL') return res.status(409).json({ error: 'Adjustment violates reserved or damaged stock bounds' });
      return res.status(500).json({ error: err?.message || 'Stock adjustment failed' });
    }
  });

  // Guarded atomic stock reservation & release (prevents concurrent overselling)
  router.post('/commerce/ops/inventory/reserve', requireCommerceWorkspaceAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const sku = String(req.body?.sku || '').trim();
      const qty = Math.max(1, Number(req.body?.qty || 1));
      const referenceId = String(req.body?.orderId || req.body?.referenceId || '');
      if (!sku) return res.status(400).json({ error: 'sku is required' });

      const item = await prisma.$transaction(async (tx) => {
        const affected = await tx.$executeRaw`
          UPDATE commerce_inventory_items
          SET reserved_qty = reserved_qty + ${qty}, updated_at = NOW()
          WHERE sku = ${sku} AND (on_hand_qty - reserved_qty - damaged_qty) >= ${qty}
        `;
        if (affected === 0) {
          const cur = await tx.commerceInventoryItem.findUnique({ where: { sku } });
          if (!cur) throw new Error('SKU_NOT_FOUND');
          throw new Error('INSUFFICIENT_AVAILABLE_STOCK');
        }
        const saved = await tx.commerceInventoryItem.findUniqueOrThrow({ where: { sku } });
        await tx.commerceInventoryLedger.create({
          data: {
            sku,
            movementType: 'RESERVATION',
            qtyDelta: 0,
            reservedDelta: qty,
            referenceId,
            actor: req.user?.username || 'SYSTEM',
            note: `Reserved ${qty} units`,
          },
        });
        return saved;
      });
      return res.json(jsonSafe({ ok: true, item }));
    } catch (err: any) {
      if (err?.message === 'SKU_NOT_FOUND') return res.status(404).json({ error: 'SKU not found' });
      if (err?.message === 'INSUFFICIENT_AVAILABLE_STOCK') return res.status(409).json({ error: 'Insufficient available stock for reservation' });
      return res.status(500).json({ error: err?.message || 'Reservation failed' });
    }
  });

  router.post('/commerce/ops/inventory/release', requireCommerceWorkspaceAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const sku = String(req.body?.sku || '').trim();
      const qty = Math.max(1, Number(req.body?.qty || 1));
      const referenceId = String(req.body?.orderId || req.body?.referenceId || '');
      const item = await prisma.$transaction(async (tx) => {
        const cur = await tx.commerceInventoryItem.findUnique({ where: { sku } });
        if (!cur) throw new Error('SKU_NOT_FOUND');
        const releaseQty = Math.min(qty, cur.reservedQty);
        const saved = await tx.commerceInventoryItem.update({
          where: { sku },
          data: { reservedQty: { decrement: releaseQty } },
        });
        await tx.commerceInventoryLedger.create({
          data: {
            sku,
            movementType: 'RELEASE',
            qtyDelta: 0,
            reservedDelta: -releaseQty,
            referenceId,
            actor: req.user?.username || 'SYSTEM',
            note: `Released ${releaseQty} reserved units`,
          },
        });
        return saved;
      });
      return res.json(jsonSafe({ ok: true, item }));
    } catch (err: any) {
      if (err?.message === 'SKU_NOT_FOUND') return res.status(404).json({ error: 'SKU not found' });
      return res.status(500).json({ error: err?.message || 'Release failed' });
    }
  });

  // ── 3. PRODUCT LISTING HEALTH ─────────────────────────────────────────────
  router.get('/commerce/ops/listing-health', requireCommerceWorkspaceAuth, noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const [products, invItems] = await Promise.all([
        prisma.catalogProduct.findMany({ include: { variants: true, gallery: true } }),
        prisma.commerceInventoryItem.findMany(),
      ]);
      const invBySku = new Map(invItems.map((i) => [i.sku, Math.max(0, i.onHandQty - i.reservedQty - i.damagedQty)]));

      const issues: any[] = [];
      for (const p of products) {
        const prodIssues: string[] = [];
        if (!p.mainImage) prodIssues.push('Missing primary image');
        if (!p.gallery || p.gallery.length === 0) prodIssues.push('Missing gallery images');
        if (!p.description || p.description.trim().length < 10) prodIssues.push('Missing or short description');
        if (Number(p.price) <= 0) prodIssues.push('Missing selling price');
        if (p.mrp && Number(p.mrp) > 0 && Number(p.mrp) < Number(p.price)) prodIssues.push('Invalid MRP (< selling price)');
        if (!p.variants || p.variants.length === 0) prodIssues.push('Missing variants');
        const avail = invBySku.get(p.sku) ?? 0;
        if (avail === 0) prodIssues.push('Zero available stock');
        if (!p.isActive && avail > 0) prodIssues.push('Inactive product with stock');
        if (p.publicationStatus !== 'PUBLISHED') prodIssues.push(`Unpublished (${p.publicationStatus})`);

        if (prodIssues.length > 0) {
          issues.push({
            productId: p.productId,
            sku: p.sku,
            name: p.name,
            publicationStatus: p.publicationStatus,
            issues: prodIssues,
          });
        }
      }
      return res.json({ totalProducts: products.length, issuesCount: issues.length, listings: issues });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to compute listing health' });
    }
  });

  // ── 4. INBOUND INVENTORY & PARTIAL RECEIVING ──────────────────────────────
  router.get('/commerce/ops/inbound', requireCommerceWorkspaceAuth, noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const shipments = await prisma.commerceInboundShipment.findMany({
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
    return res.json(jsonSafe({ shipments }));
  });

  router.post('/commerce/ops/inbound', requireCommerceWorkspaceAuth, requirePermission('inventory'), noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const supplierName = String(req.body?.supplierName || '').trim();
      const items = Array.isArray(req.body?.items) ? req.body.items : [];
      if (!supplierName || items.length === 0) {
        return res.status(400).json({ error: 'supplierName and at least one item are required' });
      }
      const shipmentId = `INB-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const poNumber = String(req.body?.poNumber || `PO-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`);
      const shipment = await prisma.commerceInboundShipment.create({
        data: {
          shipmentId,
          poNumber,
          supplierName,
          status: String(req.body?.status || 'ORDERED'),
          expectedDate: req.body?.expectedDate ? new Date(req.body.expectedDate) : null,
          notes: String(req.body?.notes || ''),
          createdBy: req.user?.username || 'ADMIN',
          items: {
            create: items.map((it: any) => ({
              sku: String(it.sku),
              productId: it.productId || null,
              productName: String(it.productName || it.sku),
              orderedQty: Math.max(1, Number(it.orderedQty || 1)),
              purchasePrice: Math.max(0, Number(it.purchasePrice || 0)),
            })),
          },
        },
        include: { items: true },
      });
      return res.status(201).json(jsonSafe({ ok: true, shipment }));
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to create inbound shipment' });
    }
  });

  router.patch('/commerce/ops/inbound/:shipmentId/receive', requireCommerceWorkspaceAuth, requirePermission('inventory'), noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const shipmentId = String(req.params.shipmentId);
      const receipts = Array.isArray(req.body?.items) ? req.body.items : [];
      const explicitStatus = req.body?.status ? String(req.body.status).toUpperCase() : '';
      if (explicitStatus && !(INBOUND_STATUSES as readonly string[]).includes(explicitStatus)) {
        return res.status(400).json({ error: `Invalid inbound status: ${explicitStatus}` });
      }

      const updated = await prisma.$transaction(async (tx) => {
        const shipment = await tx.commerceInboundShipment.findUnique({
          where: { shipmentId },
          include: { items: true },
        });
        if (!shipment) throw new Error('SHIPMENT_NOT_FOUND');

        for (const r of receipts) {
          const item = shipment.items.find((i) => i.sku === String(r.sku));
          if (!item) continue;
          const acceptedDelta = Math.max(0, Number(r.acceptedQty || 0));
          const damagedDelta = Math.max(0, Number(r.damagedQty || 0));
          const rejectedDelta = Math.max(0, Number(r.rejectedQty || 0));
          const receivedDelta = acceptedDelta + damagedDelta + rejectedDelta;

          await tx.commerceInboundShipmentItem.update({
            where: { id: item.id },
            data: {
              receivedQty: { increment: receivedDelta },
              acceptedQty: { increment: acceptedDelta },
              damagedQty: { increment: damagedDelta },
              rejectedQty: { increment: rejectedDelta },
              inspectionNotes: String(r.inspectionNotes || item.inspectionNotes || ''),
            },
          });

          if (acceptedDelta > 0 || damagedDelta > 0) {
            await tx.commerceInventoryItem.upsert({
              where: { sku: item.sku },
              update: {
                onHandQty: { increment: acceptedDelta + damagedDelta },
                damagedQty: { increment: damagedDelta },
                stockReceivedAt: new Date(),
              },
              create: {
                sku: item.sku,
                productId: item.productId,
                title: item.productName || item.sku,
                onHandQty: acceptedDelta + damagedDelta,
                damagedQty: damagedDelta,
                unitCost: item.purchasePrice,
              },
            });
            await tx.commerceInventoryLedger.create({
              data: {
                sku: item.sku,
                movementType: 'INBOUND_ACCEPTED',
                qtyDelta: acceptedDelta + damagedDelta,
                damagedDelta,
                referenceId: shipmentId,
                actor: req.user?.username || 'ADMIN',
                note: `Inbound PO ${shipment.poNumber}: accepted ${acceptedDelta}, damaged ${damagedDelta}, rejected ${rejectedDelta}`,
              },
            });
          }
        }

        const refreshedItems = await tx.commerceInboundShipmentItem.findMany({ where: { shipmentId } });
        const allProcessed =
          refreshedItems.length > 0 &&
          refreshedItems.every((it) => it.receivedQty >= it.orderedQty);
        const computedStatus = explicitStatus || (allProcessed ? 'RECEIVED' : 'PARTIALLY_RECEIVED');

        return tx.commerceInboundShipment.update({
          where: { shipmentId },
          data: { status: computedStatus },
          include: { items: true },
        });
      });

      return res.json(jsonSafe({ ok: true, shipment: updated }));
    } catch (err: any) {
      if (err?.message === 'SHIPMENT_NOT_FOUND') return res.status(404).json({ error: 'Inbound shipment not found' });
      return res.status(500).json({ error: err?.message || 'Inbound receive failed' });
    }
  });

  // ── 5. FULFILMENT & SHIPMENTS ─────────────────────────────────────────────
  router.get('/commerce/ops/fulfilment', requireCommerceWorkspaceAuth, noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const shipments = await prisma.commerceShipment.findMany({ orderBy: { updatedAt: 'desc' } });
    return res.json(jsonSafe({ shipments }));
  });

  router.post('/commerce/ops/fulfilment', requireCommerceWorkspaceAuth, requirePermission('update'), noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const orderId = String(req.body?.orderId || '').trim();
      if (!orderId) return res.status(400).json({ error: 'orderId is required' });
      const shipmentId = `SHP-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const shipment = await prisma.commerceShipment.create({
        data: {
          shipmentId,
          orderId,
          fulfillmentPath: String(req.body?.fulfillmentPath || 'GCG_FULFILLED'),
          fulfillmentStatus: String(req.body?.fulfillmentStatus || 'PICKING'),
          carrier: String(req.body?.carrier || ''),
          trackingNumber: String(req.body?.trackingNumber || ''),
          updatedBy: req.user?.username || 'ADMIN',
        },
      });
      return res.status(201).json(jsonSafe({ ok: true, shipment }));
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to create shipment' });
    }
  });

  router.patch('/commerce/ops/fulfilment/:shipmentId', requireCommerceWorkspaceAuth, requirePermission('update'), noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const shipmentId = String(req.params.shipmentId);
      const fulfillmentStatus = String(req.body?.fulfillmentStatus || '').toUpperCase();
      if (fulfillmentStatus && !(FULFILLMENT_STATUSES as readonly string[]).includes(fulfillmentStatus)) {
        return res.status(400).json({ error: `Invalid fulfillmentStatus: ${fulfillmentStatus}` });
      }
      const updated = await prisma.commerceShipment.update({
        where: { shipmentId },
        data: {
          ...(fulfillmentStatus ? { fulfillmentStatus } : {}),
          ...(req.body?.carrier !== undefined ? { carrier: String(req.body.carrier) } : {}),
          ...(req.body?.trackingNumber !== undefined ? { trackingNumber: String(req.body.trackingNumber) } : {}),
          ...(req.body?.exceptionNote !== undefined ? { exceptionNote: String(req.body.exceptionNote) } : {}),
          ...(fulfillmentStatus === 'SHIPPED' ? { dispatchedAt: new Date() } : {}),
          ...(fulfillmentStatus === 'DELIVERED' ? { deliveredAt: new Date() } : {}),
          updatedBy: req.user?.username || 'ADMIN',
        },
      });
      if (fulfillmentStatus === 'SHIPPED' || fulfillmentStatus === 'DELIVERED') {
        const commOrd = await prisma.commerceOrder
          .update({
            where: { orderId: updated.orderId },
            data: { status: fulfillmentStatus === 'SHIPPED' ? 'DISPATCHED' : 'DELIVERED' },
          })
          .catch(() => null);

        if (commOrd?.customerPhone) {
          if (fulfillmentStatus === 'SHIPPED') {
            void notifyOrderDispatched({
              orderId: commOrd.orderId,
              orderNumber: commOrd.orderNumber || commOrd.orderId,
              customerId: commOrd.customerId,
              customerName: commOrd.customerName,
              customerPhone: commOrd.customerPhone,
              courierName: updated.carrier || undefined,
              trackingId: updated.trackingNumber || undefined,
              sourceTag: 'COMMERCE_SHIPMENT',
            }).catch(() => {});
          } else {
            void notifyOrderDelivered({
              orderId: commOrd.orderId,
              orderNumber: commOrd.orderNumber || commOrd.orderId,
              customerId: commOrd.customerId,
              customerName: commOrd.customerName,
              customerPhone: commOrd.customerPhone,
              sourceTag: 'COMMERCE_SHIPMENT',
            }).catch(() => {});
          }
        }
      }
      return res.json(jsonSafe({ ok: true, shipment: updated }));
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to update shipment' });
    }
  });

  // ── 6. RETURNS & REFUNDS ──────────────────────────────────────────────────
  router.get('/commerce/ops/returns', requireCommerceWorkspaceAuth, noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const returns = await prisma.commerceReturn.findMany({
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
    return res.json(jsonSafe({ returns }));
  });

  router.post('/commerce/ops/returns', requireCommerceWorkspaceAuth, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const orderId = String(req.body?.orderId || '').trim();
      const items = Array.isArray(req.body?.items) ? req.body.items : [];
      if (!orderId || items.length === 0) return res.status(400).json({ error: 'orderId and items are required' });
      const returnId = `RET-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const ret = await prisma.commerceReturn.create({
        data: {
          returnId,
          orderId,
          status: 'REQUESTED',
          reason: String(req.body?.reason || ''),
          customerNotes: String(req.body?.customerNotes || ''),
          refundAmount: Math.max(0, Number(req.body?.refundAmount || 0)),
          handledBy: req.user?.username || 'ADMIN',
          items: {
            create: items.map((it: any) => ({
              sku: String(it.sku),
              quantity: Math.max(1, Number(it.quantity || 1)),
              condition: String(it.condition || 'UNINSPECTED'),
            })),
          },
        },
        include: { items: true },
      });
      return res.status(201).json(jsonSafe({ ok: true, ret }));
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to create return request' });
    }
  });

  router.patch('/commerce/ops/returns/:returnId', requireCommerceWorkspaceAuth, requirePermission('update'), noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const returnId = String(req.params.returnId);
      const nextStatus = String(req.body?.status || '').toUpperCase();
      if (nextStatus && !(RETURN_STATUSES as readonly string[]).includes(nextStatus)) {
        return res.status(400).json({ error: `Invalid return status: ${nextStatus}` });
      }

      const updated = await prisma.$transaction(async (tx) => {
        const cur = await tx.commerceReturn.findUnique({ where: { returnId }, include: { items: true } });
        if (!cur) throw new Error('RETURN_NOT_FOUND');

        const restockApproved = req.body?.restockApproved !== undefined ? Boolean(req.body.restockApproved) : cur.restockApproved;
        if (restockApproved && !cur.restockApproved && ['ACCEPTED', 'REFUNDED', 'CLOSED'].includes(nextStatus || cur.status)) {
          for (const it of cur.items) {
            await tx.commerceInventoryItem.upsert({
              where: { sku: it.sku },
              update: { onHandQty: { increment: it.quantity } },
              create: { sku: it.sku, title: it.sku, onHandQty: it.quantity },
            });
            await tx.commerceInventoryLedger.create({
              data: {
                sku: it.sku,
                movementType: 'RETURN_RESTOCK',
                qtyDelta: it.quantity,
                referenceId: returnId,
                actor: req.user?.username || 'ADMIN',
                note: `Sellable return approved for restock (${returnId})`,
              },
            });
          }
        }

        const refundAmount = req.body?.refundAmount !== undefined ? Number(req.body.refundAmount) : Number(cur.refundAmount);
        if (nextStatus === 'REFUNDED' && cur.status !== 'REFUNDED' && refundAmount > 0) {
          await tx.commerceRefund.create({
            data: {
              refundId: `CREF-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
              orderId: cur.orderId,
              amount: refundAmount,
              reason: cur.reason || 'Return refund',
              status: 'PROCESSED',
            },
          });
        }

        return tx.commerceReturn.update({
          where: { returnId },
          data: {
            ...(nextStatus ? { status: nextStatus } : {}),
            ...(req.body?.receivedCondition !== undefined ? { receivedCondition: String(req.body.receivedCondition) } : {}),
            ...(req.body?.inspectionResult !== undefined ? { inspectionResult: String(req.body.inspectionResult) } : {}),
            restockApproved,
            refundAmount,
            ...(req.body?.refundTxnId !== undefined ? { refundTxnId: String(req.body.refundTxnId) } : {}),
            handledBy: req.user?.username || 'ADMIN',
          },
          include: { items: true },
        });
      });

      return res.json(jsonSafe({ ok: true, ret: updated }));
    } catch (err: any) {
      if (err?.message === 'RETURN_NOT_FOUND') return res.status(404).json({ error: 'Return record not found' });
      return res.status(500).json({ error: err?.message || 'Failed to update return' });
    }
  });

  // ── 7. GATEWAY SETTLEMENTS & REPORTS ──────────────────────────────────────
  router.get('/commerce/ops/settlements', requireCommerceWorkspaceAuth, noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const settlements = await prisma.commerceGatewaySettlement.findMany({ orderBy: { settledAt: 'desc' } });
    return res.json(jsonSafe({ settlements }));
  });

  router.post('/commerce/ops/settlements', requireCommerceWorkspaceAuth, requirePermission('financial'), noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const grossAmount = Math.max(0, Number(req.body?.grossAmount || 0));
    const feeAmount = Math.max(0, Number(req.body?.feeAmount || 0));
    const netSettled = Math.max(0, grossAmount - feeAmount);
    const settlement = await prisma.commerceGatewaySettlement.create({
      data: {
        settlementId: `SET-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        gateway: String(req.body?.gateway || 'RAZORPAY'),
        grossAmount,
        feeAmount,
        netSettled,
        status: String(req.body?.status || 'SETTLED'),
        referenceNotes: String(req.body?.referenceNotes || ''),
      },
    });
    return res.status(201).json(jsonSafe({ ok: true, settlement }));
  });

  router.get('/commerce/ops/reports', requireCommerceWorkspaceAuth, noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const [orders, payments, refunds, settlements, returns, shipments, inventory] = await Promise.all([
      prisma.commerceOrder.findMany(),
      prisma.commercePayment.findMany(),
      prisma.commerceRefund.findMany(),
      prisma.commerceGatewaySettlement.findMany(),
      prisma.commerceReturn.findMany(),
      prisma.commerceShipment.findMany(),
      prisma.commerceInventoryItem.findMany(),
    ]);
    return res.json(
      jsonSafe({
        sales: {
          orderCount: orders.length,
          grossOrderValue: orders.reduce((s, o) => s + Number(o.totalAmount), 0),
          discounts: orders.reduce((s, o) => s + Number(o.discountAmount), 0),
        },
        inventory: {
          totalSkus: inventory.length,
          totalAvailableUnits: inventory.reduce((s, i) => s + Math.max(0, i.onHandQty - i.reservedQty - i.damagedQty), 0),
          valuation: inventory.reduce((s, i) => s + Math.max(0, i.onHandQty - i.reservedQty - i.damagedQty) * Number(i.unitCost), 0),
        },
        operations: {
          totalShipments: shipments.length,
          deliveredShipments: shipments.filter((s) => s.fulfillmentStatus === 'DELIVERED').length,
          totalReturns: returns.length,
          returnRatePct: orders.length > 0 ? Math.round((returns.length / orders.length) * 1000) / 10 : 0,
        },
        financial: {
          collected: payments.reduce((s, p) => s + Number(p.amount), 0),
          settled: settlements.filter((x) => x.status === 'SETTLED').reduce((s, x) => s + Number(x.netSettled), 0),
          refunded: refunds.reduce((s, r) => s + Number(r.amount), 0),
        },
      })
    );
  });

  // ── 7B. REVIEWS & RATINGS MODERATION ──────────────────────────────────────
  router.get('/commerce/ops/reviews', requireCommerceWorkspaceAuth, noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const reviews = await prisma.productReview.findMany({
      include: { product: { select: { name: true, sku: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const published = reviews.filter((r) => r.moderationStatus === 'APPROVED');
    const averageRating =
      published.length > 0
        ? Math.round((published.reduce((s, r) => s + r.rating, 0) / published.length) * 10) / 10
        : 0;
    return res.json(
      jsonSafe({
        averageRating,
        totalPublished: published.length,
        pendingModeration: reviews.filter((r) => r.moderationStatus === 'PENDING').length,
        reviews,
      }),
    );
  });

  router.patch('/commerce/ops/reviews/:reviewId', requireCommerceWorkspaceAuth, requirePermission('update'), noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const reviewId = String(req.params.reviewId);
    const nextStatus = String(req.body?.moderationStatus || '').toUpperCase();
    if (!['APPROVED', 'REJECTED', 'HIDDEN', 'PENDING'].includes(nextStatus)) {
      return res.status(400).json({ error: `Invalid moderationStatus: ${nextStatus}` });
    }
    const updated = await prisma.productReview.update({
      where: { reviewId },
      data: {
        moderationStatus: nextStatus,
        moderatedBy: req.user?.username || 'ADMIN',
        moderatedAt: new Date(),
      },
    });
    return res.json(jsonSafe({ ok: true, review: updated }));
  });

  // ── 8. OWNER CONSOLIDATED REPORT (Separate + Combined, No Duplication) ───
  router.get('/owner/consolidated-report', requireAuth, requireStaff, requirePermission('financial'), noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const [erpPayments, erpExpenses, commercePayments, commerceRefunds, commerceExpenses, handoffs] = await Promise.all([
      prisma.payment.findMany(),
      prisma.erpExpense.findMany(),
      prisma.commercePayment.findMany(),
      prisma.commerceRefund.findMany(),
      prisma.commerceExpense.findMany(),
      prisma.erpCommerceHandoff.count(),
    ]);
    const erpCollected = erpPayments.reduce((s, p) => s + Number(p.amount), 0);
    const erpExpenseTotal = erpExpenses.reduce((s, e) => s + Number(e.amount), 0);
    const erpNet = erpCollected - erpExpenseTotal;

    const commerceCollected = commercePayments.reduce((s, p) => s + Number(p.amount), 0);
    const commerceRefundTotal = commerceRefunds.reduce((s, r) => s + Number(r.amount), 0);
    const commerceExpenseTotal = commerceExpenses.reduce((s, e) => s + Number(e.amount), 0);
    const commerceNet = commerceCollected - commerceRefundTotal - commerceExpenseTotal;

    return res.json(
      jsonSafe({
        walkInErp: { collected: erpCollected, expenses: erpExpenseTotal, net: erpNet },
        ecommerce: { collected: commerceCollected, refunds: commerceRefundTotal, expenses: commerceExpenseTotal, net: commerceNet },
        combined: {
          grossCollected: erpCollected + commerceCollected,
          totalExpenses: erpExpenseTotal + commerceExpenseTotal,
          totalRefunds: commerceRefundTotal,
          combinedNet: erpNet + commerceNet,
        },
        transferredProductionJobsCount: handoffs,
        duplicationExcluded: true,
      }),
    );
  });

  // ── 9. READY-TO-WEAR BULK PRICING & VARIANT STOCK MANAGEMENT ─────────────
  router.get(
    '/commerce/admin/catalog/bulk-pricing',
    requireCommerceWorkspaceAuth,
    requirePermission('read'),
    noCache,
    async (_req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const products = await prisma.catalogProduct.findMany({
          include: { variants: true },
          orderBy: [{ categoryName: 'asc' }, { name: 'asc' }],
        });
        return res.json(
          jsonSafe({
            ok: true,
            products: products.map((p) => ({
              productId: p.productId,
              sku: p.sku,
              name: p.name,
              categoryName: p.categoryName,
              price: Number(p.price || 0),
              mrp: p.mrp !== null && p.mrp !== undefined ? Number(p.mrp) : null,
              availability: p.availability,
              customizable: Boolean(p.customizable),
              publicationStatus: p.publicationStatus,
              variants: (p.variants || []).map((v) => ({
                sku: v.sku,
                size: v.size,
                color: v.color,
                stock: Number(v.stock || 0),
                priceAdjustment: Number(v.priceAdjustment || 0),
                availability: v.availability,
              })),
            })),
          })
        );
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to load catalog pricing sheet' });
      }
    }
  );

  router.post(
    '/commerce/admin/catalog/bulk-pricing',
    requireCommerceWorkspaceAuth,
    requirePermission('update'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const updates = Array.isArray(req.body?.updates) ? req.body.updates : [];
        if (updates.length === 0) {
          return res.status(400).json({ error: 'updates array with at least one product entry is required.' });
        }

        const VALID_AVAILABILITY = new Set(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'MADE_TO_ORDER']);
        const results: any[] = [];

        for (const entry of updates) {
          const productId = entry?.productId ? String(entry.productId).trim() : '';
          const skuLookup = entry?.sku ? String(entry.sku).trim() : '';
          if (!productId && !skuLookup) {
            return res.status(400).json({ error: 'Each update requires productId or sku.' });
          }

          const price = Number(entry?.price);
          if (!Number.isFinite(price) || price < 0) {
            return res.status(400).json({ error: `Invalid selling price for ${productId || skuLookup}. Must be >= 0.` });
          }

          const mrp = entry?.mrp !== undefined && entry?.mrp !== null && entry?.mrp !== '' ? Number(entry.mrp) : null;
          if (mrp !== null && (!Number.isFinite(mrp) || mrp < 0 || (mrp > 0 && mrp < price))) {
            return res.status(400).json({ error: `Invalid MRP for ${productId || skuLookup}: MRP must be >= selling price.` });
          }

          const availability = entry?.availability ? String(entry.availability).toUpperCase() : undefined;
          if (availability && !VALID_AVAILABILITY.has(availability)) {
            return res.status(400).json({ error: `Invalid availability status: ${availability}` });
          }

          const existing = await prisma.catalogProduct.findFirst({
            where: productId ? { productId } : { sku: skuLookup },
            include: { variants: true },
          });
          if (!existing) {
            return res.status(404).json({ error: `Catalog product not found: ${productId || skuLookup}` });
          }

          const effectiveAvailability = availability || existing.availability;
          const isCustomQuoteAllowed =
            effectiveAvailability === 'MADE_TO_ORDER' || entry?.customQuote === true;
          if (price === 0 && !isCustomQuoteAllowed) {
            return res.status(400).json({
              error: `Selling price ₹0 for ${existing.sku} is only valid in Custom Quote / MADE_TO_ORDER mode.`,
            });
          }

          const rawVariants = Array.isArray(entry?.variants) ? entry.variants : null;
          if (rawVariants) {
            for (const v of rawVariants) {
              if (!v?.size || String(v.size).trim().length === 0) {
                return res.status(400).json({ error: `Variant size is required for ${existing.productId}.` });
              }
              const stockVal = Number(v.stock ?? 0);
              if (!Number.isFinite(stockVal) || stockVal < 0) {
                return res.status(400).json({ error: `Variant stock must be >= 0 for ${existing.productId} (${v.size}).` });
              }
            }
          }

          const updatedProduct = await prisma.$transaction(async (tx) => {
            const p = await tx.catalogProduct.update({
              where: { productId: existing.productId },
              data: {
                price: Math.round(price * 100) / 100,
                ...(mrp !== null ? { mrp: Math.round(mrp * 100) / 100 } : {}),
                ...(availability ? { availability: availability as any } : {}),
              },
            });

            let totalVariantStock: number | null = null;
            if (rawVariants) {
              totalVariantStock = 0;
              for (const v of rawVariants) {
                const size = String(v.size).trim().slice(0, 32);
                const color = String(v.color || 'Standard').trim().slice(0, 48);
                const stock = Math.max(0, Math.floor(Number(v.stock || 0)));
                totalVariantStock += stock;
                const variantSku = String(
                  v.sku || `${existing.sku}-${size}-${color}`.replace(/[^A-Za-z0-9-_]/g, '').toUpperCase()
                ).slice(0, 64);
                const varAvail = v.availability && VALID_AVAILABILITY.has(String(v.availability).toUpperCase())
                  ? String(v.availability).toUpperCase()
                  : stock > 0
                  ? 'IN_STOCK'
                  : 'OUT_OF_STOCK';
                const priceAdj = Number.isFinite(Number(v.priceAdjustment)) ? Number(v.priceAdjustment) : 0;

                await tx.productVariant.upsert({
                  where: { productId_sku: { productId: existing.productId, sku: variantSku } },
                  create: {
                    productId: existing.productId,
                    sku: variantSku,
                    size,
                    color,
                    stock,
                    availability: varAvail as any,
                    priceAdjustment: priceAdj,
                  },
                  update: {
                    size,
                    color,
                    stock,
                    availability: varAvail as any,
                    priceAdjustment: priceAdj,
                  },
                });
              }

              await tx.commerceInventoryItem.upsert({
                where: { sku: existing.sku },
                create: {
                  sku: existing.sku,
                  productId: existing.productId,
                  title: existing.name,
                  category: existing.categoryName,
                  onHandQty: totalVariantStock,
                  reservedQty: 0,
                  damagedQty: 0,
                },
                update: {
                  onHandQty: totalVariantStock,
                },
              });
            }

            return {
              productId: p.productId,
              sku: p.sku,
              price: Number(p.price),
              mrp: p.mrp ? Number(p.mrp) : null,
              availability: p.availability,
              totalVariantStock,
            };
          });

          results.push(updatedProduct);
        }

        invalidatePublicCache();
        return res.json(jsonSafe({ ok: true, updatedCount: results.length, results }));
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to apply bulk pricing update' });
      }
    }
  );

  return router;
}
