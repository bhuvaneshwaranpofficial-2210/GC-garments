import crypto from 'crypto';
import type {
  NormalizedProviderResult,
  ProviderMessageStatusResult,
  SendSessionMessageRequest,
  SendTemplateMessageRequest,
  WebhookVerificationInput,
  WebhookVerificationResult,
  WhatsAppFailureCategory,
  WhatsAppProvider,
} from './types';
import { getWatiApiHost, getWatiChannelNumber } from './whatsappConfig';

function classifyWatiHttpError(
  httpStatus: number,
  message: string,
): {
  category: WhatsAppFailureCategory;
  retryable: boolean;
  unknownOutcome: boolean;
} {
  const lower = message.toLowerCase();
  if (httpStatus === 401 || lower.includes('unauthorized') || lower.includes('invalid token')) {
    return { category: 'AUTH', retryable: false, unknownOutcome: false };
  }
  if (httpStatus === 403 || lower.includes('permission') || lower.includes('forbidden')) {
    return { category: 'PERMISSION', retryable: false, unknownOutcome: false };
  }
  if (
    lower.includes('template') &&
    (httpStatus === 400 || httpStatus === 404 || lower.includes('not found') || lower.includes('unapproved'))
  ) {
    return { category: 'INVALID_TEMPLATE', retryable: false, unknownOutcome: false };
  }
  if (lower.includes('24 hour') || lower.includes('session window') || lower.includes('re-engage')) {
    return { category: 'WINDOW_EXPIRED', retryable: false, unknownOutcome: false };
  }
  if (
    httpStatus === 400 ||
    httpStatus === 422 ||
    lower.includes('invalid phone') ||
    lower.includes('valid whatsapp') ||
    lower.includes('not a valid whatsapp') ||
    lower.includes('target')
  ) {
    return { category: 'INVALID_RECIPIENT', retryable: false, unknownOutcome: false };
  }
  if (httpStatus === 429 || lower.includes('rate limit') || lower.includes('too many requests')) {
    return { category: 'RATE_LIMIT', retryable: true, unknownOutcome: false };
  }
  if (httpStatus >= 500 || httpStatus === 408 || httpStatus === 0) {
    return { category: 'SERVER_ERROR', retryable: true, unknownOutcome: true };
  }
  return { category: 'UNKNOWN_OUTCOME', retryable: true, unknownOutcome: true };
}

export class WatiApiV3Provider implements WhatsAppProvider {
  readonly id = 'wati' as const;

  private getToken(): string {
    return String(process.env.WATI_API_TOKEN || '').trim();
  }

  isConfigured(): boolean {
    return Boolean(this.getToken() && getWatiApiHost() && getWatiChannelNumber());
  }

