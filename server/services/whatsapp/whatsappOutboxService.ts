import crypto from 'crypto';
import { getPrisma } from '../../prisma';
import { getIstDateStr } from '../erpAnalyticsService';
import { isOrderReadyForDispatch } from '../../../src/utils/pipelineStage';
import { MetaCloudWhatsAppProvider } from './metaProvider';
import { Msg91WhatsAppProvider } from './msg91Provider';
import { WatiApiV3Provider } from './watiProvider';
import { WaapiQrWhatsAppProvider } from './waapiProvider';
import { getWhatsAppRuntimeConfig } from './whatsappConfig';
import { canSendWhatsApp, isValidWhatsAppPhone, normalizeWhatsAppPhone } from './whatsappConsentService';
import type {
  TemplateParameterItem,
  WhatsAppAutomationEvent,
  WhatsAppProvider,
  WhatsAppProviderId,
} from './types';

const metaProvider = new MetaCloudWhatsAppProvider();
const msg91Provider = new Msg91WhatsAppProvider();
const watiProvider = new WatiApiV3Provider();
const waapiProvider = new WaapiQrWhatsAppProvider();

let testProviderOverride: WhatsAppProvider | null = null;
export function __setWhatsAppProviderForTests(provider: WhatsAppProvider | null) {
  testProviderOverride = provider;
}

export function getActiveWhatsAppProvider(providerId?: WhatsAppProviderId): WhatsAppProvider {
  if (testProviderOverride) return testProviderOverride;
  const envRaw = String(process.env.WHATSAPP_PROVIDER || 'meta').toLowerCase();
  const selected: WhatsAppProviderId =
    providerId ||
    (envRaw === 'waapi'
      ? 'waapi'
      : envRaw === 'wati'
        ? 'wati'
        : envRaw === 'msg91'
          ? 'msg91'
          : 'meta');
  if (selected === 'waapi') return waapiProvider;
  if (selected === 'wati') return watiProvider;
  if (selected === 'msg91') return msg91Provider;
  return metaProvider;
}

export interface DispatchWhatsAppEventInput {
  eventType: WhatsAppAutomationEvent;
  orderId: string;
  customerId?: string;
  recipientPhone: string;
  transitionRef: string;
  parameters: TemplateParameterItem[];
  bypassAutomationSwitch?: boolean;
  overrideDryRun?: boolean;
}

function interpolateTemplateBody(body: string, params: TemplateParameterItem[]): string {
  let out = body;
  for (const p of params) {
    out = out.replaceAll(`{{${p.name}}}`, p.value);
  }
  return out;
}

