import crypto from 'crypto';
import { getPrisma } from '../prisma';

export type OtpPurpose = 'REGISTER' | 'LOGIN' | 'RESET_PASSWORD';

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const MAX_VERIFY_ATTEMPTS = 5;

function getOtpSecret(): string {
  return process.env.JWT_SECRET || 'gcg-otp-hmac-fallback';
}

export function hashOtp(email: string, purpose: OtpPurpose, otp: string): string {
  return crypto
    .createHmac('sha256', getOtpSecret())
    .update(`${email.toLowerCase().trim()}:${purpose}:${otp}`)
    .digest('hex');
}

export function validateStrongPassword(password: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (typeof password !== 'string' || password.length < 8) {
    errors.push('Minimum 8 characters required.');
  }
  const digits = (password.match(/\d/g) || []).length;
  if (digits < 2) {
    errors.push('At least 2 numerical digits required.');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('At least 1 lowercase letter required.');
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    errors.push('At least 1 special character required.');
  }
  return { valid: errors.length === 0, errors };
}

export function renderBrandedEmailHtml(params: {
  title: string;
  greeting: string;
  bodyHtml: string;
  securityNote?: string;
}): string {
  return `
  <div style="font-family:'Manrope',Arial,sans-serif;background:#F0EFEB;padding:20px;color:#282321;">
    <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #D7D1C9;border-radius:12px;padding:24px;">
      <div style="border-bottom:2px solid #C69B45;padding-bottom:12px;margin-bottom:18px;">
        <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#B84F35;font-weight:700;">Giriraj City Garments</p>
        <h1 style="margin:6px 0 0;font-size:22px;color:#2B211E;font-family:'Cormorant Garamond',Georgia,serif;">${params.title}</h1>
      </div>
      <p style="font-size:14px;line-height:1.55;color:#282321;">${params.greeting}</p>
      ${params.bodyHtml}
      <p style="margin-top:20px;padding-top:12px;border-top:1px solid #D7D1C9;font-size:12px;color:#706862;line-height:1.5;">
        ${params.securityNote || 'If you did not request this email, please ignore it and do not share your OTP with anyone.'}
      </p>
    </div>
  </div>`;
}

type SmtpSendFn = (mail: { from: string; to: string; subject: string; html: string }) => Promise<void>;
let testSmtpTransport: SmtpSendFn | null = null;

export function __setSmtpTransportForTests(fn: SmtpSendFn | null): void {
  testSmtpTransport = fn;
}

