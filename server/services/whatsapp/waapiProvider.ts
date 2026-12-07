import crypto from 'crypto';
import { getPrisma } from '../../prisma';
import { normalizeWhatsAppPhone } from './whatsappConsentService';
import type {
  NormalizedProviderResult,
  ProviderMessageStatusResult,
  SendSessionMessageRequest,
  SendTemplateMessageRequest,
  WaapiConnectionState,
  WaapiSessionStatus,
  WebhookVerificationInput,
  WebhookVerificationResult,
  WhatsAppOutboxStatus,
  WhatsAppProvider,
  WhatsAppProviderHealth,
} from './types';

type FetchLike = typeof fetch;
let testWaapiFetch: FetchLike | null = null;

export function __setWaapiFetchForTests(fn: FetchLike | null): void {
  testWaapiFetch = fn;
}

function getFetch(): FetchLike {
  return testWaapiFetch || fetch;
}

const WAAPI_SESSION_SITE_KEY = 'WAAPI_SESSION_STATE';
const WAAPI_BASE_URL = 'https://waapi.app/api/v1';

export function isWaapiEnabled(): boolean {
  return String(process.env.WAAPI_ENABLED || 'false').trim().toLowerCase() === 'true';
}

export function getWaapiConfig() {
  return {
    enabled: isWaapiEnabled(),
    apiToken: String(process.env.WAAPI_API_TOKEN || '').trim(),
    instanceId: String(process.env.WAAPI_INSTANCE_ID || '').trim(),
    webhookToken: String(process.env.WAAPI_WEBHOOK_TOKEN || '').trim(),
  };
}

export function toWaapiChatId(phone: string): string | null {
  const norm = normalizeWhatsAppPhone(phone);
  if (!norm) return null;
  const digits = norm.replace(/\D/g, '');
  if (digits.length < 10) return null;
  return `${digits}@c.us`;
}

export function mapWaapiRawState(rawStatus?: string): WaapiConnectionState {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (s === 'ready' || s === 'authenticated' || s === 'connected') return 'CONNECTED';
  if (s === 'qr') return 'QR_REQUIRED';
  if (s === 'booting' || s === 'loading_screen' || s === 'connecting' || s === 'starting') return 'CONNECTING';
  if (s === 'auth_failure') return 'SESSION_EXPIRED';
  if (s === 'disconnected' || s === 'stopped') return 'DISCONNECTED';
  return 'DISCONNECTED';
}

