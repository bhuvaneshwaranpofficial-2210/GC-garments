import crypto from 'crypto';
import { Request, Response } from 'express';
import { getPrisma } from '../prisma';
import {
  AuthPayload,
  SESSION_COOKIE_NAME,
  signAuthToken,
} from '../middleware/auth';
import {
  COMMERCE_SESSION_COOKIE_NAME,
  CommerceAuthPayload,
  CommerceAdminRole,
  signCommerceAuthToken,
} from '../middleware/commerceAuth';
import { UserRole } from '../types/domain';

export type AuthDomain = 'CUSTOMER' | 'ERP_STAFF' | 'COMMERCE_ADMIN';

export const REFRESH_COOKIE_NAMES: Record<AuthDomain, string> = {
  CUSTOMER: 'gcg_customer_refresh',
  ERP_STAFF: 'gcg_erp_refresh',
  COMMERCE_ADMIN: 'gcg_commerce_refresh',
};

const TRUSTED_IPS_SITE_KEY = 'STAGE4_TRUSTED_SHOP_IPS';
const SESSION_GRACE_MS = 15 * 1000;

export function getSessionPolicyDurationsMs() {
  const day = 24 * 60 * 60 * 1000;
  const min = 60 * 1000;
  return {
    accessMinutes: Math.max(15, Number(process.env.ACCESS_TOKEN_MINUTES || 20)),
    accessMs: Math.max(15, Number(process.env.ACCESS_TOKEN_MINUTES || 20)) * min,
    customerDays: Math.max(1, Number(process.env.CUSTOMER_SESSION_DAYS || 90)),
    customerMs: Math.max(1, Number(process.env.CUSTOMER_SESSION_DAYS || 90)) * day,
    trustedCounterDays: Math.max(1, Number(process.env.TRUSTED_COUNTER_SESSION_DAYS || 90)),
    trustedCounterMs: Math.max(1, Number(process.env.TRUSTED_COUNTER_SESSION_DAYS || 90)) * day,
    remoteStaffDays: Math.max(1, Number(process.env.REMOTE_STAFF_SESSION_DAYS || 30)),
    remoteStaffMs: Math.max(1, Number(process.env.REMOTE_STAFF_SESSION_DAYS || 30)) * day,
    commerceAdminDays: Math.max(1, Number(process.env.COMMERCE_ADMIN_SESSION_DAYS || 30)),
    commerceAdminMs: Math.max(1, Number(process.env.COMMERCE_ADMIN_SESSION_DAYS || 30)) * day,
    inactivityDays: Math.max(1, Number(process.env.SESSION_INACTIVITY_DAYS || 14)),
    inactivityMs: Math.max(1, Number(process.env.SESSION_INACTIVITY_DAYS || 14)) * day,
  };
}

let ensuredForDbUrl: string | null = null;

export async function ensureAuthSessionsTable(): Promise<void> {
  const currentUrl = process.env.DATABASE_URL || '';
  if (ensuredForDbUrl === currentUrl) return;
  try {
    const prisma = getPrisma();
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS \`auth_sessions\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`session_id\` VARCHAR(64) NOT NULL,
        \`actor_type\` VARCHAR(24) NOT NULL,
        \`actor_id\` VARCHAR(64) NOT NULL,
        \`refresh_token_hash\` VARCHAR(64) NOT NULL,
        \`token_family_id\` VARCHAR(64) NOT NULL,
        \`device_label\` VARCHAR(120) NOT NULL DEFAULT 'Web Browser',
        \`user_agent\` VARCHAR(255) NOT NULL DEFAULT '',
        \`first_ip\` VARCHAR(64) NOT NULL DEFAULT '',
        \`last_ip\` VARCHAR(64) NOT NULL DEFAULT '',
        \`is_trusted_device\` BOOLEAN NOT NULL DEFAULT false,
        \`is_trusted_counter\` BOOLEAN NOT NULL DEFAULT false,
        \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`last_active_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`expires_at\` DATETIME(3) NOT NULL,
        \`absolute_expires_at\` DATETIME(3) NOT NULL,
        \`revoked_at\` DATETIME(3) NULL,
        \`revoke_reason\` VARCHAR(80) NOT NULL DEFAULT '',
        PRIMARY KEY (\`id\`),
        UNIQUE INDEX \`auth_sessions_session_id_key\`(\`session_id\`),
        UNIQUE INDEX \`auth_sessions_refresh_token_hash_key\`(\`refresh_token_hash\`),
        INDEX \`auth_sessions_actor_type_actor_id_revoked_at_idx\`(\`actor_type\`, \`actor_id\`, \`revoked_at\`),
        INDEX \`auth_sessions_token_family_id_idx\`(\`token_family_id\`),
        INDEX \`auth_sessions_expires_at_idx\`(\`expires_at\`)
      ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    `);
    ensuredForDbUrl = currentUrl;
  } catch {
    // Allow non-blocking fallback if table already exists or connection throttled
  }
}

