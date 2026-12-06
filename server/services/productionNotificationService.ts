import crypto from 'crypto';
import { getPrisma } from '../prisma';
import { dispatchTransactionalEmail, renderBrandedEmailHtml } from './emailOtpService';
import { getIstDateStr } from './erpAnalyticsService';
import { isWhatsAppProviderConfigured } from './whatsappBusinessService';
import {
  notifyBalanceDueReminder,
  notifyOrderDispatched,
  notifyPaymentReceipt,
  notifyReadyForPickup,
  notifyTrialReady,
} from './whatsapp/whatsappOutboxService';

export type ProductionNotificationEvent =
  | 'TRIAL_READY'
  | 'READY_FOR_DELIVERY'
  | 'BALANCE_DUE'
  | 'PAYMENT_RECEIPT'
  | 'DISPATCHED';

export interface ProductionNotificationInput {
  orderId: string;
  eventType: ProductionNotificationEvent;
  amountPaid?: number;
  balanceDue?: number;
  trackingNote?: string;
  dateBucket?: string;
}

const EVENT_COPY: Record<
  ProductionNotificationEvent,
  { subject: string; title: string; summary: (input: ProductionNotificationInput) => string }
> = {
  TRIAL_READY: {
    subject: 'Your garment is ready for fitting / trial',
    title: 'Trial Fitting Ready',
    summary: (i) =>
      `Your bespoke garment for order <strong>#${i.orderId}</strong> is ready for a fitting / trial at Giriraj City Garments.`,
  },
  READY_FOR_DELIVERY: {
    subject: 'Your order is ready for delivery',
    title: 'Ready for Collection / Delivery',
    summary: (i) =>
      `Your order <strong>#${i.orderId}</strong> has cleared quality inspection and is ready for delivery.${
        Number(i.balanceDue || 0) > 0
          ? ` Remaining balance due: <strong>₹${Number(i.balanceDue).toLocaleString('en-IN')}</strong>.`
          : ''
      }`,
  },
  BALANCE_DUE: {
    subject: 'Balance payment reminder for your order',
    title: 'Balance Due Summary',
    summary: (i) =>
      `Your order <strong>#${i.orderId}</strong> has a remaining balance of <strong>₹${Number(
        i.balanceDue || 0
      ).toLocaleString('en-IN')}</strong> prior to final dispatch.`,
  },
  PAYMENT_RECEIPT: {
    subject: 'Payment receipt confirmation',
    title: 'Payment Receipt',
    summary: (i) =>
      `Thank you for your payment of <strong>₹${Number(i.amountPaid || 0).toLocaleString(
        'en-IN'
      )}</strong> towards order <strong>#${i.orderId}</strong>. Remaining balance: <strong>₹${Number(
        i.balanceDue || 0
      ).toLocaleString('en-IN')}</strong>.`,
  },
  DISPATCHED: {
    subject: 'Your Giriraj City Garments order has been dispatched',
    title: 'Order Dispatched',
    summary: (i) =>
      `Your order <strong>#${i.orderId}</strong> has been dispatched.${
        i.trackingNote ? ` Details: <strong>${i.trackingNote}</strong>` : ''
      }`,
  },
};