async function persistWaapiSessionAudit(patch: {
  state?: WaapiConnectionState;
  connectedPhone?: string;
  displayName?: string;
  lastConnectedAt?: string;
  lastDisconnectedAt?: string;
  errorMessage?: string;
}) {
  try {
    const prisma = getPrisma();
    const row = await prisma.siteContent.findUnique({ where: { key: WAAPI_SESSION_SITE_KEY } });
    const prev = (row?.dataJson && typeof row.dataJson === 'object' ? row.dataJson : {}) as Record<string, any>;
    const next = {
      ...prev,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await prisma.siteContent.upsert({
      where: { key: WAAPI_SESSION_SITE_KEY },
      update: { dataJson: next as any, updatedBy: 'WAAPI_SERVICE' },
      create: {
        key: WAAPI_SESSION_SITE_KEY,
        section: 'WHATSAPP_PROVIDER',
        title: 'WAAPI QR Session State',
        dataJson: next as any,
        isPublished: false,
        updatedBy: 'WAAPI_SERVICE',
      },
    });
  } catch {}
}

export async function readWaapiSessionAudit(): Promise<Record<string, any>> {
  try {
    const prisma = getPrisma();
    const row = await prisma.siteContent.findUnique({ where: { key: WAAPI_SESSION_SITE_KEY } });
    return (row?.dataJson && typeof row.dataJson === 'object' ? row.dataJson : {}) as Record<string, any>;
  } catch {
    return {};
  }
}

function interpolateFallback(req: SendTemplateMessageRequest): string {
  if (req.fallbackBody && req.fallbackBody.trim()) {
    let body = req.fallbackBody;
    for (const p of req.parameters || []) {
      body = body.replaceAll(`{{${p.name}}}`, p.value);
    }
    return body;
  }
  const paramLines = (req.parameters || []).map((p) => `${p.name}: ${p.value}`).join('\n');
  return `[${req.templateName}]\n${paramLines}`.trim();
}

export class WaapiQrWhatsAppProvider implements WhatsAppProvider {
  readonly id = 'waapi' as const;

  isConfigured(): boolean {
    const cfg = getWaapiConfig();
    return Boolean(cfg.enabled && cfg.apiToken && cfg.instanceId);
  }

  async testConnection(): Promise<{ ok: boolean; channel: string; message: string }> {
    const health = await this.healthCheck();
    return {
      ok: health.ok,
      channel: 'WAAPI_QR',
      message: health.message,
    };
  }

  async getProviderHealth(): Promise<WhatsAppProviderHealth> {
    return this.healthCheck();
  }

  private async request(
    path: string,
    init: { method?: 'GET' | 'POST'; body?: unknown; timeoutMs?: number } = {}
  ): Promise<{ ok: boolean; status: number; json: any; timedOut: boolean; networkError?: string }> {
    const cfg = getWaapiConfig();
    if (!cfg.apiToken || !cfg.instanceId) {
      return { ok: false, status: 503, json: { error: 'WAAPI credentials not configured' }, timedOut: false };
    }
    const url = `${WAAPI_BASE_URL}/instances/${encodeURIComponent(cfg.instanceId)}${path}`;
    try {
      const res = await getFetch()(url, {
        method: init.method || 'GET',
        headers: {
          Authorization: `Bearer ${cfg.apiToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
        signal: AbortSignal.timeout(init.timeoutMs ?? 12000),
      });
      const json = await res.json().catch(() => ({}));
      return { ok: res.ok, status: res.status, json, timedOut: false };
    } catch (err: any) {
      const msg = String(err?.message || 'Network error');
      const timedOut = err?.name === 'TimeoutError' || msg.toLowerCase().includes('timeout');
      return { ok: false, status: timedOut ? 504 : 502, json: {}, timedOut, networkError: msg };
    }
  }

  async getSessionStatus(): Promise<WaapiSessionStatus> {
    const cfg = getWaapiConfig();
    const audit = await readWaapiSessionAudit();
    if (!cfg.enabled) {
      return {
        state: 'DISCONNECTED',
        instanceId: cfg.instanceId || '',
        lastConnectedAt: audit.lastConnectedAt,
        lastDisconnectedAt: audit.lastDisconnectedAt,
        errorMessage: 'WAAPI WhatsApp channel is disabled (WAAPI_ENABLED=false).',
      };
    }
    if (!cfg.apiToken || !cfg.instanceId) {
      return {
        state: 'CONNECTION_ERROR',
        instanceId: cfg.instanceId || '',
        lastConnectedAt: audit.lastConnectedAt,
        lastDisconnectedAt: audit.lastDisconnectedAt,
        errorMessage: 'WAAPI_API_TOKEN or WAAPI_INSTANCE_ID is missing.',
      };
    }

    const res = await this.request('/client/status', { method: 'GET', timeoutMs: 8000 });
    if (!res.ok) {
      return {
        state: 'CONNECTION_ERROR',
        instanceId: cfg.instanceId,
        lastConnectedAt: audit.lastConnectedAt,
        lastDisconnectedAt: audit.lastDisconnectedAt,
        errorMessage: res.json?.message || res.networkError || `WAAPI returned HTTP ${res.status}`,
      };
    }

    const rawStatus =
      res.json?.clientStatus?.instanceStatus ||
      res.json?.instanceStatus ||
      res.json?.status ||
      '';
    const state = mapWaapiRawState(rawStatus);
    let connectedPhone = audit.connectedPhone;
    let displayName = audit.displayName;

    if (state === 'CONNECTED') {
      const me = await this.request('/client/me', { method: 'GET', timeoutMs: 6000 });
      if (me.ok) {
        connectedPhone = String(me.json?.me?.data?.phoneNumber || me.json?.data?.phoneNumber || me.json?.phoneNumber || connectedPhone || '');
        displayName = String(me.json?.me?.data?.displayName || me.json?.data?.displayName || me.json?.displayName || displayName || '');
      }
      const nowIso = new Date().toISOString();
      await persistWaapiSessionAudit({
        state,
        connectedPhone,
        displayName,
        lastConnectedAt: audit.state === 'CONNECTED' && audit.lastConnectedAt ? audit.lastConnectedAt : nowIso,
      });
    } else if (state === 'DISCONNECTED' || state === 'SESSION_EXPIRED') {
      await persistWaapiSessionAudit({
        state,
        lastDisconnectedAt: new Date().toISOString(),
      });
    }

    return {
      state,
      instanceId: cfg.instanceId,
      connectedPhone,
      displayName,
      lastConnectedAt: audit.lastConnectedAt,
      lastDisconnectedAt: audit.lastDisconnectedAt,
    };
  }

  async getQrCode(): Promise<{ ok: boolean; state: WaapiConnectionState; qrDataUrl?: string; expiresAt?: string; error?: string }> {
    const status = await this.getSessionStatus();
    if (status.state === 'CONNECTED') {
      return { ok: true, state: 'CONNECTED' };
    }
    const res = await this.request('/client/qr', { method: 'GET', timeoutMs: 8000 });
    if (!res.ok) {
      return {
        ok: false,
        state: status.state,
        error: res.json?.message || res.networkError || 'QR code is not ready yet. Try reconnecting the instance.',
      };
    }
    const rawQr =
      res.json?.qrCode?.data?.qr_code ||
      res.json?.qrCode?.data?.qr ||
      res.json?.data?.qr_code ||
      res.json?.data?.qr ||
      res.json?.qr ||
      '';
    if (!rawQr) {
      return { ok: false, state: status.state, error: 'Instance did not return a QR code yet.' };
    }
    const qrDataUrl = String(rawQr).startsWith('data:image')
      ? String(rawQr)
      : `data:image/png;base64,${String(rawQr)}`;
    return {
      ok: true,
      state: 'QR_REQUIRED',
      qrDataUrl,
      expiresAt: new Date(Date.now() + 60 * 1000).toISOString(),
    };
  }

  async rebootInstance(): Promise<{ ok: boolean; message: string }> {
    const res = await this.request('/client/action/reboot', { method: 'POST', timeoutMs: 10000 });
    if (!res.ok) {
      return { ok: false, message: res.json?.message || res.networkError || `Reboot failed (HTTP ${res.status})` };
    }
    await persistWaapiSessionAudit({ state: 'CONNECTING' });
    return { ok: true, message: 'WAAPI instance reboot initiated.' };
  }

  async logoutInstance(): Promise<{ ok: boolean; message: string }> {
    const res = await this.request('/client/action/logout', { method: 'POST', timeoutMs: 10000 });
    if (!res.ok) {
      return { ok: false, message: res.json?.message || res.networkError || `Logout failed (HTTP ${res.status})` };
    }
    await persistWaapiSessionAudit({ state: 'DISCONNECTED', lastDisconnectedAt: new Date().toISOString() });
    return { ok: true, message: 'WAAPI instance logged out.' };
  }

  async healthCheck(): Promise<WhatsAppProviderHealth> {
    const status = await this.getSessionStatus();
    return {
      ok: status.state === 'CONNECTED',
      provider: 'waapi',
      phoneNumberId: status.instanceId,
      verifiedName: status.displayName || 'WAAPI QR Instance',
      displayPhoneNumber: status.connectedPhone,
      qualityRating: status.state,
      message:
        status.state === 'CONNECTED'
          ? `WAAPI QR connected${status.connectedPhone ? ` (${status.connectedPhone})` : ''}.`
          : status.errorMessage || `WAAPI session state: ${status.state}`,
    };
  }

  private async postAction(actionPath: string, payload: Record<string, any>): Promise<NormalizedProviderResult> {
    const cfg = getWaapiConfig();
    if (!cfg.enabled || !cfg.apiToken || !cfg.instanceId) {
      return {
        ok: false,
        provider: 'waapi',
        status: 'FAILED',
        providerMessageId: '',
        httpStatus: 503,
        failureCategory: 'NOT_CONFIGURED',
        errorMessage: 'WAAPI QR WhatsApp provider is not enabled or configured.',
        retryable: false,
        unknownOutcome: false,
      };
    }

    const res = await this.request(actionPath, { method: 'POST', body: payload, timeoutMs: 15000 });
    if (res.timedOut || res.status >= 500) {
      // Unknown outcome: WAAPI may have accepted the message; do NOT blind-retry!
      return {
        ok: false,
        provider: 'waapi',
        status: 'FAILED',
        providerMessageId: String(res.json?.data?.id?._serialized || res.json?.reference || ''),
        httpStatus: res.status,
        failureCategory: 'UNKNOWN_OUTCOME',
        errorMessage: res.networkError || 'WAAPI request timed out or returned 5xx; outcome uncertain — manual reconciliation required.',
        retryable: false,
        unknownOutcome: true,
        raw: res.json,
      };
    }

    if (!res.ok || res.json?.status === 'error') {
      const msg = String(res.json?.message || res.json?.error || `WAAPI error HTTP ${res.status}`);
      const isAuth = res.status === 401 || res.status === 403;
      const isRate = res.status === 429;
      return {
        ok: false,
        provider: 'waapi',
        status: 'FAILED',
        providerMessageId: '',
        httpStatus: res.status,
        failureCategory: isAuth ? 'AUTH' : isRate ? 'RATE_LIMIT' : 'INVALID_RECIPIENT',
        errorMessage: msg,
        retryable: isRate,
        unknownOutcome: false,
        raw: res.json,
      };
    }

    const msgId = String(
      res.json?.data?.data?.id?._serialized ||
        res.json?.data?.id?._serialized ||
        res.json?.data?.id ||
        res.json?.messageId ||
        res.json?.reference ||
        `WAAPI-${Date.now()}`
    );

    return {
      ok: true,
      provider: 'waapi',
      status: 'SENT',
      providerMessageId: msgId,
      httpStatus: res.status,
      failureCategory: '',
      errorMessage: '',
      retryable: false,
      unknownOutcome: false,
      raw: res.json,
    };
  }

  async sendTemplateMessage(req: SendTemplateMessageRequest): Promise<NormalizedProviderResult> {
    const chatId = toWaapiChatId(req.recipientPhone);
    if (!chatId) {
      return {
        ok: false,
        provider: 'waapi',
        status: 'FAILED',
        providerMessageId: '',
        httpStatus: 400,
        failureCategory: 'INVALID_RECIPIENT',
        errorMessage: 'Invalid WhatsApp recipient phone number.',
        retryable: false,
        unknownOutcome: false,
      };
    }
    return this.postAction('/client/action/send-message', {
      chatId,
      message: interpolateFallback(req),
    });
  }

  async sendTemplate(req: SendTemplateMessageRequest): Promise<NormalizedProviderResult> {
    return this.sendTemplateMessage(req);
  }

  async sendSessionMessage(req: SendSessionMessageRequest): Promise<NormalizedProviderResult> {
    const chatId = toWaapiChatId(req.recipientPhone);
    if (!chatId) {
      return {
        ok: false,
        provider: 'waapi',
        status: 'FAILED',
        providerMessageId: '',
        httpStatus: 400,
        failureCategory: 'INVALID_RECIPIENT',
        errorMessage: 'Invalid WhatsApp recipient phone number.',
        retryable: false,
        unknownOutcome: false,
      };
    }

    if (req.mediaUrl) {
      return this.postAction('/client/action/send-media', {
        chatId,
        mediaUrl: req.mediaUrl,
        mediaCaption: req.text || '',
        mediaName: req.mediaFilename || undefined,
        asDocument: req.mediaType === 'document',
      });
    }

    return this.postAction('/client/action/send-message', {
      chatId,
      message: req.text,
    });
  }

  async sendDocumentBase64(params: {
    recipientPhone: string;
    base64: string;
    filename: string;
    caption?: string;
  }): Promise<NormalizedProviderResult> {
    const chatId = toWaapiChatId(params.recipientPhone);
    if (!chatId) {
      return {
        ok: false,
        provider: 'waapi',
        status: 'FAILED',
        providerMessageId: '',
        httpStatus: 400,
        failureCategory: 'INVALID_RECIPIENT',
        errorMessage: 'Invalid WhatsApp recipient phone number.',
        retryable: false,
        unknownOutcome: false,
      };
    }
    return this.postAction('/client/action/send-media', {
      chatId,
      mediaBase64: params.base64,
      mediaName: params.filename,
      mediaCaption: params.caption || '',
      asDocument: true,
    });
  }

  async getMessageStatus(providerMessageId: string): Promise<ProviderMessageStatusResult> {
    const cfg = getWaapiConfig();
    if (!cfg.enabled || !cfg.apiToken || !cfg.instanceId || !providerMessageId) {
      return { found: false, status: 'FAILED', providerMessageId };
    }
    const res = await this.request(`/request/${encodeURIComponent(providerMessageId)}`, { method: 'GET', timeoutMs: 8000 });
    if (!res.ok) {
      return { found: false, status: 'PROCESSING', providerMessageId, raw: res.json };
    }
    const rawState = String(res.json?.status || res.json?.data?.status || '').toLowerCase();
    let status: WhatsAppOutboxStatus = 'SENT';
    if (rawState === 'failed' || rawState === 'error') status = 'FAILED';
    else if (rawState === 'queued' || rawState === 'pending') status = 'QUEUED';
    return { found: true, status, providerMessageId, raw: res.json };
  }

  verifyWebhook(input: WebhookVerificationInput): WebhookVerificationResult {
    const expected = getWaapiConfig().webhookToken;
    if (!expected || expected.length < 16) {
      return { verified: false, reason: 'WAAPI_WEBHOOK_TOKEN is not configured securely on server' };
    }
    const provided =
      String(input.webhookToken || input.headers['x-waapi-webhook-token'] || '').trim();
    if (!provided) {
      return { verified: false, reason: 'Missing WAAPI webhook token' };
    }
    const a = Buffer.from(provided);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { verified: false, reason: 'Invalid WAAPI webhook token' };
    }
    return { verified: true };
  }

  normalizeProviderResponse(rawResponse: unknown, httpStatus: number): NormalizedProviderResult {
    const json = (rawResponse && typeof rawResponse === 'object' ? rawResponse : {}) as Record<string, any>;
    const ok = httpStatus >= 200 && httpStatus < 300 && json?.status !== 'error';
    const msgId = String(
      json?.data?.data?.id?._serialized ||
        json?.data?.id?._serialized ||
        json?.data?.id ||
        json?.messageId ||
        json?.reference ||
        ''
    );
    if (ok) {
      return {
        ok: true,
        provider: 'waapi',
        status: 'SENT',
        providerMessageId: msgId || `WAAPI-${Date.now()}`,
        httpStatus,
        failureCategory: '',
        errorMessage: '',
        retryable: false,
        unknownOutcome: false,
        raw: rawResponse,
      };
    }
    const unknownOutcome = httpStatus >= 500 || httpStatus === 0;
    return {
      ok: false,
      provider: 'waapi',
      status: 'FAILED',
      providerMessageId: msgId,
      httpStatus,
      failureCategory: unknownOutcome
        ? 'UNKNOWN_OUTCOME'
        : httpStatus === 401 || httpStatus === 403
          ? 'AUTH'
          : httpStatus === 429
            ? 'RATE_LIMIT'
            : 'INVALID_RECIPIENT',
      errorMessage: String(json?.message || json?.error || `WAAPI HTTP ${httpStatus}`),
      retryable: httpStatus === 429,
      unknownOutcome,
      raw: rawResponse,
    };
  }
}
