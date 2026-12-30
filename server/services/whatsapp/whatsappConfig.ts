import { getPrisma } from '../../prisma';
import type { WhatsAppAutomationEvent, WhatsAppProviderId } from './types';

export interface WhatsAppTemplateRegistryEntry {
  eventType: WhatsAppAutomationEvent;
  templateName: string;
  category: 'UTILITY' | 'MARKETING' | 'AUTHENTICATION';
  language: string;
  approved: boolean;
  statusLabel: 'APPROVED' | 'PENDING_OWNER_REVIEW' | 'SUBMITTED' | 'REJECTED';
  parameters: string[];
  bodyPreview: string;
}

export interface WhatsAppAutomationRuntimeConfig {
  activeProvider: WhatsAppProviderId;
  automationEnabled: boolean;
  dryRun: boolean;
  balanceReminderCooldownHours: number;
  maxRetryAttempts: number;
  events: Record<WhatsAppAutomationEvent, boolean>;
  templates: Record<WhatsAppAutomationEvent, WhatsAppTemplateRegistryEntry>;
}

const SITE_CONFIG_KEY = 'WHATSAPP_AUTOMATION_CONFIG';

export const DEFAULT_GCG_TEMPLATE_REGISTRY: Record<
  WhatsAppAutomationEvent,
  WhatsAppTemplateRegistryEntry
> = {
  ORDER_CONFIRMATION: {
    eventType: 'ORDER_CONFIRMATION',
    templateName: 'gcg_order_confirmation_v1',
    category: 'UTILITY',
    language: 'en',
    approved: false,
    statusLabel: 'PENDING_OWNER_REVIEW',
    parameters: ['customer_name', 'order_number', 'garment_summary', 'tracking_url'],
    bodyPreview:
      'Namaste {{customer_name}}, your order #{{order_number}} for {{garment_summary}} at Giriraj City Garments is confirmed. Track progress anytime at {{tracking_url}}. Reply STOP to opt out.',
  },
  PAYMENT_RECEIPT: {
    eventType: 'PAYMENT_RECEIPT',
    templateName: 'gcg_payment_receipt_v1',
    category: 'UTILITY',
    language: 'en',
    approved: false,
    statusLabel: 'PENDING_OWNER_REVIEW',
    parameters: ['customer_name', 'amount_paid', 'payment_method', 'order_number', 'total_paid', 'balance_due'],
    bodyPreview:
      'Namaste {{customer_name}}, we received Rs. {{amount_paid}} via {{payment_method}} for order #{{order_number}}. Total paid: Rs. {{total_paid}}. Remaining balance: Rs. {{balance_due}}.',
  },
  PRODUCTION_PROGRESS: {
    eventType: 'PRODUCTION_PROGRESS',
    templateName: 'gcg_production_progress_v1',
    category: 'UTILITY',
    language: 'en',
    approved: false,
    statusLabel: 'PENDING_OWNER_REVIEW',
    parameters: ['customer_name', 'order_number', 'garment_summary', 'milestone_label'],
    bodyPreview:
      'Namaste {{customer_name}}, update on your Giriraj City Garments order #{{order_number}}: your {{garment_summary}} is now {{milestone_label}}.',
  },
  TRIAL_READY: {
    eventType: 'TRIAL_READY',
    templateName: 'gcg_trial_ready_v1',
    category: 'UTILITY',
    language: 'en',
    approved: false,
    statusLabel: 'PENDING_OWNER_REVIEW',
    parameters: ['customer_name', 'order_number'],
    bodyPreview:
      'Namaste {{customer_name}}, your garment for order #{{order_number}} is ready for your fitting trial at Giriraj City Garments. Please visit us or reply to schedule your visit.',
  },
  READY_FOR_PICKUP: {
    eventType: 'READY_FOR_PICKUP',
    templateName: 'gcg_ready_for_pickup_v1',
    category: 'UTILITY',
    language: 'en',
    approved: false,
    statusLabel: 'PENDING_OWNER_REVIEW',
    parameters: ['customer_name', 'order_number', 'balance_note'],
    bodyPreview:
      'Namaste {{customer_name}}, great news! Order #{{order_number}} has passed quality inspection and is ready for collection/dispatch. {{balance_note}}',
  },
  DISPATCHED: {
    eventType: 'DISPATCHED',
    templateName: 'gcg_order_dispatched_v1',
    category: 'UTILITY',
    language: 'en',
    approved: false,
    statusLabel: 'PENDING_OWNER_REVIEW',
    parameters: ['customer_name', 'order_number', 'dispatch_date', 'tracking_details'],
    bodyPreview:
      'Namaste {{customer_name}}, your order #{{order_number}} has been dispatched on {{dispatch_date}}. {{tracking_details}}',
  },
  DELIVERED: {
    eventType: 'DELIVERED',
    templateName: 'gcg_order_delivered_v1',
    category: 'UTILITY',
    language: 'en',
    approved: false,
    statusLabel: 'PENDING_OWNER_REVIEW',
    parameters: ['customer_name', 'order_number'],
    bodyPreview:
      'Namaste {{customer_name}}, your Giriraj City Garments order #{{order_number}} has been delivered/handed over. Thank you for choosing our atelier.',
  },
  BALANCE_REMINDER: {
    eventType: 'BALANCE_REMINDER',
    templateName: 'gcg_balance_reminder_v1',
    category: 'UTILITY',
    language: 'en',
    approved: false,
    statusLabel: 'PENDING_OWNER_REVIEW',
    parameters: ['customer_name', 'order_number', 'balance_due', 'grand_total', 'total_paid'],
    bodyPreview:
      'Namaste {{customer_name}}, gentle reminder that order #{{order_number}} has a live remaining balance of Rs. {{balance_due}} (Total: Rs. {{grand_total}}, Paid: Rs. {{total_paid}}).',
  },
  APPOINTMENT_CONFIRMATION: {
    eventType: 'APPOINTMENT_CONFIRMATION',
    templateName: 'gcg_tailoring_appt_confirmed_v1',
    category: 'UTILITY',
    language: 'en',
    approved: false,
    statusLabel: 'PENDING_OWNER_REVIEW',
    parameters: ['customer_name', 'appointment_id', 'appointment_status', 'appointment_date', 'time_slot'],
    bodyPreview:
      'Namaste {{customer_name}}, your custom tailoring appointment (#{{appointment_id}}) with Giriraj City Garments is {{appointment_status}} for {{appointment_date}} ({{time_slot}}).',
  },
  APPOINTMENT_REMINDER: {
    eventType: 'APPOINTMENT_REMINDER',
    templateName: 'gcg_tailoring_appt_reminder_v1',
    category: 'UTILITY',
    language: 'en',
    approved: false,
    statusLabel: 'PENDING_OWNER_REVIEW',
    parameters: ['customer_name', 'appointment_id', 'appointment_date', 'time_slot'],
    bodyPreview:
      'Namaste {{customer_name}}, reminder for your Giriraj City Garments tailoring appointment (#{{appointment_id}}) scheduled on {{appointment_date}} at {{time_slot}}.',
  },
  APPOINTMENT_CANCELLATION: {
    eventType: 'APPOINTMENT_CANCELLATION',
    templateName: 'gcg_tailoring_appt_cancelled_v1',
    category: 'UTILITY',
    language: 'en',
    approved: false,
    statusLabel: 'PENDING_OWNER_REVIEW',
    parameters: ['customer_name', 'appointment_id', 'appointment_date', 'time_slot'],
    bodyPreview:
      'Namaste {{customer_name}}, your custom tailoring appointment (#{{appointment_id}}) scheduled for {{appointment_date}} ({{time_slot}}) at Giriraj City Garments has been cancelled.',
  },
};

