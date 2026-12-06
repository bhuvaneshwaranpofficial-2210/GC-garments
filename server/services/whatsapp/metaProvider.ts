import crypto from 'crypto';
import { getPrisma } from '../../prisma';
import {
  getMetaAccessToken,
  getMetaAppSecret,
  getMetaBusinessAccountId,
  getMetaGraphApiVersion,
  getMetaPhoneNumberId,
} from './whatsappConfig';
import type {
  NormalizedProviderResult,
  ProviderMessageStatusResult,
  SendSessionMessageRequest,
  SendTemplateMessageRequest,
  WebhookVerificationInput,
  WebhookVerificationResult,
  WhatsAppFailureCategory,
  WhatsAppOutboxStatus,
  WhatsAppProvider,
  WhatsAppProviderHealth,
} from './types';

function classifyMetaHttpError(
  httpStatus: number,
  message: string,
  errorCode?: number | string,
): {
  category: WhatsAppFailureCategory;
  retryable: boolean;
  unknownOutcome: boolean;
} {
  const lower = message.toLowerCase();
  const numericCode = Number(errorCode || 0);

  if (httpStatus === 401 || numericCode === 190 || lower.includes('oauth') || lower.includes('access token')) {
    return { category: 'AUTH', retryable: false, unknownOutcome: false };
  }
  if (
    httpStatus === 403 ||
    numericCode === 10 ||
    numericCode === 200 ||
    numericCode === 294 ||
    lower.includes('permission')
  ) {
    return { category: 'PERMISSION', retryable: false, unknownOutcome: false };
  }
  if (
    numericCode === 130429 ||
    numericCode === 80007 ||
    numericCode === 4 ||
    httpStatus === 429 ||
    lower.includes('rate limit') ||
    lower.includes('too many')
  ) {
    return { category: 'RATE_LIMIT', retryable: true, unknownOutcome: false };
  }
  if (
    (numericCode >= 132000 && numericCode <= 132099) ||
    lower.includes('template') ||
    lower.includes('parameter')
  ) {
    return { category: 'INVALID_TEMPLATE', retryable: false, unknownOutcome: false };
  }
  if (numericCode === 131047 || lower.includes('24 hour') || lower.includes('re-engagement')) {
    return { category: 'WINDOW_EXPIRED', retryable: false, unknownOutcome: false };
  }
  if (
    numericCode === 131026 ||
    numericCode === 131030 ||
    httpStatus === 400 ||
    lower.includes('recipient') ||
    lower.includes('not a valid whatsapp') ||
    lower.includes('phone')
  ) {
    return { category: 'INVALID_RECIPIENT', retryable: false, unknownOutcome: false };
  }
  if (httpStatus >= 500 || httpStatus === 408 || httpStatus === 0) {
    return { category: 'SERVER_ERROR', retryable: true, unknownOutcome: true };
  }
  return { category: 'UNKNOWN_OUTCOME', retryable: true, unknownOutcome: true };
}

export class MetaCloudWhatsAppProvider implements WhatsAppProvider {
  readonly id = 'meta' as const;

  isConfigured(): boolean {
    return Boolean(getMetaAccessToken() && getMetaPhoneNumberId());
  }

  async getProviderHealth(): Promise<WhatsAppProviderHealth> {
    const apiVersion = getMetaGraphApiVersion();
    const phoneNumberId = getMetaPhoneNumberId();
    const businessAccountId = getMetaBusinessAccountId();
    const token = getMetaAccessToken();

    if (!token || !phoneNumberId) {
      return {
        ok: false,
        provider: 'meta',
        apiVersion,
        phoneNumberId: phoneNumberId || 'Unconfigured',
        businessAccountId: businessAccountId || 'Unconfigured',
        message:
          'Meta Cloud API credentials (META_WHATSAPP_ACCESS_TOKEN, META_WHATSAPP_PHONE_NUMBER_ID) are missing.',
      };
    }

    const endpoint = `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(
      phoneNumberId,
    )}?fields=display_phone_number,verified_name,quality_rating`;

    try {
      const resp = await fetch(endpoint, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await resp.json().catch(() => ({}))) as any;
      if (!resp.ok) {
        return {
          ok: false,
          provider: 'meta',
          apiVersion,
          phoneNumberId,
          businessAccountId: businessAccountId || undefined,
          message: String(data?.error?.message || `Meta Graph API HTTP ${resp.status}`),
        };
      }
      return {
        ok: true,
        provider: 'meta',
        apiVersion,
        phoneNumberId,
        businessAccountId: businessAccountId || undefined,
        verifiedName: data?.verified_name ? String(data.verified_name) : undefined,
        displayPhoneNumber: data?.display_phone_number ? String(data.display_phone_number) : undefined,
        qualityRating: data?.quality_rating ? String(data.quality_rating) : undefined,
        message: `Connected cleanly to Meta Graph API ${apiVersion} (${data?.display_phone_number || phoneNumberId}).`,
      };
    } catch (err: any) {
      return {
        ok: false,
        provider: 'meta',
        apiVersion,
        phoneNumberId,
        businessAccountId: businessAccountId || undefined,
        message: err?.message || 'Network failure connecting to Meta Graph API.',
      };
    }
  }

