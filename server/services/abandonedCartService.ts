import crypto from 'crypto';
import { getPrisma } from '../prisma';
import { dispatchTransactionalEmail, renderBrandedEmailHtml } from './emailOtpService';
import { getIstDateStr } from './erpAnalyticsService';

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

  const cartRows = await prisma.siteContent.findMany({
    where: {
      section: 'CUSTOMER_CART',
      updatedAt: { lt: cutoff },
    },
    take: 100,
    orderBy: { updatedAt: 'desc' },
  });

  const dispatches: AbandonedCartRunResult['dispatches'] = [];
  let eligibleCarts = 0;
  let sentCount = 0;
  let skippedCount = 0;

  for (const row of cartRows) {
    const items = Array.isArray(row.dataJson) ? (row.dataJson as any[]) : [];
    if (items.length === 0) {
      skippedCount++;
      continue;
    }

    const customerId = String(row.key || '').replace(/^CUSTOMER_CART_/, '').trim();
    if (!customerId) {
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
        createdAt: { gte: row.updatedAt },
        status: { not: 'CANCELLED' },
      },
      select: { orderId: true },
    });
    if (recentCompletedOrder) {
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
    scannedCarts: cartRows.length,
    eligibleCarts,
    sentCount,
    skippedCount,
    dispatches,
  };
}
