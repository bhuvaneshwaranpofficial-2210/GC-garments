import { getPrisma } from '../../prisma';

export const CONSENT_POLICY_VERSION = 'v1.0';

const OPT_OUT_KEYWORDS = new Set([
  'STOP',
  'STOP ALL',
  'UNSUBSCRIBE',
  'OPT OUT',
  'OPTOUT',
  'CANCEL',
  'QUIT',
  'END',
]);

export function normalizeWhatsAppPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.startsWith('0') && digits.length === 11) return `91${digits.slice(1)}`;
  return digits;
}

export function isValidWhatsAppPhone(normalizedPhone: string): boolean {
  return /^\d{10,15}$/.test(normalizedPhone);
}

export function isOptOutKeyword(text: string): boolean {
  const cleaned = String(text || '').trim().toUpperCase().replace(/[.!?,]/g, '');
  if (!cleaned) return false;
  if (OPT_OUT_KEYWORDS.has(cleaned)) return true;
  return /\b(STOP|UNSUBSCRIBE|OPT\s*OUT)\b/.test(cleaned) && cleaned.length <= 32;
}

export interface UpsertConsentInput {
  phone: string;
  customerId?: string | null;
  commerceCustomerId?: string | null;
  transactionalOptIn?: boolean;
  marketingOptIn?: boolean;
  source: string;
  policyVersion?: string;
}

function appendAudit(existingJson: unknown, entry: Record<string, unknown>) {
  const list = Array.isArray(existingJson) ? existingJson.slice(-49) : [];
  return [...list, entry];
}

export async function getConsentByPhone(rawPhone: string) {
  const normalizedPhone = normalizeWhatsAppPhone(rawPhone);
  if (!normalizedPhone) return null;
  const prisma = getPrisma();
  return prisma.whatsappConsent.findUnique({ where: { normalizedPhone } });
}

export async function recordConsentUpdate(input: UpsertConsentInput) {
  const normalizedPhone = normalizeWhatsAppPhone(input.phone);
  if (!isValidWhatsAppPhone(normalizedPhone)) {
    throw new Error('Valid 10-15 digit phone number is required for WhatsApp consent.');
  }
  const prisma = getPrisma();
  const existing = await prisma.whatsappConsent.findUnique({ where: { normalizedPhone } });
  const now = new Date();
  const policyVersion = input.policyVersion || CONSENT_POLICY_VERSION;

  const nextTransactional =
    typeof input.transactionalOptIn === 'boolean'
      ? input.transactionalOptIn
      : existing?.transactionalOptIn ?? false;
  const nextMarketing =
    typeof input.marketingOptIn === 'boolean'
      ? input.marketingOptIn
      : existing?.marketingOptIn ?? false;

  const grantedAny = nextTransactional || nextMarketing;
  const optedOutAll = !nextTransactional && !nextMarketing;

  const auditEntry = {
    action: grantedAny ? 'CONSENT_UPDATED' : 'OPT_OUT_ALL',
    transactionalOptIn: nextTransactional,
    marketingOptIn: nextMarketing,
    source: input.source,
    policyVersion,
    at: now.toISOString(),
  };

  return prisma.whatsappConsent.upsert({
    where: { normalizedPhone },
    update: {
      whatsappNumber: input.phone.trim() || normalizedPhone,
      customerId: input.customerId ?? existing?.customerId ?? null,
      commerceCustomerId: input.commerceCustomerId ?? existing?.commerceCustomerId ?? null,
      transactionalOptIn: nextTransactional,
      marketingOptIn: nextMarketing,
      consentTimestamp: grantedAny ? now : existing?.consentTimestamp ?? null,
      consentSource: grantedAny ? input.source : existing?.consentSource ?? '',
      consentPolicyVersion: policyVersion,
      optOutTimestamp: optedOutAll ? now : grantedAny ? null : existing?.optOutTimestamp ?? null,
      optOutSource: optedOutAll ? input.source : grantedAny ? '' : existing?.optOutSource ?? '',
      lastConsentUpdate: now,
      auditHistoryJson: appendAudit(existing?.auditHistoryJson, auditEntry) as any,
    },
    create: {
      normalizedPhone,
      whatsappNumber: input.phone.trim() || normalizedPhone,
      customerId: input.customerId ?? null,
      commerceCustomerId: input.commerceCustomerId ?? null,
      transactionalOptIn: nextTransactional,
      marketingOptIn: nextMarketing,
      consentTimestamp: grantedAny ? now : null,
      consentSource: grantedAny ? input.source : '',
      consentPolicyVersion: policyVersion,
      optOutTimestamp: optedOutAll ? now : null,
      optOutSource: optedOutAll ? input.source : '',
      lastConsentUpdate: now,
      auditHistoryJson: [auditEntry] as any,
    },
  });
}

export async function recordOptOut(rawPhone: string, source: string, messageText = 'STOP') {
  const normalizedPhone = normalizeWhatsAppPhone(rawPhone);
  if (!normalizedPhone) return null;
  const prisma = getPrisma();
  const existing = await prisma.whatsappConsent.findUnique({ where: { normalizedPhone } });
  const now = new Date();
  const auditEntry = {
    action: 'KEYWORD_OPT_OUT',
    source,
    keywordText: String(messageText).slice(0, 64),
    at: now.toISOString(),
  };

  return prisma.whatsappConsent.upsert({
    where: { normalizedPhone },
    update: {
      transactionalOptIn: false,
      marketingOptIn: false,
      optOutTimestamp: now,
      optOutSource: source,
      lastConsentUpdate: now,
      auditHistoryJson: appendAudit(existing?.auditHistoryJson, auditEntry) as any,
    },
    create: {
      normalizedPhone,
      whatsappNumber: normalizedPhone,
      transactionalOptIn: false,
      marketingOptIn: false,
      optOutTimestamp: now,
      optOutSource: source,
      lastConsentUpdate: now,
      auditHistoryJson: [auditEntry] as any,
    },
  });
}

export async function canSendWhatsApp(
  rawPhone: string,
  purpose: 'TRANSACTIONAL' | 'MARKETING' = 'TRANSACTIONAL',
): Promise<{
  allowed: boolean;
  normalizedPhone: string;
  reason: string;
}> {
  const normalizedPhone = normalizeWhatsAppPhone(rawPhone);
  if (!isValidWhatsAppPhone(normalizedPhone)) {
    return { allowed: false, normalizedPhone, reason: 'INVALID_OR_MISSING_PHONE' };
  }
  const consent = await getConsentByPhone(normalizedPhone);
  // Strict rule: existing customers without recorded consent must NOT automatically receive messages.
  if (!consent) {
    return { allowed: false, normalizedPhone, reason: 'NO_CONSENT_RECORDED' };
  }
  if (purpose === 'MARKETING') {
    if (!consent.marketingOptIn) {
      return {
        allowed: false,
        normalizedPhone,
        reason: consent.optOutTimestamp ? 'CUSTOMER_OPTED_OUT' : 'MARKETING_CONSENT_FALSE',
      };
    }
    return { allowed: true, normalizedPhone, reason: 'OK' };
  }
  if (!consent.transactionalOptIn) {
    return {
      allowed: false,
      normalizedPhone,
      reason: consent.optOutTimestamp ? 'CUSTOMER_OPTED_OUT' : 'TRANSACTIONAL_CONSENT_FALSE',
    };
  }
  return { allowed: true, normalizedPhone, reason: 'OK' };
}
