import crypto from 'crypto';
import { PublicationStatus } from '@prisma/client';
import { getPrisma } from '../../prisma';
import { getActiveWhatsAppProvider } from './whatsappOutboxService';
import { getWhatsAppRuntimeConfig } from './whatsappConfig';

export const GCG_SUPPORT_MENU_OPTIONS = [
  { id: 'MENU_TRACK', number: '1', label: 'Track my order' },
  { id: 'MENU_PRODUCT', number: '2', label: 'Product enquiry' },
  { id: 'MENU_TAILORING', number: '3', label: 'Custom tailoring' },
  { id: 'MENU_APPOINTMENT', number: '4', label: 'Appointment assistance' },
  { id: 'MENU_AGENT', number: '5', label: 'Speak to our team' },
] as const;

export interface SupportReplyPlan {
  handled: boolean;
  optionKey:
    | 'HUMAN_HANDOFF_ACTIVE'
    | 'TRACK_ORDER'
    | 'PRODUCT_ENQUIRY'
    | 'CUSTOM_TAILORING'
    | 'APPOINTMENT_ASSISTANCE'
    | 'SPEAK_TO_TEAM'
    | 'MAIN_MENU';
  replyText: string;
  interactiveButtons?: Array<{ id: string; title: string }>;
  escalatedToHuman: boolean;
  dispatchedToProvider: boolean;
}

export function buildMainMenuMessage(): {
  text: string;
  buttons: Array<{ id: string; title: string }>;
} {
  return {
    text:
      'Namaste from Giriraj City Garments Atelier! Please choose how we can assist you today (reply 1–5):\n' +
      '1. Track my order\n' +
      '2. Product enquiry\n' +
      '3. Custom tailoring\n' +
      '4. Appointment assistance\n' +
      '5. Speak to our team\n\n' +
      'Reply STOP anytime to pause automated updates.',
    buttons: [
      { id: 'MENU_TRACK', title: '1. Track Order' },
      { id: 'MENU_TAILORING', title: '3. Tailoring' },
      { id: 'MENU_AGENT', title: '5. Speak to Team' },
    ],
  };
}

function detectSupportIntent(rawText: string, interactiveId?: string): string {
  const btn = String(interactiveId || '').trim().toUpperCase();
  if (btn === 'MENU_TRACK') return '1';
  if (btn === 'MENU_PRODUCT') return '2';
  if (btn === 'MENU_TAILORING') return '3';
  if (btn === 'MENU_APPOINTMENT') return '4';
  if (btn === 'MENU_AGENT') return '5';

  const trimmed = String(rawText || '').trim().toLowerCase();
  if (trimmed === '1' || trimmed.includes('track')) return '1';
  if (trimmed === '2' || trimmed.includes('product') || trimmed.includes('catalog') || trimmed.includes('price')) {
    return '2';
  }
  if (trimmed === '3' || trimmed.includes('tailor') || trimmed.includes('stitch') || trimmed.includes('blouse')) {
    return '3';
  }
  if (trimmed === '4' || trimmed.includes('appoint') || trimmed.includes('visit') || trimmed.includes('book')) {
    return '4';
  }
  if (
    trimmed === '5' ||
    trimmed.includes('agent') ||
    trimmed.includes('human') ||
    trimmed.includes('team') ||
    trimmed.includes('staff') ||
    trimmed.includes('help')
  ) {
    return '5';
  }
  return 'MENU';
}

