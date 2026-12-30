import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import { prisma } from '../../prisma';
import { AuthenticatedRequest, createRateLimiter, requireAuth } from '../../middleware/auth';
import { requireCommerceOrErpStaff } from '../../middleware/commerceAuth';
import { dispatchTransactionalEmail, renderBrandedEmailHtml } from '../../services/emailOtpService';
import { notifyOrderConfirmed, notifyPaymentReceipt } from '../../services/whatsapp/whatsappOutboxService';
import { applyOrderInventoryAndLedgerTx, createRequireCustomerSession, noCache, verifyCartAndPin } from './shared';

export function registerPaymentRoutes(router: Router, isDbConnected: () => boolean): void {
  const requireCustomerSession = createRequireCustomerSession(isDbConnected);
  const paymentRateLimiter = createRateLimiter(30, 5 * 60 * 1000);
  const webhookRateLimiter = createRateLimiter(120, 60 * 1000);

  const isOnlinePaymentsEnabled = (): boolean => {
    const flag = String(process.env.ONLINE_PAYMENTS_ENABLED ?? process.env.PAYMENTS_ENABLED ?? '').trim().toLowerCase();
    if (flag === 'false' || flag === '0') return false;
    if (flag === 'true' || flag === '1') return true;
    return process.env.NODE_ENV === 'test';
  };

  router.post('/payment/create', paymentRateLimiter, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!isOnlinePaymentsEnabled()) {
      return res.status(503).json({
        ok: false,
        code: 'ONLINE_PAYMENTS_DISABLED',
        error: 'Online payments are temporarily disabled until gateway activation.',
      });
    }
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return res.status(503).json({
        ok: false,
        code: 'RAZORPAY_NOT_CONFIGURED',
        error: 'Razorpay gateway keys are not configured on the server.',
      });
    }
    const check = await verifyCartAndPin(req.body?.items || [], String(req.body?.pinCode || ''));
    if (!check.ok) return res.status(check.status || 400).json(check);

    const amountPaise = Math.round((check.totalAmount || 0) * 100);
    const receipt = `GCG-${Date.now()}`;
    try {
      const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
      const rzpOrder: any = await rzp.orders.create({ amount: amountPaise, currency: 'INR', receipt });
      return res.json({
        ok: true,
        keyId,
        razorpayOrderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        receipt,
      });
    } catch (err: any) {
      return res.status(502).json({
        ok: false,
        error: err?.error?.description || err?.message || 'Razorpay order creation failed',
      });
    }
  });

  router.post('/payment/verify', paymentRateLimiter, noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!isOnlinePaymentsEnabled()) {
      return res.status(503).json({
        ok: false,
        code: 'ONLINE_PAYMENTS_DISABLED',
        error: 'Online payments are temporarily disabled until gateway activation.',
      });
    }
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) return res.status(503).json({ ok: false, error: 'Razorpay secret not configured' });

    const rzpOrderId = String(req.body?.razorpay_order_id || '');
    const rzpPaymentId = String(req.body?.razorpay_payment_id || '');
    const rzpSignature = String(req.body?.razorpay_signature || '');
    if (!rzpOrderId || !rzpPaymentId || !rzpSignature) {
      return res.status(400).json({ ok: false, error: 'Missing Razorpay verification parameters.' });
    }

    const expectedSig = crypto.createHmac('sha256', keySecret).update(`${rzpOrderId}|${rzpPaymentId}`).digest('hex');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    const sigBuf = Buffer.from(rzpSignature, 'utf8');
    if (expBuf.length !== sigBuf.length || !crypto.timingSafeEqual(expBuf, sigBuf)) {
      return res.status(400).json({ ok: false, error: 'Invalid payment signature.' });
    }

    // Check idempotency across existing payment gatewayRef or order idempotencyKey
    const existingPay = await prisma.commercePayment
      .findFirst({ where: { gatewayRef: rzpPaymentId, status: 'CAPTURED' } })
      .catch(() => null);
    if (existingPay) {
      return res.json({ ok: true, orderId: existingPay.orderId, deduplicated: true });
    }

    const existingOrder = await prisma.commerceOrder.findUnique({ where: { idempotencyKey: rzpPaymentId } });
    if (existingOrder) {
      return res.json({ ok: true, orderId: existingOrder.orderId, deduplicated: true });
    }

    // Retry payment reconciliation on an existing unpaid CommerceOrder (never double-deducts stock)
    const retryOrderId = String(req.body?.orderId || '').trim();
    if (retryOrderId) {
      const targetOrder = await prisma.commerceOrder.findFirst({
        where: { OR: [{ orderId: retryOrderId }, { orderNumber: retryOrderId }] },
      });
      if (!targetOrder) {
        return res.status(404).json({ ok: false, error: 'Order not found for retry settlement.' });
      }
      const total = Number(targetOrder.totalAmount || 0);
      await prisma.$transaction(async (tx) => {
        const pendingRow = await tx.commercePayment.findFirst({
          where: { orderId: targetOrder.orderId, gatewayRef: rzpOrderId },
        });
        if (pendingRow) {
          await tx.commercePayment.update({
            where: { paymentId: pendingRow.paymentId },
            data: { gatewayRef: rzpPaymentId, status: 'CAPTURED' },
          });
        } else {
          await tx.commercePayment.create({
            data: {
              paymentId: `PAY-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
              orderId: targetOrder.orderId,
              amount: Number(targetOrder.balanceAmount || total),
              method: 'RAZORPAY',
              gatewayRef: rzpPaymentId,
              status: 'CAPTURED',
            },
          });
        }
        await tx.commerceOrder.update({
          where: { orderId: targetOrder.orderId },
          data: {
            paymentStatus: 'PAID',
            status: targetOrder.status === 'NEW' ? 'CONFIRMED' : targetOrder.status,
            advanceAmount: total,
            balanceAmount: 0,
          },
        });
        await tx.commerceOrderStatusHistory.create({
          data: {
            orderId: targetOrder.orderId,
            fromState: targetOrder.status,
            toState: targetOrder.status === 'NEW' ? 'CONFIRMED' : targetOrder.status,
            actor: 'RAZORPAY_VERIFY',
            note: `Retry payment verified (${rzpPaymentId})`,
          },
        });
        await tx.commerceRevenueLedger.create({
          data: {
            entryId: `REV-${targetOrder.orderId}-${Date.now()}`,
            orderId: targetOrder.orderId,
            entryType: 'ONLINE_SALE',
            amount: Number(targetOrder.balanceAmount || total),
          },
        });
      });
      return res.json({
        ok: true,
        orderId: targetOrder.orderId,
        paymentStatus: 'PAID',
        totalAmount: total,
      });
    }

    const check = await verifyCartAndPin(req.body?.items || [], String(req.body?.pinCode || ''));
    if (!check.ok) return res.status(check.status || 400).json(check);

    const customerPhone = String(req.body?.primaryPhone || '').replace(/\D/g, '').slice(-10);
    const customerName = String(req.body?.customerName || 'Online Customer').trim();
    const email = String(req.body?.email || '').trim().toLowerCase() || null;

    let customer = customerPhone ? await prisma.commerceCustomer.findUnique({ where: { primaryPhone: customerPhone } }) : null;
    if (!customer) {
      customer = await prisma.commerceCustomer.create({
        data: {
          customerId: `CC-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          customerName,
          primaryPhone: customerPhone || `000${Date.now().toString().slice(-7)}`,
          email,
          isActive: true,
        },
      });
    }

    const orderId = `ONL-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const total = Number(check.totalAmount || 0);
    let created: any;
    try {
      created = await prisma.$transaction(async (tx) => {
        const ord = await tx.commerceOrder.create({
          data: {
            orderId,
            orderNumber: orderId,
            idempotencyKey: rzpPaymentId,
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
            status: 'CONFIRMED',
            paymentStatus: 'PAID',
            totalAmount: total,
            advanceAmount: total,
            balanceAmount: 0,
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
            payments: {
              create: [
                {
                  paymentId: `PAY-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
                  amount: total,
                  method: 'RAZORPAY',
                  gatewayRef: rzpPaymentId,
                  status: 'CAPTURED',
                },
              ],
            },
          },
        });
        await applyOrderInventoryAndLedgerTx(tx, {
          orderId: ord.orderId,
          orderStatus: 'CONFIRMED',
          paymentStatus: 'PAID',
          total,
          customerName,
          customerPhone: customer!.primaryPhone,
          deliveryAddress: String(req.body?.deliveryAddress || ''),
          pinCode: String(req.body?.pinCode || ''),
          pinMatch: check.pinMatch,
          verifiedItems: check.verifiedItems || [],
          actor: customer!.customerId,
          statusNote: `Razorpay payment captured (${rzpPaymentId})`,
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

    if (email || customer.email) {
      void dispatchTransactionalEmail({
        to: email || customer.email!,
        subject: `Order Confirmed — ${created.orderId} | Giriraj City Garments`,
        html: renderBrandedEmailHtml({
          title: 'Order Confirmed',
          greeting: `Namaste ${customerName},`,
          bodyHtml: `<p>Your order <strong>${created.orderId}</strong> for <strong>₹${total.toLocaleString('en-IN')}</strong> has been confirmed.</p>`,
        }),
        eventType: 'ORDER_CONFIRMED',
      });
    }

    void notifyOrderConfirmed({
      orderId: created.orderId,
      orderNumber: created.orderNumber,
      customerId: customer.customerId,
      customerName,
      customerPhone: customer.primaryPhone,
      garmentSummary: (check.verifiedItems || []).map((it: any) => `${it.name} x${it.quantity}`).join(', '),
      sourceTag: 'COMMERCE_RAZORPAY',
    }).catch(() => {});

    void notifyPaymentReceipt({
      orderId: created.orderId,
      orderNumber: created.orderNumber,
      paymentId: rzpPaymentId,
      paymentStatus: 'VERIFIED',
      paymentType: 'FINAL',
      customerId: customer.customerId,
      customerName,
      customerPhone: customer.primaryPhone,
      amountPaid: total,
      paymentMethod: 'RAZORPAY',
      totalPaid: total,
      balanceDue: 0,
    }).catch(() => {});

    return res.status(201).json({ ok: true, orderId: created.orderId, paymentStatus: 'PAID', totalAmount: total });
  });

  router.post(
    '/customer/orders/:orderNumber/retry-payment',
    requireAuth,
    requireCustomerSession,
    noCache,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      const cid = req.user?.customerId;
      if (!cid) return res.status(403).json({ error: 'Customer session required' });

      const orderNumber = String(req.params.orderNumber || '').trim();
      if (!orderNumber) {
        return res.status(400).json({ error: 'Order number is required.' });
      }

      const order = await prisma.commerceOrder.findFirst({
        where: {
          customerId: cid,
          OR: [{ orderNumber }, { orderId: orderNumber }],
        },
        include: { payments: { orderBy: { paidAt: 'desc' } } },
      });

      if (!order) {
        return res.status(404).json({ error: 'Order not found for your account.' });
      }
      if (order.status === 'CANCELLED') {
        return res.status(400).json({ error: 'Cannot retry payment on a cancelled order.' });
      }
      if (order.paymentStatus === 'PAID') {
        return res.status(400).json({ error: 'Order is already paid.' });
      }

      const balanceDue = Number(order.balanceAmount || 0);
      const totalAmt = Number(order.totalAmount || 0);
      const payableAmount = balanceDue > 0 ? balanceDue : totalAmt;
      if (!Number.isFinite(payableAmount) || payableAmount <= 0) {
        return res.status(400).json({ error: 'No positive balance due for this order.' });
      }

      if (!isOnlinePaymentsEnabled()) {
        return res.status(503).json({
          ok: false,
          code: 'ONLINE_PAYMENTS_DISABLED',
          error: 'Online payment retry is temporarily disabled until gateway activation.',
        });
      }
      const keyId = process.env.RAZORPAY_KEY_ID;
      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      if (!keyId || !keySecret) {
        return res.status(503).json({
          ok: false,
          code: 'RAZORPAY_NOT_CONFIGURED',
          error: 'Razorpay online payment retry is unavailable until RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are configured.',
        });
      }

      const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
      const pendingRecent = (order.payments || []).find(
        (p) =>
          p.status === 'PENDING' &&
          p.method === 'RAZORPAY' &&
          Math.abs(Number(p.amount || 0) - payableAmount) < 0.01 &&
          p.gatewayRef &&
          new Date(p.paidAt) >= fifteenMinutesAgo
      );
      if (pendingRecent) {
        return res.json({
          ok: true,
          reused: true,
          keyId,
          orderId: order.orderId,
          orderNumber: order.orderNumber,
          razorpayOrderId: pendingRecent.gatewayRef,
          amount: Math.round(payableAmount * 100),
          currency: 'INR',
        });
      }

      try {
        const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
        const amountPaise = Math.round(payableAmount * 100);
        const rzpOrder: any = await rzp.orders.create({
          amount: amountPaise,
          currency: 'INR',
          receipt: `RETRY-${order.orderId}`.slice(0, 40),
          notes: { orderId: order.orderId, customerId: cid, retry: 'true' },
        });

        await prisma.commercePayment.create({
          data: {
            paymentId: `PAY-RTRY-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
            orderId: order.orderId,
            amount: payableAmount,
            method: 'RAZORPAY',
            gatewayRef: String(rzpOrder.id),
            status: 'PENDING',
          },
        });

        return res.json({
          ok: true,
          reused: false,
          keyId,
          orderId: order.orderId,
          orderNumber: order.orderNumber,
          razorpayOrderId: rzpOrder.id,
          amount: rzpOrder.amount,
          currency: rzpOrder.currency || 'INR',
        });
      } catch (err: any) {
        return res.status(502).json({
          ok: false,
          error: err?.error?.description || err?.message || 'Razorpay retry order creation failed',
        });
      }
    }
  );

  router.post('/payment/webhook', webhookRateLimiter, noCache, async (req: Request, res: Response) => {
    if (!isOnlinePaymentsEnabled()) {
      return res.status(503).json({ ok: false, code: 'ONLINE_PAYMENTS_DISABLED', error: 'Online payments are disabled.' });
    }
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET;
    const sig = String(req.header('x-razorpay-signature') || '').trim();
    if (!webhookSecret || !sig) {
      return res.status(400).json({ error: 'Missing webhook signature or secret' });
    }
    const rawBody =
      typeof (req as any).rawBody === 'string'
        ? (req as any).rawBody
        : JSON.stringify(req.body || {});
    const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
    const expBuf = Buffer.from(expected, 'utf8');
    const sigBuf = Buffer.from(sig, 'utf8');
    if (expBuf.length !== sigBuf.length || !crypto.timingSafeEqual(expBuf, sigBuf)) {
      return res.status(401).json({ error: 'Invalid webhook signature' });
    }

    const eventType = String(req.body?.event || '');
    const payEntity = req.body?.payload?.payment?.entity || {};
    const rzpPaymentId = String(payEntity?.id || '').trim();
    const rzpOrderId = String(payEntity?.order_id || '').trim();
    const orderIdNote = String(payEntity?.notes?.orderId || '').trim();

    if (eventType === 'payment.captured' && (rzpPaymentId || rzpOrderId || orderIdNote)) {
      const paymentRow = await prisma.commercePayment
        .findFirst({
          where: {
            OR: [
              ...(rzpPaymentId ? [{ gatewayRef: rzpPaymentId }] : []),
              ...(rzpOrderId ? [{ gatewayRef: rzpOrderId }] : []),
              ...(orderIdNote ? [{ orderId: orderIdNote }] : []),
            ],
          },
          orderBy: { paidAt: 'desc' },
        })
        .catch(() => null);

      if (paymentRow) {
        if (paymentRow.status === 'CAPTURED') {
          return res.json({ ok: true, received: true, deduplicated: true });
        }
        await prisma.$transaction(async (tx) => {
          await tx.commercePayment.update({
            where: { paymentId: paymentRow.paymentId },
            data: { status: 'CAPTURED', gatewayRef: rzpPaymentId || paymentRow.gatewayRef },
          });
          const existingOrd = await tx.commerceOrder.findUnique({
            where: { orderId: paymentRow.orderId },
            select: { status: true },
          });
          await tx.commerceOrder.update({
            where: { orderId: paymentRow.orderId },
            data: {
              paymentStatus: 'PAID',
              advanceAmount: paymentRow.amount,
              balanceAmount: 0,
              status: 'CONFIRMED',
            },
          });
          await tx.commerceOrderStatusHistory.create({
            data: {
              orderId: paymentRow.orderId,
              fromState: existingOrd?.status || 'PAYMENT_PENDING',
              toState: 'CONFIRMED',
              actor: 'RAZORPAY_WEBHOOK',
              note: `Webhook captured payment ${rzpPaymentId || rzpOrderId}`,
            },
          });
        });
      }
    } else if (eventType === 'payment.failed' && (rzpOrderId || orderIdNote)) {
      const paymentRow = await prisma.commercePayment
        .findFirst({
          where: {
            status: 'PENDING',
            OR: [
              ...(rzpOrderId ? [{ gatewayRef: rzpOrderId }] : []),
              ...(orderIdNote ? [{ orderId: orderIdNote }] : []),
            ],
          },
        })
        .catch(() => null);
      if (paymentRow) {
        await prisma.commercePayment.update({
          where: { paymentId: paymentRow.paymentId },
          data: { status: 'FAILED' },
        });
      }
    }

    return res.json({ ok: true, received: true, event: eventType || 'processed' });
  });

  router.get('/erp/integrations/status', requireCommerceOrErpStaff, noCache, (_req: Request, res: Response) => {
    const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
    const rzpKey = String(process.env.RAZORPAY_KEY_ID || '');
    const onlinePaymentsFlag = isOnlinePaymentsEnabled();
    const rzpConfigured = onlinePaymentsFlag && Boolean(rzpKey && process.env.RAZORPAY_KEY_SECRET);
    const waConfigured = Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
    const smsConfigured = Boolean(process.env.SMS_API_KEY && process.env.SMS_SENDER_ID);
    return res.json({
      smtp: {
        configured: smtpConfigured,
        status: smtpConfigured ? 'CONFIGURED' : 'NOT_CONFIGURED',
        host: smtpConfigured ? process.env.SMTP_HOST : null,
      },
      razorpay: {
        configured: rzpConfigured,
        status: !rzpConfigured ? 'NOT_CONFIGURED' : rzpKey.startsWith('rzp_live_') ? 'LIVE' : 'TEST_MODE',
      },
      whatsapp: {
        configured: waConfigured,
        status: waConfigured ? 'CONFIGURED' : 'NOT_CONFIGURED',
      },
      sms: {
        configured: smsConfigured,
        status: smsConfigured ? 'CONFIGURED' : 'NOT_CONFIGURED_EMAIL_FALLBACK',
      },
    });
  });
}