  async testConnection() {
    const health = await this.getProviderHealth();
    return {
      ok: health.ok,
      channel: health.displayPhoneNumber || health.phoneNumberId || 'Unconfigured',
      message: health.message,
    };
  }

  normalizeProviderResponse(rawResponse: unknown, httpStatus: number): NormalizedProviderResult {
    const data = (rawResponse || {}) as any;
    const providerMessageId = String(data?.messages?.[0]?.id || '');
    if (httpStatus >= 200 && httpStatus < 300 && !data?.error && providerMessageId) {
      // HTTP 200 from Graph API /messages confirms Cloud API acceptance; delivery/read arrive asynchronously via webhook.
      return {
        ok: true,
        provider: 'meta',
        status: 'ACCEPTED',
        providerMessageId,
        httpStatus,
        failureCategory: '',
        errorMessage: '',
        retryable: false,
        unknownOutcome: false,
        raw: data,
      };
    }
    const errMsg = String(data?.error?.message || `Meta Cloud API error (HTTP ${httpStatus})`);
    const classified = classifyMetaHttpError(httpStatus, errMsg, data?.error?.code);
    return {
      ok: false,
      provider: 'meta',
      status: 'FAILED',
      providerMessageId,
      httpStatus,
      failureCategory: classified.category,
      errorMessage: errMsg,
      retryable: classified.retryable,
      unknownOutcome: classified.unknownOutcome,
      raw: data,
    };
  }