export function getHostingerSmtpConfig() {
  const host = String(process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const user = String(process.env.SMTP_USER || '').trim();
  const pass = String(process.env.SMTP_PASSWORD || process.env.SMTP_PASS || '').trim();
  const fromEmail = String(process.env.SMTP_FROM_EMAIL || user || '').trim();
  const fromName = String(process.env.SMTP_FROM_NAME || 'Giriraj City Garments').trim();
  const enabledRaw = process.env.EMAIL_OTP_ENABLED;
  const enabled = enabledRaw === undefined || enabledRaw === ''
    ? Boolean(host && user && pass)
    : String(enabledRaw).trim().toLowerCase() === 'true';
  return { host, port, user, pass, fromEmail, fromName, enabled };
}

export async function getHostingerSmtpHealth(verifyConnection = false): Promise<{
  ok: boolean;
  provider: 'HOSTINGER_SMTP';
  configured: boolean;
  enabled: boolean;
  host: string;
  port: number;
  fromEmail: string;
  message: string;
}> {
  const cfg = getHostingerSmtpConfig();
  const configured = Boolean(cfg.host && cfg.user && cfg.pass);
  if (!cfg.enabled) {
    return {
      ok: false,
      provider: 'HOSTINGER_SMTP',
      configured,
      enabled: false,
      host: cfg.host || 'smtp.hostinger.com',
      port: cfg.port,
      fromEmail: cfg.fromEmail,
      message: 'Email OTP is disabled (EMAIL_OTP_ENABLED=false).',
    };
  }
  if (!configured) {
    return {
      ok: false,
      provider: 'HOSTINGER_SMTP',
      configured: false,
      enabled: true,
      host: cfg.host || 'smtp.hostinger.com',
      port: cfg.port,
      fromEmail: cfg.fromEmail,
      message: 'Hostinger SMTP credentials (SMTP_HOST, SMTP_USER, SMTP_PASSWORD) are incomplete.',
    };
  }
  if (verifyConnection) {
    try {
      const nm: any = await import(/* @vite-ignore */ 'nodemailer' as string).catch(() => null);
      const createTransport = nm?.createTransport || nm?.default?.createTransport;
      if (!createTransport) {
        return {
          ok: false,
          provider: 'HOSTINGER_SMTP',
          configured: true,
          enabled: true,
          host: cfg.host,
          port: cfg.port,
          fromEmail: cfg.fromEmail,
          message: 'Nodemailer driver not available.',
        };
      }
      const isImplicitTls = cfg.port === 465;
      const transporter = createTransport({
        host: cfg.host,
        port: cfg.port,
        secure: isImplicitTls,
        requireTLS: !isImplicitTls,
        tls: { minVersion: 'TLSv1.2' },
        auth: { user: cfg.user, pass: cfg.pass },
        connectionTimeout: 6000,
      });
      await transporter.verify();
    } catch (err: any) {
      return {
        ok: false,
        provider: 'HOSTINGER_SMTP',
        configured: true,
        enabled: true,
        host: cfg.host,
        port: cfg.port,
        fromEmail: cfg.fromEmail,
        message: `SMTP verification failed: ${err?.message || 'Connection error'}`,
      };
    }
  }
  return {
    ok: true,
    provider: 'HOSTINGER_SMTP',
    configured: true,
    enabled: true,
    host: cfg.host,
    port: cfg.port,
    fromEmail: cfg.fromEmail,
    message: `Hostinger SMTP configured (${cfg.host}:${cfg.port}).`,
  };
}

export async function sendSmtpMail(params: {
  to: string;
  subject: string;
  html: string;
  eventType?: string;
}): Promise<{ delivered: boolean; status: string; provider: string }> {
  return dispatchTransactionalEmail({
    to: params.to,
    subject: params.subject,
    html: params.html,
    eventType: params.eventType || 'WORKER_AUTH',
  });
}

export async function dispatchTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  eventType: string;
}): Promise<{ delivered: boolean; status: string; provider: string }> {
  const prisma = getPrisma();
  const cfg = getHostingerSmtpConfig();

  let status = 'SMTP_NOT_CONFIGURED';
  let delivered = false;
  const provider = cfg.host ? 'HOSTINGER_SMTP' : 'EMAIL_CHANNEL_STANDBY';

  const fromHeader = process.env.SMTP_FROM || `"${cfg.fromName}" <${cfg.fromEmail}>`;

  if (testSmtpTransport) {
    try {
      await testSmtpTransport({
        from: fromHeader,
        to: params.to,
        subject: params.subject,
        html: params.html,
      });
      delivered = true;
      status = 'SENT';
    } catch (err: any) {
      status = `FAILED: ${err?.message || 'SMTP error'}`;
    }
  } else if (cfg.enabled && cfg.host && cfg.user && cfg.pass) {
    if (process.env.NODE_ENV === 'test' && process.env.ALLOW_TEST_SMTP !== 'true') {
      return { delivered: false, status: 'TEST_MODE_SKIPPED', provider: 'SMTP_TEST_STUB' };
    }
    try {
      const nm: any = await import(/* @vite-ignore */ 'nodemailer' as string).catch(() => null);
      const createTransport = nm?.createTransport || nm?.default?.createTransport;
      if (createTransport) {
        const isImplicitTls = cfg.port === 465;
        const transporter = createTransport({
          host: cfg.host,
          port: cfg.port,
          secure: isImplicitTls,
          requireTLS: !isImplicitTls,
          tls: { minVersion: 'TLSv1.2' },
          auth: { user: cfg.user, pass: cfg.pass },
          connectionTimeout: 10000,
        });
        await transporter.sendMail({
          from: fromHeader,
          to: params.to,
          subject: params.subject,
          html: params.html,
        });
        delivered = true;
        status = 'SENT';
      } else {
        status = 'SMTP_DRIVER_NOT_INSTALLED';
      }
    } catch (err: any) {
      status = `FAILED: ${err?.message || 'SMTP error'}`;
    }
  }

  // Record audit notification log (without plaintext OTPs)
  try {
    const logKey = 'COMMERCE_EMAIL_LOG';
    const row = await prisma.siteContent.findUnique({ where: { key: logKey } });
    const list: any[] = Array.isArray(row?.dataJson) ? (row.dataJson as any[]) : [];
    list.unshift({
      id: `EML-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      to: params.to,
      subject: params.subject,
      eventType: params.eventType,
      provider,
      delivered,
      status,
      timestamp: new Date().toISOString(),
    });
    await prisma.siteContent.upsert({
      where: { key: logKey },
      update: { dataJson: list.slice(0, 100), updatedBy: 'EMAIL_SERVICE' },
      create: {
        key: logKey,
        section: 'EMAIL_NOTIFICATIONS',
        title: 'Commerce Email Notification Log',
        dataJson: list.slice(0, 100),
        updatedBy: 'EMAIL_SERVICE',
      },
    });
  } catch {}

  return { delivered, status, provider };
}

export async function issueEmailOtp(params: {
  email: string;
  purpose: OtpPurpose;
  customerName?: string;
  forceResend?: boolean;
}): Promise<{ ok: boolean; error?: string; retryAfterSeconds?: number; otpForTestOnly?: string; emailStatus?: string }> {
  const prisma = getPrisma();
  const cleanEmail = params.email.trim().toLowerCase();
  const key = `EMAIL_OTP_${params.purpose}_${crypto.createHash('sha256').update(cleanEmail).digest('hex').slice(0, 24)}`;

  const existingRow = await prisma.siteContent.findUnique({ where: { key } });
  const existing = existingRow?.dataJson as any;
  const now = Date.now();

  if (existing && existing.issuedAt) {
    const elapsed = now - Number(existing.issuedAt);
    if (elapsed < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
      return {
        ok: false,
        error: `Please wait ${waitSec}s before requesting another OTP.`,
        retryAfterSeconds: waitSec,
      };
    }
  }

  const otp = String(crypto.randomInt(100000, 999999));
  const record = {
    email: cleanEmail,
    purpose: params.purpose,
    otpHash: hashOtp(cleanEmail, params.purpose, otp),
    issuedAt: now,
    expiresAt: now + OTP_TTL_MS,
    attempts: 0,
    used: false,
  };

  await prisma.siteContent.upsert({
    where: { key },
    update: { dataJson: record, updatedBy: 'OTP_SERVICE' },
    create: {
      key,
      section: 'AUTH_OTP',
      title: `OTP ${params.purpose}`,
      dataJson: record,
      updatedBy: 'OTP_SERVICE',
    },
  });

  const html = renderBrandedEmailHtml({
    title: 'Email Verification Code',
    greeting: `Namaste ${params.customerName || 'Valued Customer'},`,
    bodyHtml: `
      <p style="font-size:14px;line-height:1.6;color:#242424;">Use the 6-digit verification code below to continue on Giriraj City Garments:</p>
      <div style="margin:18px 0;padding:16px;background:#F7F5EF;border:1px solid #E8E4DC;text-align:center;">
        <span style="font-size:28px;font-weight:700;letter-spacing:6px;color:#171717;">${otp}</span>
      </div>
      <p style="font-size:12px;color:#777777;">This code expires in <strong>5 minutes</strong> and can only be used once.</p>
    `,
  });

  const mailRes = await dispatchTransactionalEmail({
    to: cleanEmail,
    subject: `Your Giriraj City Garments Verification Code`,
    html,
    eventType: `OTP_${params.purpose}`,
  });

  const exposeOtp = process.env.NODE_ENV === 'test' || process.env.EXPOSE_DEV_OTP === 'true';
  return {
    ok: true,
    emailStatus: mailRes.status,
    ...(exposeOtp ? { otpForTestOnly: otp } : {}),
  };
}

export async function verifyEmailOtp(params: {
  email: string;
  purpose: OtpPurpose;
  otp: string;
}): Promise<{ ok: boolean; error?: string }> {
  const prisma = getPrisma();
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanOtp = String(params.otp || '').trim();
  const key = `EMAIL_OTP_${params.purpose}_${crypto.createHash('sha256').update(cleanEmail).digest('hex').slice(0, 24)}`;

  const row = await prisma.siteContent.findUnique({ where: { key } });
  const rec = row?.dataJson as any;
  if (!rec) {
    return { ok: false, error: 'No active OTP found. Please request a new code.' };
  }
  if (rec.used) {
    return { ok: false, error: 'This OTP has already been used. Please request a new code.' };
  }
  if (Date.now() > Number(rec.expiresAt)) {
    return { ok: false, error: 'OTP has expired (valid for 5 minutes). Please request a new code.' };
  }
  if (Number(rec.attempts || 0) >= MAX_VERIFY_ATTEMPTS) {
    return { ok: false, error: 'Maximum verification attempts exceeded. Please request a new OTP.' };
  }

  const candidateHash = hashOtp(cleanEmail, params.purpose, cleanOtp);
  if (candidateHash !== rec.otpHash) {
    rec.attempts = Number(rec.attempts || 0) + 1;
    await prisma.siteContent.update({ where: { key }, data: { dataJson: rec } });
    return { ok: false, error: 'Invalid OTP code. Please check and try again.' };
  }

  rec.used = true;
  rec.verifiedAt = Date.now();
  await prisma.siteContent.update({ where: { key }, data: { dataJson: rec } });
  return { ok: true };
}
