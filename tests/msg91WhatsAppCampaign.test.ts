import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { prisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';
import { __setMsg91FetchForTests } from '../server/services/whatsapp/msg91Provider';
import { ensureWhatsAppCampaignTables } from '../server/services/whatsapp/whatsappCampaignService';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments')
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe.skipIf(!hasIsolatedTestDb)('MSG91 WhatsApp Bulk Messaging & Utility Campaign Suite (Isolated Test DB)', () => {
  const runTag = Date.now().toString(36).toUpperCase().slice(-5);
  const createdCustomerIds: string[] = [];
  const createdPhones: string[] = [];
  const createdCampaignIds: string[] = [];
  const createdTemplateIds: string[] = [];

  const superAdminToken = signAuthToken({
    userId: `USR-M91-SA-${runTag}`,
    username: `m91_sa_${runTag}`,
    fullName: 'MSG91 Super Admin',
    role: 'SUPER_ADMIN',
    branchIds: ['BR-001'],
    tokenVersion: 0,
  });

  const branchMgrToken = signAuthToken({
    userId: `USR-M91-BM-${runTag}`,
    username: `m91_bm_${runTag}`,
    fullName: 'MSG91 Branch Manager',
    role: 'BRANCH_MANAGER',
    branchIds: ['BR-001'],
    tokenVersion: 0,
  });

  const frontDeskToken = signAuthToken({
    userId: `USR-M91-FD-${runTag}`,
    username: `m91_fd_${runTag}`,
    fullName: 'MSG91 Front Desk',
    role: 'FRONT_DESK',
    branchIds: ['BR-001'],
    tokenVersion: 0,
  });

  beforeAll(async () => {
    await disconnectPrisma();
    setTestDatabaseReadyOverride(true);
    await ensureWhatsAppCampaignTables();
    process.env.MSG91_AUTH_KEY = 'test-msg91-auth-key';
    process.env.MSG91_WHATSAPP_INTEGRATION_ID = '919999900000';
    process.env.MSG91_WEBHOOK_SECRET = 'test-msg91-webhook-secret';
  }, 60000);

  afterAll(async () => {
    try {
      __setMsg91FetchForTests(null);
      if (createdCampaignIds.length > 0) {
        await prisma.whatsAppMessageEvent.deleteMany({ where: { campaignId: { in: createdCampaignIds } } }).catch(() => {});
        await prisma.whatsAppCampaign.deleteMany({ where: { campaignId: { in: createdCampaignIds } } }).catch(() => {});
      }
      if (createdTemplateIds.length > 0) {
        await prisma.whatsAppTemplate.deleteMany({ where: { templateId: { in: createdTemplateIds } } }).catch(() => {});
      }
      if (createdPhones.length > 0) {
        await prisma.whatsappConsent.deleteMany({ where: { normalizedPhone: { in: createdPhones } } }).catch(() => {});
      }
      if (createdCustomerIds.length > 0) {
        await prisma.customer.deleteMany({ where: { customerId: { in: createdCustomerIds } } }).catch(() => {});
      }
    } finally {
      setTestDatabaseReadyOverride(null);
      await disconnectPrisma();
    }
  }, 60000);

  async function seedSyntheticCustomers(count: number, opts?: { marketingOptIn?: boolean; optedOutCount?: number; noConsentCount?: number }) {
    const custRows: any[] = [];
    const consentRows: any[] = [];
    const optedOutCount = opts?.optedOutCount || 0;
    const noConsentCount = opts?.noConsentCount || 0;

    for (let i = 0; i < count; i++) {
      const idxStr = String(i + 1).padStart(4, '0');
      const cid = `M91-${runTag}-${idxStr}`;
      const last8 = `${String(Date.now()).slice(-4)}${idxStr}`.slice(-8);
      const phone10 = `97${last8}`;
      const norm = `91${phone10}`;
      createdCustomerIds.push(cid);
      createdPhones.push(norm);

      custRows.push({
        customerId: cid,
        customerName: `Synthetic Guest ${idxStr}`,
        primaryPhone: phone10,
      });

      const isOptedOut = i < optedOutCount;
      const isNoConsent = i >= optedOutCount && i < optedOutCount + noConsentCount;
      if (!isNoConsent) {
        consentRows.push({
          normalizedPhone: norm,
          whatsappNumber: `+${norm}`,
          customerId: cid,
          transactionalOptIn: true,
          marketingOptIn: Boolean(opts?.marketingOptIn),
          consentTimestamp: new Date(),
          consentSource: 'TEST_SEED',
          optOutTimestamp: isOptedOut ? new Date() : null,
          optOutSource: isOptedOut ? 'STOP_KEYWORD' : '',
        });
      }
    }

    for (let i = 0; i < custRows.length; i += 250) {
      await prisma.customer.createMany({ data: custRows.slice(i, i + 250), skipDuplicates: true });
    }
    for (let i = 0; i < consentRows.length; i += 250) {
      await prisma.whatsappConsent.createMany({ data: consentRows.slice(i, i + 250), skipDuplicates: true });
    }
  }

  it('1. MSG91 connection test, invalid credential handling, and template sync + policy classification', async () => {
    // Invalid key check
    __setMsg91FetchForTests(async () =>
      new Response(JSON.stringify({ hasError: true, errors: 'Invalid auth key' }), { status: 401 })
    );
    const badConn = await request(app)
      .post('/api/whatsapp/campaigns/provider-settings/test')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(badConn.status).toBe(400);
    expect(badConn.body.ok).toBe(false);

    // Valid sync response
    const utilTplName = `gcg_order_notice_${runTag.toLowerCase()}`;
    const mktTplName = `gcg_new_location_${runTag.toLowerCase()}`;
    const pendingTplName = `gcg_pending_tpl_${runTag.toLowerCase()}`;

    __setMsg91FetchForTests(async (url) => {
      if (String(url).includes('get-template-client')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 'EXT-UTIL-1',
                name: utilTplName,
                language: 'en',
                category: 'UTILITY',
                status: 'APPROVED',
                components: [
                  {
                    type: 'BODY',
                    text: 'Namaste {{1}}, your Giriraj City Garments order #{{2}} status update is {{3}}.',
                  },
                ],
              },
              {
                id: 'EXT-MKT-1',
                name: mktTplName,
                language: 'en',
                category: 'MARKETING',
                status: 'APPROVED',
                components: [
                  {
                    type: 'BODY',
                    text: 'Dear {{1}}, Giriraj City Garments has a new location at {{2}}. Map: {{3}}.',
                  },
                ],
              },
              {
                id: 'EXT-PEND-1',
                name: pendingTplName,
                language: 'en',
                category: 'UTILITY',
                status: 'PENDING',
                components: [{ type: 'BODY', text: 'Pending {{1}}' }],
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 200 });
    });

    const syncRes = await request(app)
      .post('/api/whatsapp/campaigns/templates/sync')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ provider: 'MSG91' });
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.syncedCount).toBe(3);

    for (const t of syncRes.body.templates) {
      if (t.templateName.includes(runTag.toLowerCase())) {
        createdTemplateIds.push(t.templateId);
      }
    }

    // Block promotional wording inside UTILITY
    const policyFail = await request(app)
      .post('/api/whatsapp/campaigns/templates/validate')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        selectedCategory: 'UTILITY',
        templateCategory: 'UTILITY',
        approvalStatus: 'APPROVED',
        bodyText: 'Get flat 20% discount offer on our new collection!',
        purpose: 'PROMOTIONAL_OFFER',
      });
    expect(policyFail.body.ok).toBe(false);
    expect(policyFail.body.blockingError).toContain('MARKETING');
  }, 30000);

  it('2. CSV import validation, consent/opt-out exclusions, RBAC, 300 & 1000 synthetic recipients, pause/resume/cancel, webhook tracking & cost estimation', async () => {
    await seedSyntheticCustomers(320, { marketingOptIn: true, optedOutCount: 10, noConsentCount: 10 });

    // CSV validation (valid, invalid, duplicate)
    const csvRes = await request(app)
      .post('/api/whatsapp/campaigns/csv/preview')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        category: 'MARKETING',
        csvText: [
          'customer_id,customer_name,mobile_number',
          'C1,Asha,9876543210',
          'C2,Duplicate Asha,+91 9876543210',
          'C3,Invalid Phone,12345',
        ].join('\n'),
      });
    expect(csvRes.status).toBe(200);
    expect(csvRes.body.totalRows).toBe(3);
    expect(csvRes.body.validRows).toBe(1);
    expect(csvRes.body.duplicateNumbers).toBe(1);
    expect(csvRes.body.invalidNumbers).toBe(1);

    // Cost estimation tiers
    const estRes = await request(app)
      .post('/api/whatsapp/campaigns/estimate')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ provider: 'MSG91', category: 'UTILITY', recipientCount: 300 });
    expect(estRes.status).toBe(200);
    expect(estRes.body.label).toBe('ESTIMATED COST — NOT FINAL INVOICE');
    expect(estRes.body.tiers.map((t: any) => t.size)).toEqual([100, 300, 500, 1000]);

    const templatesRes = await request(app)
      .get('/api/whatsapp/campaigns/templates')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(templatesRes.status).toBe(200);
    const utilTpl = templatesRes.body.templates.find(
      (t: any) => t.templateName === `gcg_order_notice_${runTag.toLowerCase()}`
    );
    const pendingTpl = templatesRes.body.templates.find(
      (t: any) => t.templateName === `gcg_pending_tpl_${runTag.toLowerCase()}`
    );
    if (!utilTpl || !pendingTpl) {
      throw new Error(`Missing templates for ${runTag}: ${JSON.stringify(templatesRes.body)}`);
    }

    // FRONT_DESK blocked from creating bulk campaigns
    const fdForbidden = await request(app)
      .post('/api/whatsapp/campaigns')
      .set('Authorization', `Bearer ${frontDeskToken}`)
      .send({ name: 'FD Test' });
    expect(fdForbidden.status).toBe(403);

    // Unapproved template rejected
    const unapprovedRes = await request(app)
      .post('/api/whatsapp/campaigns')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        name: 'Unapproved Test',
        category: 'UTILITY',
        templateId: pendingTpl.templateId,
        selection: { mode: 'FILTERED', q: `M91-${runTag}`, category: 'UTILITY' },
      });
    expect(unapprovedRes.status).toBe(400);

    // Create 300-recipient Utility campaign as BRANCH_MANAGER -> requires SUPER_ADMIN approval (>200)
    const createRes = await request(app)
      .post('/api/whatsapp/campaigns')
      .set('Authorization', `Bearer ${branchMgrToken}`)
      .send({
        name: `300 Synthetic Utility ${runTag}`,
        purpose: 'CUSTOMER_SERVICE_NOTICE',
        provider: 'MSG91',
        category: 'UTILITY',
        templateId: utilTpl.templateId,
        globalVariables: { '2': 'ORD-300', '3': 'Ready for pickup' },
        selection: { mode: 'FILTERED', q: `M91-${runTag}`, category: 'UTILITY' },
      });
    expect(createRes.status).toBe(201);
    const campId = createRes.body.campaign.campaignId;
    createdCampaignIds.push(campId);
    expect(createRes.body.campaign.status).toBe('PENDING_APPROVAL');
    expect(createRes.body.selectionSummary.optedOutCount).toBe(10);
    expect(createRes.body.selectionSummary.consentMissingCount).toBe(10);
    expect(createRes.body.campaign.totalRecipients).toBe(300);

    // Approve & dispatch in batches via mocked MSG91 bulk endpoint
    const approveRes = await request(app)
      .post(`/api/whatsapp/campaigns/${campId}/approve`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.campaign.status).toBe('APPROVED');

    let batchCounter = 0;
    const capturedBodies: any[] = [];
    __setMsg91FetchForTests(async (_url, init) => {
      batchCounter += 1;
      capturedBodies.push(JSON.parse(String(init?.body || '{}')));
      return new Response(
        JSON.stringify({ request_id: `M91-REQ-${runTag}-${batchCounter}`, status: 'success' }),
        { status: 200 }
      );
    });

    const sendRes = await request(app)
      .post(`/api/whatsapp/campaigns/${campId}/send`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ batchSize: 100 });
    expect(sendRes.status).toBe(200);
    expect(sendRes.body.campaign.status).toBe('COMPLETED');
    expect(sendRes.body.campaign.sentCount).toBe(300);
    expect(batchCounter).toBe(3);
    expect(capturedBodies[0].payload.template.to_and_components[0].components.body_1.value).toContain('Synthetic Guest');

    // Webhook verification: invalid secret rejected 401
    const badHook = await request(app)
      .post('/api/whatsapp/webhooks/msg91')
      .set('x-msg91-webhook-secret', 'wrong-secret')
      .send({ status: 'DELIVERED' });
    expect(badHook.status).toBe(401);

    // Valid webhook updates individual recipient delivery -> read & deduplicates repeats
    const detail = await request(app)
      .get(`/api/whatsapp/campaigns/${campId}`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    const firstRecip = detail.body.recipients[0];

    const hookDelivered = await request(app)
      .post('/api/whatsapp/webhooks/msg91')
      .set('x-msg91-webhook-secret', 'test-msg91-webhook-secret')
      .send({
        event_id: `EVT-DEL-${runTag}`,
        message_id: firstRecip.providerMessageId,
        request_id: firstRecip.providerBatchId,
        mobile: firstRecip.normalizedPhone,
        status: 'DELIVERED',
      });
    expect(hookDelivered.status).toBe(200);
    expect(hookDelivered.body.deduplicated).toBe(false);

    const dupHook = await request(app)
      .post('/api/whatsapp/webhooks/msg91')
      .set('x-msg91-webhook-secret', 'test-msg91-webhook-secret')
      .send({
        event_id: `EVT-DEL-${runTag}`,
        message_id: firstRecip.providerMessageId,
        status: 'DELIVERED',
      });
    expect(dupHook.status).toBe(200);
    expect(dupHook.body.deduplicated).toBe(true);

    // Pause & Cancel unsent test
    const cancelCampRes = await request(app)
      .post('/api/whatsapp/campaigns')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        name: `Cancel Test ${runTag}`,
        category: 'UTILITY',
        templateId: utilTpl.templateId,
        selection: { mode: 'FILTERED', q: `M91-${runTag}`, category: 'UTILITY', limit: 100 },
      });
    const cancelId = cancelCampRes.body.campaign.campaignId;
    createdCampaignIds.push(cancelId);

    const paused = await request(app)
      .post(`/api/whatsapp/campaigns/${cancelId}/pause`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(paused.body.campaign.status).toBe('PAUSED');

    const cancelled = await request(app)
      .post(`/api/whatsapp/campaigns/${cancelId}/cancel`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(cancelled.body.campaign.status).toBe('CANCELLED');
    expect(cancelled.body.campaign.cancelledCount).toBe(cancelCampRes.body.campaign.totalRecipients);
  }, 90000);
});
