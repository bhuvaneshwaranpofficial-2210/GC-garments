import crypto from 'crypto';
import { getPrisma } from '../prisma';

const MSG91_SEND_OTP_URL = 'https://api.msg91.com/api/v5/widget/sendOtp';
const MSG91_RETRY_OTP_URL = 'https://api.msg91.com/api/v5/widget/retryOtp';
const MSG91_VERIFY_OTP_URL = 'https://api.msg91.com/api/v5/widget/verifyOtp';

const OTP_SECTION = 'MSG91_SMS_OTP';
const OTP_KEY_PREFIX = 'SMS_OTP_';
const OTP_EXPIRY_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_RESENDS = 3;
const MAX_VERIFY_ATTEMPTS = 5;

export type SmsOtpPurpose = 'REGISTER' | 'LOGIN' | 'FORGOT_PASSWORD' | 'VERIFY_MOBILE' | 'CHANGE_MOBILE';

export interface SmsOtpSessionRecord {
  requestToken: string;
  reqId: string;
  normalizedPhone: string;
  purpose: SmsOtpPurpose;
  actorCustomerId: string;
  attempts: number;
  resendCount: number;
  lastSentAt: string;
  expiresAt: string;
  consumedAt: string | null;
  verifiedAt: string | null;
}

export class SmsOtpError extends Error {
  status: number;
  code: string;
  retryAfterSeconds?: number;
  constructor(status: number, code: string, message: string, retryAfterSeconds?: number) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

type FetchLike = typeof fetch;
let testOtpFetch: FetchLike | null = null;

export function __setMsg91OtpFetchForTests(fn: FetchLike | null) {
  testOtpFetch = fn;
}

function getFetch(): FetchLike {
  return testOtpFetch || fetch;
}

export function isMsg91OtpEnabled(): boolean {
  const primary = String(process.env.MSG91_OTP_ENABLED || '').trim().toLowerCase();
  const alias = String(process.env.MSG91_SMS_OTP_ENABLED || '').trim().toLowerCase();
  return primary === 'true' || alias === 'true';
}

export function getMsg91SmsHealth(): {
  ok: boolean;
  provider: 'MSG91_SMS_OTP';
  enabled: boolean;
  configured: boolean;
  widgetIdConfigured: boolean;
  senderIdConfigured: boolean;
  message: string;
} {
  const enabled = isMsg91OtpEnabled();
  const authKeyConfigured = getAuthKey().length > 0;
  const widgetIdConfigured = getWidgetId().length > 0;
  const senderIdConfigured = String(process.env.MSG91_SENDER_ID || '').trim().length > 0;
  const configured = authKeyConfigured && widgetIdConfigured;
  return {
    ok: enabled && configured,
    provider: 'MSG91_SMS_OTP',
    enabled,
    configured,
    widgetIdConfigured,
    senderIdConfigured,
    message: !enabled
      ? 'MSG91 SMS OTP is disabled.'
      : configured
        ? 'MSG91 SMS OTP configured and enabled.'
        : 'MSG91_AUTH_KEY or MSG91_OTP_WIDGET_ID is missing.',
  };
}

function getAuthKey(): string {
  return String(process.env.MSG91_AUTH_KEY || '').trim();
}

function getWidgetId(): string {
  return String(process.env.MSG91_OTP_WIDGET_ID || '').trim();
}

export function normalizeIndianMobile91(rawPhone: string): string | null {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  const local10 = digits.length >= 10 ? digits.slice(-10) : digits;
  if (!/^[6-9]\d{9}$/.test(local10)) {
    return null;
  }
  return `91${local10}`;
}

export function extractLocal10(normalized91: string): string {
  return normalized91.slice(-10);
}

function ensureConfiguredOrThrow() {
  if (!isMsg91OtpEnabled()) {
    throw new SmsOtpError(
      503,
      'OTP_DISABLED',
      'SMS OTP service is currently disabled. Please use email/password or contact support.'
    );
  }
  if (!getAuthKey() || !getWidgetId()) {
    throw new SmsOtpError(
      503,
      'OTP_NOT_CONFIGURED',
      'SMS OTP provider credentials are not configured on the server.'
    );
  }
}

async function callMsg91Widget(url: string, body: Record<string, any>): Promise<any> {
  const authkey = getAuthKey();
  try {
    const res = await getFetch()(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        accept: 'application/json',
        authkey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });

    const json: any = await res.json().catch(() => ({}));
    if (res.status === 401 || res.status === 403 || String(json?.message || '').toLowerCase().includes('auth')) {
      throw new SmsOtpError(502, 'OTP_PROVIDER_AUTH', 'SMS OTP provider authentication failed.');
    }
    return { httpStatus: res.status, ok: res.ok, json };
  } catch (err: any) {
    if (err instanceof SmsOtpError) throw err;
    if (err?.name === 'TimeoutError' || String(err?.message || '').toLowerCase().includes('timeout')) {
      throw new SmsOtpError(504, 'OTP_PROVIDER_TIMEOUT', 'SMS OTP service timed out. Please try again.');
    }
    throw new SmsOtpError(502, 'OTP_PROVIDER_ERROR', 'Unable to reach SMS OTP service right now.');
  }
}

