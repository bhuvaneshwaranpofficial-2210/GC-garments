import crypto from 'crypto';
import { getPrisma } from '../prisma';
import { dispatchTransactionalEmail, renderBrandedEmailHtml } from './emailOtpService';
import { getIstDateStr } from './erpAnalyticsService';
import { canSendWhatsApp, normalizeWhatsAppPhone } from './whatsapp/whatsappConsentService';
import { getWhatsAppRuntimeConfig } from './whatsapp/whatsappConfig';

export interface AbandonedCartRunResult {
  ok: boolean;
  scannedCarts: number;
  eligibleCarts: number;
  sentCount: number;
  skippedCount: number;
  dispatches: Array<{
    customerId: string;
    email: string;
    itemCount: number;
    estimatedTotal: number;
    status: string;
  }>;
}

export async function runAbandonedCartRecoverySweep(options: {
  source?: 'SCHEDULER' | 'MANUAL' | 'API';
  olderThanHours?: number;
} = {}): Promise<AbandonedCartRunResult> {
  const prisma = getPrisma();
  const olderThanHours = Math.max(1, Number(options.olderThanHours ?? process.env.ABANDONED_CART_HOURS ?? 24));
  const cutoff = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);
  const siteBase = (process.env.PUBLIC_SITE_URL || 'https://girirajcitygarments.com').replace(/\/+$/, '');
  const dateBucket = getIstDateStr();

  const [dbCarts, legacyRows] = await Promise.all([
    prisma.commerceCart
      .findMany({
        where: {
          status: 'ACTIVE',
          updatedAt: { lt: cutoff },
        },
        take: 100,
        orderBy: { updatedAt: 'desc' },
      })
      .catch(() => []),
    prisma.siteContent.findMany({
      where: {
        section: 'CUSTOMER_CART',
        updatedAt: { lt: cutoff },
      },
      take: 100,
      orderBy: { updatedAt: 'desc' },
    }),
  ]);

  const candidates = new Map<string, { customerId: string; items: any[]; updatedAt: Date; fromDbCart: boolean }>();
  for (const row of dbCarts) {
    const items = Array.isArray(row.itemsJson) ? (row.itemsJson as any[]) : [];
    candidates.set(row.customerId, { customerId: row.customerId, items, updatedAt: row.updatedAt, fromDbCart: true });
  }
  for (const row of legacyRows) {
    const customerId = String(row.key || '').replace(/^CUSTOMER_CART_/, '').trim();
    if (!customerId || candidates.has(customerId)) continue;
    const items = Array.isArray(row.dataJson) ? (row.dataJson as any[]) : [];
    candidates.set(customerId, { customerId, items, updatedAt: row.updatedAt, fromDbCart: false });
  }

  const dispatches: AbandonedCartRunResult['dispatches'] = [];
  let eligibleCarts = 0;
  let sentCount = 0;
  let skippedCount = 0;

  for (const candidate of candidates.values()) {
    const { customerId, items, updatedAt } = candidate;
    if (items.length === 0) {
      skippedCount++;
      continue;
    }

    const customer = await prisma.commerceCustomer.findUnique({
      where: { customerId },
    });
    const email = String(customer?.email || '').trim().toLowerCase();
    if (!customer || !customer.isActive || !email.includes('@')) {
      skippedCount++;
      continue;
    }

    const recentCompletedOrder = await prisma.commerceOrder.findFirst({
      where: {
        customerId,
        createdAt: { gte: updatedAt },
        status: { not: 'CANCELLED' },
      },
      select: { orderId: true },
    });
    if (recentCompletedOrder) {
      if (candidate.fromDbCart) {
        await prisma.commerceCart.update({ where: { customerId }, data: { status: 'CONVERTED' } }).catch(() => {});
      }
      skippedCount++;
      continue;
    }

    const idempotencyKey = `ABANDONED_CART:${customerId}:${dateBucket}`;
    const existingLog = await prisma.notificationLog.findUnique({
      where: { idempotencyKey },
      select: { notificationId: true },
    });
    if (existingLog) {
      skippedCount++;
      continue;
    }

    eligibleCarts++;
    const estimatedTotal = items.reduce(
      (sum, it) => sum + Math.max(0, Number(it?.unitPrice || 0)) * Math.max(1, Number(it?.quantity || 1)),
      0
    );
    const itemsSummaryHtml = items
      .slice(0, 5)
      .map(
        (it) =>
          `<li>${String(it?.name || 'Garment')} (${String(it?.size || 'Standard')}) × ${Math.max(1, Number(it?.quantity || 1))}</li>`
      )
      .join('');

    const checkoutUrl = `${siteBase}/checkout`;
    const emailRes = await dispatchTransactionalEmail({
      to: email,
      subject: 'Your Giriraj City Garments selection is waiting for you',
      html: renderBrandedEmailHtml({
        title: 'Complete Your Order',
        greeting: `Namaste ${customer.customerName || 'Valued Guest'},`,
        bodyHtml: `
          <p>You left curated pieces in your Giriraj City Garments bag (${items.length} item${items.length === 1 ? '' : 's'}, approx. ₹${estimatedTotal.toLocaleString('en-IN')}):</p>
          <ul>${itemsSummaryHtml}</ul>
          <p style="margin-top:16px;">
            <a href="${checkoutUrl}" style="display:inline-block;padding:12px 22px;background:#171717;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold;">
              Resume Checkout
            </a>
          </p>
        `,
      }),
      eventType: 'ABANDONED_CART_RECOVERY',
    });

    await prisma.notificationLog
      .create({
        data: {
          notificationId: `ACR-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          channel: 'EMAIL',
          eventType: 'ABANDONED_CART_RECOVERY',
          customerId,
          recipient: email.slice(0, 64),
          templateName: 'abandoned_cart_recovery_v1',
          messageBody: JSON.stringify({ itemCount: items.length, estimatedTotal, source: options.source || 'SCHEDULER' }),
          idempotencyKey,
          status: emailRes.status.slice(0, 24),
        },
      })
      .catch(() => {});

    if (candidate.fromDbCart) {
      await prisma.commerceCart
        .update({
          where: { customerId },
          data: {
            abandonedReminderSentAt: new Date(),
            reminderCount: { increment: 1 },
          },
        })
        .catch(() => {});
    }

    if (emailRes.status === 'SENT') sentCount++;
    else skippedCount++;

    dispatches.push({
      customerId,
      email,
      itemCount: items.length,
      estimatedTotal,
      status: emailRes.status,
    });
  }

  return {
    ok: true,
    scannedCarts: candidates.size,
    eligibleCarts,
    sentCount,
    skippedCount,
    dispatches,
  };
}

export interface PostDeliveryReviewSweepResult {
  ok: boolean;
  scannedOrders: number;
  sentCount: number;
  skippedCount: number;
  invites: Array<{
    orderId: string;
    customerId: string;
    status: string;
    channel: string;
  }>;
}

export async function runPostDeliveryReviewInviteSweep(options: {
  source?: 'SCHEDULER' | 'MANUAL' | 'API';
  delayHours?: number;
} = {}): Promise<PostDeliveryReviewSweepResult> {
  const prisma = getPrisma();
  const delayHours = Math.max(1, Number(options.delayHours ?? 48));
  const cutoff = new Date(Date.now() - delayHours * 60 * 60 * 1000);
  const maxAgeCutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const deliveredOrders = await prisma.commerceOrder.findMany({
    where: {
      status: 'DELIVERED',
      updatedAt: { lte: cutoff, gte: maxAgeCutoff },
    },
    take: 50,
    orderBy: { updatedAt: 'desc' },
  });

  let sentCount = 0;
  let skippedCount = 0;
  const invites: PostDeliveryReviewSweepResult['invites'] = [];

  for (const ord of deliveredOrders) {
    const existingInvite = await prisma.postDeliveryReviewInvite
      .findUnique({ where: { orderId: ord.orderId } })
      .catch(() => null);
    if (existingInvite) {
      skippedCount++;
      continue;
    }

    const phone = normalizeWhatsAppPhone(ord.customerPhone || '');
    const waConsent = phone ? await canSendWhatsApp(phone, 'MARKETING') : { allowed: false, reason: 'NO_PHONE' };

    let inviteStatus = 'SUPPRESSED';
    if (phone && waConsent.allowed) {
      const cfg = await getWhatsAppRuntimeConfig();
      const reviewUrl = `${(process.env.PUBLIC_SITE_URL || 'https://girirajcitygarments.com').replace(/\/+$/, '')}/product`;
      const isLive = Boolean(cfg.automationEnabled) && !cfg.dryRun;
      inviteStatus = isLive ? 'QUEUED' : 'DRY_RUN';
      await prisma.notificationLog
        .create({
          data: {
            notificationId: `PRI-WA-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
            channel: 'WHATSAPP',
            provider: cfg.activeProvider.toUpperCase(),
            eventType: 'ORDER_REVIEW_INVITE',
            orderId: ord.orderId,
            customerId: ord.customerId || '',
            recipient: phone.slice(0, 32),
            templateName: 'post_delivery_review_invite_v1',
            messageBody: `Namaste ${ord.customerName || 'Guest'}, thank you for shopping with Giriraj City Garments (Order ${ord.orderId}). Share your experience at ${reviewUrl}.`,
            idempotencyKey: `REVIEW_INVITE:${ord.orderId}`,
            status: inviteStatus,
          },
        })
        .catch(() => {});
    }

    await prisma.postDeliveryReviewInvite
      .create({
        data: {
          inviteId: `PRI-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          orderId: ord.orderId,
          customerId: ord.customerId || '',
          recipientPhone: phone.slice(0, 32),
          channel: phone ? 'WHATSAPP' : 'NONE',
          status: inviteStatus.slice(0, 24),
        },
      })
      .catch(() => {});

    if (inviteStatus === 'SENT' || inviteStatus === 'DRY_RUN' || inviteStatus === 'QUEUED') {
      sentCount++;
    } else {
      skippedCount++;
    }

    invites.push({
      orderId: ord.orderId,
      customerId: ord.customerId || '',
      status: inviteStatus,
      channel: phone ? 'WHATSAPP' : 'NONE',
    });
  }

  return {
    ok: true,
    scannedOrders: deliveredOrders.length,
    sentCount,
    skippedCount,
    invites,
  };
}
