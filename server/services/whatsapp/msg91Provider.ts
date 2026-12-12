import crypto from 'crypto';
import type {
  BulkTemplateSendRequest,
  BulkTemplateSendResult,
  NormalizedProviderResult,
  ProviderMessageStatusResult,
  SendSessionMessageRequest,
  SendTemplateMessageRequest,
  SyncedProviderTemplate,
  TemplateParameterItem,
  WebhookVerificationInput,
  WebhookVerificationResult,
  WhatsAppFailureCategory,
  WhatsAppProvider,
  WhatsAppProviderHealth,
} from './types';

const MSG91_BULK_ENDPOINT = 'https://control.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk';
const MSG91_TEMPLATE_ENDPOINT_BASE = 'https://control.msg91.com/api/v5/whatsapp/get-template-client';

type FetchLike = typeof fetch;
let testFetchOverride: FetchLike | null = null;

export function __setMsg91FetchForTests(fn: FetchLike | null) {
  testFetchOverride = fn;
}

function getFetch(): FetchLike {
  return testFetchOverride || fetch;
}

function getAuthKey(): string {
  return String(process.env.MSG91_AUTH_KEY || '').trim();
}

function getIntegrationNumber(): string {
  return String(process.env.MSG91_WHATSAPP_INTEGRATION_ID || '').replace(/[^\d]/g, '');
}

function getWebhookSecret(): string {
  return String(process.env.MSG91_WEBHOOK_SECRET || '').trim();
}