export function getMetaGraphApiVersion(): string {
  const raw = String(process.env.META_GRAPH_API_VERSION || 'v27.0').trim();
  return /^v\d+\.\d+$/.test(raw) ? raw : 'v27.0';
}

export function getMetaAccessToken(): string {
  return String(process.env.META_WHATSAPP_ACCESS_TOKEN || process.env.WHATSAPP_API_TOKEN || '').trim();
}

export function getMetaPhoneNumberId(): string {
  return String(
    process.env.META_WHATSAPP_PHONE_NUMBER_ID || process.env.WHATSAPP_PHONE_NUMBER_ID || '',
  ).trim();
}

export function getMetaBusinessAccountId(): string {
  return String(process.env.META_WHATSAPP_BUSINESS_ACCOUNT_ID || '').trim();
}

export function getMetaAppSecret(): string {
  return String(process.env.META_APP_SECRET || process.env.WHATSAPP_APP_SECRET || '').trim();
}

export function getMetaWebhookVerifyToken(): string {
  return String(
    process.env.META_WEBHOOK_VERIFY_TOKEN || process.env.WHATSAPP_VERIFY_TOKEN || '',
  ).trim();
}

export function getEnvProviderSelection(): WhatsAppProviderId {
  const raw = String(process.env.WHATSAPP_PROVIDER || 'meta').trim().toLowerCase();
  if (raw === 'waapi') return 'waapi';
  if (raw === 'wati') return 'wati';
  if (raw === 'msg91') return 'msg91';
  return 'meta';
}

