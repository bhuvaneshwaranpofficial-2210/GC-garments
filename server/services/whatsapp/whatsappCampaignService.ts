import crypto from 'crypto';
import { getPrisma } from '../../prisma';
import type { AuthPayload } from '../../middleware/auth';
import { Msg91WhatsAppProvider } from './msg91Provider';
import { getActiveWhatsAppProvider } from './whatsappOutboxService';
import { isValidWhatsAppPhone, normalizeWhatsAppPhone } from './whatsappConsentService';
import { ensureDefaultMetaRateCard, ensureDefaultMsg91RateCard } from './whatsappCostService';

const msg91Provider = new Msg91WhatsAppProvider();

let tablesEnsuredForUrl: string | null = null;

export async function ensureWhatsAppCampaignTables(): Promise<void> {
  const currentUrl = process.env.DATABASE_URL || '';
  if (tablesEnsuredForUrl === currentUrl) return;
  const prisma = getPrisma();

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`whatsapp_templates\` (
      \`template_id\` VARCHAR(64) NOT NULL,
      \`provider\` VARCHAR(24) NOT NULL DEFAULT 'MSG91',
      \`external_template_id\` VARCHAR(128) NOT NULL DEFAULT '',
      \`template_name\` VARCHAR(120) NOT NULL,
      \`language\` VARCHAR(24) NOT NULL DEFAULT 'en',
      \`category\` VARCHAR(24) NOT NULL DEFAULT 'UTILITY',
      \`approval_status\` VARCHAR(24) NOT NULL DEFAULT 'PENDING',
      \`header_type\` VARCHAR(24) NOT NULL DEFAULT 'NONE',
      \`body_text\` TEXT NOT NULL,
      \`variables_json\` JSON NULL,
      \`rejection_reason\` TEXT NOT NULL,
      \`last_synced_at\` DATETIME(3) NULL,
      \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`template_id\`),
      UNIQUE INDEX \`whatsapp_templates_provider_template_name_language_key\`(\`provider\`, \`template_name\`, \`language\`),
      INDEX \`whatsapp_templates_provider_category_approval_status_idx\`(\`provider\`, \`category\`, \`approval_status\`)
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`whatsapp_campaigns\` (
      \`campaign_id\` VARCHAR(64) NOT NULL,
      \`name\` VARCHAR(180) NOT NULL,
      \`description\` TEXT NOT NULL,
      \`purpose\` VARCHAR(48) NOT NULL DEFAULT 'STORE_ANNOUNCEMENT',
      \`provider\` VARCHAR(24) NOT NULL DEFAULT 'MSG91',
      \`category\` VARCHAR(24) NOT NULL DEFAULT 'UTILITY',
      \`language\` VARCHAR(24) NOT NULL DEFAULT 'en',
      \`template_id\` VARCHAR(64) NOT NULL,
      \`template_name\` VARCHAR(120) NOT NULL,
      \`header_media_url\` VARCHAR(500) NOT NULL DEFAULT '',
      \`status\` VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
      \`scheduled_at\` DATETIME(3) NULL,
      \`started_at\` DATETIME(3) NULL,
      \`completed_at\` DATETIME(3) NULL,
      \`total_matched\` INT NOT NULL DEFAULT 0,
      \`valid_mobile_count\` INT NOT NULL DEFAULT 0,
      \`consent_missing_count\` INT NOT NULL DEFAULT 0,
      \`opted_out_count\` INT NOT NULL DEFAULT 0,
      \`duplicate_count\` INT NOT NULL DEFAULT 0,
      \`total_recipients\` INT NOT NULL DEFAULT 0,
      \`sent_count\` INT NOT NULL DEFAULT 0,
      \`delivered_count\` INT NOT NULL DEFAULT 0,
      \`read_count\` INT NOT NULL DEFAULT 0,
      \`failed_count\` INT NOT NULL DEFAULT 0,
      \`cancelled_count\` INT NOT NULL DEFAULT 0,
      \`estimated_msg_cost_inr\` DECIMAL(12, 4) NOT NULL DEFAULT 0,
      \`estimated_platform_fee_inr\` DECIMAL(12, 2) NOT NULL DEFAULT 0,
      \`estimated_gst_inr\` DECIMAL(12, 4) NOT NULL DEFAULT 0,
      \`estimated_total_inr\` DECIMAL(12, 4) NOT NULL DEFAULT 0,
      \`actual_cost_inr\` DECIMAL(12, 4) NOT NULL DEFAULT 0,
      \`idempotency_key\` VARCHAR(120) NOT NULL,
      \`filter_snapshot_json\` JSON NULL,
      \`template_vars_json\` JSON NULL,
      \`provider_batch_ids_json\` JSON NULL,
      \`created_by\` VARCHAR(120) NOT NULL DEFAULT '',
      \`approved_by\` VARCHAR(120) NOT NULL DEFAULT '',
      \`approved_at\` DATETIME(3) NULL,
      \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`campaign_id\`),
      UNIQUE INDEX \`whatsapp_campaigns_idempotency_key_key\`(\`idempotency_key\`),
      INDEX \`whatsapp_campaigns_status_created_at_idx\`(\`status\`, \`created_at\`),
      INDEX \`whatsapp_campaigns_provider_status_idx\`(\`provider\`, \`status\`)
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`whatsapp_campaign_recipients\` (
      \`recipient_id\` VARCHAR(64) NOT NULL,
      \`campaign_id\` VARCHAR(64) NOT NULL,
      \`customer_id\` VARCHAR(48) NOT NULL DEFAULT '',
      \`customer_name\` VARCHAR(180) NOT NULL DEFAULT '',
      \`normalized_phone\` VARCHAR(24) NOT NULL,
      \`variables_json\` JSON NULL,
      \`rendered_message\` TEXT NOT NULL,
      \`status\` VARCHAR(24) NOT NULL DEFAULT 'QUEUED',
      \`exclusion_reason\` VARCHAR(160) NOT NULL DEFAULT '',
      \`provider_batch_id\` VARCHAR(128) NOT NULL DEFAULT '',
      \`provider_message_id\` VARCHAR(128) NOT NULL DEFAULT '',
      \`idempotency_key\` VARCHAR(140) NOT NULL,
      \`attempts\` INT NOT NULL DEFAULT 0,
      \`sent_at\` DATETIME(3) NULL,
      \`delivered_at\` DATETIME(3) NULL,
      \`read_at\` DATETIME(3) NULL,
      \`failed_at\` DATETIME(3) NULL,
      \`failure_reason\` TEXT NOT NULL,
      \`cost_inr\` DECIMAL(10, 4) NOT NULL DEFAULT 0,
      \`provider_response_json\` JSON NULL,
      \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`recipient_id\`),
      UNIQUE INDEX \`whatsapp_campaign_recipients_idempotency_key_key\`(\`idempotency_key\`),
      UNIQUE INDEX \`whatsapp_campaign_recipients_campaign_id_normalized_phone_key\`(\`campaign_id\`, \`normalized_phone\`),
      INDEX \`whatsapp_campaign_recipients_campaign_id_status_idx\`(\`campaign_id\`, \`status\`),
      INDEX \`whatsapp_campaign_recipients_provider_message_id_idx\`(\`provider_message_id\`),
      INDEX \`whatsapp_campaign_recipients_normalized_phone_idx\`(\`normalized_phone\`),
      CONSTRAINT \`whatsapp_campaign_recipients_campaign_id_fkey\` FOREIGN KEY (\`campaign_id\`) REFERENCES \`whatsapp_campaigns\`(\`campaign_id\`) ON DELETE CASCADE ON UPDATE CASCADE
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`whatsapp_message_events\` (
      \`event_id\` VARCHAR(64) NOT NULL,
      \`provider\` VARCHAR(24) NOT NULL DEFAULT 'MSG91',
      \`webhook_event_id\` VARCHAR(128) NOT NULL,
      \`provider_message_id\` VARCHAR(128) NOT NULL DEFAULT '',
      \`provider_batch_id\` VARCHAR(128) NOT NULL DEFAULT '',
      \`campaign_id\` VARCHAR(64) NOT NULL DEFAULT '',
      \`recipient_id\` VARCHAR(64) NOT NULL DEFAULT '',
      \`event_type\` VARCHAR(48) NOT NULL,
      \`status\` VARCHAR(24) NOT NULL DEFAULT '',
      \`payload_json\` JSON NULL,
      \`received_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`event_id\`),
      UNIQUE INDEX \`whatsapp_message_events_webhook_event_id_key\`(\`webhook_event_id\`),
      INDEX \`whatsapp_message_events_provider_message_id_idx\`(\`provider_message_id\`),
      INDEX \`whatsapp_message_events_campaign_id_status_idx\`(\`campaign_id\`, \`status\`)
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

  tablesEnsuredForUrl = currentUrl;
}

export class CampaignServiceError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const PROMOTIONAL_PATTERNS = [
  /\bdiscount\b/i,
  /\boffer(s)?\b/i,
  /\bsale\b/i,
  /\bflat\s+\d+%/i,
  /\bfestive\b/i,
  /\bnew\s+collection\b/i,
  /\bshop\s+now\b/i,
  /\bvisit\s+our\s+new\b/i,
  /\bpromo(tion|tional)?\b/i,
  /\bcoupon\b/i,
  /\bbuy\s+one\b/i,
];

const MARKETING_ONLY_PURPOSES = new Set(['NEW_COLLECTION', 'FESTIVAL_GREETING', 'PROMOTIONAL_OFFER']);

export function validateTemplateClassification(input: {
  selectedCategory: 'UTILITY' | 'MARKETING' | 'AUTHENTICATION';
  templateCategory: string;
  approvalStatus: string;
  bodyText: string;
  purpose?: string;
}): { valid: boolean; warnings: string[]; blockingError?: string } {
  const warnings: string[] = [];
  if (input.approvalStatus !== 'APPROVED') {
    return {
      valid: false,
      warnings,
      blockingError: `Template is ${input.approvalStatus}. Only Meta-approved templates can be sent.`,
    };
  }

  const tplCat = String(input.templateCategory || 'UTILITY').toUpperCase();
  if (tplCat !== input.selectedCategory) {
    return {
      valid: false,
      warnings,
      blockingError: `Category mismatch: template is Meta-approved as ${tplCat}, cannot be sent as ${input.selectedCategory}.`,
    };
  }

  const matchedPromo = PROMOTIONAL_PATTERNS.filter((rx) => rx.test(input.bodyText)).map((rx) => rx.source);
  if (input.selectedCategory === 'UTILITY') {
    if (input.purpose && MARKETING_ONLY_PURPOSES.has(input.purpose)) {
      return {
        valid: false,
        warnings,
        blockingError: `Purpose "${input.purpose}" is promotional and cannot be classified as UTILITY. Please choose an approved MARKETING template.`,
      };
    }
    if (matchedPromo.length > 0) {
      return {
        valid: false,
        warnings,
        blockingError:
          'Promotional wording detected inside a UTILITY template/campaign. Meta policy prohibits sending promotional announcements as Utility. Please use an approved MARKETING template.',
      };
    }
    if (input.purpose === 'STORE_ANNOUNCEMENT' || input.purpose === 'LOCATION_UPDATE') {
      warnings.push(
        'Note: General store announcements or location promotions may be reclassified by Meta as Marketing unless strictly service-necessary for existing active orders.'
      );
    }
  }

  return { valid: true, warnings };
}

export interface CustomerSelectionCriteria {
  mode?: 'ALL_ELIGIBLE' | 'MANUAL' | 'FILTERED';
  category: 'UTILITY' | 'MARKETING' | 'AUTHENTICATION';
  q?: string;
  registeredFrom?: string;
  registeredTo?: string;
  hasPreviousPurchase?: boolean;
  lastOrderFrom?: string;
  lastOrderTo?: string;
  customerType?: string;
  garmentCategory?: string;
  branchId?: string;
  includeCustomerIds?: string[];
  excludeCustomerIds?: string[];
  extraCsvRows?: Array<{
    customerId?: string;
    customerName?: string;
    mobileNumber: string;
    variables?: Record<string, string>;
  }>;
  limit?: number;
}

export interface EligibleRecipientRow {
  customerId: string;
  customerName: string;
  normalizedPhone: string;
  variables: Record<string, string>;
  consentSource: string;
}

export interface ExcludedRecipientRow {
  customerId: string;
  customerName: string;
  rawPhone: string;
  reason:
    | 'INVALID_MOBILE'
    | 'MARKETING_CONSENT_MISSING'
    | 'TRANSACTIONAL_CONSENT_MISSING'
    | 'OPTED_OUT'
    | 'DUPLICATE_NUMBER'
    | 'EXCLUDED_BY_STAFF';
}

export async function selectEligibleCustomers(criteria: CustomerSelectionCriteria) {
  const prisma = getPrisma();
  const mode = criteria.mode || 'FILTERED';
  const excludeSet = new Set((criteria.excludeCustomerIds || []).map((s) => String(s).trim()).filter(Boolean));
  const includeSet = new Set((criteria.includeCustomerIds || []).map((s) => String(s).trim()).filter(Boolean));

  const where: any = { isArchived: false };
  if (mode === 'MANUAL' && includeSet.size > 0) {
    where.customerId = { in: Array.from(includeSet) };
  }
  if (criteria.registeredFrom || criteria.registeredTo) {
    where.createdAt = {};
    if (criteria.registeredFrom) where.createdAt.gte = new Date(criteria.registeredFrom);
    if (criteria.registeredTo) where.createdAt.lte = new Date(`${criteria.registeredTo}T23:59:59.999Z`);
  }

  const customers = await prisma.customer.findMany({
    where,
    include: {
      orders: {
        select: {
          id: true,
          billNumber: true,
          orderDateStr: true,
          cuttingOrderType: true,
          branchId: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      },
    },
    orderBy: { createdAt: 'desc' },
    take: Math.min(5000, Math.max(100, Number(criteria.limit || 2000))),
  });

  // Post-filter by search query and order attributes in JS (avoids MariaDB collation mismatch on LIKE)
  const qLower = (criteria.q || '').trim().toLowerCase();
  const matchedCustomers = customers.filter((c) => {
    if (qLower) {
      const hay = `${c.customerId} ${c.customerName} ${c.primaryPhone}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    if (criteria.hasPreviousPurchase && (!c.orders || c.orders.length === 0)) return false;
    if (criteria.branchId && criteria.branchId !== 'ALL') {
      if (!c.orders.some((o) => o.branchId === criteria.branchId)) return false;
    }
    if (criteria.garmentCategory && criteria.garmentCategory !== 'ALL') {
      if (!c.orders.some((o) => o.cuttingOrderType === criteria.garmentCategory)) return false;
    }
    if (criteria.lastOrderFrom || criteria.lastOrderTo) {
      const latest = c.orders[0];
      if (!latest) return false;
      const dt = latest.orderDateStr || latest.createdAt.toISOString().slice(0, 10);
      if (criteria.lastOrderFrom && dt < criteria.lastOrderFrom) return false;
      if (criteria.lastOrderTo && dt > criteria.lastOrderTo) return false;
    }
    return true;
  });

  const candidatePhones = new Set<string>();
  for (const c of matchedCustomers) {
    const norm = normalizeWhatsAppPhone(c.primaryPhone);
    if (norm) candidatePhones.add(norm);
  }
  for (const row of criteria.extraCsvRows || []) {
    const norm = normalizeWhatsAppPhone(row.mobileNumber);
    if (norm) candidatePhones.add(norm);
  }

  const consents = candidatePhones.size
    ? await prisma.whatsappConsent.findMany({
        where: { normalizedPhone: { in: Array.from(candidatePhones) } },
      })
    : [];
  const consentByPhone = new Map(consents.map((c) => [c.normalizedPhone, c]));

  const seenPhones = new Set<string>();
  const eligibleRecipients: EligibleRecipientRow[] = [];
  const excludedRecipients: ExcludedRecipientRow[] = [];

  let validMobileCount = 0;
  let consentMissingCount = 0;
  let optedOutCount = 0;
  let duplicateCount = 0;

  const evaluateCandidate = (cand: {
    customerId: string;
    customerName: string;
    rawPhone: string;
    variables: Record<string, string>;
  }) => {
    if (cand.customerId && excludeSet.has(cand.customerId)) {
      excludedRecipients.push({
        customerId: cand.customerId,
        customerName: cand.customerName,
        rawPhone: cand.rawPhone,
        reason: 'EXCLUDED_BY_STAFF',
      });
      return;
    }

    const norm = normalizeWhatsAppPhone(cand.rawPhone);
    if (!isValidWhatsAppPhone(norm)) {
      excludedRecipients.push({
        customerId: cand.customerId,
        customerName: cand.customerName,
        rawPhone: cand.rawPhone,
        reason: 'INVALID_MOBILE',
      });
      return;
    }
    validMobileCount += 1;

    if (seenPhones.has(norm)) {
      duplicateCount += 1;
      excludedRecipients.push({
        customerId: cand.customerId,
        customerName: cand.customerName,
        rawPhone: norm,
        reason: 'DUPLICATE_NUMBER',
      });
      return;
    }
    seenPhones.add(norm);

    const consent = consentByPhone.get(norm);
    if (consent?.optOutTimestamp) {
      optedOutCount += 1;
      excludedRecipients.push({
        customerId: cand.customerId,
        customerName: cand.customerName,
        rawPhone: norm,
        reason: 'OPTED_OUT',
      });
      return;
    }

    if (criteria.category === 'MARKETING') {
      if (!consent?.marketingOptIn) {
        consentMissingCount += 1;
        excludedRecipients.push({
          customerId: cand.customerId,
          customerName: cand.customerName,
          rawPhone: norm,
          reason: 'MARKETING_CONSENT_MISSING',
        });
        return;
      }
    } else {
      if (!consent?.transactionalOptIn) {
        consentMissingCount += 1;
        excludedRecipients.push({
          customerId: cand.customerId,
          customerName: cand.customerName,
          rawPhone: norm,
          reason: 'TRANSACTIONAL_CONSENT_MISSING',
        });
        return;
      }
    }

    eligibleRecipients.push({
      customerId: cand.customerId,
      customerName: cand.customerName,
      normalizedPhone: norm,
      variables: cand.variables,
      consentSource: consent.consentSource || 'WHATSAPP_CONSENT',
    });
  };

  for (const c of matchedCustomers) {
    const latestOrder = c.orders[0];
    evaluateCandidate({
      customerId: c.customerId,
      customerName: c.customerName,
      rawPhone: c.primaryPhone,
      variables: {
        '1': c.customerName,
        customer_name: c.customerName,
        order_number: latestOrder?.billNumber || latestOrder?.id || '',
        order_date: latestOrder?.orderDateStr || '',
      },
    });
  }

  for (const row of criteria.extraCsvRows || []) {
    evaluateCandidate({
      customerId: String(row.customerId || '').trim(),
      customerName: String(row.customerName || 'Customer').trim(),
      rawPhone: row.mobileNumber,
      variables: {
        '1': String(row.customerName || 'Customer').trim(),
        customer_name: String(row.customerName || 'Customer').trim(),
        ...(row.variables || {}),
      },
    });
  }

  return {
    totalMatched: matchedCustomers.length + (criteria.extraCsvRows?.length || 0),
    validMobileCount,
    consentMissingCount,
    optedOutCount,
    duplicateCount,
    finalEligibleCount: eligibleRecipients.length,
    eligibleRecipients,
    excludedRecipients,
  };
}