export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function extractClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim().slice(0, 64);
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim().slice(0, 64);
  }
  return String(req.ip || req.socket?.remoteAddress || '127.0.0.1')
    .replace(/^::ffff:/, '')
    .slice(0, 64);
}

export function parseDeviceLabel(userAgentRaw?: string): { deviceLabel: string; browser: string; os: string } {
  const ua = String(userAgentRaw || '');
  let browser = 'Web Browser';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';
  else if (/supertest|node/i.test(ua)) browser = 'API Client';

  let os = 'Desktop';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Macintosh|Mac OS/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return { deviceLabel: `${browser} on ${os}`, browser, os };
}

export async function getTrustedShopIps(): Promise<string[]> {
  try {
    const prisma = getPrisma();
    const row = await prisma.siteContent.findUnique({ where: { key: TRUSTED_IPS_SITE_KEY } });
    const list = (row?.dataJson as any)?.ips;
    if (Array.isArray(list)) {
      return list.map((v) => String(v || '').trim()).filter(Boolean);
    }
  } catch {}
  const envList = String(process.env.TRUSTED_SHOP_IPS || '127.0.0.1,::1').split(',').map((s) => s.trim()).filter(Boolean);
  return envList;
}

export async function saveTrustedShopIps(ips: string[], actor = 'ADMIN'): Promise<string[]> {
  const cleaned = Array.from(new Set(ips.map((s) => String(s || '').trim()).filter(Boolean))).slice(0, 50);
  const prisma = getPrisma();
  await prisma.siteContent.upsert({
    where: { key: TRUSTED_IPS_SITE_KEY },
    update: { dataJson: { ips: cleaned, updatedAt: new Date().toISOString() } as any, updatedBy: actor.slice(0, 80) },
    create: {
      key: TRUSTED_IPS_SITE_KEY,
      section: 'SECURITY',
      title: 'Trusted Shop Counter IP Ranges',
      dataJson: { ips: cleaned, updatedAt: new Date().toISOString() } as any,
      updatedBy: actor.slice(0, 80),
      isPublished: false,
    },
  });
  return cleaned;
}

export function isIpMatchingList(ip: string, patterns: string[]): boolean {
  const norm = ip.replace(/^::ffff:/, '').trim();
  if (!norm) return false;
  return patterns.some((pat) => {
    const p = pat.trim();
    if (!p) return false;
    if (p === norm) return true;
    if (p.endsWith('.') || p.endsWith('*')) {
      const prefix = p.replace(/\*$/, '');
      return norm.startsWith(prefix);
    }
    return false;
  });
}

async function recordSecurityEvent(params: {
  actorId?: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityId: string;
  details: Record<string, any>;
}) {
  try {
    const prisma = getPrisma();
    let safeActorId: string | null = null;
    if (params.actorId) {
      const staff = await prisma.staffUser.findUnique({
        where: { userId: params.actorId },
        select: { userId: true },
      }).catch(() => null);
      safeActorId = staff?.userId || null;
    }
    await prisma.activityLog.create({
      data: {
        actorId: safeActorId,
        actorName: params.actorName.slice(0, 120),
        actorRole: params.actorRole.slice(0, 40),
        entityType: 'SECURITY',
        entityId: params.entityId.slice(0, 80),
        action: params.action.slice(0, 80),
        detailsJson: params.details as any,
      },
    });
  } catch {}
}