export async function handleInboundCustomerSupportMessage(input: {
  conversationId: string;
  normalizedPhone: string;
  text: string;
  interactiveId?: string;
}): Promise<SupportReplyPlan> {
  const prisma = getPrisma();
  const conv = await prisma.whatsappConversation.findUnique({
    where: { conversationId: input.conversationId },
  });
  if (!conv) {
    return {
      handled: false,
      optionKey: 'HUMAN_HANDOFF_ACTIVE',
      replyText: '',
      escalatedToHuman: false,
      dispatchedToProvider: false,
    };
  }

  const intent = detectSupportIntent(input.text, input.interactiveId);

  // Respect ongoing human handoff: do NOT overwrite live staff chats with bot replies unless customer types "menu" explicitly
  if (conv.humanHandoffPending && String(input.text || '').trim().toLowerCase() !== 'menu') {
    return {
      handled: false,
      optionKey: 'HUMAN_HANDOFF_ACTIVE',
      replyText: '',
      escalatedToHuman: true,
      dispatchedToProvider: false,
    };
  }

  let optionKey: SupportReplyPlan['optionKey'] = 'MAIN_MENU';
  let replyText = '';
  let interactiveButtons: Array<{ id: string; title: string }> | undefined;
  let escalatedToHuman = false;

  if (intent === '1') {
    optionKey = 'TRACK_ORDER';
    // Security & privacy rule: NEVER expose order details based on phone-number matching alone!
    replyText =
      'To protect your privacy, order details are only shown after verifying your order number or signing in to your customer portal:\n' +
      '• Track with Bill/Order #: https://girirajcitygarments.com/track-order\n' +
      '• Signed-in Customer Portal: https://girirajcitygarments.com/account\n' +
      'Need staff help with your bill number? Reply 5 to speak to our team.';
  } else if (intent === '2') {
    optionKey = 'PRODUCT_ENQUIRY';
    const publishedProducts = await prisma.catalogProduct
      .findMany({
        where: {
          publicationStatus: PublicationStatus.PUBLISHED,
          isActive: true,
        },
        select: {
          productId: true,
          name: true,
          categoryName: true,
          price: true,
          availability: true,
        },
        orderBy: { updatedAt: 'desc' },
        take: 4,
      })
      .catch(() => []);

    if (publishedProducts.length > 0) {
      const lines = publishedProducts.map(
        (p) =>
          `• ${p.name} (${p.categoryName}) — Rs. ${Number(p.price || 0).toLocaleString('en-IN')} [${p.availability}]`,
      );
      replyText =
        'Here are featured collections currently published at Giriraj City Garments:\n' +
        `${lines.join('\n')}\n` +
        'Browse all verified styles & availability at https://girirajcitygarments.com/collections or reply 5 for personalized guidance.';
    } else {
      replyText =
        'Explore our current published collections directly at https://girirajcitygarments.com/collections or reply 5 to connect with our boutique team for stock & fabric assistance.';
    }
  } else if (intent === '3') {
    optionKey = 'CUSTOM_TAILORING';
    replyText =
      'For bespoke stitching and custom bridal/designer tailoring:\n' +
      '• Start or review your custom tailoring request securely: https://girirajcitygarments.com/tailoring\n' +
      'Please avoid sharing personal body measurements in chat — our secure tailoring form & fitting counter record verified measurements safely.';
  } else if (intent === '4') {
    optionKey = 'APPOINTMENT_ASSISTANCE';
    replyText =
      'Tailoring Appointments at Giriraj City Garments:\n' +
      '• Book, reschedule, or check your fitting appointment: https://girirajcitygarments.com/tailoring/appointments\n' +
      'If an appointment was cancelled, you may select a fresh slot online or reply 5 to coordinate with our Front Desk team.';
  } else if (intent === '5') {
    optionKey = 'SPEAK_TO_TEAM';
    escalatedToHuman = true;
    await prisma.whatsappConversation.update({
      where: { conversationId: conv.conversationId },
      data: {
        humanHandoffPending: true,
        status: 'ASSIGNED',
        assignedTeam: conv.assignedTeam || 'FRONT_DESK',
      },
    });
    replyText =
      'We have connected your conversation to the Giriraj City Garments Front Desk team. A specialist will review your history and reply shortly during studio hours.';
  } else {
    optionKey = 'MAIN_MENU';
    const menu = buildMainMenuMessage();
    replyText = menu.text;
    interactiveButtons = menu.buttons;
  }

  const cfg = await getWhatsAppRuntimeConfig();
  const provider = getActiveWhatsAppProvider(cfg.activeProvider);
  let dispatchedToProvider = false;
  let deliveryStatus = 'DRY_RUN_LOGGED';
  let providerMessageId = '';
  let errorDetail = '';

  const isWindowOpen =
    conv.serviceWindowExpiresAt != null && conv.serviceWindowExpiresAt.getTime() > Date.now();

  if (isWindowOpen && cfg.automationEnabled && !cfg.dryRun && provider.isConfigured()) {
    const res = await provider.sendSessionMessage({
      recipientPhone: input.normalizedPhone,
      text: replyText,
      ...(interactiveButtons ? { interactive: { bodyText: replyText, buttons: interactiveButtons } } : {}),
    });
    dispatchedToProvider = res.ok;
    deliveryStatus = res.ok ? res.status : 'FAILED';
    providerMessageId = res.providerMessageId || '';
    errorDetail = res.ok ? '' : res.errorMessage;
  }

  const msgId = `WAM-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  await prisma.whatsappMessage.create({
    data: {
      messageId: msgId,
      conversationId: conv.conversationId,
      direction: 'OUTBOUND',
      messageType: interactiveButtons ? 'INTERACTIVE' : 'TEXT',
      provider: cfg.activeProvider.toUpperCase(),
      providerMessageId,
      messageCategory: 'SERVICE',
      body: replyText,
      deliveryStatus,
      errorDetail,
      senderStaffId: 'GCG_SUPPORT_BOT',
      senderStaffName: 'GCG Concierge',
      isInternalNote: false,
    },
  });

  await prisma.whatsappConversation.update({
    where: { conversationId: conv.conversationId },
    data: {
      lastMessagePreview: replyText.slice(0, 200),
      lastMessageAt: new Date(),
    },
  });

  return {
    handled: true,
    optionKey,
    replyText,
    interactiveButtons,
    escalatedToHuman,
    dispatchedToProvider,
  };
}