  async sendTemplateMessage(req: SendTemplateMessageRequest): Promise<NormalizedProviderResult> {
    if (!this.isConfigured()) {
      return {
        ok: false,
        provider: 'meta',
        status: 'FAILED',
        providerMessageId: '',
        httpStatus: 0,
        failureCategory: 'NOT_CONFIGURED',
        errorMessage:
          'Meta Cloud API credentials (META_WHATSAPP_ACCESS_TOKEN, META_WHATSAPP_PHONE_NUMBER_ID) are missing.',
        retryable: false,
        unknownOutcome: false,
      };
    }
    const token = getMetaAccessToken();
    const phoneNumberId = getMetaPhoneNumberId();
    const apiVersion = getMetaGraphApiVersion();
    const endpoint = `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(phoneNumberId)}/messages`;
    try {
      const payload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: req.recipientPhone,
        type: 'template',
        template: {
          name: req.templateName,
          language: { code: req.language || 'en' },
          ...(req.parameters.length > 0
            ? {
                components: [
                  {
                    type: 'body',
                    parameters: req.parameters.map((p) => ({ type: 'text', text: String(p.value) })),
                  },
                ],
              }
            : {}),
        },
      };
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      return this.normalizeProviderResponse(data, resp.status);
    } catch (err: any) {
      return {
        ok: false,
        provider: 'meta',
        status: 'FAILED',
        providerMessageId: '',
        httpStatus: 0,
        failureCategory: 'UNKNOWN_OUTCOME',
        errorMessage: err?.message || 'Meta network error',
        retryable: true,
        unknownOutcome: true,
      };
    }
  }

  async sendSessionMessage(req: SendSessionMessageRequest): Promise<NormalizedProviderResult> {
    if (!this.isConfigured()) {
      return {
        ok: false,
        provider: 'meta',
        status: 'FAILED',
        providerMessageId: '',
        httpStatus: 0,
        failureCategory: 'NOT_CONFIGURED',
        errorMessage:
          'Meta Cloud API credentials (META_WHATSAPP_ACCESS_TOKEN, META_WHATSAPP_PHONE_NUMBER_ID) are missing.',
        retryable: false,
        unknownOutcome: false,
      };
    }
    const token = getMetaAccessToken();
    const phoneNumberId = getMetaPhoneNumberId();
    const apiVersion = getMetaGraphApiVersion();
    const endpoint = `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(phoneNumberId)}/messages`;

    let bodyPayload: Record<string, unknown>;
    if (req.interactive && Array.isArray(req.interactive.buttons) && req.interactive.buttons.length > 0) {
      bodyPayload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: req.recipientPhone,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: req.interactive.bodyText || req.text },
          action: {
            buttons: req.interactive.buttons.slice(0, 3).map((b) => ({
              type: 'reply',
              reply: {
                id: String(b.id).slice(0, 256),
                title: String(b.title).slice(0, 20),
              },
            })),
          },
        },
      };
    } else if (req.mediaUrl && req.mediaType === 'image') {
      bodyPayload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: req.recipientPhone,
        type: 'image',
        image: {
          link: req.mediaUrl,
          ...(req.text ? { caption: req.text } : {}),
        },
      };
    } else if (req.mediaUrl && req.mediaType === 'document') {
      bodyPayload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: req.recipientPhone,
        type: 'document',
        document: {
          link: req.mediaUrl,
          ...(req.mediaFilename ? { filename: req.mediaFilename } : {}),
          ...(req.text ? { caption: req.text } : {}),
        },
      };
    } else {
      bodyPayload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: req.recipientPhone,
        type: 'text',
        text: { preview_url: false, body: req.text },
      };
    }

    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(bodyPayload),
      });
      const data = await resp.json().catch(() => ({}));
      return this.normalizeProviderResponse(data, resp.status);
    } catch (err: any) {
      return {
        ok: false,
        provider: 'meta',
        status: 'FAILED',
        providerMessageId: '',
        httpStatus: 0,
        failureCategory: 'UNKNOWN_OUTCOME',
        errorMessage: err?.message || 'Meta network error',
        retryable: true,
        unknownOutcome: true,
      };
    }
  }

  async getMessageStatus(providerMessageId: string): Promise<ProviderMessageStatusResult> {
    if (!providerMessageId) {
      return { found: false, status: 'QUEUED', providerMessageId: '' };
    }
    try {
      const prisma = getPrisma();
      const logRow = await prisma.notificationLog.findFirst({
        where: { providerMessageId },
        orderBy: { updatedAt: 'desc' },
      });
      if (logRow) {
        return {
          found: true,
          status: (logRow.status as WhatsAppOutboxStatus) || 'ACCEPTED',
          providerMessageId,
          errorMessage: logRow.lastError || undefined,
        };
      }
      const msgRow = await prisma.whatsappMessage.findFirst({
        where: { providerMessageId },
        orderBy: { updatedAt: 'desc' },
      });
      if (msgRow) {
        return {
          found: true,
          status: (msgRow.deliveryStatus as WhatsAppOutboxStatus) || 'ACCEPTED',
          providerMessageId,
          errorMessage: msgRow.errorDetail || undefined,
        };
      }
    } catch {
      // Non-fatal fallback
    }
    return {
      found: false,
      status: 'ACCEPTED',
      providerMessageId,
    };
  }

  verifyWebhook(input: WebhookVerificationInput): WebhookVerificationResult {
    const secret = getMetaAppSecret();
    const rawSig = input.headers['x-hub-signature-256'] || input.headers['X-Hub-Signature-256'];
    const signatureHeader = Array.isArray(rawSig) ? rawSig[0] : rawSig;
    if (!secret) {
      return { verified: false, reason: 'META_APP_SECRET missing' };
    }
    if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
      return { verified: false, reason: 'X-Hub-Signature-256 header missing or malformed' };
    }
    const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(input.rawBody).digest('hex');
    try {
      const a = Buffer.from(expected, 'utf8');
      const b = Buffer.from(signatureHeader, 'utf8');
      if (a.length !== b.length) {
        return { verified: false, reason: 'Signature length mismatch' };
      }
      const ok = crypto.timingSafeEqual(a, b);
      return { verified: ok, reason: ok ? undefined : 'Signature mismatch' };
    } catch {
      return { verified: false, reason: 'Malformed signature header' };
    }
  }
}