export async function dispatchWhatsAppAutomationEvent(input: DispatchWhatsAppEventInput) {
  const prisma = getPrisma();
  const cfg = await getWhatsAppRuntimeConfig();
  const provider = getActiveWhatsAppProvider(cfg.activeProvider);
  const templateEntry = cfg.templates[input.eventType];
  const phone = normalizeWhatsAppPhone(input.recipientPhone);

  const deterministicKey = `WA_OUTBOX:${input.eventType}:${input.orderId}:${input.transitionRef}:${phone || 'NONE'}`.slice(0, 120);

  // Deduplication check before any external dispatch
  const existing = await prisma.notificationLog.findUnique({
    where: { idempotencyKey: deterministicKey },
  });
  if (existing) {
    return { ok: true, deduplicated: true, log: existing };
  }

  const notificationId = `WA-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const renderedBody = interpolateTemplateBody(templateEntry.bodyPreview, input.parameters);

  const createSuppressed = async (reason: string, category: string) => {
    try {
      const log = await prisma.notificationLog.create({
        data: {
          notificationId,
          channel: 'WHATSAPP',
          provider: provider.id.toUpperCase(),
          eventType: input.eventType,
          orderId: input.orderId,
          customerId: input.customerId || '',
          recipient: (phone || String(input.recipientPhone || 'MISSING')).slice(0, 64),
          templateName: templateEntry.templateName,
          messageBody: renderedBody,
          parameterSnapshotJson: input.parameters as any,
          idempotencyKey: deterministicKey,
          status: 'SUPPRESSED',
          failureCategory: category,
          attempts: 1,
          lastError: reason,
        },
      });
      return { ok: false, deduplicated: false, suppressed: true, log };
    } catch (e: any) {
      if (e?.code === 'P2002') {
        const dup = await prisma.notificationLog.findUnique({ where: { idempotencyKey: deterministicKey } });
        if (dup) return { ok: true, deduplicated: true, log: dup };
      }
      throw e;
    }
  };

  if (!isValidWhatsAppPhone(phone)) {
    return createSuppressed('Invalid or missing customer WhatsApp phone number.', 'INVALID_RECIPIENT');
  }

  if (!input.bypassAutomationSwitch && (!cfg.automationEnabled || !cfg.events[input.eventType])) {
    return createSuppressed(
      !cfg.automationEnabled
        ? 'WhatsApp automation is disabled globally (WHATSAPP_AUTOMATION_ENABLED=false).'
        : `Event ${input.eventType} is disabled in settings.`,
      'PERMISSION',
    );
  }

  const consentCheck = await canSendWhatsApp(
    phone,
    templateEntry.category === 'MARKETING' ? 'MARKETING' : 'TRANSACTIONAL',
  );
  if (!consentCheck.allowed) {
    return createSuppressed(
      `Suppressed by customer consent policy: ${consentCheck.reason}`,
      'PERMISSION',
    );
  }

  const effectiveDryRun = typeof input.overrideDryRun === 'boolean' ? input.overrideDryRun : cfg.dryRun;
  if (effectiveDryRun) {
    return createSuppressed(
      `Dry-run mode active: previewed ${templateEntry.templateName} without contacting ${provider.id.toUpperCase()}.`,
      'NOT_CONFIGURED',
    );
  }

  if (!templateEntry.approved && provider.id !== 'waapi') {
    return createSuppressed(
      `Blocked send: template ${templateEntry.templateName} is ${templateEntry.statusLabel} (unapproved).`,
      'INVALID_TEMPLATE',
    );
  }

  // Reserve outbox slot as PROCESSING first to prevent concurrent duplicate provider calls.
  try {
    await prisma.notificationLog.create({
      data: {
        notificationId,
        channel: 'WHATSAPP',
        provider: provider.id.toUpperCase(),
        eventType: input.eventType,
        orderId: input.orderId,
        customerId: input.customerId || '',
        recipient: phone,
        templateName: templateEntry.templateName,
        messageBody: renderedBody,
        parameterSnapshotJson: input.parameters as any,
        idempotencyKey: deterministicKey,
        status: 'PROCESSING',
        attempts: 1,
      },
    });
  } catch (e: any) {
    if (e?.code === 'P2002') {
      const dup = await prisma.notificationLog.findUnique({ where: { idempotencyKey: deterministicKey } });
      if (dup) return { ok: true, deduplicated: true, log: dup };
    }
    throw e;
  }

  // Single provider send (never silently fail over to another provider).
  const sendRes = await provider.sendTemplateMessage({
    recipientPhone: phone,
    templateName: templateEntry.templateName,
    language: templateEntry.language,
    broadcastName: `GCG_${input.eventType}_${input.orderId}`,
    localMessageId: notificationId,
    parameters: input.parameters,
    fallbackBody: renderedBody,
  });

  const nextRetryAt =
    !sendRes.ok && sendRes.retryable ? new Date(Date.now() + 5 * 60 * 1000) : null;

  const updated = await prisma.notificationLog.update({
    where: { notificationId },
    data: {
      status: sendRes.ok ? sendRes.status : 'FAILED',
      providerMessageId: sendRes.providerMessageId,
      failureCategory: sendRes.failureCategory,
      lastError: sendRes.ok ? '' : sendRes.errorMessage,
      nextRetryAt,
    },
  });

  return { ok: sendRes.ok, deduplicated: false, suppressed: false, log: updated, providerResult: sendRes };
}

export async function retryWhatsAppNotification(notificationId: string) {
  const prisma = getPrisma();
  const cfg = await getWhatsAppRuntimeConfig();
  const record = await prisma.notificationLog.findUnique({ where: { notificationId } });
  if (!record) throw new Error('NotificationLog record not found.');
  if (['SENT', 'DELIVERED', 'READ', 'CANCELLED'].includes(record.status)) {
    return { ok: true, skipped: true, reason: `Status already ${record.status}`, log: record };
  }
  if (record.attempts >= cfg.maxRetryAttempts) {
    return { ok: false, skipped: true, reason: 'Max retry attempts reached.', log: record };
  }

  const consentCheck = await canSendWhatsApp(record.recipient, 'TRANSACTIONAL');
  if (!consentCheck.allowed) {
    const suppressed = await prisma.notificationLog.update({
      where: { notificationId },
      data: {
        status: 'SUPPRESSED',
        failureCategory: 'PERMISSION',
        lastError: `Retry suppressed: ${consentCheck.reason}`,
        nextRetryAt: null,
      },
    });
    return { ok: false, skipped: true, reason: consentCheck.reason, log: suppressed };
  }

  const recProv = String(record.provider || '').toLowerCase();
  const provider = getActiveWhatsAppProvider(
    recProv === 'waapi' ? 'waapi' : recProv === 'wati' ? 'wati' : 'meta',
  );

  // If previous outcome was unknown or accepted, check status before re-sending to prevent duplicates!
  if (
    record.providerMessageId &&
    (record.failureCategory === 'UNKNOWN_OUTCOME' ||
      record.failureCategory === 'SERVER_ERROR' ||
      record.status === 'ACCEPTED')
  ) {
    const statusLookup = await provider.getMessageStatus(record.providerMessageId, record.recipient);
    if (statusLookup.found && statusLookup.status !== 'FAILED') {
      const synced = await prisma.notificationLog.update({
        where: { notificationId },
        data: {
          status: statusLookup.status,
          lastError: '',
          failureCategory: '',
          nextRetryAt: null,
          ...(statusLookup.status === 'DELIVERED' ? { deliveredAt: new Date() } : {}),
          ...(statusLookup.status === 'READ' ? { readAt: new Date(), deliveredAt: new Date() } : {}),
        },
      });
      return { ok: true, skipped: true, reason: 'Resolved existing provider message status.', log: synced };
    }
  }
  if (record.status === 'ACCEPTED') {
    return {
      ok: true,
      skipped: true,
      reason: 'Notification already ACCEPTED by provider; never replayed automatically.',
      log: record,
    };
  }

  const params = Array.isArray(record.parameterSnapshotJson)
    ? (record.parameterSnapshotJson as unknown as TemplateParameterItem[])
    : [];

  const templateMeta = Object.values(cfg.templates).find((t) => t.templateName === record.templateName);
  if (provider.id !== 'waapi' && !templateMeta?.approved) {
    const blocked = await prisma.notificationLog.update({
      where: { notificationId },
      data: {
        status: 'SUPPRESSED',
        failureCategory: 'INVALID_TEMPLATE',
        lastError: 'Template is not approved for live send.',
        nextRetryAt: null,
      },
    });
    return { ok: false, skipped: true, reason: 'TEMPLATE_NOT_APPROVED', log: blocked };
  }

  const nextAttempt = record.attempts + 1;
  const res = await provider.sendTemplateMessage({
    recipientPhone: record.recipient,
    templateName: record.templateName,
    language: templateMeta?.language || 'en',
    localMessageId: record.notificationId,
    parameters: params,
    fallbackBody: record.messageBody,
  });

  const backoffMinutes = 5 * Math.pow(3, nextAttempt - 1);
  const nextRetryAt =
    !res.ok && res.retryable && nextAttempt < cfg.maxRetryAttempts
      ? new Date(Date.now() + backoffMinutes * 60 * 1000)
      : null;

  const updated = await prisma.notificationLog.update({
    where: { notificationId },
    data: {
      attempts: nextAttempt,
      status: res.ok ? res.status : 'FAILED',
      providerMessageId: res.providerMessageId || record.providerMessageId,
      failureCategory: res.failureCategory,
      lastError: res.ok ? '' : res.errorMessage,
      nextRetryAt,
    },
  });

  return { ok: res.ok, skipped: false, log: updated, providerResult: res };
}

// ── Domain-Specific Trigger Helpers (9 Core Business Automations) ────────────

function resolveCustomerOrderNumber(orderNumber?: string, fallbackBillOrId?: string): string {
  const clean = String(orderNumber || fallbackBillOrId || '').trim();
  return clean || 'ORDER';
}

export async function notifyOrderConfirmed(input: {
  orderId: string;
  orderNumber: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  garmentSummary: string;
  sourceTag?: string;
}) {
  return dispatchWhatsAppAutomationEvent({
    eventType: 'ORDER_CONFIRMATION',
    orderId: input.orderId,
    customerId: input.customerId,
    recipientPhone: input.customerPhone,
    transitionRef: input.sourceTag || 'CONFIRMED',
    parameters: [
      { name: 'customer_name', value: input.customerName || 'Valued Guest' },
      { name: 'order_number', value: resolveCustomerOrderNumber(input.orderNumber, input.orderId) },
      { name: 'garment_summary', value: input.garmentSummary || 'Garment Order' },
      { name: 'tracking_url', value: 'https://girirajcitygarments.com/track-order' },
    ],
  });
}

export async function notifyPaymentReceipt(input: {
  orderId: string;
  orderNumber?: string;
  paymentId: string;
  paymentStatus: string;
  paymentType: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  amountPaid: number;
  paymentMethod: string;
  totalPaid: number;
  balanceDue: number;
}) {
  if (String(input.paymentStatus).toUpperCase() !== 'VERIFIED') {
    return { ok: false, skipped: true, reason: 'Payment is not VERIFIED' };
  }
  if (String(input.paymentType).toUpperCase() === 'REFUND' || input.amountPaid <= 0) {
    return { ok: false, skipped: true, reason: 'Non-positive or refund payment excluded from receipt' };
  }
  return dispatchWhatsAppAutomationEvent({
    eventType: 'PAYMENT_RECEIPT',
    orderId: input.orderId,
    customerId: input.customerId,
    recipientPhone: input.customerPhone,
    transitionRef: input.paymentId,
    parameters: [
      { name: 'customer_name', value: input.customerName || 'Valued Guest' },
      { name: 'amount_paid', value: Number(input.amountPaid).toLocaleString('en-IN') },
      { name: 'payment_method', value: input.paymentMethod || 'CASH' },
      { name: 'order_number', value: resolveCustomerOrderNumber(input.orderNumber, input.orderId) },
      { name: 'total_paid', value: Number(input.totalPaid).toLocaleString('en-IN') },
      { name: 'balance_due', value: Math.max(0, Number(input.balanceDue)).toLocaleString('en-IN') },
    ],
  });
}

export async function notifyProductionProgress(input: {
  orderId: string;
  orderNumber?: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  garmentSummary: string;
  milestoneKey: 'PRODUCTION_STARTED' | 'CUTTING_COMPLETED' | 'STITCHING_UNDERWAY' | 'QC_COMPLETED';
  milestoneLabel: string;
  isInternalRework?: boolean;
}) {
  // Never spam internal QC rework / rejection details to customers.
  if (input.isInternalRework) {
    return { ok: false, skipped: true, reason: 'Internal rework kept internal' };
  }
  return dispatchWhatsAppAutomationEvent({
    eventType: 'PRODUCTION_PROGRESS',
    orderId: input.orderId,
    customerId: input.customerId,
    recipientPhone: input.customerPhone,
    transitionRef: input.milestoneKey,
    parameters: [
      { name: 'customer_name', value: input.customerName || 'Valued Guest' },
      { name: 'order_number', value: resolveCustomerOrderNumber(input.orderNumber, input.orderId) },
      { name: 'garment_summary', value: input.garmentSummary || 'Garments' },
      { name: 'milestone_label', value: input.milestoneLabel },
    ],
  });
}

export async function notifyTrialReady(input: {
  orderId: string;
  orderNumber?: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  trialRequired: boolean;
}) {
  if (!input.trialRequired) {
    return { ok: false, skipped: true, reason: 'Order does not require trial fitting' };
  }
  return dispatchWhatsAppAutomationEvent({
    eventType: 'TRIAL_READY',
    orderId: input.orderId,
    customerId: input.customerId,
    recipientPhone: input.customerPhone,
    transitionRef: 'TRIAL_READY',
    parameters: [
      { name: 'customer_name', value: input.customerName || 'Valued Guest' },
      { name: 'order_number', value: resolveCustomerOrderNumber(input.orderNumber, input.orderId) },
    ],
  });
}

export async function notifyReadyForPickup(orderObj: {
  id: string;
  billNumber?: string;
  orderNumber?: string;
  orderSource?: string;
  deliveryMode?: 'STORE_PICKUP' | 'COURIER';
  customer?: { customerId?: string; customerName?: string; primaryPhone?: string; billNumber?: string };
  billing?: { balanceAmount?: number };
  garmentSpecs?: any[];
}) {
  // Enforce strict QC gate before sending READY_FOR_PICKUP.
  if (!isOrderReadyForDispatch(orderObj as any)) {
    return { ok: false, skipped: true, reason: 'Blocked: order has not passed required QC checks' };
  }
  const customerOrderNo = resolveCustomerOrderNumber(
    orderObj.orderNumber || orderObj.customer?.billNumber || orderObj.billNumber,
    orderObj.id,
  );
  const mode =
    orderObj.deliveryMode ||
    (String(orderObj.orderSource || '').toUpperCase() === 'ONLINE' ? 'COURIER' : 'STORE_PICKUP');
  const balance = Math.max(0, Number(orderObj.billing?.balanceAmount || 0));
  const modePrefix =
    mode === 'COURIER'
      ? 'Prepared for courier dispatch.'
      : 'Ready for in-store pickup at Giriraj City Garments.';
  const balanceNote =
    balance > 0
      ? `${modePrefix} Remaining balance due: Rs. ${balance.toLocaleString('en-IN')}.`
      : `${modePrefix} Payment settled in full.`;
  return dispatchWhatsAppAutomationEvent({
    eventType: 'READY_FOR_PICKUP',
    orderId: orderObj.id,
    customerId: orderObj.customer?.customerId,
    recipientPhone: orderObj.customer?.primaryPhone || '',
    transitionRef: 'READY_FOR_PICKUP',
    parameters: [
      { name: 'customer_name', value: orderObj.customer?.customerName || 'Valued Guest' },
      { name: 'order_number', value: customerOrderNo },
      { name: 'balance_note', value: balanceNote },
    ],
  });
}

export async function notifyOrderDispatched(input: {
  orderId: string;
  orderNumber?: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  dispatchDate: string;
  deliveryMode?: 'STORE_PICKUP' | 'COURIER';
  trackingDetails?: string;
}) {
  const mode = input.deliveryMode || (input.trackingDetails ? 'COURIER' : 'STORE_PICKUP');
  if (mode === 'STORE_PICKUP') {
    return {
      ok: false,
      skipped: true,
      reason: 'Store pickup orders do not emit courier DISPATCHED notice; send DELIVERED at counter handover.',
    };
  }
  return dispatchWhatsAppAutomationEvent({
    eventType: 'DISPATCHED',
    orderId: input.orderId,
    customerId: input.customerId,
    recipientPhone: input.customerPhone,
    transitionRef: 'DISPATCHED',
    parameters: [
      { name: 'customer_name', value: input.customerName || 'Valued Guest' },
      { name: 'order_number', value: resolveCustomerOrderNumber(input.orderNumber, input.orderId) },
      { name: 'dispatch_date', value: input.dispatchDate },
      {
        name: 'tracking_details',
        value: input.trackingDetails ? `Tracking: ${input.trackingDetails}` : 'Handed over to courier partner.',
      },
    ],
  });
}

export async function notifyOrderDelivered(input: {
  orderId: string;
  orderNumber?: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
}) {
  return dispatchWhatsAppAutomationEvent({
    eventType: 'DELIVERED',
    orderId: input.orderId,
    customerId: input.customerId,
    recipientPhone: input.customerPhone,
    transitionRef: 'DELIVERED',
    parameters: [
      { name: 'customer_name', value: input.customerName || 'Valued Guest' },
      { name: 'order_number', value: resolveCustomerOrderNumber(input.orderNumber, input.orderId) },
    ],
  });
}

export async function notifyBalanceDueReminder(orderId: string) {
  const prisma = getPrisma();
  const cfg = await getWhatsAppRuntimeConfig();
  // Always recalculate live authoritative DB balance before sending!
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      billNumber: true,
      status: true,
      customerId: true,
      customerNameSnap: true,
      customerPhoneSnap: true,
      grandTotal: true,
      amountPaid: true,
      balanceAmount: true,
      paymentStatus: true,
    },
  });
  if (!order) return { ok: false, skipped: true, reason: 'Order not found' };
  if (order.status === 'CANCELLED') return { ok: false, skipped: true, reason: 'Order is CANCELLED' };

  const verifiedPayments = await prisma.payment.aggregate({
    where: { orderId: order.id, paymentStatus: 'VERIFIED' },
    _sum: { amount: true },
  });
  const sumPaid = Math.max(Number(verifiedPayments._sum.amount || 0), Number(order.amountPaid || 0));
  const grandTotal = Number(order.grandTotal || 0);
  const liveBalance = Math.max(0, Number((grandTotal - sumPaid).toFixed(2)));

  if (liveBalance <= 0 || order.paymentStatus === 'PAID') {
    return { ok: false, skipped: true, reason: 'Order already paid/settled (balance <= 0)' };
  }

  // Cooldown gate across recent balance reminders for same order
  const cooldownCutoff = new Date(Date.now() - cfg.balanceReminderCooldownHours * 3600 * 1000);
  const recent = await prisma.notificationLog.findFirst({
    where: {
      orderId: order.id,
      eventType: 'BALANCE_REMINDER',
      createdAt: { gte: cooldownCutoff },
      status: { in: ['QUEUED', 'PROCESSING', 'ACCEPTED', 'SENT', 'DELIVERED', 'READ'] },
    },
  });
  if (recent) {
    return { ok: false, skipped: true, reason: 'Reminder within cooldown window' };
  }

  const bucket = getIstDateStr();
  return dispatchWhatsAppAutomationEvent({
    eventType: 'BALANCE_REMINDER',
    orderId: order.id,
    customerId: order.customerId || '',
    recipientPhone: order.customerPhoneSnap || '',
    transitionRef: bucket,
    parameters: [
      { name: 'customer_name', value: order.customerNameSnap || 'Valued Guest' },
      { name: 'order_number', value: resolveCustomerOrderNumber(order.billNumber, order.id) },
      { name: 'balance_due', value: liveBalance.toLocaleString('en-IN') },
      { name: 'grand_total', value: grandTotal.toLocaleString('en-IN') },
      { name: 'total_paid', value: sumPaid.toLocaleString('en-IN') },
    ],
  });
}

export async function notifyTailoringAppointment(input: {
  appointmentId: string;
  action: 'CREATED' | 'CONFIRMED' | 'RESCHEDULED' | 'CANCELLED' | 'REMINDER';
  customerName: string;
  customerPhone: string;
  appointmentDate: string;
  timeSlot: string;
  status: string;
  revision?: string;
}) {
  if (input.action === 'REMINDER' && String(input.status).toUpperCase() === 'CANCELLED') {
    return { ok: false, skipped: true, reason: 'Cancelled appointments never send reminders' };
  }
  const eventType =
    input.action === 'REMINDER'
      ? 'APPOINTMENT_REMINDER'
      : input.action === 'CANCELLED'
        ? 'APPOINTMENT_CANCELLATION'
        : 'APPOINTMENT_CONFIRMATION';
  const params: TemplateParameterItem[] =
    eventType === 'APPOINTMENT_REMINDER' || eventType === 'APPOINTMENT_CANCELLATION'
      ? [
          { name: 'customer_name', value: input.customerName || 'Valued Guest' },
          { name: 'appointment_id', value: input.appointmentId },
          { name: 'appointment_date', value: input.appointmentDate },
          { name: 'time_slot', value: input.timeSlot || 'As scheduled' },
        ]
      : [
          { name: 'customer_name', value: input.customerName || 'Valued Guest' },
          { name: 'appointment_id', value: input.appointmentId },
          {
            name: 'appointment_status',
            value: input.action === 'RESCHEDULED' ? 'Rescheduled' : 'Confirmed',
          },
          { name: 'appointment_date', value: input.appointmentDate },
          { name: 'time_slot', value: input.timeSlot || 'As scheduled' },
        ];

  return dispatchWhatsAppAutomationEvent({
    eventType,
    orderId: input.appointmentId,
    recipientPhone: input.customerPhone,
    transitionRef: `${input.action}_${input.revision || getIstDateStr()}`,
    parameters: params,
  });
}
