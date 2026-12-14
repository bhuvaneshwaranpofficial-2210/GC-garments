import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { getPrisma } from '../prisma';
import {
  AuthenticatedRequest,
  createRateLimiter,
  requireAuth,
  requirePermission,
  requireStaff,
} from '../middleware/auth';
import {
  dispatchWhatsAppAutomationEvent,
  getActiveWhatsAppProvider,
  retryWhatsAppNotification,
} from '../services/whatsapp/whatsappOutboxService';
import {
  getConsentByPhone,
  isOptOutKeyword,
  normalizeWhatsAppPhone,
  recordConsentUpdate,
  recordOptOut,
} from '../services/whatsapp/whatsappConsentService';
import {
  DEFAULT_GCG_TEMPLATE_REGISTRY,
  getMetaAppSecret,
  getMetaBusinessAccountId,
  getMetaGraphApiVersion,
  getMetaPhoneNumberId,
  getMetaWebhookVerifyToken,
  getWatiChannelNumber,
  getWhatsAppRuntimeConfig,
  saveWhatsAppRuntimeConfig,
} from '../services/whatsapp/whatsappConfig';
import {
  getInboxConversationDetail,
  InboxRuleError,
  listInboxConversations,
  recordInboundMessage,
  sendInboxReply,
  updateInboxConversationMeta,
  updateWhatsappMessageStatus,
} from '../services/whatsapp/whatsappInboxService';
import { handleInboundCustomerSupportMessage } from '../services/whatsapp/whatsappSupportService';
import {
  getWhatsAppCostSummary,
  listRateCards,
  upsertWhatsAppRateCard,
} from '../services/whatsapp/whatsappCostService';
import { WaapiQrWhatsAppProvider } from '../services/whatsapp/waapiProvider';
import { getMsg91SmsHealth } from '../services/msg91SmsOtpService';
import { getHostingerSmtpHealth } from '../services/emailOtpService';
import type { TemplateParameterItem, WhatsAppAutomationEvent } from '../services/whatsapp/types';

const STATUS_RANK: Record<string, number> = {
  QUEUED: 1,
  PROCESSING: 2,
  ACCEPTED: 3,
  SENT: 4,
  DELIVERED: 5,
  READ: 6,
};

export interface NormalizedWatiWebhookEvent {
  eventType: string;
  normalizedKind: 'INBOUND_MESSAGE' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED' | 'OTHER';
  webhookEventId: string;
  localMessageId: string;
  whatsappMessageId: string;
  watiId: string;
  conversationId: string;
  ticketId: string;
  channelId: string;
  bsuid: string;
  phone: string;
  text: string;
  failedCode: string;
  failedDetail: string;
}

export function normalizeWatiWebhookPayload(rawBodyObj: unknown): NormalizedWatiWebhookEvent {
  const b = (rawBodyObj && typeof rawBodyObj === 'object' ? rawBodyObj : {}) as any;
  const eventType = String(b.eventType || b.type || '').trim();
  const lower = eventType.toLowerCase();

  const localMessageId = String(b.localMessageId || b.local_message_id || '').trim().slice(0, 128);
  const whatsappMessageId = String(
    b.whatsappMessageId || b.whatsapp_message_id || b.wamid || '',
  )
    .trim()
    .slice(0, 128);
  const watiId = String(b.id || b.messageId || '').trim().slice(0, 128);
  const conversationId = String(b.conversationId || b.conversation_id || '').trim().slice(0, 128);
  const ticketId = String(b.ticketId || b.ticket_id || '').trim().slice(0, 128);
  const channelId = String(b.channelId || b.channel_id || b.channelPhoneNumber || '')
    .trim()
    .slice(0, 64);
  const bsuid = String(b.bsuid || b.BSUID || '').trim().slice(0, 128);
  const phone = normalizeWhatsAppPhone(
    String(b.waId || b.waid || b.phone || b.senderNumber || b.whatsappNumber || ''),
  );
  const text = String(b.text || b.message || b.body || '').trim();
  const failedCode = String(b.failedCode || b.errorCode || '').trim().slice(0, 64);
  const failedDetail = String(
    b.failedDetail || b.reason || b.errorMessage || b.statusString || '',
  )
    .trim()
    .slice(0, 400);

  let normalizedKind: NormalizedWatiWebhookEvent['normalizedKind'] = 'OTHER';
  if (
    eventType === 'message' ||
    eventType === 'newContactMessageReceived' ||
    eventType === 'message_bsuid' ||
    eventType === 'newContactMessageReceived_bsuid'
  ) {
    normalizedKind = 'INBOUND_MESSAGE';
  } else if (lower.includes('fail')) {
    normalizedKind = 'FAILED';
  } else if (lower.includes('read')) {
    normalizedKind = 'READ';
  } else if (lower.includes('deliver')) {
    normalizedKind = 'DELIVERED';
  } else if (lower.includes('sent') || lower.includes('templatemessagesent')) {
    normalizedKind = 'SENT';
  }

  const corrId = localMessageId || whatsappMessageId || watiId || phone || 'ANON';
  const webhookEventId = String(
    b.eventId || `${eventType || 'UNKNOWN'}:${corrId}:${b.timestamp || watiId || ''}`,
  ).slice(0, 128);

  return {
    eventType,
    normalizedKind,
    webhookEventId,
    localMessageId,
    whatsappMessageId,
    watiId,
    conversationId,
    ticketId,
    channelId,
    bsuid,
    phone,
    text,
    failedCode,
    failedDetail,
  };
}