export async function previewImportedContacts(csvText: string, category: 'UTILITY' | 'MARKETING' = 'UTILITY') {
  const prisma = getPrisma();
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return {
      totalRows: 0,
      validRows: 0,
      invalidNumbers: 0,
      duplicateNumbers: 0,
      missingNames: 0,
      consentedCount: 0,
      rows: [],
    };
  }

  const splitCsvLine = (line: string) => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const firstCols = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader =
    firstCols.some((c) => c.includes('mobile') || c.includes('phone') || c.includes('name') || c.includes('customer'));
  const headers = hasHeader ? firstCols : ['customer_id', 'customer_name', 'mobile_number'];
  const dataLines = hasHeader ? lines.slice(1) : lines;

  const parsed = dataLines.map((line, idx) => {
    const cols = splitCsvLine(line);
    const getCol = (names: string[], fallbackIdx: number) => {
      const foundIdx = headers.findIndex((h) => names.some((n) => h.includes(n)));
      return String(cols[foundIdx >= 0 ? foundIdx : fallbackIdx] || '').trim();
    };
    const customerId = getCol(['customer_id', 'customer id', 'id'], 0);
    const customerName = getCol(['customer_name', 'customer name', 'name'], 1);
    const mobileNumber = getCol(['mobile', 'phone', 'whatsapp'], 2);
    const vars: Record<string, string> = {};
    headers.forEach((h, i) => {
      if (!h.includes('id') && !h.includes('name') && !h.includes('mobile') && !h.includes('phone') && cols[i]) {
        vars[h] = cols[i];
      }
    });
    return { rowNumber: idx + 1, customerId, customerName, mobileNumber, variables: vars };
  });

  const phones = Array.from(
    new Set(parsed.map((p) => normalizeWhatsAppPhone(p.mobileNumber)).filter((p) => isValidWhatsAppPhone(p)))
  );

  const [existingCustomers, consents] = await Promise.all([
    phones.length
      ? prisma.customer.findMany({
          where: { primaryPhone: { in: phones.map((p) => p.slice(-10)) } },
          select: { customerId: true, customerName: true, primaryPhone: true },
        })
      : Promise.resolve([]),
    phones.length
      ? prisma.whatsappConsent.findMany({
          where: { normalizedPhone: { in: phones } },
        })
      : Promise.resolve([]),
  ]);

  const customerByLast10 = new Map(existingCustomers.map((c) => [c.primaryPhone.replace(/\D/g, '').slice(-10), c]));
  const consentByPhone = new Map(consents.map((c) => [c.normalizedPhone, c]));

  const seen = new Set<string>();
  let validRows = 0;
  let invalidNumbers = 0;
  let duplicateNumbers = 0;
  let missingNames = 0;
  let consentedCount = 0;

  const rows = parsed.map((p) => {
    const norm = normalizeWhatsAppPhone(p.mobileNumber);
    const isValidPhone = isValidWhatsAppPhone(norm);
    const isDuplicate = isValidPhone && seen.has(norm);
    if (isValidPhone) seen.add(norm);

    if (!isValidPhone) invalidNumbers += 1;
    else if (isDuplicate) duplicateNumbers += 1;
    else validRows += 1;

    if (!p.customerName) missingNames += 1;

    const matchedCustomer = isValidPhone ? customerByLast10.get(norm.slice(-10)) : undefined;
    const consent = isValidPhone ? consentByPhone.get(norm) : undefined;
    const hasConsent = Boolean(
      consent &&
        !consent.optOutTimestamp &&
        (category === 'MARKETING' ? consent.marketingOptIn : consent.transactionalOptIn)
    );
    if (isValidPhone && !isDuplicate && hasConsent) consentedCount += 1;

    return {
      ...p,
      normalizedPhone: norm,
      matchedCustomerId: matchedCustomer?.customerId || p.customerId || '',
      matchedCustomerName: matchedCustomer?.customerName || p.customerName || '',
      isValidPhone,
      isDuplicate,
      hasConsent,
      consentStatus: consent?.optOutTimestamp
        ? 'OPTED_OUT'
        : hasConsent
        ? 'CONSENTED'
        : 'CONSENT_MISSING',
    };
  });

  return {
    totalRows: rows.length,
    validRows,
    invalidNumbers,
    duplicateNumbers,
    missingNames,
    consentedCount,
    rows,
  };
}