function formatMsg91Phone(phone: string): string {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function buildMsg91Components(
  parameters: TemplateParameterItem[],
  headerType?: 'NONE' | 'TEXT' | 'IMAGE' | 'DOCUMENT',
  headerMediaUrl?: string
): Record<string, { type: string; value: string; filename?: string }> {
  const components: Record<string, { type: string; value: string; filename?: string }> = {};
  if (headerType === 'IMAGE' && headerMediaUrl) {
    components.header_1 = { type: 'image', value: headerMediaUrl };
  } else if (headerType === 'DOCUMENT' && headerMediaUrl) {
    components.header_1 = { type: 'document', value: headerMediaUrl, filename: 'document.pdf' };
  }
  parameters.forEach((p, idx) => {
    components[`body_${idx + 1}`] = {
      type: 'text',
      value: String(p.value ?? ''),
    };
  });
  return components;
}

function classifyHttpFailure(httpStatus: number, message: string): {
  category: WhatsAppFailureCategory;
  retryable: boolean;
  unknownOutcome: boolean;
} {
  const lower = message.toLowerCase();
  if (httpStatus === 401 || httpStatus === 403 || lower.includes('auth') || lower.includes('invalid key')) {
    return { category: 'AUTH', retryable: false, unknownOutcome: false };
  }
  if (httpStatus === 429 || lower.includes('rate limit') || lower.includes('too many')) {
    return { category: 'RATE_LIMIT', retryable: true, unknownOutcome: false };
  }
  if (httpStatus === 400 || httpStatus === 404 || lower.includes('template')) {
    return { category: 'INVALID_TEMPLATE', retryable: false, unknownOutcome: false };
  }
  if (httpStatus >= 500) {
    return { category: 'SERVER_ERROR', retryable: true, unknownOutcome: true };
  }
  return { category: 'SERVER_ERROR', retryable: false, unknownOutcome: true };
}

/**
 * @deprecated MSG91 is retained ONLY for SMS OTP (`server/services/otpService.ts`)
 * and historical WhatsApp campaign/webhook audit records.
 * Active WhatsApp delivery uses WAAPI (`waapiProvider.ts`) via `WHATSAPP_PROVIDER=waapi`.
 */
export const MSG91_WHATSAPP_DEPRECATED = true;

export class Msg91WhatsAppProvider implements WhatsAppProvider {
  readonly id = 'msg91' as const;
  readonly deprecated = true as const;

  isConfigured(): boolean {
    return Boolean(getAuthKey() && getIntegrationNumber());
  }

  async fetchTemplates(params?: {
    status?: string;
    language?: string;
  }): Promise<{ ok: boolean; templates: SyncedProviderTemplate[]; errorMessage?: string }> {
    const authkey = getAuthKey();
    const integratedNumber = getIntegrationNumber();
    if (!authkey || !integratedNumber) {
      return {
        ok: false,
        templates: [],
        errorMessage: 'MSG91_AUTH_KEY or MSG91_WHATSAPP_INTEGRATION_ID is not configured.',
      };
    }

    const qs = new URLSearchParams();
    if (params?.status) qs.set('template_status', params.status);
    if (params?.language) qs.set('template_language', params.language);
    const url = `${MSG91_TEMPLATE_ENDPOINT_BASE}/${encodeURIComponent(integratedNumber)}${qs.toString() ? `?${qs.toString()}` : ''}`;

    try {
      const res = await getFetch()(url, {
        method: 'GET',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          authkey,
        },
        signal: AbortSignal.timeout(12000),
      });
      const json: any = await res.json().catch(() => ({}));
      if (!res.ok || json?.hasError || json?.status === 'fail') {
        return {
          ok: false,
          templates: [],
          errorMessage: String(json?.errors || json?.message || `MSG91 template API returned HTTP ${res.status}`),
        };
      }

      const rawList: any[] = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.templates)
        ? json.templates
        : Array.isArray(json)
        ? json
        : [];

      const templates: SyncedProviderTemplate[] = rawList.map((t: any) => {
        const components: any[] = Array.isArray(t?.components) ? t.components : [];
        const bodyComp = components.find((c: any) => String(c?.type || '').toUpperCase() === 'BODY');
        const headerComp = components.find((c: any) => String(c?.type || '').toUpperCase() === 'HEADER');
        const bodyText = String(t?.body || bodyComp?.text || '').trim();
        const varMatches = Array.from(bodyText.matchAll(/\{\{(\d+|[a-zA-Z0-9_]+)\}\}/g)).map((m) => m[1]);
        const rawCat = String(t?.category || 'UTILITY').toUpperCase();
        const category: SyncedProviderTemplate['category'] =
          rawCat === 'MARKETING' || rawCat === 'AUTHENTICATION' ? rawCat : 'UTILITY';
        const rawStatus = String(t?.status || t?.approval_status || 'PENDING').toUpperCase();
        const approvalStatus: SyncedProviderTemplate['approvalStatus'] =
          rawStatus === 'APPROVED' || rawStatus === 'REJECTED' || rawStatus === 'PAUSED'
            ? rawStatus
            : 'PENDING';
        const rawHeader = String(headerComp?.format || t?.header_type || 'NONE').toUpperCase();
        const headerType: SyncedProviderTemplate['headerType'] =
          rawHeader === 'TEXT' || rawHeader === 'IMAGE' || rawHeader === 'DOCUMENT' ? rawHeader : 'NONE';

        return {
          externalTemplateId: String(t?.id || t?.template_id || t?.name || ''),
          templateName: String(t?.name || t?.template_name || '').trim(),
          language: String(t?.language || t?.language_code || 'en').trim(),
          category,
          approvalStatus,
          headerType,
          bodyText,
          variables: Array.from(new Set(varMatches)),
          rejectionReason: String(t?.rejected_reason || t?.rejection_reason || ''),
        };
      }).filter((t) => Boolean(t.templateName));

      return { ok: true, templates };
    } catch (err: any) {
      return {
        ok: false,
        templates: [],
        errorMessage: err?.message || 'Failed to reach MSG91 template endpoint.',
      };
    }
  }

  async testConnection(): Promise<{ ok: boolean; channel: string; message: string }> {
    if (!this.isConfigured()) {
      return {
        ok: false,
        channel: 'msg91',
        message: 'MSG91 credentials (MSG91_AUTH_KEY / MSG91_WHATSAPP_INTEGRATION_ID) are not configured.',
      };
    }
    const result = await this.fetchTemplates();
    if (!result.ok) {
      return {
        ok: false,
        channel: 'msg91',
        message: result.errorMessage || 'MSG91 authentication or connectivity check failed.',
      };
    }
    return {
      ok: true,
      channel: 'msg91',
      message: `Connected to MSG91 WhatsApp API (${result.templates.length} template(s) synced).`,
    };
  }

  async getProviderHealth(): Promise<WhatsAppProviderHealth> {
    const conn = await this.testConnection();
    return {
      ok: conn.ok,
      provider: 'msg91',
      displayPhoneNumber: getIntegrationNumber() || undefined,
      message: conn.message,
    };
  }

  async sendBulkTemplateMessages(req: BulkTemplateSendRequest): Promise<BulkTemplateSendResult> {
    const authkey = getAuthKey();
    const integratedNumber = getIntegrationNumber();
    if (!authkey || !integratedNumber) {
      return {
        ok: false,
        provider: 'msg91',
        batchId: '',
        httpStatus: 0,
        failureCategory: 'NOT_CONFIGURED',
        errorMessage: 'MSG91 credentials are not configured.',
        retryable: false,
        unknownOutcome: false,
      };
    }

    const toAndComponents = req.recipients.map((r) => ({
      to: [formatMsg91Phone(r.recipientPhone)],
      components: buildMsg91Components(r.parameters, r.headerType, r.headerMediaUrl),
    }));

    const namespace = String(process.env.MSG91_WHATSAPP_NAMESPACE || '').trim();
    const templateObj: Record<string, any> = {
      name: req.templateName,
      language: {
        code: req.language || 'en',
        policy: 'deterministic',
      },
      to_and_components: toAndComponents,
    };
    if (namespace) {
      templateObj.namespace = namespace;
    }

    const bodyPayload = {
      integrated_number: integratedNumber,
      content_type: 'template',
      payload: {
        messaging_product: 'whatsapp',
        type: 'template',
        template: templateObj,
      },
    };

    try {
      const res = await getFetch()(MSG91_BULK_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          accept: 'application/json',
          authkey,
        },
        body: JSON.stringify(bodyPayload),
        signal: AbortSignal.timeout(15000),
      });

      const raw: any = await res.json().catch(() => ({}));
      if (!res.ok || raw?.hasError || raw?.status === 'fail') {
        const msg = String(raw?.errors || raw?.message || `MSG91 HTTP ${res.status}`);
        const classified = classifyHttpFailure(res.status, msg);
        return {
          ok: false,
          provider: 'msg91',
          batchId: String(raw?.request_id || raw?.data?.request_id || ''),
          httpStatus: res.status,
          failureCategory: classified.category,
          errorMessage: msg,
          retryable: classified.retryable,
          unknownOutcome: classified.unknownOutcome,
          raw,
        };
      }

      const batchId = String(
        raw?.request_id ||
          raw?.data?.request_id ||
          raw?.data?.id ||
          raw?.message_id ||
          `MSG91-BATCH-${crypto.randomBytes(6).toString('hex').toUpperCase()}`
      );

      return {
        ok: true,
        provider: 'msg91',
        batchId,
        httpStatus: res.status,
        failureCategory: '',
        errorMessage: '',
        retryable: false,
        unknownOutcome: false,
        raw,
      };
    } catch (err: any) {
      return {
        ok: false,
        provider: 'msg91',
        batchId: '',
        httpStatus: 0,
        failureCategory: 'UNKNOWN_OUTCOME',
        errorMessage: err?.message || 'MSG91 network timeout or connection error.',
        retryable: false,
        unknownOutcome: true,
      };
    }
  }

  async sendTemplateMessage(req: SendTemplateMessageRequest): Promise<NormalizedProviderResult> {
    const bulkRes = await this.sendBulkTemplateMessages({
      templateName: req.templateName,
      language: req.language,
      recipients: [{ recipientPhone: req.recipientPhone, parameters: req.parameters }],
    });

    if (!bulkRes.ok) {
      return {
        ok: false,
        provider: 'msg91',
        status: 'FAILED',
        providerMessageId: bulkRes.batchId,
        httpStatus: bulkRes.httpStatus,
        failureCategory: bulkRes.failureCategory,
        errorMessage: bulkRes.errorMessage,
        retryable: bulkRes.retryable,
        unknownOutcome: bulkRes.unknownOutcome,
        raw: bulkRes.raw,
      };
    }

    return {
      ok: true,
      provider: 'msg91',
      status: 'ACCEPTED',
      providerMessageId: bulkRes.batchId,
      httpStatus: bulkRes.httpStatus,
      failureCategory: '',
      errorMessage: '',
      retryable: false,
      unknownOutcome: false,
      raw: bulkRes.raw,
    };
  }

  async sendSessionMessage(_req: SendSessionMessageRequest): Promise<NormalizedProviderResult> {
    return {
      ok: false,
      provider: 'msg91',
      status: 'FAILED',
      providerMessageId: '',
      httpStatus: 400,
      failureCategory: 'INVALID_TEMPLATE',
      errorMessage: 'Free-form session messages are handled via Meta/Inbox; MSG91 bulk supports approved templates.',
      retryable: false,
      unknownOutcome: false,
    };
  }

  async getMessageStatus(providerMessageId: string): Promise<ProviderMessageStatusResult> {
    return {
      found: false,
      status: 'SENT',
      providerMessageId,
      errorMessage: 'MSG91 status updates are delivered via webhook.',
    };
  }

  verifyWebhook(input: WebhookVerificationInput): WebhookVerificationResult {
    const configuredSecret = getWebhookSecret() || input.webhookToken || '';
    if (!configuredSecret) {
      return { verified: false, reason: 'MSG91_WEBHOOK_SECRET is not configured.' };
    }

    const headerSecret = String(
      input.headers['x-msg91-webhook-secret'] ||
        input.headers['x-webhook-secret'] ||
        input.headers['authorization'] ||
        ''
    )
      .replace(/^Bearer\s+/i, '')
      .trim();

    if (headerSecret && headerSecret.length === configuredSecret.length) {
      const a = Buffer.from(headerSecret);
      const b = Buffer.from(configuredSecret);
      if (crypto.timingSafeEqual(a, b)) {
        return { verified: true };
      }
    }

    const sig = String(input.headers['x-msg91-signature'] || '').trim();
    if (sig) {
      const expected = crypto.createHmac('sha256', configuredSecret).update(input.rawBody).digest('hex');
      if (sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
        return { verified: true };
      }
    }

    return { verified: false, reason: 'Invalid MSG91 webhook secret or signature.' };
  }

  normalizeProviderResponse(rawResponse: unknown, httpStatus: number): NormalizedProviderResult {
    const r = (rawResponse && typeof rawResponse === 'object' ? rawResponse : {}) as any;
    const ok = httpStatus >= 200 && httpStatus < 300 && !r?.hasError && r?.status !== 'fail';
    return {
      ok,
      provider: 'msg91',
      status: ok ? 'ACCEPTED' : 'FAILED',
      providerMessageId: String(r?.request_id || r?.data?.request_id || r?.message_id || ''),
      httpStatus,
      failureCategory: ok ? '' : 'SERVER_ERROR',
      errorMessage: ok ? '' : String(r?.errors || r?.message || `HTTP ${httpStatus}`),
      retryable: !ok && httpStatus >= 500,
      unknownOutcome: false,
      raw: rawResponse,
    };
  }
}
