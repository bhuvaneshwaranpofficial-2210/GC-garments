import crypto from 'crypto';
import { getPrisma } from '../../prisma';
import { getWhatsAppRuntimeConfig } from './whatsappConfig';
import { canSendWhatsApp, normalizeWhatsAppPhone } from './whatsappConsentService';
import { getActiveWhatsAppProvider } from './whatsappOutboxService';

const STATUS_RANK: Record<string, number> = {
  QUEUED: 1,
  PROCESSING: 2,
  ACCEPTED: 3,
  SENT: 4,
  DELIVERED: 5,
  READ: 6,
};

const ORDER_ACCESS_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'ADMIN', 'FRONT_DESK', 'MANAGER']);

export function isConversationWindowOpen(
  serviceWindowExpiresAt: Date | string | null | undefined,
): boolean {
  if (!serviceWindowExpiresAt) return false;
  const ts =
    serviceWindowExpiresAt instanceof Date
      ? serviceWindowExpiresAt.getTime()
      : new Date(serviceWindowExpiresAt).getTime();
  return Number.isFinite(ts) && ts > Date.now();
}

export async function recordInboundMessage(input: {
  phone: string;
  contactName?: string;
  body: string;
  messageType?: string;
  provider?: 'META' | 'WATI';
  providerMessageId?: string;
  webhookEventId?: string;
  mediaUrl?: string;
  receivedAt?: Date;
}) {
  const prisma = getPrisma();
  const normalizedPhone = normalizeWhatsAppPhone(input.phone);
  if (!normalizedPhone) {
    throw new Error('Invalid phone number for inbound WhatsApp message.');
  }

  const webhookEventId = String(input.webhookEventId || '').trim().slice(0, 128);
  if (webhookEventId) {
    const dup = await prisma.whatsappMessage.findFirst({
      where: { webhookEventId },
    });
    if (dup) {
      return { deduplicated: true, message: dup, conversationId: dup.conversationId };
    }
  }

  const now = input.receivedAt || new Date();
  const windowExpiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const existingConv = await prisma.whatsappConversation.findUnique({
    where: { normalizedPhone },
  });

  const conversationId =
    existingConv?.conversationId ||
    `WAC-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  const nextStatus =
    existingConv?.status === 'RESOLVED' ? 'OPEN' : existingConv?.status || 'OPEN';

  const conversation = await prisma.whatsappConversation.upsert({
    where: { normalizedPhone },
    update: {
      ...(input.contactName && input.contactName !== 'Guest'
        ? { customerName: input.contactName.slice(0, 160) }
        : {}),
      status: nextStatus,
      unreadCount: { increment: 1 },
      lastMessagePreview: String(input.body || '[Media]').slice(0, 250),
      lastMessageAt: now,
      lastInboundAt: now,
      serviceWindowExpiresAt: windowExpiresAt,
    },
    create: {
      conversationId,
      normalizedPhone,
      customerName: String(input.contactName || 'WhatsApp Guest').slice(0, 160),
      status: 'OPEN',
      assignedTeam: 'FRONT_DESK',
      humanHandoffPending: false,
      unreadCount: 1,
      lastMessagePreview: String(input.body || '[Media]').slice(0, 250),
      lastMessageAt: now,
      lastInboundAt: now,
      serviceWindowExpiresAt: windowExpiresAt,
    },
  });

  const messageId = `WAM-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const message = await prisma.whatsappMessage.create({
    data: {
      messageId,
      conversationId: conversation.conversationId,
      direction: 'INBOUND',
      messageType: String(input.messageType || 'TEXT').toUpperCase().slice(0, 24),
      provider: input.provider || 'META',
      providerMessageId: String(input.providerMessageId || '').slice(0, 128),
      webhookEventId,
      messageCategory: 'SERVICE',
      body: String(input.body || ''),
      mediaUrl: String(input.mediaUrl || '').slice(0, 500),
      deliveryStatus: 'RECEIVED',
      isInternalNote: false,
    },
  });

  return { deduplicated: false, conversation, message, conversationId: conversation.conversationId };
}