export async function estimateCampaignCost(input: {
  provider: string;
  category: 'UTILITY' | 'MARKETING' | 'AUTHENTICATION';
  recipientCount: number;
}) {
  const prov = String(input.provider || 'MSG91').toUpperCase();
  const rateCard = prov === 'META' ? await ensureDefaultMetaRateCard() : await ensureDefaultMsg91RateCard();

  const unitRate =
    input.category === 'MARKETING'
      ? Number(rateCard.marketingRate)
      : input.category === 'AUTHENTICATION'
      ? Number(rateCard.authenticationRate)
      : Number(rateCard.utilityRate);
  const gstPercent = Number(rateCard.taxRatePercent);
  const platformFeeMonthlyInr = Number(rateCard.bspPlatformFeeMonthly);

  const calc = (count: number) => {
    const msgCost = Number((count * unitRate).toFixed(4));
    const gst = Number(((msgCost * gstPercent) / 100).toFixed(4));
    const total = Number((msgCost + gst).toFixed(4));
    return { count, msgCost, gst, total };
  };

  const main = calc(Math.max(0, Math.floor(input.recipientCount)));
  const tiers = [100, 300, 500, 1000].map((size) => ({ size, ...calc(size) }));

  return {
    label: 'ESTIMATED COST — NOT FINAL INVOICE',
    provider: prov,
    category: input.category,
    currency: rateCard.currency,
    unitRateInr: unitRate,
    platformFeeMonthlyInr,
    gstPercent,
    recipientCount: main.count,
    estimatedMsgCostInr: main.msgCost,
    estimatedGstInr: main.gst,
    estimatedTotalInr: main.total,
    tiers,
  };
}