async function saveOtpRecord(rec: SmsOtpSessionRecord): Promise<void> {
  const prisma = getPrisma();
  const key = `${OTP_KEY_PREFIX}${rec.requestToken}`;
  await prisma.siteContent.upsert({
    where: { key },
    update: {
      dataJson: rec as any,
      updatedBy: 'MSG91_OTP',
    },
    create: {
      key,
      section: OTP_SECTION,
      title: `SMS OTP ${rec.purpose}`,
      dataJson: rec as any,
      isPublished: false,
      updatedBy: 'MSG91_OTP',
    },
  });
}

async function loadOtpRecord(requestToken: string): Promise<SmsOtpSessionRecord | null> {
  const prisma = getPrisma();
  const key = `${OTP_KEY_PREFIX}${String(requestToken || '').trim()}`;
  const row = await prisma.siteContent.findUnique({ where: { key } });
  if (!row?.dataJson || typeof row.dataJson !== 'object') return null;
  return row.dataJson as unknown as SmsOtpSessionRecord;
}

export async function sendSmsOtp(input: {
  phone: string;
  purpose: SmsOtpPurpose;
  actorCustomerId?: string;
}): Promise<{
  requestToken: string;
  normalizedPhone: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
}> {
  ensureConfiguredOrThrow();
  const normalizedPhone = normalizeIndianMobile91(input.phone);
  if (!normalizedPhone) {
    throw new SmsOtpError(400, 'INVALID_MOBILE', 'Please enter a valid 10-digit Indian mobile number.');
  }

  const widgetId = getWidgetId();
  const resp = await callMsg91Widget(MSG91_SEND_OTP_URL, {
    widgetId,
    identifier: normalizedPhone,
  });

  if (!resp.ok || resp.json?.type !== 'success') {
    throw new SmsOtpError(502, 'OTP_SEND_FAILED', 'Could not send SMS OTP. Please verify the mobile number and retry.');
  }

  const reqId = String(resp.json?.message || resp.json?.reqId || resp.json?.data?.reqId || '').trim();
  if (!reqId) {
    throw new SmsOtpError(502, 'OTP_SEND_FAILED', 'SMS OTP provider did not return a request ID.');
  }

  const now = Date.now();
  const requestToken = crypto.randomBytes(18).toString('hex');
  const rec: SmsOtpSessionRecord = {
    requestToken,
    reqId,
    normalizedPhone,
    purpose: input.purpose,
    actorCustomerId: input.actorCustomerId || '',
    attempts: 0,
    resendCount: 0,
    lastSentAt: new Date(now).toISOString(),
    expiresAt: new Date(now + OTP_EXPIRY_MS).toISOString(),
    consumedAt: null,
    verifiedAt: null,
  };

  await saveOtpRecord(rec);

  return {
    requestToken,
    normalizedPhone,
    expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
    resendCooldownSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000),
  };
}

