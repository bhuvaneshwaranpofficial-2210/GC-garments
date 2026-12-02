import crypto from 'crypto';
import { getPrisma } from '../prisma';

export interface SendWhatsAppInput {
  recipientPhone: string;
  eventType: string;
  messageBody: string;
  templateName?: string;
  orderId?: string;
  customerId?: string;
  idempotencyKey?: string;
}

export function normalizeIndianWhatsAppPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.startsWith('0') && digits.length === 11) return `91${digits.slice(1)}`;
  return digits;
}

export function isWhatsAppProviderConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
  );
}

export function verifyWhatsAppWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined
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

  const notificationId = `WA-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  if (!isWhatsAppProviderConfigured()) {
    const log = await prisma.notificationLog.create({
      data: {
        notificationId,
        channel: 'WHATSAPP',
        eventType: input.eventType,
        orderId: input.orderId || '',
        customerId: input.customerId || '',
        recipient: phone,
        templateName: input.templateName || '',
        messageBody: input.messageBody,
        idempotencyKey: input.idempotencyKey || null,
        status: 'NOT_CONFIGURED',
        attempts: 1,
        lastError:
          'WhatsApp Business API credentials (WHATSAPP_API_TOKEN, WHATSAPP_PHONE_NUMBER_ID) are not configured on the server.',
      },
    });
    return { deduplicated: false, log };
  }

  const token = process.env.WHATSAPP_API_TOKEN!;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID!;
  const endpoint = `https://graph.facebook.com/v19.0/${encodeURIComponent(phoneNumberId)}/messages`;

  try {
    const payload = input.templateName
      ? {
          messaging_product: 'whatsapp',
          to: phone,
          type: 'template',
          template: { name: input.templateName, language: { code: 'en' } },
        }
      : {
          messaging_product: 'whatsapp',
          to: phone,
          type: 'text',
          text: { body: input.messageBody },
        };

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data: any = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const log = await prisma.notificationLog.create({
        data: {
          notificationId,
          channel: 'WHATSAPP',
          eventType: input.eventType,
          orderId: input.orderId || '',
          customerId: input.customerId || '',
          recipient: phone,
          templateName: input.templateName || '',
          messageBody: input.messageBody,
          idempotencyKey: input.idempotencyKey || null,
          status: 'FAILED',
          attempts: 1,
          lastError: data?.error?.message || `HTTP ${resp.status}`,
        },
      });
      return { deduplicated: false, log };
    }

    const providerMessageId = data?.messages?.[0]?.id || '';
    const log = await prisma.notificationLog.create({
      data: {
        notificationId,
        channel: 'WHATSAPP',
        eventType: input.eventType,
        orderId: input.orderId || '',
        customerId: input.customerId || '',
        recipient: phone,
        templateName: input.templateName || '',
        messageBody: input.messageBody,
        idempotencyKey: input.idempotencyKey || null,
        status: 'SENT', // Never mark DELIVERED until webhook confirms
        providerMessageId,
        attempts: 1,
      },
    });
    return { deduplicated: false, log };
  } catch (err: any) {
    const log = await prisma.notificationLog.create({
      data: {
        notificationId,
        channel: 'WHATSAPP',
        eventType: input.eventType,
        orderId: input.orderId || '',
        customerId: input.customerId || '',
        recipient: phone,
        templateName: input.templateName || '',
        messageBody: input.messageBody,
        idempotencyKey: input.idempotencyKey || null,
        status: 'FAILED',
        attempts: 1,
        lastError: err.message || 'Network error',
      },
    });
    return { deduplicated: false, log };
  }
}
