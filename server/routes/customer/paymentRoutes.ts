import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import { prisma } from '../../prisma';
import { AuthenticatedRequest, requireAuth } from '../../middleware/auth';
import { requireCommerceOrErpStaff } from '../../middleware/commerceAuth';
import { dispatchTransactionalEmail, renderBrandedEmailHtml } from '../../services/emailOtpService';
import { createRequireCustomerSession, noCache, verifyCartAndPin } from './shared';

export function registerPaymentRoutes(router: Router, isDbConnected: () => boolean): void {
  const requireCustomerSession = createRequireCustomerSession(isDbConnected);
  router.post('/payment/create', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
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

  router.post('/payment/verify', noCache, async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) return res.status(503).json({ ok: false, error: 'Razorpay secret not configured' });

    const rzpOrderId = String(req.body?.razorpay_order_id || '');
    const rzpPaymentId = String(req.body?.razorpay_payment_id || '');
    const rzpSignature = String(req.body?.razorpay_signature || '');
    if (!rzpOrderId || !rzpPaymentId || !rzpSignature) {
      return res.status(400).json({ ok: false, error: 'Missing Razorpay verification parameters.' });
    }

    const expectedSig = crypto.createHmac('sha256', keySecret).update(`${rzpOrderId}|${rzpPaymentId}`).digest('hex');
    if (expectedSig !== rzpSignature) {
      return res.status(400).json({ ok: false, error: 'Invalid payment signature.' });
    }

    const existingOrder = await prisma.commerceOrder.findUnique({ where: { idempotencyKey: rzpPaymentId } });
    if (existingOrder) {
      return res.json({ ok: true, orderId: existingOrder.orderId, deduplicated: true });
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
    const created = await prisma.commerceOrder.create({
      data: {
        orderId,
        orderNumber: orderId,
        idempotencyKey: rzpPaymentId,
        customerId: customer.customerId,
        customerName,
        customerPhone: customer.primaryPhone,
        specialInstructions: String(req.body?.deliveryAddress || ''),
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
        include: { payments: { orderBy: { createdAt: 'desc' } } },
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
          new Date(p.createdAt) >= fifteenMinutesAgo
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

  router.post('/payment/webhook', noCache, async (req: Request, res: Response) => {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET;
    const sig = String(req.header('x-razorpay-signature') || '');
    if (!webhookSecret || !sig) return res.status(400).json({ error: 'Missing webhook signature or secret' });
    const expected = crypto.createHmac('sha256', webhookSecret).update(JSON.stringify(req.body || {})).digest('hex');
    if (expected !== sig) return res.status(400).json({ error: 'Invalid webhook signature' });
    return res.json({ ok: true, received: true });
  });

  router.get('/erp/integrations/status', requireAuth, requireCommerceOrErpStaff, noCache, (_req: Request, res: Response) => {
    const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
    const rzpKey = String(process.env.RAZORPAY_KEY_ID || '');
    const rzpConfigured = Boolean(rzpKey && process.env.RAZORPAY_KEY_SECRET);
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