export function createWhatsAppAutomationRouter(): Router {
  const router = Router();
  const prisma = getPrisma();
  const watiWebhookLimiter = createRateLimiter(120, 60 * 1000);
  const metaWebhookLimiter = createRateLimiter(120, 60 * 1000);

  async function applyMonotonicNotificationStatus(input: {
    idCandidates: string[];
    nextProviderId?: string;
    webhookEventId: string;
    kind: 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';
    failedReason?: string;
  }) {
    if (input.idCandidates.length > 0) {
      const log = await prisma.notificationLog
        .findFirst({
          where: {
            OR: [
              { notificationId: { in: input.idCandidates } },
              { providerMessageId: { in: input.idCandidates } },
            ],
          },
        })
        .catch(() => null);

      if (log) {
        const currentRank = STATUS_RANK[log.status] || 0;
        const nextProviderId = input.nextProviderId || log.providerMessageId;

        if (input.kind === 'READ') {
          await prisma.notificationLog.update({
            where: { notificationId: log.notificationId },
            data: {
              status: 'READ',
              readAt: new Date(),
              deliveredAt: log.deliveredAt || new Date(),
              providerMessageId: nextProviderId,
              webhookEventId: input.webhookEventId,
              lastError: '',
            },
          });
        } else if (input.kind === 'DELIVERED') {
          await prisma.notificationLog.update({
            where: { notificationId: log.notificationId },
            data: {
              status: currentRank > STATUS_RANK.DELIVERED ? log.status : 'DELIVERED',
              deliveredAt: log.deliveredAt || new Date(),
              providerMessageId: nextProviderId,
              webhookEventId: input.webhookEventId,
              lastError: '',
            },
          });
        } else if (input.kind === 'SENT') {
          await prisma.notificationLog.update({
            where: { notificationId: log.notificationId },
            data: {
              status: currentRank > STATUS_RANK.SENT ? log.status : 'SENT',
              providerMessageId: nextProviderId,
              webhookEventId: input.webhookEventId,
            },
          });
        } else if (input.kind === 'FAILED') {
          await prisma.notificationLog.update({
            where: { notificationId: log.notificationId },
            data: {
              status: 'FAILED',
              failureCategory: 'SERVER_ERROR',
              lastError: String(input.failedReason || 'Provider delivery failure webhook').slice(0, 500),
              providerMessageId: nextProviderId,
              webhookEventId: input.webhookEventId,
            },
          });
        }
      }

      for (const cand of input.idCandidates) {
        await updateWhatsappMessageStatus({
          providerMessageId: cand,
          webhookEventId: input.webhookEventId,
          nextStatus: input.kind,
          errorDetail: input.failedReason,
        }).catch(() => null);
      }
    }
  }

  async function handleWatiWebhookRequest(req: Request, res: Response) {
    try {
      const rawBody =
        typeof (req as any).rawBody === 'string'
          ? (req as any).rawBody
          : JSON.stringify(req.body || {});
      const watiProvider = getActiveWhatsAppProvider('wati');
      const verified = watiProvider.verifyWebhook({
        rawBody,
        headers: req.headers as Record<string, string | string[] | undefined>,
        webhookToken: req.params?.webhookToken ? String(req.params.webhookToken) : '',
      });

      if (!verified.verified) {
        return res.status(401).json({
          error: 'Unauthorized WATI webhook request',
        });
      }

      const evt = normalizeWatiWebhookPayload(req.body);

      if (evt.webhookEventId) {
        const seenEvent = await prisma.notificationLog
          .findFirst({ where: { webhookEventId: evt.webhookEventId } })
          .catch(() => null);
        if (seenEvent) {
          return res.json({ ok: true, deduplicated: true, eventType: evt.eventType });
        }
      }

      if (evt.normalizedKind === 'INBOUND_MESSAGE' && evt.phone && isOptOutKeyword(evt.text)) {
        await recordOptOut(evt.phone, 'WATI_WEBHOOK_STOP', evt.text);
        return res.json({ ok: true, action: 'OPTED_OUT' });
      }

      // Correlate across localMessageId (NotificationLog.notificationId or providerMessageId)
      // plus whatsappMessageId and watiId for both legacy and _v2 events.
      const idCandidates = Array.from(
        new Set([evt.localMessageId, evt.whatsappMessageId, evt.watiId].filter(Boolean)),
      );
      if (idCandidates.length > 0) {
        const log = await prisma.notificationLog
          .findFirst({
            where: {
              OR: [
                { notificationId: { in: idCandidates } },
                { providerMessageId: { in: idCandidates } },
              ],
            },
          })
          .catch(() => null);

        if (log) {
          const currentRank = STATUS_RANK[log.status] || 0;
          const nextProviderId = evt.whatsappMessageId || log.providerMessageId || evt.watiId;

          if (evt.normalizedKind === 'READ') {
            await prisma.notificationLog.update({
              where: { notificationId: log.notificationId },
              data: {
                status: 'READ',
                readAt: new Date(),
                deliveredAt: log.deliveredAt || new Date(),
                providerMessageId: nextProviderId,
                webhookEventId: evt.webhookEventId,
                lastError: '',
              },
            });
          } else if (evt.normalizedKind === 'DELIVERED') {
            await prisma.notificationLog.update({
              where: { notificationId: log.notificationId },
              data: {
                status: currentRank > STATUS_RANK.DELIVERED ? log.status : 'DELIVERED',
                deliveredAt: log.deliveredAt || new Date(),
                providerMessageId: nextProviderId,
                webhookEventId: evt.webhookEventId,
                lastError: '',
              },
            });
          } else if (evt.normalizedKind === 'SENT') {
            await prisma.notificationLog.update({
              where: { notificationId: log.notificationId },
              data: {
                status: currentRank > STATUS_RANK.SENT ? log.status : 'SENT',
                providerMessageId: nextProviderId,
                webhookEventId: evt.webhookEventId,
              },
            });
          } else if (evt.normalizedKind === 'FAILED') {
            const combinedReason = [evt.failedCode ? `[${evt.failedCode}]` : '', evt.failedDetail]
              .filter(Boolean)
              .join(' ') || 'Provider delivery failure webhook';
            await prisma.notificationLog.update({
              where: { notificationId: log.notificationId },
              data: {
                status: 'FAILED',
                failureCategory: 'SERVER_ERROR',
                lastError: combinedReason.slice(0, 500),
                providerMessageId: nextProviderId,
                webhookEventId: evt.webhookEventId,
              },
            });
          }
        }
      }

      return res.json({ ok: true, received: true, eventType: evt.eventType });
    } catch {
      return res.status(500).json({ error: 'WATI webhook processing error' });
    }
  }

  // ── 1. Public WATI & Dedicated Meta Cloud API Webhook Receivers ──
  router.post('/webhooks/wati/:webhookToken', watiWebhookLimiter, handleWatiWebhookRequest);
  router.post('/webhooks/wati', watiWebhookLimiter, handleWatiWebhookRequest);

  // Meta Webhook Verification Challenge (GET /api/webhooks/meta)
  router.get('/webhooks/meta', (req: Request, res: Response) => {
    const mode = String(req.query['hub.mode'] || '').trim();
    const token = String(req.query['hub.verify_token'] || '').trim();
    const challenge = String(req.query['hub.challenge'] || '').trim();
    const expected = getMetaWebhookVerifyToken();

    if (mode !== 'subscribe' || !expected || !token || !challenge) {
      return res.status(403).send('Forbidden');
    }
    const a = Buffer.from(token, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(403).send('Forbidden');
    }
    return res.status(200).type('text/plain').send(challenge);
  });

  // Meta Webhook Delivery & Inbound Event Receiver (POST /api/webhooks/meta)
  router.post('/webhooks/meta', metaWebhookLimiter, async (req: Request, res: Response) => {
    try {
      const rawBody =
        typeof (req as any).rawBody === 'string'
          ? (req as any).rawBody
          : JSON.stringify(req.body || {});
      const metaProvider = getActiveWhatsAppProvider('meta');
      const verified = metaProvider.verifyWebhook({
        rawBody,
        headers: req.headers as Record<string, string | string[] | undefined>,
      });

      if (!verified.verified) {
        return res.status(401).json({ error: 'Unauthorized Meta webhook signature' });
      }

      const payload = (req.body || {}) as any;
      const entries: any[] = Array.isArray(payload.entry) ? payload.entry : [];
      let processedStatuses = 0;
      let processedMessages = 0;
      let deduplicatedCount = 0;

      for (const entry of entries) {
        const changes: any[] = Array.isArray(entry?.changes) ? entry.changes : [];
        for (const change of changes) {
          const val = change?.value || {};
          const statuses: any[] = Array.isArray(val.statuses) ? val.statuses : [];
          for (const st of statuses) {
            const wamid = String(st?.id || '').trim();
            const rawStatus = String(st?.status || '').trim().toLowerCase();
            if (!wamid || !rawStatus) continue;
            const webhookEventId = `META_STATUS:${wamid}:${rawStatus}:${st?.timestamp || ''}`.slice(0, 128);

            const seenLog = await prisma.notificationLog
              .findFirst({ where: { webhookEventId } })
              .catch(() => null);
            const seenMsg = await prisma.whatsappMessage
              .findFirst({ where: { webhookEventId } })
              .catch(() => null);
            if (seenLog || seenMsg) {
              deduplicatedCount += 1;
              continue;
            }

            let kind: 'SENT' | 'DELIVERED' | 'READ' | 'FAILED' | null = null;
            if (rawStatus === 'read') kind = 'READ';
            else if (rawStatus === 'delivered') kind = 'DELIVERED';
            else if (rawStatus === 'sent') kind = 'SENT';
            else if (rawStatus === 'failed') kind = 'FAILED';

            if (kind) {
              const errs: any[] = Array.isArray(st?.errors) ? st.errors : [];
              const failedReason = errs
                .map((e) => [e?.code ? `[${e.code}]` : '', e?.title || e?.message || ''].filter(Boolean).join(' '))
                .filter(Boolean)
                .join('; ');
              await applyMonotonicNotificationStatus({
                idCandidates: [wamid],
                nextProviderId: wamid,
                webhookEventId,
                kind,
                failedReason: failedReason || undefined,
              });
              processedStatuses += 1;
            }
          }

          const contacts: any[] = Array.isArray(val.contacts) ? val.contacts : [];
          const contactName = String(contacts[0]?.profile?.name || 'WhatsApp Guest');
          const messages: any[] = Array.isArray(val.messages) ? val.messages : [];
          for (const msg of messages) {
            const msgId = String(msg?.id || '').trim();
            const fromPhone = normalizeWhatsAppPhone(String(msg?.from || ''));
            if (!fromPhone) continue;

            const webhookEventId = `META_INBOUND:${msgId || `${fromPhone}:${msg?.timestamp || Date.now()}`}`.slice(
              0,
              128,
            );
            const interactiveId = String(msg?.interactive?.button_reply?.id || msg?.interactive?.list_reply?.id || '');
            const textBody = String(
              msg?.text?.body ||
                msg?.interactive?.button_reply?.title ||
                msg?.interactive?.list_reply?.title ||
                msg?.button?.text ||
                msg?.caption ||
                (msg?.type ? `[${msg.type}]` : ''),
            ).trim();

            if (isOptOutKeyword(textBody)) {
              await recordOptOut(fromPhone, 'META_WEBHOOK_STOP', textBody);
            }

            const inboundRes = await recordInboundMessage({
              phone: fromPhone,
              contactName,
              body: textBody,
              messageType: String(msg?.type || 'TEXT').toUpperCase(),
              provider: 'META',
              providerMessageId: msgId,
              webhookEventId,
              receivedAt: msg?.timestamp ? new Date(Number(msg.timestamp) * 1000) : new Date(),
            });

            if (inboundRes.deduplicated) {
              deduplicatedCount += 1;
              continue;
            }

            if (!isOptOutKeyword(textBody)) {
              await handleInboundCustomerSupportMessage({
                conversationId: inboundRes.conversationId,
                normalizedPhone: fromPhone,
                text: textBody,
                interactiveId,
              }).catch(() => null);
            }
            processedMessages += 1;
          }
        }
      }

      return res.status(200).json({
        ok: true,
        received: true,
        processedStatuses,
        processedMessages,
        deduplicatedCount,
      });
    } catch {
      return res.status(500).json({ error: 'Meta webhook processing error' });
    }
  });

  // ── 1b. WAAPI QR Webhook Receiver (Token-Authenticated, Deduplicated) ─────
  const waapiProvider = new WaapiQrWhatsAppProvider();
  const handleWaapiWebhook = async (req: Request, res: Response) => {
    try {
      const verified = waapiProvider.verifyWebhook({
        rawBody: JSON.stringify(req.body || {}),
        headers: req.headers,
        webhookToken: req.params?.webhookToken ? String(req.params.webhookToken) : '',
      });
      if (!verified.verified) {
        return res.status(401).json({ error: verified.reason || 'Unauthorized WAAPI webhook request' });
      }

      const db = getPrisma();
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const eventName = String(body.event || body.type || '').trim().toLowerCase();
      const data = (body.data && typeof body.data === 'object' ? body.data : body) as Record<string, any>;
      const msgObj = (data.message && typeof data.message === 'object' ? data.message : data) as Record<string, any>;
      const msgId = String(msgObj?.id?._serialized || msgObj?.id || data?.id || '').trim();

      if (eventName === 'message' && !msgObj.fromMe) {
        const rawFrom = String(msgObj.from || msgObj.author || data.from || '').replace(/@c\.us|@lid|@g\.us/gi, '');
        const fromPhone = normalizeWhatsAppPhone(rawFrom);
        const textBody = String(msgObj.body || msgObj.text || '').trim();
        const webhookEventId = `WAAPI_IN:${msgId || `${fromPhone}:${msgObj.timestamp || Date.now()}`}`.slice(0, 128);

        const dup = await db.whatsappMessage.findFirst({ where: { webhookEventId } }).catch(() => null);
        if (dup) {
          return res.status(200).json({ ok: true, deduplicated: true });
        }

        if (fromPhone) {
          if (isOptOutKeyword(textBody)) {
            await recordOptOut(fromPhone, 'WAAPI_WEBHOOK_STOP', textBody);
          }
          await recordInboundMessage({
            phone: fromPhone,
            contactName: String(data?.notifyName || msgObj?._data?.notifyName || ''),
            providerMessageId: msgId,
            webhookEventId,
            body: textBody || '[Media Message]',
            messageType: msgObj.hasMedia ? 'MEDIA' : 'TEXT',
            provider: 'WAAPI',
            rawPayload: body,
          });
        }
        return res.status(200).json({ ok: true, event: 'message', processed: true });
      }

      if (eventName === 'message_ack' && msgId) {
        const ackNum = Number(data.ack ?? msgObj.ack ?? -1);
        const mappedStatus =
          ackNum >= 3 ? 'READ' : ackNum === 2 ? 'DELIVERED' : ackNum === 1 ? 'SENT' : null;
        if (mappedStatus) {
          const webhookEventId = `WAAPI_ACK:${msgId}:${mappedStatus}`.slice(0, 128);
          const dup = await db.notificationLog.findFirst({ where: { webhookEventId } }).catch(() => null);
          if (dup) {
            return res.status(200).json({ ok: true, deduplicated: true });
          }
          await db.notificationLog.updateMany({
            where: { providerMessageId: msgId },
            data: { status: mappedStatus, webhookEventId },
          }).catch(() => {});
          await updateWhatsappMessageStatus({
            providerMessageId: msgId,
            nextStatus: mappedStatus,
            webhookEventId,
          }).catch(() => {});
        }
        return res.status(200).json({ ok: true, event: 'message_ack', mappedStatus });
      }

      return res.status(200).json({ ok: true, event: eventName || 'ignored' });
    } catch {
      return res.status(500).json({ error: 'WAAPI webhook processing error' });
    }
  };

  router.post('/webhooks/waapi/:webhookToken', metaWebhookLimiter, handleWaapiWebhook);
  router.post('/webhooks/waapi', metaWebhookLimiter, handleWaapiWebhook);

  // ── 1c. WAAPI Admin QR Controls & Unified 3-Channel Provider Health ───────
  router.get('/whatsapp/waapi/status', requireAuth, requirePermission('admin'), async (_req: AuthenticatedRequest, res: Response) => {
    const status = await waapiProvider.getSessionStatus();
    return res.json({ ok: true, status });
  });

  router.get('/whatsapp/waapi/qr', requireAuth, requirePermission('admin'), async (_req: AuthenticatedRequest, res: Response) => {
    const qr = await waapiProvider.getQrCode();
    return res.status(qr.ok ? 200 : 400).json(qr);
  });

  router.post('/whatsapp/waapi/reconnect', requireAuth, requirePermission('admin'), async (_req: AuthenticatedRequest, res: Response) => {
    const result = await waapiProvider.rebootInstance();
    return res.status(result.ok ? 200 : 502).json(result);
  });

  router.post('/whatsapp/waapi/test-send', requireAuth, requirePermission('admin'), async (req: AuthenticatedRequest, res: Response) => {
    const recipientPhone = String(req.body?.recipientPhone || '').trim();
    const text = String(req.body?.text || 'Giriraj City Garments WAAPI test message.').trim();
    const out = await waapiProvider.sendSessionMessage({ recipientPhone, text });
    return res.status(out.ok ? 200 : out.httpStatus || 502).json(out);
  });

  router.post('/whatsapp/waapi/send-document', requireAuth, requirePermission('admin'), async (req: AuthenticatedRequest, res: Response) => {
    const orderId = String(req.body?.orderId || '').trim();
    const recipientPhone = String(req.body?.recipientPhone || '').trim();
    const filename = String(req.body?.filename || `GCG-Document-${orderId || 'Order'}.pdf`).trim();
    const caption = String(req.body?.caption || 'Your Giriraj City Garments document is attached.').trim();
    const base64 = String(req.body?.pdfBase64 || '').trim();
    const docType = String(req.body?.docType || 'INVOICE_PDF').toUpperCase();

    if (!orderId || !recipientPhone || !base64) {
      return res.status(400).json({ error: 'orderId, recipientPhone, and pdfBase64 are required.' });
    }

    const db = getPrisma();
    const order = await db.order.findUnique({ where: { id: orderId } }).catch(() => null);
    if (!order) {
      return res.status(404).json({ error: 'Order not found for PDF document delivery.' });
    }

    const normPhone = normalizeWhatsAppPhone(recipientPhone);
    const idempotencyKey = `WAAPI_PDF:${docType}:${orderId}:${normPhone || 'NONE'}`.slice(0, 120);
    const existing = await db.notificationLog.findUnique({ where: { idempotencyKey } }).catch(() => null);
    if (existing) {
      return res.json({ ok: true, deduplicated: true, log: existing });
    }

    const sendRes = await waapiProvider.sendDocumentBase64({
      recipientPhone,
      base64,
      filename,
      caption,
    });

    const log = await db.notificationLog.create({
      data: {
        notificationId: `WA-PDF-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        channel: 'WHATSAPP',
        provider: 'WAAPI',
        eventType: docType,
        orderId,
        customerId: order.customerId || '',
        recipient: (normPhone || recipientPhone).slice(0, 64),
        templateName: docType,
        messageBody: `${caption} [${filename}]`,
        idempotencyKey,
        status: sendRes.ok ? 'SENT' : 'FAILED',
        providerMessageId: sendRes.providerMessageId || '',
        failureCategory: sendRes.failureCategory || '',
        attempts: 1,
        lastError: sendRes.errorMessage || '',
      },
    });

    return res.status(sendRes.ok ? 200 : sendRes.httpStatus || 502).json({
      ok: sendRes.ok,
      deduplicated: false,
      result: sendRes,
      log,
    });
  });

  router.get('/communication/providers/health', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    const verifySmtp = String(req.query?.verifySmtp || '') === 'true';
    const [waapiStatus, smtpHealth] = await Promise.all([
      waapiProvider.getSessionStatus(),
      getHostingerSmtpHealth(verifySmtp),
    ]);
    const smsHealth = getMsg91SmsHealth();
    return res.json({
      ok: true,
      architecture: {
        sms: 'MSG91',
        whatsapp: 'WAAPI_QR',
        email: 'HOSTINGER_SMTP',
      },
      sms: smsHealth,
      whatsapp: {
        ok: waapiStatus.state === 'CONNECTED',
        provider: 'WAAPI_QR',
        ...waapiStatus,
      },
      email: smtpHealth,
    });
  });

  // ── 2. ERP Admin WhatsApp Controls & Telemetry (RBAC Protected, Zero Secrets) ──
  router.get(
    '/erp/whatsapp/status',
    requireAuth,
    requirePermission('admin'),
    async (_req: AuthenticatedRequest, res: Response) => {
      try {
        const cfg = await getWhatsAppRuntimeConfig();
        const provider = getActiveWhatsAppProvider(cfg.activeProvider);
        const [
          grouped,
          recentFailures,
          logs,
          consentsCount,
          optedOutCount,
          costSummary,
          openInboxCount,
          unreadInboxCount,
          handoffCount,
        ] = await Promise.all([
          prisma.notificationLog.groupBy({
            by: ['status'],
            where: { channel: 'WHATSAPP' },
            _count: { status: true },
          }),
          prisma.notificationLog.findMany({
            where: { channel: 'WHATSAPP', status: { in: ['FAILED', 'SUPPRESSED'] } },
            orderBy: { createdAt: 'desc' },
            take: 15,
            select: {
              notificationId: true,
              eventType: true,
              orderId: true,
              status: true,
              failureCategory: true,
              lastError: true,
              createdAt: true,
            },
          }),
          prisma.notificationLog.findMany({
            where: { channel: 'WHATSAPP' },
            orderBy: { createdAt: 'desc' },
            take: 40,
          }),
          prisma.whatsappConsent.count(),
          prisma.whatsappConsent.count({ where: { optOutTimestamp: { not: null } } }),
          getWhatsAppCostSummary().catch(() => null),
          prisma.whatsappConversation.count({ where: { status: { in: ['OPEN', 'ASSIGNED', 'WAITING_FOR_CUSTOMER'] } } }),
          prisma.whatsappConversation.count({ where: { unreadCount: { gt: 0 } } }),
          prisma.whatsappConversation.count({ where: { humanHandoffPending: true } }),
        ]);

        const countsByStatus: Record<string, number> = {};
        for (const row of grouped) {
          countsByStatus[row.status] = row._count.status;
        }

        const watiUrlToken = String(process.env.WATI_WEBHOOK_URL_TOKEN || '').trim();
        const metaProvider = getActiveWhatsAppProvider('meta');
        const watiProvider = getActiveWhatsAppProvider('wati');
        const metaPhoneId = getMetaPhoneNumberId();

        res.json({
          ok: true,
          activeProvider: cfg.activeProvider,
          providerConfigured: provider.isConfigured(),
          metaGraphApiVersion: getMetaGraphApiVersion(),
          metaConfig: {
            configured: metaProvider.isConfigured(),
            apiVersion: getMetaGraphApiVersion(),
            phoneNumberId: metaPhoneId || 'Unconfigured',
            businessAccountId: getMetaBusinessAccountId() || 'Unconfigured',
            appSecretConfigured: Boolean(getMetaAppSecret()),
            verifyTokenConfigured: Boolean(getMetaWebhookVerifyToken()),
          },
          watiConfig: {
            configured: watiProvider.isConfigured(),
            channelNumber: getWatiChannelNumber() || 'Unconfigured',
            webhookTokenConfigured: watiUrlToken.length >= 32,
          },
          webhookSecretConfigured:
            cfg.activeProvider === 'wati'
              ? watiUrlToken.length >= 32
              : Boolean(getMetaAppSecret() && getMetaWebhookVerifyToken()),
          webhookAuthMechanism:
            cfg.activeProvider === 'wati' ? 'SECRET_URL_TOKEN' : 'X_HUB_SIGNATURE_256',
          sendingChannel:
            cfg.activeProvider === 'wati'
              ? getWatiChannelNumber() || 'Unconfigured'
              : metaPhoneId || 'Unconfigured',
          automationEnabled: cfg.automationEnabled,
          dryRun: cfg.dryRun,
          events: cfg.events,
          templates: Object.values(cfg.templates),
          countsByStatus,
          consentStats: {
            totalRecords: consentsCount,
            optedOutCount,
          },
          inboxStats: {
            openConversations: openInboxCount,
            unreadConversations: unreadInboxCount,
            humanHandoffPending: handoffCount,
          },
          costSummary,
          recentFailures,
          logs,
        });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to load WhatsApp automation status' });
      }
    },
  );

  router.put(
    '/erp/whatsapp/config',
    requireAuth,
    requirePermission('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const body = req.body || {};
        const current = await getWhatsAppRuntimeConfig();
        if (
          (body.activeProvider === 'meta' || body.activeProvider === 'wati') &&
          body.activeProvider !== current.activeProvider
        ) {
          if (String(req.user?.role || '').toUpperCase() !== 'SUPER_ADMIN') {
            return res.status(403).json({ error: 'Only SUPER_ADMIN may switch WhatsApp providers.' });
          }
          if (body.confirmProviderSwitch !== true) {
            return res.status(400).json({
              error:
                'Explicit confirmation (confirmProviderSwitch=true) is required to switch WhatsApp provider.',
            });
          }
        }
        const updated = await saveWhatsAppRuntimeConfig(
          {
            ...(body.activeProvider ? { activeProvider: body.activeProvider } : {}),
            confirmProviderSwitch: Boolean(body.confirmProviderSwitch),
            automationEnabled: body.automationEnabled,
            dryRun: body.dryRun,
            balanceReminderCooldownHours: body.balanceReminderCooldownHours,
            maxRetryAttempts: body.maxRetryAttempts,
            events: body.events,
            templates: body.templates,
          },
          req.user?.username || 'ADMIN',
        );
        res.json({ ok: true, config: updated });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to save WhatsApp config' });
      }
    },
  );

  router.get(
    '/erp/whatsapp/logs',
    requireAuth,
    requirePermission('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const statusFilter = String(req.query.status || '').trim();
        const orderIdFilter = String(req.query.orderId || '').trim();
        const logs = await prisma.notificationLog.findMany({
          where: {
            channel: 'WHATSAPP',
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(orderIdFilter ? { orderId: orderIdFilter } : {}),
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        });
        res.json({ ok: true, logs });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to list logs' });
      }
    },
  );

  router.post(
    '/erp/whatsapp/test-connection',
    requireAuth,
    requirePermission('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const cfg = await getWhatsAppRuntimeConfig();
        const target =
          req.body?.provider === 'meta' || req.body?.provider === 'wati'
            ? req.body.provider
            : cfg.activeProvider;
        const provider = getActiveWhatsAppProvider(target);
        const result = await provider.testConnection();
        const health = provider.getProviderHealth ? await provider.getProviderHealth() : null;
        res.json({ provider: target, ...result, ...(health ? { health } : {}) });
      } catch (err: any) {
        res.status(500).json({ ok: false, error: err?.message || 'Connection test error' });
      }
    },
  );

  router.post(
    '/erp/whatsapp/preview-template',
    requireAuth,
    requireStaff,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const eventType = String(req.body?.eventType || 'ORDER_CONFIRMATION') as WhatsAppAutomationEvent;
        const cfg = await getWhatsAppRuntimeConfig();
        const tpl = cfg.templates[eventType] || DEFAULT_GCG_TEMPLATE_REGISTRY.ORDER_CONFIRMATION;
        const params: TemplateParameterItem[] = Array.isArray(req.body?.parameters) ? req.body.parameters : [];
        let previewText = tpl.bodyPreview;
        for (const p of params) {
          previewText = previewText.replaceAll(`{{${p.name}}}`, String(p.value || ''));
        }
        res.json({
          ok: true,
          templateName: tpl.templateName,
          approved: tpl.approved,
          statusLabel: tpl.statusLabel,
          category: tpl.category,
          language: tpl.language,
          requiredParameters: tpl.parameters,
          previewText,
        });
      } catch (err: any) {
        res.status(400).json({ error: err?.message || 'Preview failed' });
      }
    },
  );

  router.post(
    '/erp/whatsapp/retry/:notificationId',
    requireAuth,
    requirePermission('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const result = await retryWhatsAppNotification(String(req.params.notificationId));
        res.json(result);
      } catch (err: any) {
        res.status(400).json({ error: err?.message || 'Retry failed' });
      }
    },
  );

  router.post(
    '/erp/whatsapp/resend',
    requireAuth,
    requirePermission('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { eventType, orderId, customerId, recipientPhone, parameters, resendWindowKey } = req.body || {};
        if (!eventType || !orderId || !recipientPhone) {
          return res.status(400).json({ error: 'eventType, orderId, and recipientPhone are required' });
        }
        const keySuffix = String(resendWindowKey || new Date().toISOString().slice(0, 16));
        const result = await dispatchWhatsAppAutomationEvent({
          eventType: eventType as WhatsAppAutomationEvent,
          orderId: String(orderId),
          customerId: customerId ? String(customerId) : undefined,
          recipientPhone: String(recipientPhone),
          transitionRef: `MANUAL_RESEND:${keySuffix}`,
          parameters: Array.isArray(parameters) ? parameters : [],
        });
        res.json(result);
      } catch (err: any) {
        res.status(400).json({ error: err?.message || 'Manual resend failed' });
      }
    },
  );

  router.get(
    '/erp/whatsapp/status-lookup/:notificationId',
    requireAuth,
    requirePermission('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const row = await prisma.notificationLog.findUnique({
          where: { notificationId: String(req.params.notificationId) },
        });
        if (!row) return res.status(404).json({ error: 'Notification not found' });
        if (!row.providerMessageId) {
          return res.json({ ok: true, localStatus: row.status, message: 'No provider message ID on record.' });
        }
        const provider = getActiveWhatsAppProvider(row.provider.toLowerCase() === 'wati' ? 'wati' : 'meta');
        const remote = await provider.getMessageStatus(row.providerMessageId, row.recipient);
        if (remote.found && remote.status !== row.status) {
          await prisma.notificationLog.update({
            where: { notificationId: row.notificationId },
            data: {
              status: remote.status,
              ...(remote.status === 'DELIVERED' ? { deliveredAt: new Date() } : {}),
              ...(remote.status === 'READ' ? { readAt: new Date(), deliveredAt: row.deliveredAt || new Date() } : {}),
            },
          });
        }
        res.json({ ok: true, localStatus: row.status, remote });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Status lookup failed' });
      }
    },
  );

  // ── 3. Front Desk & Customer Portal WhatsApp Consent Management ──────────
  router.get(
    '/erp/whatsapp/consent/:phone',
    requireAuth,
    requireStaff,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const consent = await getConsentByPhone(String(req.params.phone));
        res.json({
          ok: true,
          consented: Boolean(consent?.transactionalOptIn && !consent?.optOutTimestamp),
          consent: consent
            ? {
                normalizedPhone: consent.normalizedPhone,
                transactionalOptIn: consent.transactionalOptIn,
                marketingOptIn: consent.marketingOptIn,
                consentTimestamp: consent.consentTimestamp,
                consentSource: consent.consentSource,
                optOutTimestamp: consent.optOutTimestamp,
                optOutSource: consent.optOutSource,
                lastConsentUpdate: consent.lastConsentUpdate,
              }
            : null,
        });
      } catch (err: any) {
        res.status(400).json({ error: err?.message || 'Failed to read consent status' });
      }
    },
  );

  router.put(
    '/erp/whatsapp/consent',
    requireAuth,
    requireStaff,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { phone, customerId, transactionalOptIn, marketingOptIn, source } = req.body || {};
        if (!phone) return res.status(400).json({ error: 'phone is required' });
        const updated = await recordConsentUpdate({
          phone: String(phone),
          customerId: customerId ? String(customerId) : undefined,
          transactionalOptIn: Boolean(transactionalOptIn),
          marketingOptIn: Boolean(marketingOptIn),
          source: String(source || 'FRONT_DESK'),
        });
        res.json({ ok: true, consent: updated });
      } catch (err: any) {
        res.status(400).json({ error: err?.message || 'Failed to update consent' });
      }
    },
  );

  router.get(
    '/customer/whatsapp-consent',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const custId = req.user?.customerId || req.user?.userId;
        if (!custId) return res.status(401).json({ error: 'Customer authentication required' });
        const cust = await prisma.commerceCustomer.findUnique({
          where: { customerId: custId },
          select: { primaryPhone: true, customerId: true },
        });
        const phone = cust?.primaryPhone || '';
        const consent = phone ? await getConsentByPhone(phone) : null;
        res.json({
          ok: true,
          consent: consent
            ? {
                transactionalOptIn: consent.transactionalOptIn,
                marketingOptIn: consent.marketingOptIn,
                consentTimestamp: consent.consentTimestamp,
                optOutTimestamp: consent.optOutTimestamp,
              }
            : {
                transactionalOptIn: false,
                marketingOptIn: false,
                consentTimestamp: null,
                optOutTimestamp: null,
              },
        });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to fetch WhatsApp preferences' });
      }
    },
  );

  router.put(
    '/customer/whatsapp-consent',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const custId = req.user?.customerId || req.user?.userId;
        if (!custId) return res.status(401).json({ error: 'Customer authentication required' });
        const cust = await prisma.commerceCustomer.findUnique({
          where: { customerId: custId },
          select: { primaryPhone: true, customerId: true },
        });
        if (!cust?.primaryPhone) {
          return res.status(400).json({ error: 'No verified customer phone number found on account.' });
        }
        const updated = await recordConsentUpdate({
          phone: cust.primaryPhone,
          commerceCustomerId: cust.customerId,
          transactionalOptIn: Boolean(req.body?.transactionalOptIn),
          marketingOptIn: Boolean(req.body?.marketingOptIn),
          source: 'CUSTOMER_PORTAL',
        });
        res.json({
          ok: true,
          consent: {
            transactionalOptIn: updated.transactionalOptIn,
            marketingOptIn: updated.marketingOptIn,
            consentTimestamp: updated.consentTimestamp,
            optOutTimestamp: updated.optOutTimestamp,
          },
        });
      } catch (err: any) {
        res.status(400).json({ error: err?.message || 'Failed to update WhatsApp preferences' });
      }
    },
  );

  // ── 4. Native GCG ERP WhatsApp Support Inbox (/erp/whatsapp-inbox) ──────
  router.get(
    '/erp/whatsapp/inbox/conversations',
    requireAuth,
    requireStaff,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const filter = String(req.query.filter || 'all') as any;
        const search = String(req.query.search || '');
        const conversations = await listInboxConversations({
          filter,
          search,
          staffUserId: req.user?.userId,
        });
        res.json({ ok: true, conversations });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to list WhatsApp conversations' });
      }
    },
  );

  router.get(
    '/erp/whatsapp/inbox/conversations/:conversationId',
    requireAuth,
    requireStaff,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const detail = await getInboxConversationDetail(
          String(req.params.conversationId),
          String(req.user?.role || ''),
        );
        if (!detail) return res.status(404).json({ error: 'Conversation not found' });
        res.json({ ok: true, ...detail });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to load conversation detail' });
      }
    },
  );

  router.post(
    '/erp/whatsapp/inbox/conversations/:conversationId/reply',
    requireAuth,
    requireStaff,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const result = await sendInboxReply({
          conversationId: String(req.params.conversationId),
          mode: (req.body?.mode || 'TEXT') as any,
          text: String(req.body?.text || ''),
          templateName: req.body?.templateName,
          templateParams: Array.isArray(req.body?.templateParams) ? req.body.templateParams : [],
          mediaUrl: req.body?.mediaUrl,
          mediaFilename: req.body?.mediaFilename,
          staffUser: {
            userId: req.user?.userId || 'STAFF',
            fullName: req.user?.fullName,
            username: req.user?.username,
          },
        });
        res.json(result);
      } catch (err: any) {
        if (err instanceof InboxRuleError) {
          return res.status(err.statusCode).json({ error: err.message, code: err.code });
        }
        res.status(500).json({ error: err?.message || 'Failed to send reply' });
      }
    },
  );

  router.patch(
    '/erp/whatsapp/inbox/conversations/:conversationId',
    requireAuth,
    requireStaff,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const updated = await updateInboxConversationMeta({
          conversationId: String(req.params.conversationId),
          status: req.body?.status,
          assignedStaffId: req.body?.assignedStaffId,
          assignedStaffName: req.body?.assignedStaffName,
          assignedTeam: req.body?.assignedTeam,
          customerId: req.body?.customerId,
          escalateToManager: Boolean(req.body?.escalateToManager),
          clearHumanHandoff: Boolean(req.body?.clearHumanHandoff),
          markRead: Boolean(req.body?.markRead),
        });
        res.json({ ok: true, conversation: updated });
      } catch (err: any) {
        if (err instanceof InboxRuleError) {
          return res.status(err.statusCode).json({ error: err.message, code: err.code });
        }
        res.status(500).json({ error: err?.message || 'Failed to update conversation' });
      }
    },
  );

  // ── 5. WhatsApp Cost & Usage Dashboard ──────────────────────────────────
  router.get(
    '/erp/whatsapp/cost-summary',
    requireAuth,
    requirePermission('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const month = req.query.month ? String(req.query.month) : undefined;
        const [summary, rateCards] = await Promise.all([
          getWhatsAppCostSummary(month),
          listRateCards(),
        ]);
        res.json({ ok: true, summary, rateCards });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to load WhatsApp cost summary' });
      }
    },
  );

  router.put(
    '/erp/whatsapp/rate-cards',
    requireAuth,
    requirePermission('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        if (String(req.user?.role || '').toUpperCase() !== 'SUPER_ADMIN') {
          return res.status(403).json({ error: 'Only SUPER_ADMIN may modify WhatsApp rate cards.' });
        }
        const card = await upsertWhatsAppRateCard(req.body || {});
        res.json({ ok: true, rateCard: card });
      } catch (err: any) {
        res.status(400).json({ error: err?.message || 'Failed to save rate card' });
      }
    },
  );

  return router;
}