export async function updateWhatsappMessageStatus(input: {
  providerMessageId: string;
  webhookEventId?: string;
  nextStatus: 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';
  errorDetail?: string;
}) {
  const prisma = getPrisma();
  if (!input.providerMessageId) return null;

  const existing = await prisma.whatsappMessage.findFirst({
    where: { providerMessageId: input.providerMessageId },
    orderBy: { createdAt: 'desc' },
  });
  if (!existing) return null;

  if (input.nextStatus !== 'FAILED') {
    const curRank = STATUS_RANK[existing.deliveryStatus] || 0;
    const nxtRank = STATUS_RANK[input.nextStatus] || 0;
    if (curRank > nxtRank) {
      return existing; // Enforce monotonic progression
    }
  }

  return prisma.whatsappMessage.update({
    where: { messageId: existing.messageId },
    data: {
      deliveryStatus: input.nextStatus,
      ...(input.webhookEventId ? { webhookEventId: input.webhookEventId.slice(0, 128) } : {}),
      ...(input.errorDetail ? { errorDetail: input.errorDetail } : {}),
    },
  });
}

export type InboxFilter =
  | 'all'
  | 'unread'
  | 'open'
  | 'assigned_to_me'
  | 'unassigned'
  | 'waiting'
  | 'resolved';

export async function listInboxConversations(input: {
  filter?: InboxFilter;
  search?: string;
  staffUserId?: string;
  limit?: number;
}) {
  const prisma = getPrisma();
  const filter = input.filter || 'all';
  const where: any = {};

  if (filter === 'unread') {
    where.unreadCount = { gt: 0 };
  } else if (filter === 'open') {
    where.status = { in: ['OPEN', 'ASSIGNED'] };
  } else if (filter === 'assigned_to_me') {
    where.assignedStaffId = input.staffUserId || '__NONE__';
  } else if (filter === 'unassigned') {
    where.assignedStaffId = null;
  } else if (filter === 'waiting') {
    where.status = 'WAITING_FOR_CUSTOMER';
  } else if (filter === 'resolved') {
    where.status = 'RESOLVED';
  }

  const q = String(input.search || '').trim();
  if (q) {
    where.OR = [
      { customerName: { contains: q } },
      { normalizedPhone: { contains: q } },
      { lastMessagePreview: { contains: q } },
    ];
  }

  const rows = await prisma.whatsappConversation.findMany({
    where,
    orderBy: { lastMessageAt: 'desc' },
    take: Math.min(100, Math.max(10, Number(input.limit || 50))),
  });

  return rows.map((c) => ({
    ...c,
    serviceWindowOpen: isConversationWindowOpen(c.serviceWindowExpiresAt),
  }));
}