export async function syncTemplatesFromProvider(providerName = 'MSG91', actorName = 'SYSTEM') {
  await ensureWhatsAppCampaignTables();
  const prisma = getPrisma();
  const prov = String(providerName || 'MSG91').toUpperCase();

  if (prov !== 'MSG91') {
    const existing = await prisma.whatsAppTemplate.findMany({ where: { provider: prov } });
    return { ok: true, syncedCount: existing.length, templates: existing, message: 'Loaded local templates.' };
  }

  const fetched = await msg91Provider.fetchTemplates();
  if (!fetched.ok) {
    throw new CampaignServiceError(502, 'MSG91_TEMPLATE_SYNC_FAILED', fetched.errorMessage || 'Failed to sync templates from MSG91.');
  }

  const now = new Date();
  for (const tpl of fetched.templates) {
    const templateId = `TPL-${prov}-${tpl.templateName}-${tpl.language}`.slice(0, 64);
    await prisma.whatsAppTemplate.upsert({
      where: {
        provider_templateName_language: {
          provider: prov,
          templateName: tpl.templateName,
          language: tpl.language,
        },
      },
      update: {
        externalTemplateId: tpl.externalTemplateId,
        category: tpl.category,
        approvalStatus: tpl.approvalStatus,
        headerType: tpl.headerType,
        bodyText: tpl.bodyText,
        variablesJson: tpl.variables as any,
        rejectionReason: tpl.rejectionReason,
        lastSyncedAt: now,
      },
      create: {
        templateId,
        provider: prov,
        externalTemplateId: tpl.externalTemplateId,
        templateName: tpl.templateName,
        language: tpl.language,
        category: tpl.category,
        approvalStatus: tpl.approvalStatus,
        headerType: tpl.headerType,
        bodyText: tpl.bodyText,
        variablesJson: tpl.variables as any,
        rejectionReason: tpl.rejectionReason,
        lastSyncedAt: now,
      },
    });
  }

  await prisma.activityLog.create({
    data: {
      actorName,
      actorRole: 'SUPER_ADMIN',
      entityType: 'WHATSAPP_TEMPLATE',
      entityId: prov,
      action: 'SYNC_TEMPLATES',
      detailsJson: { syncedCount: fetched.templates.length },
    },
  }).catch(() => {});

  const templates = await prisma.whatsAppTemplate.findMany({
    where: { provider: prov },
    orderBy: [{ approvalStatus: 'asc' }, { templateName: 'asc' }],
  });

  return { ok: true, syncedCount: fetched.templates.length, templates };
}