export async function resendSmsOtp(input: {
  requestToken: string;
  phone?: string;
  retryChannel?: string;
}): Promise<{ requestToken: string; resendCount: number; resendCooldownSeconds: number }> {
  ensureConfiguredOrThrow();
  const rec = await loadOtpRecord(input.requestToken);
  if (!rec || rec.consumedAt) {
    throw new SmsOtpError(400, 'OTP_REQUEST_INVALID', 'OTP session is invalid or already used. Please request a new OTP.');
  }
  if (input.phone) {
    const norm = normalizeIndianMobile91(input.phone);
    if (!norm || norm !== rec.normalizedPhone) {
      throw new SmsOtpError(400, 'OTP_PHONE_MISMATCH', 'Mobile number does not match the original OTP request.');
    }
  }
  if (Date.now() > new Date(rec.expiresAt).getTime()) {
    throw new SmsOtpError(410, 'OTP_EXPIRED', 'OTP has expired. Please request a new OTP.');
  }
  if (rec.resendCount >= MAX_RESENDS) {
    throw new SmsOtpError(429, 'MAX_RESENDS', 'Maximum OTP resend limit reached. Please try again later.');
  }
  const elapsed = Date.now() - new Date(rec.lastSentAt).getTime();
  if (elapsed < RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
    throw new SmsOtpError(429, 'RESEND_COOLDOWN', `Please wait ${waitSec}s before requesting another OTP.`, waitSec);
  }

  const payload: Record<string, any> = {
    widgetId: getWidgetId(),
    reqId: rec.reqId,
  };
  if (input.retryChannel) payload.retryChannel = input.retryChannel;

  const resp = await callMsg91Widget(MSG91_RETRY_OTP_URL, payload);
  if (!resp.ok || resp.json?.type !== 'success') {
    throw new SmsOtpError(502, 'OTP_RESEND_FAILED', 'Could not resend OTP right now. Please try again.');
  }

  rec.resendCount += 1;
  rec.lastSentAt = new Date().toISOString();
  await saveOtpRecord(rec);

  return {
    requestToken: rec.requestToken,
    resendCount: rec.resendCount,
    resendCooldownSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000),
  };
}

export async function verifySmsOtp(input: {
  requestToken: string;
  otp: string;
  phone?: string;
  expectedPurpose: SmsOtpPurpose;
  expectedActorCustomerId?: string;
}): Promise<SmsOtpSessionRecord> {
  ensureConfiguredOrThrow();
  const cleanOtp = String(input.otp || '').replace(/\D/g, '');
  if (!/^\d{4,8}$/.test(cleanOtp)) {
    throw new SmsOtpError(400, 'INVALID_OTP_FORMAT', 'Please enter a valid 6-digit OTP.');
  }

  const rec = await loadOtpRecord(input.requestToken);
  if (!rec) {
    throw new SmsOtpError(400, 'OTP_REQUEST_INVALID', 'OTP session not found. Please request a new OTP.');
  }
  if (rec.consumedAt) {
    throw new SmsOtpError(400, 'OTP_ALREADY_USED', 'This OTP has already been used. Please request a new OTP.');
  }
  if (rec.purpose !== input.expectedPurpose) {
    throw new SmsOtpError(400, 'OTP_PURPOSE_MISMATCH', 'OTP session does not match this action.');
  }
  if (input.expectedActorCustomerId && rec.actorCustomerId !== input.expectedActorCustomerId) {
    throw new SmsOtpError(403, 'OTP_ACTOR_MISMATCH', 'OTP session belongs to a different customer.');
  }
  if (input.phone) {
    const norm = normalizeIndianMobile91(input.phone);
    if (!norm || norm !== rec.normalizedPhone) {
      throw new SmsOtpError(400, 'OTP_PHONE_MISMATCH', 'Mobile number does not match the OTP request.');
    }
  }
  if (Date.now() > new Date(rec.expiresAt).getTime()) {
    throw new SmsOtpError(410, 'OTP_EXPIRED', 'OTP has expired. Please request a new OTP.');
  }
  if (rec.attempts >= MAX_VERIFY_ATTEMPTS) {
    throw new SmsOtpError(429, 'MAX_ATTEMPTS', 'Maximum verification attempts exceeded. Please request a new OTP.');
  }

  rec.attempts += 1;
  const resp = await callMsg91Widget(MSG91_VERIFY_OTP_URL, {
    widgetId: getWidgetId(),
    reqId: rec.reqId,
    otp: cleanOtp,
  });

  if (!resp.ok || resp.json?.type !== 'success') {
    await saveOtpRecord(rec);
    if (rec.attempts >= MAX_VERIFY_ATTEMPTS) {
      throw new SmsOtpError(429, 'MAX_ATTEMPTS', 'Maximum verification attempts exceeded. Please request a new OTP.');
    }
    throw new SmsOtpError(400, 'INVALID_OTP', 'Incorrect or expired OTP. Please check and try again.');
  }

  const nowIso = new Date().toISOString();
  rec.verifiedAt = nowIso;
  rec.consumedAt = nowIso;
  await saveOtpRecord(rec);

  return rec;
}