  async testConnection(): Promise<{ ok: boolean; channel: string; message: string }> {
    const channel = getWatiChannelNumber();
    if (!this.getToken()) {
      return { ok: false, channel: channel || 'Unset', message: 'WATI_API_TOKEN is missing.' };
    }
    if (!channel) {
      return { ok: false, channel: 'Unset', message: 'WATI_CHANNEL_PHONE_NUMBER is missing.' };
    }
    const host = getWatiApiHost();
    try {
      const resp = await fetch(`${host}/messageTemplates?pageSize=1&pageNumber=1`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${this.getToken()}` },
      });
      if (!resp.ok) {
        return {
          ok: false,
          channel,
          message: `WATI API health check failed with HTTP ${resp.status}.`,
        };
      }
      return {
        ok: true,
        channel,
        message: `Connected cleanly to ${host} (channel ${channel}).`,
      };
    } catch (err: any) {
      return {
        ok: false,
        channel,
        message: err?.message || 'Network failure connecting to WATI API v3.',
      };
    }
  }

  normalizeProviderResponse(rawResponse: unknown, httpStatus: number): NormalizedProviderResult {
    const data = (rawResponse || {}) as any;
    const receivers: any[] = Array.isArray(data?.receivers) ? data.receivers : [];
    const firstReceiver = receivers[0] || null;

    const providerMessageId = String(
      firstReceiver?.localMessageId ||
        data?.whatsappMessageId ||
        data?.id ||
        data?.localMessageId ||
        data?.message?.whatsappMessageId ||
        data?.message?.id ||
        data?.data?.id ||
        data?.data?.localMessageId ||
        '',
    );

    const topLevelRejected =
      data?.result === false ||
      data?.success === false ||
      data?.ok === false ||
      Boolean(data?.error);

    if (httpStatus >= 200 && httpStatus < 300) {
      if (topLevelRejected) {
        const errMsg = String(
          data?.error?.message || data?.error || data?.info || data?.message || 'WATI rejected message request.',
        );
        const classified = classifyWatiHttpError(400, errMsg);
        return {
          ok: false,
          provider: 'wati',
          status: 'FAILED',
          providerMessageId,
          httpStatus,
          failureCategory: classified.category,
          errorMessage: errMsg,
          retryable: classified.retryable,
          unknownOutcome: false,
          raw: data,
        };
      }

      if (firstReceiver) {
        if (firstReceiver.isValidWhatsAppNumber === false) {
          return {
            ok: false,
            provider: 'wati',
            status: 'FAILED',
            providerMessageId,
            httpStatus,
            failureCategory: 'INVALID_RECIPIENT',
            errorMessage: 'Recipient phone number is not a valid WhatsApp account (isValidWhatsAppNumber=false).',
            retryable: false,
            unknownOutcome: false,
            raw: data,
          };
        }
        if (Array.isArray(firstReceiver.errors) && firstReceiver.errors.length > 0) {
          const recErr = firstReceiver.errors.map((e: any) => String(e?.message || e)).join('; ');
          const classified = classifyWatiHttpError(400, recErr);
          return {
            ok: false,
            provider: 'wati',
            status: 'FAILED',
            providerMessageId,
            httpStatus,
            failureCategory: classified.category,
            errorMessage: recErr,
            retryable: classified.retryable,
            unknownOutcome: false,
            raw: data,
          };
        }
      }

      const explicitlyOk =
        data?.result === true ||
        data?.success === true ||
        data?.ok === true ||
        data?.status === 'success' ||
        Boolean(firstReceiver?.localMessageId || providerMessageId);

      // Important Rule: HTTP 200 acceptance means ACCEPTED, never proof of DELIVERED.
      return {
        ok: true,
        provider: 'wati',
        status: 'ACCEPTED',
        providerMessageId,
        httpStatus,
        failureCategory: explicitlyOk ? '' : 'UNKNOWN_OUTCOME',
        errorMessage: explicitlyOk ? '' : 'WATI returned HTTP 2xx without explicit acceptance id.',
        retryable: false,
        unknownOutcome: !explicitlyOk,
        raw: data,
      };
    }

    const errMsg = String(
      data?.info ||
        data?.message ||
        data?.error?.message ||
        data?.error ||
        `WATI API error (HTTP ${httpStatus})`,
    );
    const classified = classifyWatiHttpError(httpStatus, errMsg);
    return {
      ok: false,
      provider: 'wati',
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
        provider: 'wati',
        status: 'FAILED',
        providerMessageId: '',
        httpStatus: 0,
        failureCategory: 'NOT_CONFIGURED',
        errorMessage: 'WATI API v3 credentials (WATI_API_TOKEN, WATI_CHANNEL_PHONE_NUMBER) are missing.',
        retryable: false,
        unknownOutcome: false,
      };
    }

    const host = getWatiApiHost();
    const channelNumber = getWatiChannelNumber();
    const endpoint = `${host}/messageTemplates/send`;
    const payload = {
      template_name: req.templateName,
      broadcast_name: req.broadcastName || `GCG_${req.templateName}`,
      channel_number: channelNumber,
      target: req.recipientPhone,
      ...(req.localMessageId ? { localMessageId: req.localMessageId } : {}),
      parameters: req.parameters.map((p) => ({ name: p.name, value: p.value })),
    };

    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.getToken()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      return this.normalizeProviderResponse(data, resp.status);
    } catch (err: any) {
      return {
        ok: false,
        provider: 'wati',
        status: 'FAILED',
        providerMessageId: req.localMessageId || '',
        httpStatus: 0,
        failureCategory: 'UNKNOWN_OUTCOME',
        errorMessage: err?.message || 'WATI network error',
        retryable: true,
        unknownOutcome: true,
      };
    }
  }

  async sendSessionMessage(req: SendSessionMessageRequest): Promise<NormalizedProviderResult> {
    if (!this.isConfigured()) {
      return {
        ok: false,
        provider: 'wati',
        status: 'FAILED',
        providerMessageId: '',
        httpStatus: 0,
        failureCategory: 'NOT_CONFIGURED',
        errorMessage: 'WATI API v3 credentials are missing.',
        retryable: false,
        unknownOutcome: false,
      };
    }

    const host = getWatiApiHost();
    const endpoint = `${host}/conversations/messages/text`;
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.getToken()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          target: req.recipientPhone,
          text: req.text,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      return this.normalizeProviderResponse(data, resp.status);
    } catch (err: any) {
      return {
        ok: false,
        provider: 'wati',
        status: 'FAILED',
        providerMessageId: '',
        httpStatus: 0,
        failureCategory: 'UNKNOWN_OUTCOME',
        errorMessage: err?.message || 'WATI session message error',
        retryable: true,
        unknownOutcome: true,
      };
    }
  }

  async getMessageStatus(
    providerMessageId: string,
    recipientPhone?: string,
  ): Promise<ProviderMessageStatusResult> {
    if (!this.getToken() || !providerMessageId) {
      return { found: false, status: 'FAILED', providerMessageId };
    }
    const host = getWatiApiHost();
    try {
      const queryTarget = recipientPhone ? `?target=${encodeURIComponent(recipientPhone)}` : '';
      const resp = await fetch(
        `${host}/conversations/messages/${encodeURIComponent(providerMessageId)}${queryTarget}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${this.getToken()}` },
        },
      );
      if (!resp.ok) {
        return { found: false, status: 'ACCEPTED', providerMessageId };
      }
      const data: any = await resp.json().catch(() => ({}));
      const rawStatus = String(
        data?.statusString || data?.status || data?.message?.statusString || '',
      ).toUpperCase();
      let mapped: ProviderMessageStatusResult['status'] = 'SENT';
      if (rawStatus.includes('READ')) mapped = 'READ';
      else if (rawStatus.includes('DELIVER')) mapped = 'DELIVERED';
      else if (rawStatus.includes('FAIL')) mapped = 'FAILED';
      else if (rawStatus.includes('ACCEPT') || rawStatus.includes('PEND')) mapped = 'ACCEPTED';
      return {
        found: true,
        status: mapped,
        providerMessageId,
        errorMessage: data?.failedDetail || undefined,
        raw: data,
      };
    } catch {
      return { found: false, status: 'ACCEPTED', providerMessageId };
    }
  }

  /**
   * Ordinary WATI WhatsApp webhooks (v1/v2 callbacks configured via WATI Webhooks) support only a
   * callback URL without custom signing headers or HMAC secrets. Therefore we authenticate incoming
   * callbacks using a high-entropy per-subscription secret URL token (`WATI_WEBHOOK_URL_TOKEN >= 32`
   * chars passed as `/api/webhooks/wati/:webhookToken`), compared constantly in time via SHA-256.
   */
  verifyWebhook(input: WebhookVerificationInput): WebhookVerificationResult {
    const expectedToken = String(process.env.WATI_WEBHOOK_URL_TOKEN || '').trim();
    if (!expectedToken || expectedToken.length < 32) {
      return {
        verified: false,
        reason:
          'WATI_WEBHOOK_URL_TOKEN (>= 32 chars) is not configured; webhook endpoint disabled (fail closed).',
      };
    }

    const suppliedToken = String(input.webhookToken || '').trim();
    if (!suppliedToken) {
      return {
        verified: false,
        reason: 'Missing webhook subscription token in callback URL.',
      };
    }

    const expectedDigest = crypto.createHash('sha256').update(expectedToken, 'utf8').digest();
    const suppliedDigest = crypto.createHash('sha256').update(suppliedToken, 'utf8').digest();
    const ok = crypto.timingSafeEqual(expectedDigest, suppliedDigest);
    return {
      verified: ok,
      reason: ok ? undefined : 'Invalid webhook subscription token.',
    };
  }
}