export function isEnvAutomationEnabled(): boolean {
  return String(process.env.WHATSAPP_AUTOMATION_ENABLED || 'false').trim().toLowerCase() === 'true';
}

export function isEnvDryRun(): boolean {
  const raw = process.env.WHATSAPP_DRY_RUN;
  if (raw === undefined || raw === '') return true;
  return String(raw).trim().toLowerCase() !== 'false';
}

export function getWatiApiHost(): string {
  const host = String(process.env.WATI_API_HOST || 'https://live-mt-server.wati.io/api/ext/v3').trim();
  return host.replace(/\/+$/, '');
}

export function getWatiChannelNumber(): string {
  return String(process.env.WATI_CHANNEL_PHONE_NUMBER || '').replace(/\D/g, '');
}

export function validateWhatsAppStartupConfig(): {
  ok: boolean;
  provider: WhatsAppProviderId;
  warnings: string[];
} {
  const provider = getEnvProviderSelection();
  const warnings: string[] = [];

  if (provider === 'wati') {
    if (!process.env.WATI_API_HOST) {
      warnings.push('WATI_API_HOST is not explicitly set (using default https://live-mt-server.wati.io/api/ext/v3).');
    }
    if (!process.env.WATI_API_TOKEN) {
      warnings.push('WATI_API_TOKEN is missing; WATI live message sends are blocked safely.');
    }
    if (!getWatiChannelNumber()) {
      warnings.push('WATI_CHANNEL_PHONE_NUMBER is missing; WATI template sends require digits-only channel_number.');
    }
    const urlToken = String(process.env.WATI_WEBHOOK_URL_TOKEN || '').trim();
    if (!urlToken || urlToken.length < 32) {
      warnings.push('WATI_WEBHOOK_URL_TOKEN (>= 32 chars) is missing; POST /api/webhooks/wati will fail closed.');
    }
  } else if (provider === 'waapi') {
    if (!process.env.WAAPI_API_TOKEN) {
      warnings.push('WAAPI_API_TOKEN is missing; WAAPI live message sends remain safely blocked.');
    }
    if (!process.env.WAAPI_INSTANCE_ID) {
      warnings.push('WAAPI_INSTANCE_ID is missing; WAAPI live sends require an active WhatsApp instance ID.');
    }
    const waapiHookToken = String(process.env.WAAPI_WEBHOOK_TOKEN || '').trim();
    if (!waapiHookToken || waapiHookToken.length < 16) {
      warnings.push('WAAPI_WEBHOOK_TOKEN (>= 16 chars) is missing; POST /api/webhooks/waapi will fail closed.');
    }
  } else {
    const rawVer = String(process.env.META_GRAPH_API_VERSION || 'v27.0').trim();
    if (!/^v\d+\.\d+$/.test(rawVer)) {
      warnings.push(`META_GRAPH_API_VERSION (${rawVer}) is malformed; falling back to v27.0.`);
    }
    if (!getMetaAccessToken() || !getMetaPhoneNumberId()) {
      warnings.push(
        'Meta Direct credentials (META_WHATSAPP_ACCESS_TOKEN, META_WHATSAPP_PHONE_NUMBER_ID) are unset; live Meta sends remain safely blocked.',
      );
    }
    if (!getMetaAppSecret()) {
      warnings.push('META_APP_SECRET is missing; POST /api/webhooks/meta signature verification will fail closed.');
    }
    if (!getMetaWebhookVerifyToken()) {
      warnings.push('META_WEBHOOK_VERIFY_TOKEN is missing; GET /api/webhooks/meta challenge verification will fail closed.');
    }
  }

  return { ok: warnings.length === 0, provider, warnings };
}

export function buildDefaultRuntimeConfig(): WhatsAppAutomationRuntimeConfig {
  return {
    activeProvider: getEnvProviderSelection(),
    automationEnabled: isEnvAutomationEnabled(),
    dryRun: isEnvDryRun(),
    balanceReminderCooldownHours: 24,
    maxRetryAttempts: 3,
    events: {
      ORDER_CONFIRMATION: true,
      PAYMENT_RECEIPT: true,
      PRODUCTION_PROGRESS: true,
      TRIAL_READY: true,
      READY_FOR_PICKUP: true,
      DISPATCHED: true,
      DELIVERED: true,
      BALANCE_REMINDER: true,
      APPOINTMENT_CONFIRMATION: true,
      APPOINTMENT_REMINDER: true,
      APPOINTMENT_CANCELLATION: true,
    },
    templates: structuredClone(DEFAULT_GCG_TEMPLATE_REGISTRY),
  };
}