// Concurrent-refresh grace cache prevents dual parallel browser requests from triggering reuse revocation
const concurrentRefreshGrace = new Map<
  string,
  { newRawToken: string; accessToken: string; expiresAtMs: number; userPayload: any; maxAgeMs: number }
>();

function pruneGraceCache() {
  const now = Date.now();
  for (const [k, v] of concurrentRefreshGrace.entries()) {
    if (v.expiresAtMs <= now) concurrentRefreshGrace.delete(k);
  }
}

export function setAuthCookiesForDomain(
  res: Response,
  domain: AuthDomain,
  accessToken: string,
  refreshToken: string,
  refreshMaxAgeMs: number
) {
  const isProd = process.env.NODE_ENV === 'production';
  const policy = getSessionPolicyDurationsMs();
  const accessCookieName = domain === 'COMMERCE_ADMIN' ? COMMERCE_SESSION_COOKIE_NAME : SESSION_COOKIE_NAME;
  const refreshCookieName = REFRESH_COOKIE_NAMES[domain];

  res.cookie(accessCookieName, accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: policy.accessMs,
    path: '/',
  });
  res.cookie(refreshCookieName, refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: refreshMaxAgeMs,
    path: '/',
  });
}

export function clearAuthCookiesForDomain(res: Response, domain: AuthDomain) {
  const accessCookieName = domain === 'COMMERCE_ADMIN' ? COMMERCE_SESSION_COOKIE_NAME : SESSION_COOKIE_NAME;
  const refreshCookieName = REFRESH_COOKIE_NAMES[domain];
  res.clearCookie(accessCookieName, { path: '/' });
  res.clearCookie(refreshCookieName, { path: '/' });
}

export async function issuePersistentSession(params: {
  req: Request;
  res: Response;
  domain: AuthDomain;
  actorId: string;
  actorName: string;
  actorRole: string;
  accessToken: string;
  rememberMe?: boolean;
}) {
  await ensureAuthSessionsTable();
  const prisma = getPrisma();
  const policy = getSessionPolicyDurationsMs();
  const ip = extractClientIp(params.req);
  const ua = String(params.req.headers['user-agent'] || '').slice(0, 255);
  const { deviceLabel } = parseDeviceLabel(ua);
  const trustedIps = await getTrustedShopIps();
  const isTrustedCounter = params.domain === 'ERP_STAFF' && isIpMatchingList(ip, trustedIps);

  let maxAgeMs = policy.customerMs;
  if (params.domain === 'CUSTOMER') {
    maxAgeMs = params.rememberMe === false ? Math.min(policy.customerMs, 30 * 24 * 60 * 60 * 1000) : policy.customerMs;
  } else if (params.domain === 'ERP_STAFF') {
    maxAgeMs = isTrustedCounter ? policy.trustedCounterMs : policy.remoteStaffMs;
  } else {
    maxAgeMs = policy.commerceAdminMs;
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + maxAgeMs);
  const sessionId = `SES-${crypto.randomBytes(12).toString('hex')}`;
  const tokenFamilyId = `FAM-${crypto.randomBytes(10).toString('hex')}`;
  const rawSecret = crypto.randomBytes(32).toString('hex');
  const rawRefreshToken = `${sessionId}.${rawSecret}`;
  const refreshTokenHash = hashRefreshToken(rawRefreshToken);

  await prisma.authSession.create({
    data: {
      sessionId,
      actorType: params.domain,
      actorId: params.actorId,
      refreshTokenHash,
      tokenFamilyId,
      deviceLabel,
      userAgent: ua,
      firstIp: ip,
      lastIp: ip,
      isTrustedDevice: isTrustedCounter || params.rememberMe === true,
      isTrustedCounter,
      lastActiveAt: now,
      expiresAt,
      absoluteExpiresAt: expiresAt,
    },
  });

  if (params.domain === 'ERP_STAFF' && !isTrustedCounter) {
    await recordSecurityEvent({
      actorId: params.actorId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: 'SECURITY_EXTERNAL_LOGIN',
      entityId: sessionId,
      details: { ip, deviceLabel, domain: params.domain, trustedCounter: false },
    });
  } else {
    await recordSecurityEvent({
      actorId: params.domain === 'ERP_STAFF' ? params.actorId : null,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: 'SECURITY_LOGIN_SUCCESS',
      entityId: sessionId,
      details: { ip, deviceLabel, domain: params.domain, isTrustedCounter },
    });
  }

  setAuthCookiesForDomain(params.res, params.domain, params.accessToken, rawRefreshToken, maxAgeMs);
  return { sessionId, expiresAt, isTrustedCounter, deviceLabel, ip };
}

