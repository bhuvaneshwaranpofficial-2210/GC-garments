import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { getPrisma } from '../prisma';
import {
  AuthenticatedRequest,
  createRateLimiter,
  requireAuth,
  requireStaff,
  requirePermission,
} from '../middleware/auth';
import { requireCommerceWorkspaceAuth } from '../middleware/commerceAuth';
import { upsertOrderRecord } from '../repositories/orderRepository';
import {
  dispatchTransactionalEmail,
  renderBrandedEmailHtml,
} from '../services/emailOtpService';

const VALID_COMMERCE_ORDER_STATUSES = [
  'NEW',
  'PENDING_REVIEW',
  'UNDER_REVIEW',
  'AWAITING_CUSTOMER_INFO',
  'AWAITING_PAYMENT',
  'CONFIRMED',
  'READY_FOR_ERP',
  'PAYMENT_PENDING',
  'PARTIALLY_PAID',
  'PAID',
  'PROCESSING',
  'SENT_TO_ERP',
  'READY_FOR_DISPATCH',
  'DISPATCHED',
  'DELIVERED',
  'REJECTED',
  'CANCELLED',
  'REFUNDED',
] as const;

const VALID_PRODUCTION_STATUSES = [
  'AWAITING_CUTTING',
  'CUTTING_REVIEW',
  'READY_FOR_CUTTING',
  'CUTTING_ASSIGNED',
  'CUTTING_IN_PROGRESS',
  'CUTTING_STARTED',
  'CUTTING_COMPLETED',
  'CUTTING_ISSUE',
  'AWAITING_CLARIFICATION',
  'MATERIAL_RECEIVED',
  'STITCHING_STARTED',
  'READY_FOR_QC',
  'QC_PASSED',
  'READY_FOR_DISPATCH',
  'DISPATCHED',
  'DELIVERED',
  'PRODUCTION_ON_HOLD',
] as const;

