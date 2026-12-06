import crypto from 'crypto';
import { getPrisma } from '../prisma';
import { getActiveWhatsAppProvider } from './whatsapp/whatsappOutboxService';
import { canSendWhatsApp, normalizeWhatsAppPhone } from './whatsapp/whatsappConsentService';
import { getEnvProviderSelection, getWhatsAppRuntimeConfig } from './whatsapp/whatsappConfig';

export interface SendWhatsAppInput {
  recipientPhone: string;
  eventType: string;
  messageBody: string;
  templateName?: string;
  orderId?: string;
  customerId?: string;
  idempotencyKey?: string;
  parameters?: Array<{ name: string; value: string }>;
  skipConsentCheck?: boolean;
}

export function normalizeIndianWhatsAppPhone(raw: string): string {
  return normalizeWhatsAppPhone(raw);
}

export function isWhatsAppProviderConfigured(): boolean {
  const provider = getActiveWhatsAppProvider(getEnvProviderSelection());
  return provider.isConfigured();
}

export function verifyWhatsAppWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
): boolean {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !signatureHeader) return false;
  const expected =
    'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader));
  } catch {
    return false;
  }
}

export async function sendServerWhatsAppNotification(input: SendWhatsAppInput) {
  const prisma = getPrisma();
  const phone = normalizeIndianWhatsAppPhone(input.recipientPhone);
  if (!phone || phone.length < 10) {
    throw new Error('Valid recipient phone number is required.');
  }

  if (input.idempotencyKey) {
    const existing = await prisma.notificationLog.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (existing) {
      return { deduplicated: true, log: existing };
    }
  }

  const runtimeCfg = await getWhatsAppRuntimeConfig();
  const provider = getActiveWhatsAppProvider(runtimeCfg.activeProvider);
  const notificationId = `WA-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  if (!input.skipConsentCheck) {
    const consent = await canSendWhatsApp(phone, 'TRANSACTIONAL');
    if (!consent.allowed) {
      const log = await prisma.notificationLog.create({
        data: {
          notificationId,
          channel: 'WHATSAPP',
          provider: provider.id.toUpperCase(),
          eventType: input.eventType,
          orderId: input.orderId || '',
          customerId: input.customerId || '',
          recipient: phone,
          templateName: input.templateName || '',
          messageBody: input.messageBody,
          idempotencyKey: input.idempotencyKey || null,
          status: 'SUPPRESSED',
          failureCategory: 'PERMISSION',
          attempts: 1,
          lastError: `Suppressed by consent check: ${consent.reason}`,
        },
      });
      return { deduplicated: false, log };
    }
  }

  if (!provider.isConfigured()) {
    const log = await prisma.notificationLog.create({
      data: {
        notificationId,
        channel: 'WHATSAPP',
        provider: provider.id.toUpperCase(),
        eventType: input.eventType,
        orderId: input.orderId || '',
        customerId: input.customerId || '',
        recipient: phone,
        templateName: input.templateName || '',
        messageBody: input.messageBody,
        idempotencyKey: input.idempotencyKey || null,
        status: 'NOT_CONFIGURED',
        failureCategory: 'NOT_CONFIGURED',
        attempts: 1,
        lastError: `Active WhatsApp provider (${provider.id.toUpperCase()}) credentials are not configured on the server.`,
      },
    });
    return { deduplicated: false, log };
  }

  const res = input.templateName
    ? await provider.sendTemplateMessage({
        recipientPhone: phone,
        templateName: input.templateName,
        parameters: input.parameters || [],
        fallbackBody: input.messageBody,
      })
    : await provider.sendSessionMessage({
        recipientPhone: phone,
        text: input.messageBody,
      });

  const log = await prisma.notificationLog.create({
    data: {
      notificationId,
      channel: 'WHATSAPP',
      provider: provider.id.toUpperCase(),
      eventType: input.eventType,
      orderId: input.orderId || '',
      customerId: input.customerId || '',
      recipient: phone,
      templateName: input.templateName || '',
      messageBody: input.messageBody,
      parameterSnapshotJson: (input.parameters || []) as any,
      idempotencyKey: input.idempotencyKey || null,
      status: res.ok ? res.status : 'FAILED',
      providerMessageId: res.providerMessageId,
      failureCategory: res.failureCategory,
      attempts: 1,
      lastError: res.ok ? '' : res.errorMessage,
    },
  });
  return { deduplicated: false, log };
}