async function resolveActorForDomain(
  domain: AuthDomain,
  actorId: string
): Promise<{ valid: boolean; accessToken?: string; authUser?: AuthPayload; commerceUser?: CommerceAuthPayload; roleName?: string }> {
  const prisma = getPrisma();
  if (domain === 'CUSTOMER') {
    const c = await prisma.commerceCustomer.findUnique({ where: { customerId: actorId } });
    if (!c || !c.isActive) return { valid: false };
    const authUser: AuthPayload = {
      userId: c.customerId,
      username: c.email || c.primaryPhone,
      fullName: c.customerName,
      role: 'CUSTOMER',
      branchIds: [],
      customerId: c.customerId,
      tokenVersion: c.tokenVersion || 1,
    };
    return { valid: true, accessToken: signAuthToken(authUser), authUser, roleName: 'CUSTOMER' };
  }
  if (domain === 'ERP_STAFF') {
    const u = await prisma.staffUser.findUnique({
      where: { userId: actorId },
      include: { branchAccess: true },
    });
    if (!u || !u.isActive) return { valid: false };
    const { getWorkerEffectivePermissions } = await import('./workerAuthService');
    const eff = await getWorkerEffectivePermissions(u.userId, u.roleCode);
    if (eff.accountStatus !== 'ACTIVE' || !eff.emailVerified) {
      return { valid: false };
    }
    const authUser: AuthPayload = {
      userId: u.userId,
      username: u.username,
      email: u.email,
      fullName: u.fullName,
      role: u.roleCode as UserRole,
      branchIds: u.branchAccess.map((b) => b.branchId),
      customerId: u.customerId || undefined,
      tokenVersion: u.tokenVersion,
      allowedModules: eff.allowedModules,
      tabPermissions: eff.tabPermissions,
    };
    return { valid: true, accessToken: signAuthToken(authUser), authUser, roleName: u.roleCode };
  }
  const adm = await prisma.commerceAdminUser.findUnique({ where: { adminId: actorId } });
  if (!adm || !adm.isActive) return { valid: false };
  const commercePayload = {
    adminId: adm.adminId,
    username: adm.username,
    email: adm.email,
    fullName: adm.fullName,
    role: adm.roleCode as CommerceAdminRole,
    tokenVersion: adm.tokenVersion,
  };
  return {
    valid: true,
    accessToken: signCommerceAuthToken(commercePayload),
    commerceUser: { ...commercePayload, scope: 'COMMERCE_ADMIN' },
    roleName: adm.roleCode,
  };
}