export function createCommerceRouter(isDbConnected: () => boolean): Router {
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

  const publicCommerceLimiter = createRateLimiter(15, 10 * 60 * 1000);

  // ── 1. PUBLIC COMMERCE REGISTRATION & CHECKOUT (Strictly Commerce-Only) ───
  router.post('/commerce/public/register', publicCommerceLimiter, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const customerName = String(req.body?.customerName || req.body?.name || '').trim();
      const primaryPhone = String(req.body?.primaryPhone || req.body?.phone || '').trim();
      const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : null;
      if (!customerName || !primaryPhone) {
        return res.status(400).json({ error: 'customerName and primaryPhone are required' });
      }

      const existing = await prisma.commerceCustomer.findUnique({
        where: { primaryPhone },
        select: { customerId: true, customerName: true, primaryPhone: true, isActive: true },
      });
      if (existing) {
        // Never expose passwordHash, email, or tokenVersion on unauthenticated lookup
        return res.status(200).json({
          ok: true,
          customer: {
            customerId: existing.customerId,
            customerName: existing.customerName,
            primaryPhone: existing.primaryPhone,
          },
          existing: true,
        });
      }

      const customerId = `CC-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const customer = await prisma.commerceCustomer.create({
        data: {
          customerId,
          customerName,
          primaryPhone,
          email,
          phones: { create: [{ phone: primaryPhone, label: 'PRIMARY' }] },
          history: {
            create: [{ eventType: 'REGISTERED', note: 'Online storefront customer registration' }],
          },
        },
        select: { customerId: true, customerName: true, primaryPhone: true, email: true, isActive: true },
      });
      return res.status(201).json({ ok: true, customer });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Commerce registration failed' });
    }
  });

  router.post('/commerce/public/orders', publicCommerceLimiter, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const customerName = String(req.body?.customerName || '').trim();
      const customerPhone = String(req.body?.customerPhone || req.body?.primaryPhone || '').trim();
      const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : null;
      const items = Array.isArray(req.body?.items) ? req.body.items : [];
      const shippingAddress = String(req.body?.deliveryAddress || req.body?.address || '').trim();
      const city = String(req.body?.city || '').trim();
      const state = String(req.body?.state || '').trim();
      const pinCode = String(req.body?.pinCode || '').trim();
      // Security (S1): Never trust client-supplied advanceAmount or discountAmount on unverified public checkout.
      // Orders always start PAYMENT_PENDING with 0 paid until verified by Razorpay signature/webhook.
      const advanceAmount = 0;
      const shippingFee = Math.max(0, Number(req.body?.shippingFee || 0));
      const discountAmount = 0;
      const specialInstructions = String(req.body?.specialInstructions || '');
      const idempotencyKey = req.body?.idempotencyKey ? String(req.body.idempotencyKey) : null;

      if (!customerName || !customerPhone || items.length === 0) {
        return res.status(400).json({ error: 'customerName, customerPhone, and at least one item are required' });
      }

      if (idempotencyKey) {
        const dup = await prisma.commerceOrder.findUnique({ where: { idempotencyKey } });
        if (dup) return res.status(200).json({ ok: true, order: dup, deduplicated: true });
      }

      // Rapid-duplicate guard (same phone within 60s with identical item count)
      const recentSamePhone = await prisma.commerceOrder.findFirst({
        where: {
          customerPhone,
          createdAt: { gte: new Date(Date.now() - 60_000) },
        },
        include: { items: true, addresses: true, payments: true },
        orderBy: { createdAt: 'desc' },
      });
      if (recentSamePhone && recentSamePhone.items.length === items.length) {
        return res.status(200).json({ ok: true, order: recentSamePhone, deduplicated: true });
      }

      const result = await prisma.$transaction(async (tx) => {
        let cust = await tx.commerceCustomer.findUnique({ where: { primaryPhone: customerPhone } });
        if (!cust) {
          cust = await tx.commerceCustomer.create({
            data: {
              customerId: `CC-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
              customerName,
              primaryPhone: customerPhone,
              email,
              phones: { create: [{ phone: customerPhone, label: 'PRIMARY' }] },
              history: { create: [{ eventType: 'ORDER_CREATED', note: 'Created on online checkout' }] },
            },
          });
        }

        // Authoritative server-side price verification against CatalogProduct DB records
        const productIds = Array.from(
          new Set(items.map((it: any) => String(it.productId || '').trim()).filter(Boolean))
        );
        const dbProducts =
          productIds.length > 0
            ? await tx.catalogProduct.findMany({
                where: { productId: { in: productIds } },
                select: { productId: true, price: true },
              })
            : [];
        const dbPriceByProductId = new Map<string, number>(
          dbProducts.map((p: any) => [String(p.productId), Math.max(0, Number(p.price || 0))])
        );

        const itemTotal = items.reduce((sum: number, it: any) => {
          const qty = Math.max(1, Number(it.quantity || 1));
          const pid = String(it.productId || '').trim();
          const verifiedPrice =
            pid && dbPriceByProductId.has(pid) && dbPriceByProductId.get(pid)! > 0
              ? dbPriceByProductId.get(pid)!
              : Math.max(0, Number(it.unitPrice ?? it.price ?? 0));
          it.unitPrice = verifiedPrice;
          return sum + qty * verifiedPrice;
        }, 0);
        const totalAmount = Math.max(0, itemTotal + shippingFee - discountAmount);
        const balanceAmount = Math.max(0, totalAmount - advanceAmount);
        const paymentStatus =
          advanceAmount <= 0 ? 'PAYMENT_PENDING' : advanceAmount >= totalAmount ? 'PAID' : 'PARTIALLY_PAID';

        const orderId = `ONL-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        const order = await tx.commerceOrder.create({
          data: {
            orderId,
            orderNumber: orderId,
            customerId: cust.customerId,
            customerName,
            customerPhone,
            status: 'NEW',
            paymentStatus,
            transferStatus: 'NOT_SENT',
            totalAmount,
            advanceAmount,
            balanceAmount,
            shippingFee,
            discountAmount,
            specialInstructions,
            idempotencyKey,
            items: {
              create: items.map((it: any) => {
                const qty = Math.max(1, Number(it.quantity || 1));
                const price = Math.max(0, Number(it.unitPrice ?? it.price ?? 0));
                return {
                  productId: it.productId || null,
                  sku: String(it.sku || ''),
                  garmentName: String(it.garmentName || it.name || 'Garment'),
                  category: String(it.category || ''),
                  size: String(it.size || ''),
                  color: String(it.color || ''),
                  quantity: qty,
                  unitPrice: price,
                  lineTotal: qty * price,
                  customization: it.customization || undefined,
                  measurements: it.measurements || undefined,
                };
              }),
            },
            addresses: shippingAddress
              ? {
                  create: [
                    {
                      recipient: customerName,
                      phone: customerPhone,
                      fullAddress: shippingAddress,
                      city,
                      state,
                      pinCode,
                    },
                  ],
                }
              : undefined,
            statusHistory: {
              create: [{ fromState: '', toState: 'NEW', actor: 'CUSTOMER', note: 'Online order placed' }],
            },
            payments:
              advanceAmount > 0
                ? {
                    create: [
                      {
                        paymentId: `CPAY-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
                        amount: advanceAmount,
                        method: String(req.body?.paymentMethod || 'ONLINE_UPI'),
                        gatewayRef: String(req.body?.gatewayRef || ''),
                        status: 'CAPTURED',
                      },
                    ],
                  }
                : undefined,
            revenueLedger:
              advanceAmount > 0
                ? {
                    create: [
                      {
                        entryId: `CREV-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
                        entryType: 'ONLINE_SALE',
                        amount: advanceAmount,
                      },
                    ],
                  }
                : undefined,
          },
          include: { items: true, addresses: true, payments: true },
        });

        return order;
      });

      return res.status(201).json(jsonSafe({ ok: true, order: result }));
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to place online order' });
    }
  });

  // ── 2. COMMERCE ADMIN WORKSPACE APIS (/api/commerce/admin/*) ──────────────
  router.get('/commerce/admin/overview', requireCommerceWorkspaceAuth, noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const [
        totalCustomers,
        totalOrders,
        confirmedOrders,
        sentToErpOrders,
        totalProducts,
        publishedProducts,
        revenueAgg,
        refundAgg,
        expenseAgg,
      ] = await Promise.all([
        prisma.commerceCustomer.count(),
        prisma.commerceOrder.count(),
        prisma.commerceOrder.count({ where: { status: 'CONFIRMED' } }),
        prisma.commerceOrder.count({ where: { transferStatus: { in: ['SENT', 'RECEIVED', 'IN_PRODUCTION', 'COMPLETED'] } } }),
        prisma.catalogProduct.count({ where: { isActive: true } }),
        prisma.catalogProduct.count({ where: { isActive: true, publicationStatus: 'PUBLISHED' } }),
        prisma.commerceRevenueLedger.aggregate({ _sum: { amount: true } }),
        prisma.commerceRefund.aggregate({ _sum: { amount: true } }),
        prisma.commerceExpense.aggregate({ _sum: { amount: true } }),
      ]);

      const grossRevenue = Number(revenueAgg._sum.amount || 0);
      const totalRefunds = Number(refundAgg._sum.amount || 0);
      const totalExpenses = Number(expenseAgg._sum.amount || 0);
      return res.json({
        totalCustomers,
        totalOrders,
        confirmedOrders,
        sentToErpOrders,
        totalProducts,
        publishedProducts,
        grossRevenue,
        totalRefunds,
        totalExpenses,
        netRevenue: grossRevenue - totalRefunds - totalExpenses,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load commerce overview' });
    }
  });

  router.get('/commerce/admin/customers', requireCommerceWorkspaceAuth, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const q = String(req.query.q || '').trim();
      const customers = await prisma.commerceCustomer.findMany({
        where: q
          ? {
              OR: [
                { customerId: { contains: q } },
                { customerName: { contains: q } },
                { primaryPhone: { contains: q } },
                { email: { contains: q } },
              ],
            }
          : undefined,
        include: {
          addresses: true,
          _count: { select: { orders: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      return res.json({ customers });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to fetch commerce customers' });
    }
  });

  router.get('/commerce/admin/orders', requireCommerceWorkspaceAuth, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const status = String(req.query.status || '').trim();
      const orders = await prisma.commerceOrder.findMany({
        where: status && status !== 'ALL' ? { status } : undefined,
        include: {
          items: true,
          addresses: true,
          payments: true,
          statusHistory: { orderBy: { createdAt: 'desc' }, take: 10 },
          fulfillment: { orderBy: { createdAt: 'desc' }, take: 10 },
        },
        orderBy: { createdAt: 'desc' },
        take: 150,
      });
      return res.json({
        orders: orders.map((o) => ({
          ...o,
          totalAmount: Number(o.totalAmount),
          advanceAmount: Number(o.advanceAmount),
          balanceAmount: Number(o.balanceAmount),
          shippingFee: Number(o.shippingFee),
          discountAmount: Number(o.discountAmount),
          items: o.items.map((i) => ({
            ...i,
            id: Number(i.id),
            unitPrice: Number(i.unitPrice),
            lineTotal: Number(i.lineTotal),
          })),
          payments: o.payments.map((p) => ({
            ...p,
            amount: Number(p.amount),
            gatewayFee: Number(p.gatewayFee),
          })),
          statusHistory: o.statusHistory.map((h) => ({ ...h, id: Number(h.id) })),
          fulfillment: o.fulfillment.map((f) => ({ ...f, id: Number(f.id) })),
          addresses: o.addresses.map((a) => ({ ...a, id: Number(a.id) })),
        })),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to fetch commerce orders' });
    }
  });

  router.patch(
    '/commerce/admin/orders/:orderId/status',
    requireCommerceWorkspaceAuth,
    requirePermission('update'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const orderId = String(req.params.orderId);
        const nextStatus = String(req.body?.status || '').toUpperCase();
        const note = String(req.body?.note || '');
        if (!(VALID_COMMERCE_ORDER_STATUSES as readonly string[]).includes(nextStatus)) {
          return res.status(400).json({ error: `Invalid commerce order status: ${nextStatus}` });
        }

        const existing = await prisma.commerceOrder.findUnique({ where: { orderId } });
        if (!existing) return res.status(404).json({ error: 'Commerce order not found' });

        const updated = await prisma.commerceOrder.update({
          where: { orderId },
          data: {
            status: nextStatus,
            version: { increment: 1 },
            statusHistory: {
              create: {
                fromState: existing.status,
                toState: nextStatus,
                actor: req.user?.username || 'ADMIN',
                note: note || `Status changed to ${nextStatus}`,
              },
            },
          },
        });
        return res.json(jsonSafe({ ok: true, order: updated }));
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to update commerce order status' });
      }
    }
  );

  // ── 3. MANUAL SEND TO ERP (Only Authorized Integration Bridge) ───────────
  router.post(
    '/commerce/admin/orders/:orderId/send-to-erp',
    requireCommerceWorkspaceAuth,
    requirePermission('commerce.transfer_to_erp'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      const orderId = String(req.params.orderId);
      const idempotencyKey =
        String(req.headers['idempotency-key'] || req.body?.idempotencyKey || `TRANSFER-${orderId}`);

      try {
        const result = await prisma.$transaction(async (tx) => {
          const order = await tx.commerceOrder.findUnique({
            where: { orderId },
            include: { items: true, addresses: true, customer: true },
          });
          if (!order) {
            return { status: 404, body: { error: 'Commerce order not found' } };
          }
          const existingHandoff = await tx.erpCommerceHandoff.findFirst({
            where: {
              OR: [{ sourceCommerceOrderId: orderId }, { idempotencyKey }],
            },
          });
          if (existingHandoff) {
            return {
              status: 409,
              body: {
                error: `Order ${orderId} has already been transferred to ERP (${existingHandoff.erpReference})`,
                handoff: { ...existingHandoff, id: Number(existingHandoff.id) },
              },
            };
          }

          if (!['CONFIRMED', 'READY_FOR_ERP'].includes(order.status)) {
            return {
              status: 400,
              body: {
                error: `Order must be CONFIRMED or READY_FOR_ERP before sending to ERP (current: ${order.status})`,
              },
            };
          }

          // Pre-send readiness verification (prevent incomplete orders entering Cutting/ERP)
          const missingInfo: string[] = [];
          if (!String(order.customerName || '').trim()) missingInfo.push('Customer Name');
          if (!String(order.customerPhone || '').trim()) missingInfo.push('Customer Phone');
          if (!Array.isArray(order.items) || order.items.length === 0) missingInfo.push('Order Items');
          if (missingInfo.length > 0) {
            return {
              status: 400,
              body: {
                error: `Cannot send to ERP: missing required order details (${missingInfo.join(', ')})`,
                missingFields: missingInfo,
              },
            };
          }

          const count = await tx.erpCommerceHandoff.count();
          const erpReference = `CWH-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
          const addr = order.addresses[0];
          const fullAddress = addr
            ? [addr.fullAddress, addr.city, addr.state, addr.pinCode].filter(Boolean).join(', ')
            : '';

          const handoff = await tx.erpCommerceHandoff.create({
            data: {
              erpReference,
              sourceCommerceOrderId: order.orderId,
              sourceSystem: 'COMMERCE',
              idempotencyKey,
              transferStatus: 'RECEIVED',
              productionStatus: 'AWAITING_CUTTING',
              sourceOrderVersion: order.version,
              transferredBy: req.user?.username || 'ADMIN',
              dueDate: order.deliveryDate,
              specialInstructions: order.specialInstructions,
              customerSnapshot: {
                create: {
                  commerceCustomerId: order.customerId,
                  customerName: order.customerName,
                  primaryPhone: order.customerPhone,
                  email: order.customer?.email || '',
                  deliveryAddress: fullAddress,
                },
              },
              workItems: {
                create: order.items.map((it) => ({
                  commerceItemId: String(it.id),
                  productId: it.productId,
                  garmentName: it.garmentName,
                  category: it.category,
                  size: it.size,
                  color: it.color,
                  quantity: it.quantity,
                  customization: it.customization ?? undefined,
                  measurements: it.measurements ?? undefined,
                  workStatus: 'RECEIVED',
                })),
              },
              history: {
                create: [
                  {
                    eventType: 'TRANSFERRED_FROM_COMMERCE',
                    status: 'RECEIVED',
                    actor: req.user?.username || 'ADMIN',
                    note: `Manual SEND TO ERP from ${order.orderId} (v${order.version})`,
                  },
                ],
              },
            },
            include: { customerSnapshot: true, workItems: true },
          });

          await tx.commerceOrder.update({
            where: { orderId },
            data: {
              status: 'SENT_TO_ERP',
              transferStatus: 'RECEIVED',
              erpReference,
              productionStatus: 'AWAITING_CUTTING',
              statusHistory: {
                create: {
                  fromState: order.status,
                  toState: 'SENT_TO_ERP',
                  actor: req.user?.username || 'ADMIN',
                  note: `Manually transferred to ERP as ${erpReference}`,
                },
              },
              fulfillment: {
                create: {
                  erpReference,
                  productionStatus: 'MATERIAL_RECEIVED',
                  updatedBy: req.user?.username || 'ADMIN',
                  note: 'Production handoff received by ERP',
                },
              },
            },
          });

          return {
            status: 201,
            mirrorMeta: {
              erpReference,
              idempotencyKey,
              order,
              fullAddress,
            },
            body: {
              ok: true,
              handoff: {
                ...handoff,
                id: Number(handoff.id),
                operationalCost: Number(handoff.operationalCost),
                customerSnapshot: handoff.customerSnapshot
                  ? { ...handoff.customerSnapshot, id: Number(handoff.customerSnapshot.id), handoffId: Number(handoff.customerSnapshot.handoffId) }
                  : null,
                workItems: handoff.workItems.map((w) => ({
                  ...w,
                  id: Number(w.id),
                  handoffId: Number(w.handoffId),
                })),
              },
            },
          };
        });

        // Mirror into ERP `orders` table so Online Cutting Admin displays this transferred order immediately
        if (result.status === 201 && (result as any).mirrorMeta) {
          const { erpReference, idempotencyKey: idem, order, fullAddress } = (result as any).mirrorMeta;
          const allCats = (order.items || []).map((it: any) => `${it.category || ''} ${it.garmentName || ''}`).join(' ');
          const cuttingOrderType = /blouse|saree/i.test(allCats) ? 'BLOUSE' : 'KURTHI';
          const todayIso = new Date().toISOString().slice(0, 10);
          const dueDateIso = order.deliveryDate
            ? new Date(order.deliveryDate).toISOString().slice(0, 10)
            : new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);

          await upsertOrderRecord({
            id: erpReference,
            serialNumber: erpReference,
            branchId: 'BR-001',
            orderSource: 'ONLINE',
            cuttingOrderType,
            idempotencyKey: idem,
            status: 'NEW',
            orderStatus: 'CONFIRMED',
            productionStatus: 'AWAITING_CUTTING',
            fulfillmentStatus: 'NOT_READY',
            customer: {
              customerId: order.customerId || `WEB-${order.orderId}`,
              customerName: order.customerName || 'Online Customer',
              primaryPhone: order.customerPhone || '',
              email: order.customer?.email || '',
              fullAddress,
              billNumber: erpReference,
              date: todayIso,
            },
            garmentQuantities: (order.items || []).map((it: any, idx: number) => ({
              id: `cwh-qty-${idx + 1}`,
              category: it.category || it.garmentName || 'Garment',
              label: it.garmentName || 'Garment',
              quantity: Math.max(1, Number(it.quantity || 1)),
              section: cuttingOrderType,
            })),
            garmentSpecs: (order.items || []).map((it: any, idx: number) => ({
              id: `spec-${erpReference}-${idx + 1}`,
              garmentNumber: idx + 1,
              category: it.category || it.garmentName || 'Garment',
              title: it.garmentName || 'Garment',
              customerInstructions: order.specialInstructions || `Commerce Order ${order.orderId}`,
            })),
            billing: {
              items: (order.items || []).map((it: any, idx: number) => ({
                id: `b-${erpReference}-${idx + 1}`,
                itemName: it.garmentName || 'Garment',
                description: it.sku ? `SKU: ${it.sku}` : `Online Order ${order.orderId}`,
                quantity: Math.max(1, Number(it.quantity || 1)),
                rate: Number(it.unitPrice || 0),
                amount: Number(it.lineTotal || 0),
              })),
              subtotal: Number(order.totalAmount || 0),
              grandTotal: Number(order.totalAmount || 0),
              advanceAmount: Number(order.advanceAmount || 0),
              amountPaid: Number(order.advanceAmount || 0),
              balanceAmount: Number(order.balanceAmount || 0),
              paymentMethod: 'Online',
              paymentStatus: order.paymentStatus || 'PAYMENT_PENDING',
              orderDate: todayIso,
              dueDate: dueDateIso,
              priority: 'Normal',
            },
          }).catch((err) => {
            console.warn('Warning: ERP order mirror failed for commerce handoff', erpReference, err?.message);
          });
        }

        return res.status(result.status).json(result.body);
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to transfer order to ERP' });
      }
    }
  );

  // ── 4. COMMERCE-ONLY FINANCE ──────────────────────────────────────────────
  router.get('/commerce/admin/finance', requireCommerceWorkspaceAuth, noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const [payments, refunds, expenses] = await Promise.all([
        prisma.commercePayment.findMany({ orderBy: { paidAt: 'desc' }, take: 100 }),
        prisma.commerceRefund.findMany({ orderBy: { refundedAt: 'desc' }, take: 100 }),
        prisma.commerceExpense.findMany({ orderBy: { incurredAt: 'desc' }, take: 100 }),
      ]);
      const collected = payments.reduce((s, p) => s + Number(p.amount), 0);
      const gatewayFees = payments.reduce((s, p) => s + Number(p.gatewayFee), 0);
      const refunded = refunds.reduce((s, r) => s + Number(r.amount), 0);
      const expenseTotal = expenses.reduce((s, e) => s + Number(e.amount), 0);
      return res.json({
        summary: {
          collected,
          gatewayFees,
          refunded,
          expenseTotal,
          netProfit: collected - gatewayFees - refunded - expenseTotal,
        },
        payments: payments.map((p) => ({ ...p, amount: Number(p.amount), gatewayFee: Number(p.gatewayFee) })),
        refunds: refunds.map((r) => ({ ...r, amount: Number(r.amount) })),
        expenses: expenses.map((e) => ({ ...e, id: Number(e.id), amount: Number(e.amount) })),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load commerce finance' });
    }
  });

  // ── 5. ERP INCOMING E-COMMERCE WORK APIS (/api/erp/commerce-handoffs*) ───
  router.get('/erp/commerce-handoffs', requireAuth, requireStaff, noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const rows = await prisma.erpCommerceHandoff.findMany({
        include: {
          customerSnapshot: true,
          workItems: true,
          history: { orderBy: { createdAt: 'desc' }, take: 10 },
        },
        orderBy: { transferredAt: 'desc' },
      });
      return res.json({
        handoffs: rows.map((h) => ({
          ...h,
          id: Number(h.id),
          operationalCost: Number(h.operationalCost),
          customerSnapshot: h.customerSnapshot
            ? { ...h.customerSnapshot, id: Number(h.customerSnapshot.id), handoffId: Number(h.customerSnapshot.handoffId) }
            : null,
          workItems: h.workItems.map((w) => ({ ...w, id: Number(w.id), handoffId: Number(w.handoffId) })),
          history: h.history.map((e) => ({ ...e, id: Number(e.id), handoffId: Number(e.handoffId) })),
        })),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to fetch incoming e-commerce work' });
    }
  });

  router.patch(
    '/erp/commerce-handoffs/:erpReference/production-status',
    requireAuth,
    requireStaff,
    requirePermission('production'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const erpReference = String(req.params.erpReference);
        const productionStatus = String(req.body?.productionStatus || '').toUpperCase();
        const note = String(req.body?.note || '');
        const operationalCost = req.body?.operationalCost !== undefined ? Number(req.body.operationalCost) : undefined;

        if (!(VALID_PRODUCTION_STATUSES as readonly string[]).includes(productionStatus)) {
          return res.status(400).json({ error: `Invalid productionStatus: ${productionStatus}` });
        }

        const existing = await prisma.erpCommerceHandoff.findUnique({ where: { erpReference } });
        if (!existing) return res.status(404).json({ error: 'ERP handoff not found' });

        const nextTransferStatus =
          productionStatus === 'DISPATCHED' || productionStatus === 'DELIVERED'
            ? 'COMPLETED'
            : productionStatus === 'PRODUCTION_ON_HOLD'
              ? 'IN_PRODUCTION'
              : 'IN_PRODUCTION';

        const updated = await prisma.$transaction(async (tx) => {
          const h = await tx.erpCommerceHandoff.update({
            where: { erpReference },
            data: {
              productionStatus,
              transferStatus: nextTransferStatus,
              ...(operationalCost !== undefined && Number.isFinite(operationalCost) ? { operationalCost } : {}),
              history: {
                create: {
                  eventType: 'PRODUCTION_STATUS_UPDATED',
                  status: productionStatus,
                  actor: req.user?.username || 'ERP',
                  note: note || `Production updated to ${productionStatus}`,
                },
              },
            },
          });

          // Send fulfilment status update back to Commerce order if linked (guard tailoring override handoffs)
          const linkedCommerceOrder = await tx.commerceOrder.findUnique({
            where: { orderId: existing.sourceCommerceOrderId },
            select: { orderId: true },
          });
          if (linkedCommerceOrder) {
            await tx.commerceOrder.update({
              where: { orderId: existing.sourceCommerceOrderId },
              data: {
                productionStatus,
                transferStatus: nextTransferStatus,
                ...(productionStatus === 'READY_FOR_DISPATCH' ? { status: 'READY_FOR_DISPATCH' } : {}),
                ...(productionStatus === 'DISPATCHED' ? { status: 'DISPATCHED' } : {}),
                ...(productionStatus === 'DELIVERED' ? { status: 'DELIVERED' } : {}),
                fulfillment: {
                  create: {
                    erpReference,
                    productionStatus,
                    updatedBy: req.user?.username || 'ERP',
                    note: note || `ERP updated production status to ${productionStatus}`,
                  },
                },
              },
            });
          }

          return h;
        });

        // Automated customer milestone email notification (idempotent & non-blocking on SMTP failure)
        if (existing.productionStatus !== productionStatus) {
          try {
            const alreadySent = await prisma.erpCommerceHandoffHistory.findFirst({
              where: {
                handoffId: updated.id,
                eventType: 'CUSTOMER_EMAIL_SENT',
                status: productionStatus,
              },
            });
            if (!alreadySent) {
              const sourceOrder = await prisma.commerceOrder.findUnique({
                where: { orderId: existing.sourceCommerceOrderId },
                include: { customer: true },
              });
              const customerEmail = String(sourceOrder?.customer?.email || '').trim();
              if (customerEmail) {
                const readableStatus = productionStatus.replace(/_/g, ' ');
                const orderRef = sourceOrder?.orderNumber || existing.sourceCommerceOrderId;
                const emailResult = await dispatchTransactionalEmail({
                  to: customerEmail,
                  subject: `Order ${orderRef} Update: ${readableStatus}`,
                  eventType: 'PRODUCTION_MILESTONE',
                  html: renderBrandedEmailHtml({
                    title: `Production Update: ${readableStatus}`,
                    greeting: `Dear ${sourceOrder?.customerName || 'Valued Customer'},`,
                    bodyHtml: `<p style="font-size:14px;line-height:1.6;">Your Giriraj City Garments order (<strong>${orderRef}</strong>) has moved to <strong>${readableStatus}</strong>.</p><p style="font-size:14px;line-height:1.6;">Thank you for choosing Giriraj City Garments Atelier.</p>`,
                    securityNote: 'You are receiving this notification as an update on your active garment order.',
                  }),
                });
                await prisma.erpCommerceHandoffHistory.create({
                  data: {
                    handoffId: updated.id,
                    eventType: 'CUSTOMER_EMAIL_SENT',
                    status: productionStatus,
                    actor: req.user?.username || 'ERP_NOTIFY',
                    note: `${emailResult.status}: ${customerEmail}`.slice(0, 500),
                  },
                });
              }
            }
          } catch (mailErr: any) {
            console.warn('[CommerceHandoff] Milestone email skipped:', mailErr?.message || mailErr);
          }
        }

        return res.json({
          ok: true,
          handoff: { ...updated, id: Number(updated.id), operationalCost: Number(updated.operationalCost) },
        });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to update production status' });
      }
    }
  );

  // ── 5B. CONTROLLED ONLINE CUTTING WORKFLOW & MULTI-GARMENT ITEM TRACKING ──
  const VALID_CUTTING_STATUSES = [
    'AWAITING_CUTTING',
    'CUTTING_REVIEW',
    'READY_FOR_CUTTING',
    'CUTTING_ASSIGNED',
    'CUTTING_IN_PROGRESS',
    'CUTTING_COMPLETED',
    'CUTTING_ISSUE',
    'AWAITING_CLARIFICATION',
  ] as const;

  router.patch(
    '/erp/commerce-handoffs/:erpReference/cutting-status',
    requireAuth,
    requireStaff,
    requirePermission('production'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const erpReference = String(req.params.erpReference);
        const cuttingStatus = String(req.body?.cuttingStatus || '').toUpperCase();
        const assignedTo = String(req.body?.assignedTo || '').trim();
        const note = String(req.body?.note || '').trim();
        const issueImageUrl = String(req.body?.issueImageUrl || '').trim();
        const forceVerified = Boolean(req.body?.verifiedByCuttingAdmin);

        if (!(VALID_CUTTING_STATUSES as readonly string[]).includes(cuttingStatus)) {
          return res.status(400).json({ error: `Invalid cuttingStatus: ${cuttingStatus}` });
        }

        const existing = await prisma.erpCommerceHandoff.findUnique({
          where: { erpReference },
          include: { workItems: true, customerSnapshot: true },
        });
        if (!existing) return res.status(404).json({ error: 'Online cutting order not found' });

        // Gate 1: Block starting cutting when critical tailoring info is missing
        if (cuttingStatus === 'CUTTING_IN_PROGRESS' && !forceVerified) {
          const missingFields: string[] = [];
          if (!existing.workItems || existing.workItems.length === 0) {
            missingFields.push('Garment Items');
          } else {
            for (const wi of existing.workItems) {
              const qty = Number(wi.quantity || 0);
              if (qty <= 0) missingFields.push(`Quantity for ${wi.garmentName}`);
              const custObj = wi.customization && typeof wi.customization === 'object' ? (wi.customization as any) : null;
              const isCustom = Boolean(custObj?.isCustomTailoring || String(wi.category || '').toLowerCase().includes('custom'));
              const hasMeas = wi.measurements && typeof wi.measurements === 'object' && Object.keys(wi.measurements as any).length > 0;
              if (isCustom && !hasMeas) {
                missingFields.push(`Measurements for ${wi.garmentName}`);
              }
            }
          }
          if (missingFields.length > 0) {
            return res.status(400).json({
              error: `Cannot start cutting: missing required details (${missingFields.join(', ')})`,
              missingFields,
            });
          }
        }

        // Gate 2: Require explicit issue description when logging a Cutting Issue
        if ((cuttingStatus === 'CUTTING_ISSUE' || cuttingStatus === 'AWAITING_CLARIFICATION') && !note) {
          return res.status(400).json({ error: 'A clear issue description / clarification note is required.' });
        }

        // Gate 3: Prevent marking parent order CUTTING_COMPLETED if multi-garment child items are still pending
        if (cuttingStatus === 'CUTTING_COMPLETED' && existing.workItems.length > 1) {
          const incomplete = existing.workItems.filter(
            (w) => !['CUTTING_COMPLETED', 'STITCHING_STARTED', 'READY_FOR_QC', 'QC_PASSED', 'COMPLETED'].includes(w.workStatus)
          );
          if (incomplete.length > 0 && !req.body?.completeAllItems) {
            return res.status(400).json({
              error: `Cannot complete parent cutting while ${incomplete.length} garment item(s) are still pending (${incomplete.map((i) => i.garmentName).join(', ')}). Update each item or confirm completeAllItems.`,
              incompleteItems: incomplete.map((i) => ({ id: Number(i.id), garmentName: i.garmentName, workStatus: i.workStatus })),
            });
          }
        }

        const autoAdvanceToStitching = cuttingStatus === 'CUTTING_COMPLETED' && Boolean(req.body?.sendToNextStage);
        const finalProdStatus = autoAdvanceToStitching ? 'STITCHING_STARTED' : cuttingStatus;

        const updated = await prisma.$transaction(async (tx) => {
          if (cuttingStatus === 'CUTTING_COMPLETED' && req.body?.completeAllItems) {
            await tx.erpCommerceWorkItem.updateMany({
              where: { handoffId: existing.id },
              data: { workStatus: autoAdvanceToStitching ? 'STITCHING_STARTED' : 'CUTTING_COMPLETED' },
            });
          }

          const h = await tx.erpCommerceHandoff.update({
            where: { erpReference },
            data: {
              productionStatus: finalProdStatus,
              transferStatus: 'IN_PRODUCTION',
              history: {
                create: {
                  eventType: cuttingStatus === 'CUTTING_ISSUE' ? 'CUTTING_ISSUE_REPORTED' : 'CUTTING_STATUS_UPDATED',
                  status: finalProdStatus,
                  actor: req.user?.username || 'CUTTING_ADMIN',
                  note: [
                    assignedTo ? `Assigned: ${assignedTo}` : '',
                    note || `Cutting updated to ${finalProdStatus}`,
                    issueImageUrl ? `Image: ${issueImageUrl}` : '',
                  ]
                    .filter(Boolean)
                    .join(' | '),
                },
              },
            },
            include: { customerSnapshot: true, workItems: true, history: { orderBy: { createdAt: 'desc' }, take: 15 } },
          });

          const linked = await tx.commerceOrder.findUnique({
            where: { orderId: existing.sourceCommerceOrderId },
            select: { orderId: true },
          });
          if (linked) {
            await tx.commerceOrder.update({
              where: { orderId: existing.sourceCommerceOrderId },
              data: {
                productionStatus: finalProdStatus,
                fulfillment: {
                  create: {
                    erpReference,
                    productionStatus: finalProdStatus,
                    updatedBy: req.user?.username || 'CUTTING_ADMIN',
                    note: note || `Cutting stage: ${finalProdStatus}`,
                  },
                },
              },
            });
          }
          return h;
        });

        return res.json({
          ok: true,
          handoff: {
            ...updated,
            id: Number(updated.id),
            operationalCost: Number(updated.operationalCost),
            customerSnapshot: updated.customerSnapshot
              ? { ...updated.customerSnapshot, id: Number(updated.customerSnapshot.id), handoffId: Number(updated.customerSnapshot.handoffId) }
              : null,
            workItems: updated.workItems.map((w) => ({ ...w, id: Number(w.id), handoffId: Number(w.handoffId) })),
            history: updated.history.map((e) => ({ ...e, id: Number(e.id), handoffId: Number(e.handoffId) })),
          },
        });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to update cutting status' });
      }
    }
  );

  // Item-level status update for multi-garment online orders (e.g., 2 Blouses + 1 Kurthi + 1 Nighty)
  router.patch(
    '/erp/commerce-handoffs/:erpReference/items/:itemId/status',
    requireAuth,
    requireStaff,
    requirePermission('production'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const erpReference = String(req.params.erpReference);
        const itemId = BigInt(String(req.params.itemId));
        const workStatus = String(req.body?.workStatus || '').toUpperCase();
        const note = String(req.body?.note || '').trim();

        const validItemStatuses = [
          'RECEIVED',
          'CUTTING_ASSIGNED',
          'CUTTING_IN_PROGRESS',
          'CUTTING_COMPLETED',
          'STITCHING_STARTED',
          'READY_FOR_QC',
          'QC_PASSED',
          'COMPLETED',
          'CUTTING_ISSUE',
        ];
        if (!validItemStatuses.includes(workStatus)) {
          return res.status(400).json({ error: `Invalid item workStatus: ${workStatus}` });
        }

        const handoff = await prisma.erpCommerceHandoff.findUnique({
          where: { erpReference },
          include: { workItems: true },
        });
        if (!handoff) return res.status(404).json({ error: 'ERP handoff not found' });

        const targetItem = handoff.workItems.find((w) => w.id === itemId);
        if (!targetItem) return res.status(404).json({ error: 'Garment work item not found on this order' });

        const updatedItem = await prisma.$transaction(async (tx) => {
          const item = await tx.erpCommerceWorkItem.update({
            where: { id: itemId },
            data: { workStatus },
          });
          await tx.erpCommerceHandoffHistory.create({
            data: {
              handoffId: handoff.id,
              eventType: 'ITEM_STATUS_UPDATED',
              status: workStatus,
              actor: req.user?.username || 'STAFF',
              note: `Item "${targetItem.garmentName}" (qty ${targetItem.quantity}) → ${workStatus}${note ? `: ${note}` : ''}`,
            },
          });
          return item;
        });

        const allItems = await prisma.erpCommerceWorkItem.findMany({ where: { handoffId: handoff.id } });
        const allCut = allItems.every((w) => ['CUTTING_COMPLETED', 'STITCHING_STARTED', 'READY_FOR_QC', 'QC_PASSED', 'COMPLETED'].includes(w.workStatus));

        return res.json({
          ok: true,
          item: { ...updatedItem, id: Number(updatedItem.id), handoffId: Number(updatedItem.handoffId) },
          allItemsCuttingCompleted: allCut,
          completedCount: allItems.filter((w) => ['CUTTING_COMPLETED', 'STITCHING_STARTED', 'READY_FOR_QC', 'QC_PASSED', 'COMPLETED'].includes(w.workStatus)).length,
          totalItems: allItems.length,
        });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to update garment item status' });
      }
    }
  );

  // Explicit administrative action: Create ERP Customer Record from Snapshot (with duplicate check)
  router.post(
    '/erp/commerce-handoffs/:erpReference/create-erp-customer',
    requireAuth,
    requireStaff,
    requirePermission('create'),
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const erpReference = String(req.params.erpReference);
        const forceCreate = Boolean(req.body?.forceCreate);
        const handoff = await prisma.erpCommerceHandoff.findUnique({
          where: { erpReference },
          include: { customerSnapshot: true },
        });
        if (!handoff || !handoff.customerSnapshot) {
          return res.status(404).json({ error: 'Handoff or customer snapshot not found' });
        }
        if (handoff.linkedErpCustomerId) {
          return res.status(200).json({ ok: true, customerId: handoff.linkedErpCustomerId, alreadyLinked: true });
        }

        const snap = handoff.customerSnapshot;
        if (!forceCreate && snap.primaryPhone) {
          const dup = await prisma.customer.findFirst({
            where: { primaryPhone: snap.primaryPhone },
            select: { customerId: true, customerName: true, primaryPhone: true },
          });
          if (dup) {
            return res.status(409).json({
              error: `ERP customer already exists with phone ${snap.primaryPhone} (${dup.customerId})`,
              existingCustomer: dup,
            });
          }
        }

        const initial = (snap.customerName.trim().charAt(0) || 'C').toUpperCase().replace(/[^A-Z]/g, 'C');
        const customerId = `${initial}${Date.now().toString().slice(-6)}`;
        const created = await prisma.customer.create({
          data: {
            customerId,
            customerName: snap.customerName,
            primaryPhone: snap.primaryPhone,
            addresses: snap.deliveryAddress
              ? { create: [{ fullAddress: snap.deliveryAddress }] }
              : undefined,
            history: {
              create: [{
                action: 'CREATED',
                note: `Created from Commerce Handoff ${erpReference} by ${req.user?.username || 'ADMIN'}`,
              }],
            },
          },
        });

        await prisma.erpCommerceHandoff.update({
          where: { erpReference },
          data: {
            linkedErpCustomerId: created.customerId,
            history: {
              create: {
                eventType: 'ERP_CUSTOMER_CREATED',
                status: handoff.productionStatus,
                actor: req.user?.username || 'ADMIN',
                note: `Explicitly created ERP Customer ${created.customerId} from snapshot`,
              },
            },
          },
        });

        return res.status(201).json({ ok: true, customer: created });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to create ERP customer from snapshot' });
      }
    }
  );

  // ── 6. ERP-ONLY FINANCE SUMMARY (Excludes Commerce Revenue) ───────────────
  router.get('/erp/finance/summary', requireAuth, requireStaff, noCache, async (_req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const [erpPayments, erpExpenses] = await Promise.all([
        prisma.payment.findMany({
          where: { order: { channel: { not: 'ONLINE' } } },
          select: { amount: true, method: true },
        }),
        prisma.erpExpense.findMany({ select: { amount: true } }),
      ]);
      const totalCollected = erpPayments.reduce((s, p) => s + Number(p.amount), 0);
      const cashCollected = erpPayments.filter((p) => p.method === 'CASH').reduce((s, p) => s + Number(p.amount), 0);
      const upiCollected = erpPayments.filter((p) => p.method === 'UPI').reduce((s, p) => s + Number(p.amount), 0);
      const totalExpenses = erpExpenses.reduce((s, e) => s + Number(e.amount), 0);
      return res.json({
        totalCollected,
        cashCollected,
        upiCollected,
        totalExpenses,
        netProfit: totalCollected - totalExpenses,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load ERP finance summary' });
    }
  });

  return router;
}
