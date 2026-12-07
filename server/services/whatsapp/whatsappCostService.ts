import crypto from 'crypto';
import { getPrisma } from '../../prisma';
import { getIstDateStr } from '../erpAnalyticsService';
import { getWhatsAppRuntimeConfig } from './whatsappConfig';

export const DEFAULT_INDIA_RATE_CARD_ID = 'META-IN-2026-V1';
export const DEFAULT_MSG91_RATE_CARD_ID = 'MSG91-IN-2026-V1';

export async function ensureDefaultMsg91RateCard() {
  const prisma = getPrisma();
  const existing = await prisma.whatsappRateCard.findFirst({
    where: { provider: 'MSG91', countryCode: 'IN', isActive: true },
    orderBy: { effectiveFrom: 'desc' },
  });
  if (existing) return existing;

  const byId = await prisma.whatsappRateCard.findUnique({
    where: { rateCardId: DEFAULT_MSG91_RATE_CARD_ID },
  });
  if (byId) return byId;

  try {
    return await prisma.whatsappRateCard.create({
      data: {
        rateCardId: DEFAULT_MSG91_RATE_CARD_ID,
        provider: 'MSG91',
        countryCode: 'IN',
        currency: 'INR',
        effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
        marketingRate: 0.8631,
        utilityRate: 0.115,
        authenticationRate: 0.115,
        serviceRate: 0.115,
        freeServiceMonthlyQuota: 0,
        taxRatePercent: 18.0,
        bspPlatformFeeMonthly: 500.0,
        isActive: true,
        notes: 'Configurable MSG91 India rate card estimate (Utility ₹0.115, Marketing ₹0.8631, Titan ₹500/mo, 18% GST). ESTIMATED COST — NOT FINAL INVOICE.',
      },
    });
  } catch {
    const raced = await prisma.whatsappRateCard.findUnique({
      where: { rateCardId: DEFAULT_MSG91_RATE_CARD_ID },
    });
    if (raced) return raced;
    throw new Error('Failed to initialize default MSG91 rate card.');
  }
}

export interface RateCardUpsertInput {
  rateCardId?: string;
  provider?: string;
  countryCode?: string;
  currency?: string;
  effectiveFrom?: string;
  effectiveTo?: string | null;
  marketingRate: number;
  utilityRate: number;
  authenticationRate: number;
  serviceRate: number;
  freeServiceMonthlyQuota?: number;
  taxRatePercent?: number;
  bspPlatformFeeMonthly?: number;
  isActive?: boolean;
  notes?: string;
}

export async function ensureDefaultMetaRateCard() {
  const prisma = getPrisma();
  const existing = await prisma.whatsappRateCard.findFirst({
    where: { provider: 'META', countryCode: 'IN', isActive: true },
    orderBy: { effectiveFrom: 'desc' },
  });
  if (existing) return existing;

  const byId = await prisma.whatsappRateCard.findUnique({
    where: { rateCardId: DEFAULT_INDIA_RATE_CARD_ID },
  });
  if (byId) return byId;

  try {
    return await prisma.whatsappRateCard.create({
      data: {
        rateCardId: DEFAULT_INDIA_RATE_CARD_ID,
        provider: 'META',
        countryCode: 'IN',
        currency: 'INR',
        effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
        marketingRate: 0.8631,
        utilityRate: 0.115,
        authenticationRate: 0.115,
        serviceRate: 0.115,
        freeServiceMonthlyQuota: 1000,
        taxRatePercent: 18.0,
        bspPlatformFeeMonthly: 0.0,
        isActive: true,
        notes: 'Default Meta Cloud API India rate card (INR per delivered message, 1000 free service tier, 18% GST).',
      },
    });
  } catch {
    const raced = await prisma.whatsappRateCard.findUnique({
      where: { rateCardId: DEFAULT_INDIA_RATE_CARD_ID },
    });
    if (raced) return raced;
    throw new Error('Failed to initialize default Meta rate card.');
  }
}

export async function listRateCards() {
  const prisma = getPrisma();
  await ensureDefaultMetaRateCard();
  return prisma.whatsappRateCard.findMany({
    orderBy: [{ isActive: 'desc' }, { effectiveFrom: 'desc' }],
  });
}