export async function rotateRefreshSession(params: {
  req: Request;
  res: Response;
  domain: AuthDomain;
}): Promise<{ ok: boolean; reason?: string; authUser?: AuthPayload; commerceUser?: CommerceAuthPayload; accessToken?: string }> {
  const cookieName = REFRESH_COOKIE_NAMES[params.domain];
  const rawToken = String(params.req.cookies?.[cookieName] || '').trim();
  if (!rawToken || !rawToken.includes('.')) {
    return { ok: false, reason: 'NO_REFRESH_TOKEN' };
  }

  pruneGraceCache();
  const incomingHash = hashRefreshToken(rawToken);
  const graceHit = concurrentRefreshGrace.get(incomingHash);
  if (graceHit && graceHit.expiresAtMs > Date.now()) {
    setAuthCookiesForDomain(params.res, params.domain, graceHit.accessToken, graceHit.newRawToken, graceHit.maxAgeMs);
    return {
      ok: true,
      accessToken: graceHit.accessToken,
      ...(params.domain === 'COMMERCE_ADMIN' ? { commerceUser: graceHit.userPayload } : { authUser: graceHit.userPayload }),
    };
  }

  await ensureAuthSessionsTable();
  const prisma = getPrisma();
  const sessionId = rawToken.split('.')[0];
  const session = await prisma.authSession.findUnique({ where: { sessionId } }).catch(() => null);
  if (!session || session.actorType !== params.domain) {
    clearAuthCookiesForDomain(params.res, params.domain);
    return { ok: false, reason: 'SESSION_NOT_FOUND' };
  }
  if (session.revokedAt) {
    clearAuthCookiesForDomain(params.res, params.domain);
    return { ok: false, reason: 'SESSION_REVOKED' };
  }

  const now = new Date();
  const policy = getSessionPolicyDurationsMs();
  if (session.expiresAt <= now || session.absoluteExpiresAt <= now) {
    await prisma.authSession.update({
      where: { sessionId },
      data: { revokedAt: now, revokeReason: 'EXPIRED' },
    }).catch(() => {});
    clearAuthCookiesForDomain(params.res, params.domain);
    return { ok: false, reason: 'SESSION_EXPIRED' };
  }

  if (now.getTime() - new Date(session.lastActiveAt).getTime() > policy.inactivityMs) {
    await prisma.authSession.update({
      where: { sessionId },
      data: { revokedAt: now, revokeReason: 'INACTIVITY_TIMEOUT' },
    }).catch(() => {});
    clearAuthCookiesForDomain(params.res, params.domain);
    return { ok: false, reason: 'INACTIVITY_TIMEOUT' };
  }

  // Refresh token reuse detection -> revoke entire family
  if (session.refreshTokenHash !== incomingHash) {
    await prisma.authSession.updateMany({
      where: { tokenFamilyId: session.tokenFamilyId, revokedAt: null },
      data: { revokedAt: now, revokeReason: 'REFRESH_TOKEN_REUSE_DETECTED' },
    }).catch(() => {});
    await recordSecurityEvent({
      actorId: params.domain === 'ERP_STAFF' ? session.actorId : null,
      actorName: session.actorId,
      actorRole: params.domain,
      action: 'SECURITY_TOKEN_REUSE_REVOKED',
      entityId: session.tokenFamilyId,
      details: { sessionId, ip: extractClientIp(params.req), domain: params.domain },
    });
    clearAuthCookiesForDomain(params.res, params.domain);
    return { ok: false, reason: 'TOKEN_REUSE_DETECTED' };
  }

  const resolved = await resolveActorForDomain(params.domain, session.actorId);
  if (!resolved.valid || !resolved.accessToken) {
    await prisma.authSession.update({
      where: { sessionId },
      data: { revokedAt: now, revokeReason: 'ACCOUNT_DISABLED' },
    }).catch(() => {});
    clearAuthCookiesForDomain(params.res, params.domain);
    return { ok: false, reason: 'ACCOUNT_INACTIVE' };
  }

  const ip = extractClientIp(params.req);
  const ua = String(params.req.headers['user-agent'] || '').slice(0, 255);
  const { deviceLabel } = parseDeviceLabel(ua);
  const trustedIps = await getTrustedShopIps();
  const isTrustedCounter = params.domain === 'ERP_STAFF' && isIpMatchingList(ip, trustedIps);

  // Detect unexpected user-agent shift
  if (session.userAgent && ua && session.userAgent.slice(0, 40) !== ua.slice(0, 40)) {
    await recordSecurityEvent({
      actorId: params.domain === 'ERP_STAFF' ? session.actorId : null,
      actorName: session.actorId,
      actorRole: resolved.roleName || params.domain,
      action: 'SECURITY_DEVICE_CHANGED',
      entityId: sessionId,
      details: { previousUa: session.userAgent.slice(0, 80), newUa: ua.slice(0, 80), ip },
    });
  }

  // Sliding expiration capped cleanly at absoluteExpiresAt
  const slidingMs =
    params.domain === 'CUSTOMER'
      ? policy.customerMs
      : isTrustedCounter
        ? policy.trustedCounterMs
        : params.domain === 'ERP_STAFF'
          ? policy.remoteStaffMs
          : policy.commerceAdminMs;
  const candidateExp = new Date(now.getTime() + slidingMs);
  const nextExpiresAt = candidateExp > session.absoluteExpiresAt ? session.absoluteExpiresAt : candidateExp;
  const remainingMaxAgeMs = Math.max(60 * 1000, nextExpiresAt.getTime() - now.getTime());

  const nextRawRefresh = `${sessionId}.${crypto.randomBytes(32).toString('hex')}`;
  const nextHash = hashRefreshToken(nextRawRefresh);

  await prisma.authSession.update({
    where: { sessionId },
    data: {
      refreshTokenHash: nextHash,
      lastIp: ip,
      userAgent: ua || session.userAgent,
      deviceLabel: ua ? deviceLabel : session.deviceLabel,
      isTrustedCounter: isTrustedCounter || session.isTrustedCounter,
      lastActiveAt: now,
      expiresAt: nextExpiresAt,
    },
  });

  concurrentRefreshGrace.set(incomingHash, {
    newRawToken: nextRawRefresh,
    accessToken: resolved.accessToken,
    userPayload: resolved.commerceUser || resolved.authUser,
    maxAgeMs: remainingMaxAgeMs,
    expiresAtMs: Date.now() + SESSION_GRACE_MS,
  });

  setAuthCookiesForDomain(params.res, params.domain, resolved.accessToken, nextRawRefresh, remainingMaxAgeMs);
  return {
    ok: true,
    accessToken: resolved.accessToken,
    authUser: resolved.authUser,
    commerceUser: resolved.commerceUser,
  };
}