function renderTemplateText(bodyText: string, vars: Record<string, string>): string {
  let out = bodyText;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{{${k}}}`, v);
  }
  return out;
}

export async function createCampaign(input: {
  name: string;
  description?: string;
  purpose?: string;
  provider?: 'MSG91' | 'META' | 'WATI';
  category: 'UTILITY' | 'MARKETING' | 'AUTHENTICATION';
  language?: string;
  templateId: string;
  headerMediaUrl?: string;
  globalVariables?: Record<string, string>;
  scheduledAt?: string | null;
  selection: CustomerSelectionCriteria;
  actor: AuthPayload;
  largeCampaignThreshold?: number;
}) {
  await ensureWhatsAppCampaignTables();
  const prisma = getPrisma();

  const template = await prisma.whatsAppTemplate.findUnique({
    where: { templateId: input.templateId },
  });
  if (!template) {
    throw new CampaignServiceError(404, 'TEMPLATE_NOT_FOUND', 'Selected WhatsApp template was not found.');
  }

  const policyCheck = validateTemplateClassification({
    selectedCategory: input.category,
    templateCategory: template.category,
    approvalStatus: template.approvalStatus,
    bodyText: template.bodyText,
    purpose: input.purpose,
  });
  if (!policyCheck.valid) {
    throw new CampaignServiceError(400, 'TEMPLATE_POLICY_VIOLATION', policyCheck.blockingError || 'Template policy violation.');
  }

  const selectionSummary = await selectEligibleCustomers({
    ...input.selection,
    category: input.category,
  });

  if (selectionSummary.finalEligibleCount === 0) {
    throw new CampaignServiceError(400, 'NO_ELIGIBLE_RECIPIENTS', 'Zero eligible consented recipients matched this selection.');
  }

  const provider = String(input.provider || template.provider || 'MSG91').toUpperCase();
  const cost = await estimateCampaignCost({
    provider,
    category: input.category,
    recipientCount: selectionSummary.finalEligibleCount,
  });

  const campaignId = `CAMP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const threshold = Number(input.largeCampaignThreshold || 200);
  const needsSuperAdminApproval =
    selectionSummary.finalEligibleCount > threshold && input.actor.role !== 'SUPER_ADMIN';

  const initialStatus = needsSuperAdminApproval
    ? 'PENDING_APPROVAL'
    : input.scheduledAt
    ? 'SCHEDULED'
    : 'APPROVED';

  const campaign = await prisma.$transaction(async (tx) => {
    const created = await tx.whatsAppCampaign.create({
      data: {
        campaignId,
        name: input.name.trim(),
        description: String(input.description || '').trim(),
        purpose: String(input.purpose || 'STORE_ANNOUNCEMENT').trim(),
        provider,
        category: input.category,
        language: input.language || template.language || 'en',
        templateId: template.templateId,
        templateName: template.templateName,
        headerMediaUrl: String(input.headerMediaUrl || '').trim(),
        status: initialStatus,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        totalMatched: selectionSummary.totalMatched,
        validMobileCount: selectionSummary.validMobileCount,
        consentMissingCount: selectionSummary.consentMissingCount,
        optedOutCount: selectionSummary.optedOutCount,
        duplicateCount: selectionSummary.duplicateCount,
        totalRecipients: selectionSummary.finalEligibleCount,
        estimatedMsgCostInr: cost.estimatedMsgCostInr,
        estimatedPlatformFeeInr: cost.platformFeeMonthlyInr,
        estimatedGstInr: cost.estimatedGstInr,
        estimatedTotalInr: cost.estimatedTotalInr,
        idempotencyKey: `WA_CAMP_${campaignId}`,
        filterSnapshotJson: input.selection as any,
        templateVarsJson: (input.globalVariables || {}) as any,
        providerBatchIdsJson: [],
        createdBy: input.actor.fullName || input.actor.username,
        approvedBy: needsSuperAdminApproval ? '' : input.actor.fullName || input.actor.username,
        approvedAt: needsSuperAdminApproval ? null : new Date(),
      },
    });

    const recipientRows = selectionSummary.eligibleRecipients.map((r, idx) => {
      const mergedVars: Record<string, string> = {
        ...(input.globalVariables || {}),
        ...r.variables,
        '1': r.variables['1'] || r.customerName || 'Customer',
      };
      return {
        recipientId: `CR-${campaignId}-${String(idx + 1).padStart(4, '0')}`.slice(0, 64),
        campaignId,
        customerId: r.customerId,
        customerName: r.customerName,
        normalizedPhone: r.normalizedPhone,
        variablesJson: mergedVars as any,
        renderedMessage: renderTemplateText(template.bodyText, mergedVars),
        status: 'QUEUED',
        idempotencyKey: `WA_RECIP:${campaignId}:${r.normalizedPhone}`.slice(0, 140),
        failureReason: '',
        costInr: cost.unitRateInr,
      };
    });

    // Chunk insert for up to thousands of recipients safely
    for (let i = 0; i < recipientRows.length; i += 250) {
      await tx.whatsAppCampaignRecipient.createMany({
        data: recipientRows.slice(i, i + 250),
        skipDuplicates: true,
      });
    }

    const staffExists = input.actor.userId
      ? await tx.staffUser.findUnique({ where: { userId: input.actor.userId }, select: { userId: true } })
      : null;

    await tx.activityLog.create({
      data: {
        actorId: staffExists ? input.actor.userId : null,
        actorName: input.actor.fullName || input.actor.username,
        actorRole: input.actor.role,
        entityType: 'WHATSAPP_CAMPAIGN',
        entityId: campaignId,
        action: 'CREATE_CAMPAIGN',
        detailsJson: {
          name: input.name,
          category: input.category,
          provider,
          totalRecipients: selectionSummary.finalEligibleCount,
          status: initialStatus,
        },
      },
    });

    return created;
  }, { maxWait: 20000, timeout: 30000 });

  return { campaign, selectionSummary, cost, warnings: policyCheck.warnings };
}