export async function upsertWhatsAppRateCard(input: RateCardUpsertInput) {
  const prisma = getPrisma();
  const provider = String(input.provider || 'META').toUpperCase();
  const countryCode = String(input.countryCode || 'IN').toUpperCase();
  const makeActive = input.isActive !== false;
  const rateCardId =
    String(input.rateCardId || '').trim() ||
    `RC-${provider}-${countryCode}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  if (makeActive) {
    await prisma.whatsappRateCard.updateMany({
      where: {
        provider,
        countryCode,
        isActive: true,
        NOT: { rateCardId },
      },
      data: {
        isActive: false,
        effectiveTo: new Date(),
      },
    });
  }

  return prisma.whatsappRateCard.upsert({
    where: { rateCardId },
    update: {
      provider,
      countryCode,
      currency: String(input.currency || 'INR').toUpperCase(),
      effectiveFrom: input.effectiveFrom ? new Date(input.effectiveFrom) : new Date(),
      effectiveTo: input.effectiveTo ? new Date(input.effectiveTo) : null,
      marketingRate: Math.max(0, Number(input.marketingRate ?? 0)),
      utilityRate: Math.max(0, Number(input.utilityRate ?? 0)),
      authenticationRate: Math.max(0, Number(input.authenticationRate ?? 0)),
      serviceRate: Math.max(0, Number(input.serviceRate ?? 0)),
      freeServiceMonthlyQuota: Math.max(0, Math.floor(Number(input.freeServiceMonthlyQuota ?? 1000))),
      taxRatePercent: Math.max(0, Number(input.taxRatePercent ?? 18)),
      bspPlatformFeeMonthly: Math.max(0, Number(input.bspPlatformFeeMonthly ?? 0)),
      isActive: makeActive,
      notes: String(input.notes || '').slice(0, 255),
    },
    create: {
      rateCardId,
      provider,
      countryCode,
      currency: String(input.currency || 'INR').toUpperCase(),
      effectiveFrom: input.effectiveFrom ? new Date(input.effectiveFrom) : new Date(),
      effectiveTo: input.effectiveTo ? new Date(input.effectiveTo) : null,
      marketingRate: Math.max(0, Number(input.marketingRate ?? 0)),
      utilityRate: Math.max(0, Number(input.utilityRate ?? 0)),
      authenticationRate: Math.max(0, Number(input.authenticationRate ?? 0)),
      serviceRate: Math.max(0, Number(input.serviceRate ?? 0)),
      freeServiceMonthlyQuota: Math.max(0, Math.floor(Number(input.freeServiceMonthlyQuota ?? 1000))),
      taxRatePercent: Math.max(0, Number(input.taxRatePercent ?? 18)),
      bspPlatformFeeMonthly: Math.max(0, Number(input.bspPlatformFeeMonthly ?? 0)),
      isActive: makeActive,
      notes: String(input.notes || '').slice(0, 255),
    },
  });
}

function getMonthBounds(monthStr?: string): { month: string; start: Date; end: Date } {
  const fallbackMonth = getIstDateStr().slice(0, 7);
  const clean = /^\d{4}-\d{2}$/.test(String(monthStr || '').trim()) ? String(monthStr).trim() : fallbackMonth;
  const [yr, mo] = clean.split('-').map((n) => Number(n));
  const start = new Date(Date.UTC(yr, mo - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(yr, mo, 1, 0, 0, 0, 0));
  return { month: clean, start, end };
}

export async function getWhatsAppCostSummary(monthStr?: string) {
  const prisma = getPrisma();
  const cfg = await getWhatsAppRuntimeConfig();
  const activeRateCard = await ensureDefaultMetaRateCard();
  const { month, start, end } = getMonthBounds(monthStr);

  const [outboxLogs, inboxMessages] = await Promise.all([
    prisma.notificationLog.findMany({
      where: {
        createdAt: { gte: start, lt: end },
      },
      select: {
        status: true,
        eventType: true,
        templateName: true,
        provider: true,
      },
    }),
    prisma.whatsappMessage.findMany({
      where: {
        direction: 'OUTBOUND',
        isInternalNote: false,
        createdAt: { gte: start, lt: end },
      },
      select: {
        deliveryStatus: true,
        messageCategory: true,
        provider: true,
      },
    }),
  ]);

  let marketingDelivered = 0;
  let utilityDelivered = 0;
  let authenticationDelivered = 0;
  let serviceDelivered = 0;
  let acceptedOrSentCount = 0;
  let failedMessages = 0;
  let suppressedMessages = 0;

  for (const log of outboxLogs) {
    const st = String(log.status || '').toUpperCase();
    if (st === 'FAILED') {
      failedMessages += 1;
      continue;
    }
    if (st === 'SUPPRESSED' || st === 'CANCELLED') {
      suppressedMessages += 1;
      continue;
    }
    if (st === 'ACCEPTED' || st === 'SENT') {
      acceptedOrSentCount += 1;
    }
    if (st === 'DELIVERED' || st === 'READ') {
      const tmpl = Object.values(cfg.templates).find(
        (t) => t.eventType === log.eventType || t.templateName === log.templateName,
      );
      const cat = String(tmpl?.category || 'UTILITY').toUpperCase();
      if (cat === 'MARKETING') marketingDelivered += 1;
      else if (cat === 'AUTHENTICATION') authenticationDelivered += 1;
      else utilityDelivered += 1;
    }
  }

  for (const msg of inboxMessages) {
    const st = String(msg.deliveryStatus || '').toUpperCase();
    if (st === 'FAILED') {
      failedMessages += 1;
      continue;
    }
    if (st === 'ACCEPTED' || st === 'SENT') {
      acceptedOrSentCount += 1;
    }
    if (st === 'DELIVERED' || st === 'READ') {
      const cat = String(msg.messageCategory || 'SERVICE').toUpperCase();
      if (cat === 'MARKETING') marketingDelivered += 1;
      else if (cat === 'UTILITY') utilityDelivered += 1;
      else if (cat === 'AUTHENTICATION') authenticationDelivered += 1;
      else serviceDelivered += 1;
    }
  }

  const totalDelivered =
    marketingDelivered + utilityDelivered + authenticationDelivered + serviceDelivered;

  const freeQuota = Number(activeRateCard.freeServiceMonthlyQuota || 0);
  const freeServiceUsed = Math.min(serviceDelivered, freeQuota);
  const billableServiceDelivered = Math.max(0, serviceDelivered - freeQuota);

  const mRate = Number(activeRateCard.marketingRate || 0);
  const uRate = Number(activeRateCard.utilityRate || 0);
  const aRate = Number(activeRateCard.authenticationRate || 0);
  const sRate = Number(activeRateCard.serviceRate || 0);

  const marketingChargeInr = Number((marketingDelivered * mRate).toFixed(2));
  const utilityChargeInr = Number((utilityDelivered * uRate).toFixed(2));
  const authenticationChargeInr = Number((authenticationDelivered * aRate).toFixed(2));
  const serviceChargeInr = Number((billableServiceDelivered * sRate).toFixed(2));

  const metaChargesInr = Number(
    (marketingChargeInr + utilityChargeInr + authenticationChargeInr + serviceChargeInr).toFixed(2),
  );
  const taxRatePercent = Number(activeRateCard.taxRatePercent || 0);
  const gstTaxInr = Number(((metaChargesInr * taxRatePercent) / 100).toFixed(2));
  const bspPlatformChargesInr = Number(
    (cfg.activeProvider === 'wati' ? Number(activeRateCard.bspPlatformFeeMonthly || 0) : 0).toFixed(2),
  );
  const estimatedTotalInr = Number((metaChargesInr + gstTaxInr + bspPlatformChargesInr).toFixed(2));

  return {
    month,
    activeProvider: cfg.activeProvider,
    marketingAutomationEnabled: false,
    counts: {
      totalDelivered,
      acceptedOrSentCount,
      marketingDelivered,
      utilityDelivered,
      authenticationDelivered,
      serviceDelivered,
      freeServiceQuota: freeQuota,
      freeServiceUsed,
      billableServiceDelivered,
      failedMessages,
      suppressedMessages,
      totalOutboundAttempts: outboxLogs.length + inboxMessages.length,
    },
    charges: {
      currency: activeRateCard.currency || 'INR',
      metaChargesInr,
      marketingChargeInr,
      utilityChargeInr,
      authenticationChargeInr,
      serviceChargeInr,
      taxRatePercent,
      gstTaxInr,
      bspPlatformChargesInr,
      estimatedTotalInr,
    },
    rateCard: {
      rateCardId: activeRateCard.rateCardId,
      provider: activeRateCard.provider,
      countryCode: activeRateCard.countryCode,
      currency: activeRateCard.currency,
      effectiveFrom: activeRateCard.effectiveFrom,
      effectiveTo: activeRateCard.effectiveTo,
      marketingRate: mRate,
      utilityRate: uRate,
      authenticationRate: aRate,
      serviceRate: sRate,
      freeServiceMonthlyQuota: freeQuota,
      taxRatePercent,
      bspPlatformFeeMonthly: Number(activeRateCard.bspPlatformFeeMonthly || 0),
      notes: activeRateCard.notes,
    },
  };
}