export async function getInboxConversationDetail(conversationId: string, staffRole: string) {
  const prisma = getPrisma();
  const conv = await prisma.whatsappConversation.findUnique({
    where: { conversationId },
    include: {
      messages: {
        orderBy: { createdAt: 'asc' },
        take: 150,
      },
    },
  });
  if (!conv) return null;

  const canViewOrders = ORDER_ACCESS_ROLES.has(String(staffRole || '').toUpperCase());
  let customerSummary: any = null;
  let associatedOrders: any[] = [];

  if (canViewOrders && conv.customerId) {
    customerSummary = await prisma.customer
      .findUnique({
        where: { customerId: conv.customerId },
        select: { customerId: true, customerName: true, oldRNo: true, primaryPhone: true },
      })
      .catch(() => null);

    associatedOrders = await prisma.order
      .findMany({
        where: { customerId: conv.customerId },
        select: {
          id: true,
          billNumber: true,
          status: true,
          grandTotal: true,
          balanceAmount: true,
          dueDateStr: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      })
      .catch(() => []);
  }

  return {
    conversation: {
      ...conv,
      messages: undefined,
      serviceWindowOpen: isConversationWindowOpen(conv.serviceWindowExpiresAt),
    },
    messages: conv.messages,
    orderAccessGranted: canViewOrders,
    customerSummary,
    associatedOrders,
  };
}

export class InboxRuleError extends Error {
  readonly statusCode: number;
  readonly code: string;
  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

export async function sendInboxReply(input: {
  conversationId: string;
  mode: 'TEXT' | 'TEMPLATE' | 'IMAGE' | 'DOCUMENT' | 'INTERNAL_NOTE';
  text: string;
  templateName?: string;
  templateParams?: Array<{ name: string; value: string }>;
  mediaUrl?: string;
  mediaFilename?: string;
  staffUser: { userId: string; fullName?: string; username?: string };
}) {
  const prisma = getPrisma();
  const conv = await prisma.whatsappConversation.findUnique({
    where: { conversationId: input.conversationId },
  });
  if (!conv) {
    throw new InboxRuleError('NOT_FOUND', 'Conversation not found.', 404);
  }

  const senderStaffName = input.staffUser.fullName || input.staffUser.username || 'Staff';

  // Rule: Internal notes must NEVER be transmitted to customers or provider APIs.
  if (input.mode === 'INTERNAL_NOTE') {
    if (!String(input.text || '').trim()) {
      throw new InboxRuleError('EMPTY_NOTE', 'Internal note text is required.', 400);
    }
    const msg = await prisma.whatsappMessage.create({
      data: {
        messageId: `WAM-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        conversationId: conv.conversationId,
        direction: 'INTERNAL_NOTE',
        messageType: 'NOTE',
        provider: 'INTERNAL',
        messageCategory: 'INTERNAL',
        body: String(input.text).trim(),
        deliveryStatus: 'INTERNAL',
        senderStaffId: input.staffUser.userId,
        senderStaffName,
        isInternalNote: true,
      },
    });
    return { ok: true, internalOnly: true, message: msg };
  }

  const cfg = await getWhatsAppRuntimeConfig();
  const provider = getActiveWhatsAppProvider(cfg.activeProvider);

  // Template send bypasses 24h free-form restriction ONLY when template is explicitly approved & consent exists
  if (input.mode === 'TEMPLATE') {
    const reqTmplName = String(input.templateName || '').trim();
    const tmpl = Object.values(cfg.templates).find((t) => t.templateName === reqTmplName);
    if (!tmpl || !tmpl.approved) {
      throw new InboxRuleError(
        'UNAPPROVED_TEMPLATE',
        'Template replies require an approved template in GCG WhatsApp Settings.',
        400,
      );
    }
    if (tmpl.category === 'MARKETING') {
      throw new InboxRuleError('MARKETING_DISABLED', 'Marketing templates are disabled.', 403);
    }
    const consentCheck = await canSendWhatsApp(conv.normalizedPhone, 'TRANSACTIONAL');
    if (!consentCheck.allowed) {
      throw new InboxRuleError(
        'CONSENT_REQUIRED',
        `Customer consent blocks template dispatch (${consentCheck.reason}).`,
        403,
      );
    }

    let deliveryStatus = 'DRY_RUN_LOGGED';
    let providerMessageId = '';
    let errorDetail = '';
    const renderedBody = input.text || tmpl.bodyPreview;

    if (cfg.automationEnabled && !cfg.dryRun) {
      const res = await provider.sendTemplateMessage({
        recipientPhone: conv.normalizedPhone,
        templateName: tmpl.templateName,
        language: tmpl.language,
        parameters: Array.isArray(input.templateParams) ? input.templateParams : [],
        fallbackBody: renderedBody,
      });
      deliveryStatus = res.ok ? res.status : 'FAILED';
      providerMessageId = res.providerMessageId || '';
      errorDetail = res.ok ? '' : res.errorMessage;
    }

    const msg = await prisma.whatsappMessage.create({
      data: {
        messageId: `WAM-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        conversationId: conv.conversationId,
        direction: 'OUTBOUND',
        messageType: 'TEMPLATE',
        provider: cfg.activeProvider.toUpperCase(),
        providerMessageId,
        templateName: tmpl.templateName,
        messageCategory: tmpl.category,
        body: renderedBody,
        deliveryStatus,
        errorDetail,
        senderStaffId: input.staffUser.userId,
        senderStaffName,
        isInternalNote: false,
      },
    });
    await prisma.whatsappConversation.update({
      where: { conversationId: conv.conversationId },
      data: {
        lastMessagePreview: renderedBody.slice(0, 200),
        lastMessageAt: new Date(),
        unreadCount: 0,
      },
    });
    return { ok: deliveryStatus !== 'FAILED', message: msg };
  }

  // Free-form TEXT / IMAGE / DOCUMENT reply requires an open 24-hour customer service window!
  if (!isConversationWindowOpen(conv.serviceWindowExpiresAt)) {
    throw new InboxRuleError(
      'SERVICE_WINDOW_EXPIRED',
      '24-hour customer service window is closed. Select an approved Utility template to re-engage.',
      409,
    );
  }

  if (input.mode === 'TEXT' && !String(input.text || '').trim()) {
    throw new InboxRuleError('EMPTY_MESSAGE', 'Reply text is required.', 400);
  }
  if ((input.mode === 'IMAGE' || input.mode === 'DOCUMENT') && !String(input.mediaUrl || '').trim()) {
    throw new InboxRuleError('MEDIA_URL_REQUIRED', 'Media URL is required for attachment messages.', 400);
  }

  let deliveryStatus = 'DRY_RUN_LOGGED';
  let providerMessageId = '';
  let errorDetail = '';

  if (cfg.automationEnabled && !cfg.dryRun) {
    const res = await provider.sendSessionMessage({
      recipientPhone: conv.normalizedPhone,
      text: String(input.text || ''),
      ...(input.mode === 'IMAGE'
        ? { mediaType: 'image' as const, mediaUrl: String(input.mediaUrl) }
        : input.mode === 'DOCUMENT'
          ? {
              mediaType: 'document' as const,
              mediaUrl: String(input.mediaUrl),
              mediaFilename: input.mediaFilename,
            }
          : {}),
    });
    deliveryStatus = res.ok ? res.status : 'FAILED';
    providerMessageId = res.providerMessageId || '';
    errorDetail = res.ok ? '' : res.errorMessage;
  }

  const msg = await prisma.whatsappMessage.create({
    data: {
      messageId: `WAM-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      conversationId: conv.conversationId,
      direction: 'OUTBOUND',
      messageType: input.mode,
      provider: cfg.activeProvider.toUpperCase(),
      providerMessageId,
      messageCategory: 'SERVICE',
      body: String(input.text || input.mediaFilename || `[${input.mode}]`),
      mediaUrl: String(input.mediaUrl || '').slice(0, 500),
      deliveryStatus,
      errorDetail,
      senderStaffId: input.staffUser.userId,
      senderStaffName,
      isInternalNote: false,
    },
  });

  await prisma.whatsappConversation.update({
    where: { conversationId: conv.conversationId },
    data: {
      lastMessagePreview: String(input.text || `[${input.mode}]`).slice(0, 200),
      lastMessageAt: new Date(),
      unreadCount: 0,
      status: conv.status === 'OPEN' ? 'WAITING_FOR_CUSTOMER' : conv.status,
    },
  });

  return { ok: deliveryStatus !== 'FAILED', message: msg };
}

export async function updateInboxConversationMeta(input: {
  conversationId: string;
  status?: 'OPEN' | 'ASSIGNED' | 'WAITING_FOR_CUSTOMER' | 'RESOLVED';
  assignedStaffId?: string | null;
  assignedStaffName?: string;
  assignedTeam?: string;
  customerId?: string | null;
  escalateToManager?: boolean;
  clearHumanHandoff?: boolean;
  markRead?: boolean;
}) {
  const prisma = getPrisma();
  const existing = await prisma.whatsappConversation.findUnique({
    where: { conversationId: input.conversationId },
  });
  if (!existing) {
    throw new InboxRuleError('NOT_FOUND', 'Conversation not found.', 404);
  }

  // Guard: Do not automatically/accidentally resolve while a human handoff is pending unless explicitly cleared.
  if (
    input.status === 'RESOLVED' &&
    existing.humanHandoffPending &&
    input.clearHumanHandoff !== true
  ) {
    throw new InboxRuleError(
      'HUMAN_HANDOFF_PENDING',
      'Cannot resolve conversation while a human handoff is pending without explicit clearance.',
      409,
    );
  }

  const data: any = {};
  if (input.status) data.status = input.status;
  if (input.assignedStaffId !== undefined) {
    data.assignedStaffId = input.assignedStaffId || null;
    if (input.assignedStaffId && (!input.status || existing.status === 'OPEN')) {
      data.status = 'ASSIGNED';
    }
  }
  if (input.assignedStaffName !== undefined) data.assignedStaffName = input.assignedStaffName;
  if (input.assignedTeam !== undefined) data.assignedTeam = input.assignedTeam;
  if (input.customerId !== undefined) data.customerId = input.customerId || null;
  if (input.escalateToManager) {
    data.assignedTeam = 'MANAGER';
    data.humanHandoffPending = true;
    data.status = 'ASSIGNED';
  }
  if (input.clearHumanHandoff) {
    data.humanHandoffPending = false;
  }
  if (input.markRead) {
    data.unreadCount = 0;
  }

  return prisma.whatsappConversation.update({
    where: { conversationId: existing.conversationId },
    data,
  });
}
