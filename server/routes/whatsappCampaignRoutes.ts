import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { getPrisma } from '../prisma';
import {
  AuthenticatedRequest,
  requireAuth,
  requireStaff,
} from '../middleware/auth';
import { Msg91WhatsAppProvider } from '../services/whatsapp/msg91Provider';
import {
  CampaignServiceError,
  createCampaign,
  ensureWhatsAppCampaignTables,
  estimateCampaignCost,
  handleMsg91WebhookPayload,
  previewImportedContacts,
  processCampaignBatches,
  refreshCampaignCounters,
  selectEligibleCustomers,
  syncTemplatesFromProvider,
  validateTemplateClassification,
} from '../services/whatsapp/whatsappCampaignService';
import { getWhatsAppCostSummary, listRateCards } from '../services/whatsapp/whatsappCostService';
import { getWhatsAppRuntimeConfig } from '../services/whatsapp/whatsappConfig';

const msg91Provider = new Msg91WhatsAppProvider();

const BULK_CREATE_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'BRANCH_MANAGER']);
const ADMIN_APPROVE_ROLES = new Set(['SUPER_ADMIN', 'OWNER']);

export function createWhatsAppCampaignRouter(isDbConnected: () => boolean): Router {
  const router = Router();

  const noCache = (_req: Request, res: Response, next: () => void) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    next();
  };

  // ── 1. DASHBOARD SUMMARY (AUTOMATED VS BULK) ───────────────────────────────
  router.get('/whatsapp/campaigns/dashboard', requireAuth, requireStaff, noCache, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      await ensureWhatsAppCampaignTables();
      const [
        autoLogs,
        campaigns,
        failedAutoLogs,
        failedRecipients,
        templates,
        costSummary,
      ] = await Promise.all([
        getPrisma().notificationLog.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
        getPrisma().whatsAppCampaign.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
        getPrisma().notificationLog.findMany({
          where: { status: 'FAILED' },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
        getPrisma().whatsAppCampaignRecipient.findMany({
          where: { status: { in: ['FAILED', 'UNKNOWN'] } },
          orderBy: { updatedAt: 'desc' },
          take: 50,
        }),
        getPrisma().whatsAppTemplate.findMany({ orderBy: { updatedAt: 'desc' }, take: 100 }),
        getWhatsAppCostSummary().catch(() => null),
      ]);

      return res.json({
        ok: true,
        automatedStats: {
          totalRecent: autoLogs.length,
          sentOrDelivered: autoLogs.filter((l) => ['SENT', 'DELIVERED', 'READ', 'ACCEPTED'].includes(l.status)).length,
          failed: failedAutoLogs.length,
        },
        bulkStats: {
          totalCampaigns: campaigns.length,
          runningOrQueued: campaigns.filter((c) => ['RUNNING', 'QUEUED', 'SCHEDULED'].includes(c.status)).length,
          totalSent: campaigns.reduce((s, c) => s + Number(c.sentCount || 0), 0),
          totalDelivered: campaigns.reduce((s, c) => s + Number(c.deliveredCount || 0), 0),
          totalRead: campaigns.reduce((s, c) => s + Number(c.readCount || 0), 0),
          totalFailed: campaigns.reduce((s, c) => s + Number(c.failedCount || 0), 0),
        },
        automatedLogs: autoLogs,
        campaigns,
        failedMessages: {
          automated: failedAutoLogs,
          campaignRecipients: failedRecipients,
        },
        templates,
        costSummary,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load Customer Communication dashboard' });
    }
  });

  // ── 2. CUSTOMER SELECTION & EXCLUSION SUMMARY ──────────────────────────────
  router.post('/whatsapp/campaigns/customers/preview', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const summary = await selectEligibleCustomers(req.body || {});
      return res.json({ ok: true, ...summary });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to preview eligible customers' });
    }
  });

  // ── 3. CSV / EXCEL CONTACT IMPORT PREVIEW ──────────────────────────────────
  router.post('/whatsapp/campaigns/csv/preview', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const csvText = String(req.body?.csvText || '');
      const category = req.body?.category === 'MARKETING' ? 'MARKETING' : 'UTILITY';
      const preview = await previewImportedContacts(csvText, category);
      return res.json({ ok: true, ...preview });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to preview CSV import' });
    }
  });

  // ── 4. TEMPLATES LIST, SYNC & POLICY CHECK ─────────────────────────────────
  router.get('/whatsapp/campaigns/templates', requireAuth, requireStaff, noCache, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      await ensureWhatsAppCampaignTables();
      const templates = await getPrisma().whatsAppTemplate.findMany({
        orderBy: [{ approvalStatus: 'asc' }, { templateName: 'asc' }],
      });
      return res.json({ ok: true, templates });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load templates' });
    }
  });

  router.post('/whatsapp/campaigns/templates/sync', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!BULK_CREATE_ROLES.has(req.user!.role)) {
      return res.status(403).json({ error: 'Not authorized to sync templates.' });
    }
    try {
      const result = await syncTemplatesFromProvider(
        String(req.body?.provider || 'MSG91'),
        req.user!.fullName || req.user!.username
      );
      return res.json(result);
    } catch (err: any) {
      if (err instanceof CampaignServiceError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      return res.status(500).json({ error: err?.message || 'Failed to sync templates' });
    }
  });

  router.post('/whatsapp/campaigns/templates/validate', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    const check = validateTemplateClassification({
      selectedCategory: req.body?.selectedCategory || 'UTILITY',
      templateCategory: req.body?.templateCategory || 'UTILITY',
      approvalStatus: req.body?.approvalStatus || 'APPROVED',
      bodyText: String(req.body?.bodyText || ''),
      purpose: req.body?.purpose,
    });
    return res.json({ ok: check.valid, ...check });
  });

  // ── 5. COST ESTIMATION ─────────────────────────────────────────────────────
  router.post('/whatsapp/campaigns/estimate', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      const estimate = await estimateCampaignCost({
        provider: String(req.body?.provider || 'MSG91'),
        category: req.body?.category || 'UTILITY',
        recipientCount: Number(req.body?.recipientCount || 0),
      });
      return res.json({ ok: true, ...estimate });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to estimate campaign cost' });
    }
  });

  // ── 6. COST REPORTS & PROVIDER SETTINGS ────────────────────────────────────
  router.get('/whatsapp/campaigns/cost-report', requireAuth, requireStaff, noCache, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      await ensureWhatsAppCampaignTables();
      const [campaigns, rateCards, summary] = await Promise.all([
        getPrisma().whatsAppCampaign.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
        listRateCards(),
        getWhatsAppCostSummary().catch(() => null),
      ]);
      const utilityCount = campaigns
        .filter((c) => c.category === 'UTILITY')
        .reduce((s, c) => s + Number(c.sentCount || 0), 0);
      const marketingCount = campaigns
        .filter((c) => c.category === 'MARKETING')
        .reduce((s, c) => s + Number(c.sentCount || 0), 0);
      const estimatedTotalInr = campaigns.reduce((s, c) => s + Number(c.estimatedTotalInr || 0), 0);

      return res.json({
        ok: true,
        label: 'ESTIMATED COST — NOT FINAL INVOICE',
        utilityCount,
        marketingCount,
        estimatedTotalInr: Number(estimatedTotalInr.toFixed(4)),
        rateCards,
        campaigns,
        summary,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load cost report' });
    }
  });

  router.get('/whatsapp/campaigns/provider-settings', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!ADMIN_APPROVE_ROLES.has(req.user!.role)) {
      return res.status(403).json({ error: 'Only SUPER_ADMIN or OWNER can view provider configuration.' });
    }
    const cfg = await getWhatsAppRuntimeConfig().catch(() => null);
    return res.json({
      ok: true,
      activeOrderAutomationProvider: cfg?.activeProvider || 'meta',
      msg91Configured: msg91Provider.isConfigured(),
      msg91IntegrationIdMasked: process.env.MSG91_WHATSAPP_INTEGRATION_ID
        ? `****${String(process.env.MSG91_WHATSAPP_INTEGRATION_ID).slice(-4)}`
        : 'NOT_SET',
      webhookPath: '/api/whatsapp/webhooks/msg91',
      webhookSecretConfigured: Boolean(process.env.MSG91_WEBHOOK_SECRET),
    });
  });

  router.post('/whatsapp/campaigns/provider-settings/test', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!ADMIN_APPROVE_ROLES.has(req.user!.role)) {
      return res.status(403).json({ error: 'Only SUPER_ADMIN or OWNER can test provider credentials.' });
    }
    const result = await msg91Provider.testConnection();
    return res.status(result.ok ? 200 : 400).json(result);
  });

  // ── 7. CAMPAIGN CRUD & LIFECYCLE ───────────────────────────────────────────
  router.get('/whatsapp/campaigns', requireAuth, requireStaff, noCache, async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      await ensureWhatsAppCampaignTables();
      const campaigns = await getPrisma().whatsAppCampaign.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      return res.json({ ok: true, campaigns });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to list campaigns' });
    }
  });

  router.get('/whatsapp/campaigns/:campaignId', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    try {
      await ensureWhatsAppCampaignTables();
      const campaignId = String(req.params.campaignId);
      const [campaign, recipients] = await Promise.all([
        getPrisma().whatsAppCampaign.findUnique({ where: { campaignId } }),
        getPrisma().whatsAppCampaignRecipient.findMany({
          where: { campaignId },
          orderBy: { createdAt: 'asc' },
          take: 2000,
        }),
      ]);
      if (!campaign) return res.status(404).json({ error: 'Campaign not found' });
      return res.json({ ok: true, campaign, recipients });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load campaign detail' });
    }
  });

  router.post('/whatsapp/campaigns', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!BULK_CREATE_ROLES.has(req.user!.role)) {
      return res.status(403).json({ error: 'Role is not permitted to create bulk WhatsApp campaigns.' });
    }
    try {
      const result = await createCampaign({
        ...req.body,
        actor: req.user!,
      });
      return res.status(201).json({ ok: true, ...result });
    } catch (err: any) {
      if (err instanceof CampaignServiceError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      return res.status(500).json({ error: err?.message || 'Failed to create campaign' });
    }
  });

  router.post('/whatsapp/campaigns/:campaignId/approve', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!ADMIN_APPROVE_ROLES.has(req.user!.role)) {
      return res.status(403).json({ error: 'Only SUPER_ADMIN or OWNER can approve campaigns.' });
    }
    const campaignId = String(req.params.campaignId);
    const updated = await getPrisma().whatsAppCampaign.update({
      where: { campaignId },
      data: {
        status: 'APPROVED',
        approvedBy: req.user!.fullName || req.user!.username,
        approvedAt: new Date(),
      },
    });
    await getPrisma().activityLog.create({
      data: {
        actorName: req.user!.fullName || req.user!.username,
        actorRole: req.user!.role,
        entityType: 'WHATSAPP_CAMPAIGN',
        entityId: campaignId,
        action: 'APPROVE_CAMPAIGN',
      },
    }).catch(() => {});
    return res.json({ ok: true, campaign: updated });
  });

  router.post('/whatsapp/campaigns/:campaignId/send', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    if (!BULK_CREATE_ROLES.has(req.user!.role)) {
      return res.status(403).json({ error: 'Role is not permitted to send bulk campaigns.' });
    }
    try {
      const campaignId = String(req.params.campaignId);
      const campaign = await processCampaignBatches(campaignId, {
        batchSize: req.body?.batchSize,
        dryRun: Boolean(req.body?.dryRun),
      });
      await getPrisma().activityLog.create({
        data: {
          actorName: req.user!.fullName || req.user!.username,
          actorRole: req.user!.role,
          entityType: 'WHATSAPP_CAMPAIGN',
          entityId: campaignId,
          action: 'SEND_CAMPAIGN',
          detailsJson: { dryRun: Boolean(req.body?.dryRun), status: campaign?.status },
        },
      }).catch(() => {});
      return res.json({ ok: true, campaign });
    } catch (err: any) {
      if (err instanceof CampaignServiceError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      return res.status(500).json({ error: err?.message || 'Failed to process campaign' });
    }
  });

  router.post('/whatsapp/campaigns/:campaignId/pause', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!BULK_CREATE_ROLES.has(req.user!.role)) return res.status(403).json({ error: 'Forbidden' });
    const campaignId = String(req.params.campaignId);
    const updated = await getPrisma().whatsAppCampaign.update({
      where: { campaignId },
      data: { status: 'PAUSED' },
    });
    return res.json({ ok: true, campaign: updated });
  });

  router.post('/whatsapp/campaigns/:campaignId/resume', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!BULK_CREATE_ROLES.has(req.user!.role)) return res.status(403).json({ error: 'Forbidden' });
    const campaignId = String(req.params.campaignId);
    await getPrisma().whatsAppCampaign.update({
      where: { campaignId },
      data: { status: 'APPROVED' },
    });
    const campaign = await processCampaignBatches(campaignId, {
      batchSize: req.body?.batchSize,
      dryRun: Boolean(req.body?.dryRun),
    });
    return res.json({ ok: true, campaign });
  });

  router.post('/whatsapp/campaigns/:campaignId/cancel', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!BULK_CREATE_ROLES.has(req.user!.role)) return res.status(403).json({ error: 'Forbidden' });
    const campaignId = String(req.params.campaignId);
    await getPrisma().whatsAppCampaignRecipient.updateMany({
      where: { campaignId, status: { in: ['QUEUED', 'PROCESSING'] } },
      data: { status: 'CANCELLED' },
    });
    await getPrisma().whatsAppCampaign.update({
      where: { campaignId },
      data: { status: 'CANCELLED' },
    });
    const campaign = await refreshCampaignCounters(campaignId);
    return res.json({ ok: true, campaign });
  });

  router.post('/whatsapp/campaigns/:campaignId/retry-failed', requireAuth, requireStaff, noCache, async (req: AuthenticatedRequest, res: Response) => {
    if (!BULK_CREATE_ROLES.has(req.user!.role)) return res.status(403).json({ error: 'Forbidden' });
    const campaignId = String(req.params.campaignId);
    // Retry ONLY safe FAILED rows (never UNKNOWN or already SENT/DELIVERED/READ)
    await getPrisma().whatsAppCampaignRecipient.updateMany({
      where: { campaignId, status: 'FAILED' },
      data: { status: 'QUEUED', failureReason: '' },
    });
    const campaign = await processCampaignBatches(campaignId, {
      batchSize: req.body?.batchSize,
      dryRun: Boolean(req.body?.dryRun),
    });
    return res.json({ ok: true, campaign });
  });

  // ── 8. MSG91 DELIVERY WEBHOOK ──────────────────────────────────────────────
  router.post('/whatsapp/webhooks/msg91', async (req: Request, res: Response) => {
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const rawBody = JSON.stringify(req.body || {});
    const verification = msg91Provider.verifyWebhook({
      rawBody,
      headers: req.headers,
    });
    if (!verification.verified) {
      return res.status(401).json({ error: verification.reason || 'Webhook verification failed' });
    }
    try {
      const result = await handleMsg91WebhookPayload(req.body);
      return res.status(200).json(result);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Webhook processing error' });
    }
  });

  return router;
}