export async function dispatchProductionEventNotification(input: ProductionNotificationInput) {
  const prisma = getPrisma();
  const bucket = input.dateBucket || getIstDateStr();
  const idempotencyKey = `PROD_NOTIF:${input.orderId}:${input.eventType}:${bucket}`.slice(0, 120);

  const alreadySent = await prisma.notificationLog
    .findUnique({ where: { idempotencyKey }, select: { notificationId: true, status: true } })
    .catch(() => null);
  if (alreadySent) {
    return {
      ok: true,
      deduplicated: true,
      status: alreadySent.status,
      whatsappConfigured: Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    };
  }

  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: {
      id: true,
      billNumber: true,
      orderSource: true,
      customerId: true,
      customerNameSnap: true,
      customerPhoneSnap: true,
      customerEmailSnap: true,
      advanceAmount: true,
      balanceAmount: true,
    },
  });

  if (!order) {
    return { ok: false, error: 'Order not found', whatsappConfigured: false };
  }

  const phoneDigits = String(order.customerPhoneSnap || '').replace(/\D/g, '').slice(-10);
  const commerceCust = phoneDigits
    ? await prisma.commerceCustomer
        .findFirst({
          where: { primaryPhone: { in: [phoneDigits, `+91${phoneDigits}`, `91${phoneDigits}`] } },
          select: { email: true },
        })
        .catch(() => null)
    : null;

  const email = String(commerceCust?.email || order.customerEmailSnap || '').trim().toLowerCase();
  const copy = EVENT_COPY[input.eventType];
  const enrichedInput: ProductionNotificationInput = {
    ...input,
    balanceDue: input.balanceDue ?? Number(order.balanceAmount || 0),
    amountPaid: input.amountPaid ?? Number(order.advanceAmount || 0),
  };

  let emailStatus = 'SKIPPED_NO_EMAIL';
  if (email.includes('@')) {
    const emailRes = await dispatchTransactionalEmail({
      to: email,
      subject: `${copy.subject} (#${order.id}) | Giriraj City Garments`,
      html: renderBrandedEmailHtml({
        title: copy.title,
        greeting: `Namaste ${order.customerNameSnap || 'Valued Guest'},`,
        bodyHtml: `<p>${copy.summary(enrichedInput)}</p>`,
      }),
      eventType: input.eventType,
    });
    emailStatus = emailRes.status;
  }

  const waConfigured = isWhatsAppProviderConfigured();

  await prisma.notificationLog
    .upsert({
      where: { idempotencyKey },
      update: {},
      create: {
        notificationId: `PN-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        channel: 'EMAIL',
        eventType: input.eventType,
        orderId: order.id,
        customerId: order.customerId || '',
        recipient: (email || phoneDigits || order.customerNameSnap || 'CUSTOMER').slice(0, 64),
        templateName: `prod_${input.eventType.toLowerCase()}`,
        messageBody: JSON.stringify({
          orderId: order.id,
          eventType: input.eventType,
          balanceDue: enrichedInput.balanceDue,
          amountPaid: enrichedInput.amountPaid,
          whatsappConfigured: waConfigured,
        }),
        idempotencyKey,
        status: emailStatus.slice(0, 24),
      },
    })
    .catch(() => {});

  // Trigger real consented WhatsApp automation independently (non-blocking, own idempotency key).
  if (phoneDigits.length >= 10) {
    try {
      const custPhone = order.customerPhoneSnap || phoneDigits;
      const custOrderNo = order.billNumber || order.id;
      const deliveryMode: 'STORE_PICKUP' | 'COURIER' =
        order.orderSource === 'ONLINE' || Boolean(input.trackingNote) ? 'COURIER' : 'STORE_PICKUP';
      if (input.eventType === 'TRIAL_READY') {
        await notifyTrialReady({
          orderId: order.id,
          orderNumber: custOrderNo,
          customerId: order.customerId || '',
          customerName: order.customerNameSnap || 'Valued Guest',
          customerPhone: custPhone,
          trialRequired: true,
        });
      } else if (input.eventType === 'READY_FOR_DELIVERY') {
        await notifyReadyForPickup({
          id: order.id,
          billNumber: custOrderNo,
          deliveryMode,
          customer: {
            customerId: order.customerId || '',
            customerName: order.customerNameSnap || 'Valued Guest',
            primaryPhone: custPhone,
            billNumber: custOrderNo,
          },
          billing: { balanceAmount: Number(order.balanceAmount || 0) },
        });
      } else if (input.eventType === 'BALANCE_DUE' && Number(enrichedInput.balanceDue || 0) > 0) {
        await notifyBalanceDueReminder(order.id);
      } else if (input.eventType === 'PAYMENT_RECEIPT' && Number(enrichedInput.amountPaid || 0) > 0) {
        await notifyPaymentReceipt({
          orderId: order.id,
          orderNumber: custOrderNo,
          paymentId: `${input.orderId}_${bucket}`,
          paymentStatus: 'VERIFIED',
          paymentType: 'PARTIAL',
          customerId: order.customerId || '',
          customerName: order.customerNameSnap || 'Valued Guest',
          customerPhone: custPhone,
          amountPaid: Number(enrichedInput.amountPaid || 0),
          paymentMethod: 'ERP',
          totalPaid: Number(order.advanceAmount || 0),
          balanceDue: Number(enrichedInput.balanceDue || 0),
        });
      } else if (input.eventType === 'DISPATCHED') {
        await notifyOrderDispatched({
          orderId: order.id,
          orderNumber: custOrderNo,
          customerId: order.customerId || '',
          customerName: order.customerNameSnap || 'Valued Guest',
          customerPhone: custPhone,
          dispatchDate: bucket,
          deliveryMode,
          trackingDetails: input.trackingNote,
        });
      }
    } catch {
      // Never block order workflow on WhatsApp notification dispatch failure
    }
  }

  return {
    ok: true,
    deduplicated: false,
    status: emailStatus,
    email: email || null,
    whatsappConfigured: waConfigured,
  };
}