export async function getWhatsAppRuntimeConfig(): Promise<WhatsAppAutomationRuntimeConfig> {
  const defaults = buildDefaultRuntimeConfig();
  try {
    const prisma = getPrisma();
    const row = await prisma.siteContent.findUnique({ where: { key: SITE_CONFIG_KEY } });
    const saved = (row?.dataJson && typeof row.dataJson === 'object' ? row.dataJson : {}) as Partial<WhatsAppAutomationRuntimeConfig>;
    const savedProvider =
      saved.activeProvider === 'waapi' || saved.activeProvider === 'meta' || saved.activeProvider === 'wati' || saved.activeProvider === 'msg91'
        ? saved.activeProvider
        : getEnvProviderSelection();
    return {
      activeProvider: savedProvider,
      automationEnabled:
        typeof saved.automationEnabled === 'boolean' ? saved.automationEnabled && isEnvAutomationEnabled() : defaults.automationEnabled,
      dryRun: typeof saved.dryRun === 'boolean' ? saved.dryRun : defaults.dryRun,
      balanceReminderCooldownHours:
        typeof saved.balanceReminderCooldownHours === 'number' && saved.balanceReminderCooldownHours >= 1
          ? saved.balanceReminderCooldownHours
          : defaults.balanceReminderCooldownHours,
      maxRetryAttempts:
        typeof saved.maxRetryAttempts === 'number' && saved.maxRetryAttempts >= 1
          ? Math.min(5, saved.maxRetryAttempts)
          : defaults.maxRetryAttempts,
      events: {
        ...defaults.events,
        ...(saved.events || {}),
      },
      templates: {
        ...defaults.templates,
        ...(saved.templates || {}),
      },
    };
  } catch {
    return defaults;
  }
}

export async function saveWhatsAppRuntimeConfig(
  patch: Partial<WhatsAppAutomationRuntimeConfig> & { confirmProviderSwitch?: boolean },
  actor = 'ADMIN',
): Promise<WhatsAppAutomationRuntimeConfig> {
  const current = await getWhatsAppRuntimeConfig();
  const nextProvider: WhatsAppProviderId | undefined =
    (patch.activeProvider === 'waapi' || patch.activeProvider === 'meta' || patch.activeProvider === 'wati' || patch.activeProvider === 'msg91') &&
    patch.confirmProviderSwitch
      ? patch.activeProvider
      : undefined;
  const prisma = getPrisma();
  const existingRow = await prisma.siteContent.findUnique({ where: { key: SITE_CONFIG_KEY } }).catch(() => null);
  const existingSaved = (existingRow?.dataJson && typeof existingRow.dataJson === 'object'
    ? existingRow.dataJson
    : {}) as Partial<WhatsAppAutomationRuntimeConfig>;
  const persistedProvider =
    nextProvider ||
    (existingSaved.activeProvider === 'waapi' ||
    existingSaved.activeProvider === 'meta' ||
    existingSaved.activeProvider === 'wati' ||
    existingSaved.activeProvider === 'msg91'
      ? existingSaved.activeProvider
      : undefined);

  const { activeProvider: _ignored, ...currentWithoutProvider } = current;
  const next: Partial<WhatsAppAutomationRuntimeConfig> = {
    ...currentWithoutProvider,
    ...(persistedProvider ? { activeProvider: persistedProvider } : {}),
    automationEnabled:
      typeof patch.automationEnabled === 'boolean' ? patch.automationEnabled : current.automationEnabled,
    dryRun: typeof patch.dryRun === 'boolean' ? patch.dryRun : current.dryRun,
    balanceReminderCooldownHours:
      typeof patch.balanceReminderCooldownHours === 'number'
        ? Math.max(1, patch.balanceReminderCooldownHours)
        : current.balanceReminderCooldownHours,
    maxRetryAttempts:
      typeof patch.maxRetryAttempts === 'number'
        ? Math.min(5, Math.max(1, patch.maxRetryAttempts))
        : current.maxRetryAttempts,
    events: {
      ...current.events,
      ...(patch.events || {}),
    },
    templates: {
      ...current.templates,
      ...(patch.templates || {}),
    },
  };
  await prisma.siteContent.upsert({
    where: { key: SITE_CONFIG_KEY },
    update: { dataJson: next as any, updatedBy: actor },
    create: {
      key: SITE_CONFIG_KEY,
      section: 'WHATSAPP',
      title: 'WhatsApp Automation Config',
      dataJson: next as any,
      updatedBy: actor,
    },
  });
  return getWhatsAppRuntimeConfig();
}