export async function processCampaignBatches(
  campaignId: string,
  opts?: { batchSize?: number; dryRun?: boolean }
) {
  await ensureWhatsAppCampaignTables();
  const prisma = getPrisma();
  const batchSize = Math.min(100, Math.max(1, Number(opts?.batchSize || 50)));

  const campaign = await prisma.whatsAppCampaign.findUnique({
    where: { campaignId },
  });
  if (!campaign) {
    throw new CampaignServiceError(404, 'CAMPAIGN_NOT_FOUND', 'Campaign not found.');
  }
  if (campaign.status === 'PENDING_APPROVAL') {
    throw new CampaignServiceError(400, 'APPROVAL_REQUIRED', 'Campaign requires SUPER_ADMIN approval before sending.');
  }
  if (campaign.status === 'CANCELLED') {
    throw new CampaignServiceError(400, 'CAMPAIGN_CANCELLED', 'Cancelled campaign cannot be sent.');
  }
  if (campaign.status === 'PAUSED') {
    throw new CampaignServiceError(409, 'CAMPAIGN_PAUSED', 'Campaign is paused. Resume before sending.');
  }

  const template = await prisma.whatsAppTemplate.findUnique({
    where: { templateId: campaign.templateId },
  });
  if (!template || template.approvalStatus !== 'APPROVED') {
    throw new CampaignServiceError(400, 'TEMPLATE_NOT_APPROVED', 'Template is not approved for sending.');
  }

  await prisma.whatsAppCampaign.update({
    where: { campaignId },
    data: {
      status: 'RUNNING',
      startedAt: campaign.startedAt || new Date(),
    },
  });

  const providerId = String(campaign.provider || 'MSG91').toLowerCase() as 'meta' | 'msg91' | 'wati';
  const provider = getActiveWhatsAppProvider(providerId);
  const templateVarsOrder: string[] = Array.isArray(template.variablesJson)
    ? (template.variablesJson as string[])
    : ['1'];

  const batchIds: string[] = Array.isArray(campaign.providerBatchIdsJson)
    ? [...(campaign.providerBatchIdsJson as string[])]
    : [];

  while (true) {
    const freshCamp = await prisma.whatsAppCampaign.findUnique({
      where: { campaignId },
      select: { status: true },
    });
    if (!freshCamp || freshCamp.status === 'PAUSED' || freshCamp.status === 'CANCELLED') {
      break;
    }

    const queued = await prisma.whatsAppCampaignRecipient.findMany({
      where: { campaignId, status: 'QUEUED' },
      orderBy: { createdAt: 'asc' },
      take: batchSize,
    });
    if (queued.length === 0) break;

    const queuedIds = queued.map((r) => r.recipientId);
    await prisma.whatsAppCampaignRecipient.updateMany({
      where: { recipientId: { in: queuedIds }, status: 'QUEUED' },
      data: { status: 'PROCESSING', attempts: { increment: 1 } },
    });

    if (opts?.dryRun) {
      const dryBatchId = `DRY-BATCH-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      batchIds.push(dryBatchId);
      const now = new Date();
      await prisma.whatsAppCampaignRecipient.updateMany({
        where: { recipientId: { in: queuedIds } },
        data: {
          status: 'SENT',
          providerBatchId: dryBatchId,
          sentAt: now,
        },
      });
      await prisma.$executeRawUnsafe(
        `UPDATE whatsapp_campaign_recipients SET provider_message_id = CONCAT('DRY-', recipient_id) WHERE recipient_id IN (${queuedIds.map(() => '?').join(',')})`,
        ...queuedIds
      );
      continue;
    }

    if (provider.sendBulkTemplateMessages) {
      const payloadRecipients = queued.map((r) => {
        const vMap = (r.variablesJson && typeof r.variablesJson === 'object' ? r.variablesJson : {}) as Record<string, string>;
        const params = templateVarsOrder.map((vKey) => ({
          name: vKey,
          value: String(vMap[vKey] ?? (vKey === '1' ? r.customerName : '')),
        }));
        return {
          recipientPhone: r.normalizedPhone,
          parameters: params,
          headerType: (template.headerType as any) || 'NONE',
          headerMediaUrl: campaign.headerMediaUrl || undefined,
        };
      });

      const bulkRes = await provider.sendBulkTemplateMessages({
        templateName: campaign.templateName,
        language: campaign.language,
        recipients: payloadRecipients,
      });

      if (bulkRes.ok) {
        if (bulkRes.batchId) batchIds.push(bulkRes.batchId);
        const now = new Date();
        await prisma.whatsAppCampaignRecipient.updateMany({
          where: { recipientId: { in: queuedIds } },
          data: {
            status: 'SENT',
            providerBatchId: bulkRes.batchId,
            sentAt: now,
            providerResponseJson: (bulkRes.raw || { batchId: bulkRes.batchId }) as any,
          },
        });
        await prisma.$executeRawUnsafe(
          `UPDATE whatsapp_campaign_recipients SET provider_message_id = CONCAT(?, ':', normalized_phone) WHERE recipient_id IN (${queuedIds.map(() => '?').join(',')})`,
          bulkRes.batchId,
          ...queuedIds
        );
      } else if (bulkRes.unknownOutcome) {
        await prisma.whatsAppCampaignRecipient.updateMany({
          where: { recipientId: { in: queuedIds } },
          data: {
            status: 'UNKNOWN',
            failureReason: bulkRes.errorMessage || 'Timeout / unknown submission outcome — check status before retry.',
            providerResponseJson: (bulkRes.raw || {}) as any,
          },
        });
      } else {
        await prisma.whatsAppCampaignRecipient.updateMany({
          where: { recipientId: { in: queuedIds } },
          data: {
            status: 'FAILED',
            failedAt: new Date(),
            failureReason: bulkRes.errorMessage || 'Provider rejected batch.',
            providerResponseJson: (bulkRes.raw || {}) as any,
          },
        });
      }
    } else {
      for (const r of queued) {
        const vMap = (r.variablesJson && typeof r.variablesJson === 'object' ? r.variablesJson : {}) as Record<string, string>;
        const params = templateVarsOrder.map((vKey) => ({
          name: vKey,
          value: String(vMap[vKey] ?? (vKey === '1' ? r.customerName : '')),
        }));
        const res = await provider.sendTemplateMessage({
          recipientPhone: r.normalizedPhone,
          templateName: campaign.templateName,
          language: campaign.language,
          localMessageId: r.recipientId,
          parameters: params,
        });
        await prisma.whatsAppCampaignRecipient.update({
          where: { recipientId: r.recipientId },
          data: res.ok
            ? {
                status: 'SENT',
                providerMessageId: res.providerMessageId,
                sentAt: new Date(),
              }
            : {
                status: res.unknownOutcome ? 'UNKNOWN' : 'FAILED',
                failedAt: res.unknownOutcome ? null : new Date(),
                failureReason: res.errorMessage,
              },
        });
      }
    }
  }

  return refreshCampaignCounters(campaignId, batchIds);
}

export async function refreshCampaignCounters(campaignId: string, batchIdsOverride?: string[]) {
  const prisma = getPrisma();
  const [camp, counts] = await Promise.all([
    prisma.whatsAppCampaign.findUnique({ where: { campaignId } }),
    prisma.whatsAppCampaignRecipient.groupBy({
      by: ['status'],
      where: { campaignId },
      _count: { _all: true },
    }),
  ]);
  if (!camp) return null;

  const map = new Map(counts.map((c) => [c.status, c._count._all]));
  const sentCount =
    (map.get('SENT') || 0) + (map.get('DELIVERED') || 0) + (map.get('READ') || 0);
  const deliveredCount = (map.get('DELIVERED') || 0) + (map.get('READ') || 0);
  const readCount = map.get('READ') || 0;
  const failedCount = (map.get('FAILED') || 0) + (map.get('UNKNOWN') || 0);
  const cancelledCount = map.get('CANCELLED') || 0;
  const queuedOrProc = (map.get('QUEUED') || 0) + (map.get('PROCESSING') || 0);

  let nextStatus = camp.status;
  if (camp.status !== 'PAUSED' && camp.status !== 'CANCELLED' && queuedOrProc === 0) {
    if (sentCount === 0 && failedCount > 0) nextStatus = 'FAILED';
    else if (failedCount > 0) nextStatus = 'PARTIALLY_FAILED';
    else if (sentCount > 0) nextStatus = 'COMPLETED';
  }

  return prisma.whatsAppCampaign.update({
    where: { campaignId },
    data: {
      status: nextStatus,
      sentCount,
      deliveredCount,
      readCount,
      failedCount,
      cancelledCount,
      completedAt: nextStatus === 'COMPLETED' || nextStatus === 'PARTIALLY_FAILED' || nextStatus === 'FAILED' ? new Date() : camp.completedAt,
      providerBatchIdsJson: batchIdsOverride ? (batchIdsOverride as any) : camp.providerBatchIdsJson,
    },
  });
}

export async function handleMsg91WebhookPayload(payload: any) {
  await ensureWhatsAppCampaignTables();
  const prisma = getPrisma();
  const b = (payload && typeof payload === 'object' ? payload : {}) as any;

  const eventType = String(b.event || b.eventName || b.type || b.status || 'OUTBOUND_REPORT').toUpperCase();
  const rawStatus = String(b.status || b.delivery_status || eventType || '').toUpperCase();
  const providerMessageId = String(
    b.message_id || b.messageId || b.request_id || b.requestId || b.id || ''
  ).trim();
  const providerBatchId = String(b.request_id || b.requestId || b.batch_id || '').trim();
  const phone = normalizeWhatsAppPhone(String(b.mobile || b.to || b.customer_number || b.phone || ''));
  const webhookEventId = String(
    b.event_id ||
      b.webhook_event_id ||
      crypto
        .createHash('sha256')
        .update(`${providerMessageId}:${phone}:${rawStatus}:${b.timestamp || ''}`)
        .digest('hex')
        .slice(0, 64)
  );

  const existingEvent = await prisma.whatsAppMessageEvent.findUnique({
    where: { webhookEventId },
  });
  if (existingEvent) {
    return { ok: true, deduplicated: true, event: existingEvent };
  }

  let normalizedStatus: 'SENT' | 'DELIVERED' | 'READ' | 'FAILED' | '' = '';
  if (rawStatus.includes('READ')) normalizedStatus = 'READ';
  else if (rawStatus.includes('DELIVER')) normalizedStatus = 'DELIVERED';
  else if (rawStatus.includes('FAIL') || rawStatus.includes('REJECT') || rawStatus.includes('ERROR')) normalizedStatus = 'FAILED';
  else if (rawStatus.includes('SENT') || rawStatus.includes('ACCEPT')) normalizedStatus = 'SENT';

  let recipient = providerMessageId
    ? await prisma.whatsAppCampaignRecipient.findFirst({
        where: {
          OR: [
            { providerMessageId },
            ...(phone && providerBatchId ? [{ providerBatchId, normalizedPhone: phone }] : []),
          ],
        },
      })
    : null;

  if (!recipient && phone && providerBatchId) {
    recipient = await prisma.whatsAppCampaignRecipient.findFirst({
      where: { providerBatchId, normalizedPhone: phone },
    });
  }

  const now = new Date();
  if (recipient && normalizedStatus) {
    const rank: Record<string, number> = { QUEUED: 1, PROCESSING: 2, SENT: 3, DELIVERED: 4, READ: 5 };
    const curRank = rank[recipient.status] || 0;
    const nextRank = rank[normalizedStatus] || 0;

    if (normalizedStatus === 'FAILED' && curRank < 4) {
      await prisma.whatsAppCampaignRecipient.update({
        where: { recipientId: recipient.recipientId },
        data: {
          status: 'FAILED',
          failedAt: now,
          failureReason: String(b.reason || b.error || b.failure_reason || 'Delivery failed via webhook'),
        },
      });
    } else if (nextRank > curRank) {
      await prisma.whatsAppCampaignRecipient.update({
        where: { recipientId: recipient.recipientId },
        data: {
          status: normalizedStatus,
          providerMessageId: providerMessageId || recipient.providerMessageId,
          sentAt: recipient.sentAt || (normalizedStatus === 'SENT' ? now : recipient.sentAt),
          deliveredAt:
            normalizedStatus === 'DELIVERED' || normalizedStatus === 'READ'
              ? recipient.deliveredAt || now
              : recipient.deliveredAt,
          readAt: normalizedStatus === 'READ' ? now : recipient.readAt,
        },
      });
    }
    await refreshCampaignCounters(recipient.campaignId);
  }

  const ev = await prisma.whatsAppMessageEvent.create({
    data: {
      eventId: `WEV-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
      provider: 'MSG91',
      webhookEventId,
      providerMessageId,
      providerBatchId,
      campaignId: recipient?.campaignId || '',
      recipientId: recipient?.recipientId || '',
      eventType,
      status: normalizedStatus || rawStatus,
      payloadJson: b,
    },
  });

  return { ok: true, deduplicated: false, event: ev, updatedRecipientId: recipient?.recipientId || null };
}