export async function revokeCurrentCookieSession(req: Request, res: Response, domain: AuthDomain, reason = 'LOGOUT') {
  const cookieName = REFRESH_COOKIE_NAMES[domain];
  const rawToken = String(req.cookies?.[cookieName] || '').trim();
  if (rawToken && rawToken.includes('.')) {
    const sessionId = rawToken.split('.')[0];
    try {
      const prisma = getPrisma();
      await prisma.authSession.updateMany({
        where: { sessionId, revokedAt: null },
        data: { revokedAt: new Date(), revokeReason: reason.slice(0, 80) },
      });
    } catch {}
  }
  clearAuthCookiesForDomain(res, domain);
}

export async function revokeAllActorSessions(domain: AuthDomain, actorId: string, reason = 'REVOKE_ALL') {
  try {
    await ensureAuthSessionsTable();
    const prisma = getPrisma();
    const result = await prisma.authSession.updateMany({
      where: { actorType: domain, actorId, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: reason.slice(0, 80) },
    });
    return result.count;
  } catch {
    return 0;
  }
}

export async function revokeSessionById(sessionId: string, reason = 'ADMIN_REVOKED') {
  const prisma = getPrisma();
  return prisma.authSession.updateMany({
    where: { sessionId, revokedAt: null },
    data: { revokedAt: new Date(), revokeReason: reason.slice(0, 80) },
  });
}

export async function cleanupExpiredAuthSessions(): Promise<number> {
  try {
    await ensureAuthSessionsTable();
    const prisma = getPrisma();
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const res = await prisma.authSession.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: cutoff } },
          { revokedAt: { lt: cutoff } },
        ],
      },
    });
    return res.count;
  } catch {
    return 0;
  }
}
