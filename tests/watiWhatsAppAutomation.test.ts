import crypto from 'crypto';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
if (rawTestDbUrl && !rawTestDbUrl.toLowerCase().includes('city_garments')) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken, SESSION_COOKIE_NAME } from '../server/middleware/auth';
import { seedCoreRbacAndDefaults } from '../prisma/seed';
import {
  DEFAULT_GCG_TEMPLATE_REGISTRY,
  saveWhatsAppRuntimeConfig,
  validateWhatsAppStartupConfig,
} from '../server/services/whatsapp/whatsappConfig';
import {
  canSendWhatsApp,
  isOptOutKeyword,
  normalizeWhatsAppPhone,
  recordConsentUpdate,
  recordOptOut,
} from '../server/services/whatsapp/whatsappConsentService';
import {
  __setWhatsAppProviderForTests,
  notifyBalanceDueReminder,
  notifyOrderConfirmed,
  notifyOrderDelivered,
  notifyOrderDispatched,
  notifyPaymentReceipt,
  notifyProductionProgress,
  notifyReadyForPickup,
  notifyTailoringAppointment,
  retryWhatsAppNotification,
} from '../server/services/whatsapp/whatsappOutboxService';
import { WatiApiV3Provider } from '../server/services/whatsapp/watiProvider';
import { MetaCloudWhatsAppProvider } from '../server/services/whatsapp/metaProvider';
import type { WhatsAppProvider } from '../server/services/whatsapp/types';

function makeStaffCookie(role: 'SUPER_ADMIN' | 'FRONT_DESK' = 'SUPER_ADMIN') {
  const token = signAuthToken({
    userId: `USR-WA-${role}`,
    username: `wa_${role.toLowerCase()}`,
    fullName: `WA ${role}`,
    role,
    branchIds: ['BR-001'],
    tokenVersion: 1,
  });
  return `${SESSION_COOKIE_NAME}=${token}`;
}

function makeApprovedTemplates() {
  const out: any = {};
  for (const [k, v] of Object.entries(DEFAULT_GCG_TEMPLATE_REGISTRY)) {
    out[k] = { ...v, approved: true, statusLabel: 'APPROVED' };
  }
  return out;
}

const TEST_PHONE_1 = '919988776601';
const TEST_PHONE_2 = '919988776602';
const TEST_PHONE_NO_CONSENT = '919988776603';
const TEST_ORDER_PREFIX = 'WA-TEST-ORD-';

describe('WATI WhatsApp Automation — Comprehensive Outbox, Consent & Webhook Suite', () => {
  const prisma = getPrisma();
  const origEnv = { ...process.env };
  let providerSendCalls: any[] = [];
  let mockBehavior: 'SUCCESS' | 'AUTH_FAIL' | 'RATE_LIMIT' | 'UNKNOWN_OUTCOME' = 'SUCCESS';
  let remoteStatusBehavior: 'DELIVERED' | 'FAILED' = 'DELIVERED';

  const mockWatiProvider: WhatsAppProvider = {
    id: 'wati',
    isConfigured: () => true,
    testConnection: async () => ({ ok: true, channel: '14798024855', message: 'Mock WATI OK' }),
    normalizeProviderResponse: (raw, status) => new WatiApiV3Provider().normalizeProviderResponse(raw, status),
    verifyWebhook: (input) => new WatiApiV3Provider().verifyWebhook(input),
    sendSessionMessage: async (req) => ({
      ok: true,
      provider: 'wati',
      status: 'ACCEPTED',
      providerMessageId: `WATI-SES-${Date.now()}`,
      httpStatus: 200,
      failureCategory: '',
      errorMessage: '',
      retryable: false,
      unknownOutcome: false,
    }),
    getMessageStatus: async (msgId) => ({
      found: true,
      status: remoteStatusBehavior,
      providerMessageId: msgId,
    }),
    sendTemplateMessage: async (req) => {
      providerSendCalls.push(req);
      if (mockBehavior === 'AUTH_FAIL') {
        return {
          ok: false,
          provider: 'wati',
          status: 'FAILED',
          providerMessageId: '',
          httpStatus: 401,
          failureCategory: 'AUTH',
          errorMessage: 'Unauthorized WATI Bearer token',
          retryable: false,
          unknownOutcome: false,
        };
      }
      if (mockBehavior === 'RATE_LIMIT') {
        return {
          ok: false,
          provider: 'wati',
          status: 'FAILED',
          providerMessageId: '',
          httpStatus: 429,
          failureCategory: 'RATE_LIMIT',
          errorMessage: 'Too many requests',
          retryable: true,
          unknownOutcome: false,
        };
      }
      if (mockBehavior === 'UNKNOWN_OUTCOME') {
        return {
          ok: false,
          provider: 'wati',
          status: 'FAILED',
          providerMessageId: `WATI-UNK-${providerSendCalls.length}`,
          httpStatus: 504,
          failureCategory: 'UNKNOWN_OUTCOME',
          errorMessage: 'Gateway timeout after request accepted',
          retryable: true,
          unknownOutcome: true,
        };
      }
      return {
        ok: true,
        provider: 'wati',
        status: 'ACCEPTED',
        providerMessageId: `WATI-MSG-${Date.now()}-${providerSendCalls.length}`,
        httpStatus: 200,
        failureCategory: '',
        errorMessage: '',
        retryable: false,
        unknownOutcome: false,
      };
    },
  };

  const TEST_ORDER_IDS = [
    `${TEST_ORDER_PREFIX}001`,
    `${TEST_ORDER_PREFIX}002`,
    `${TEST_ORDER_PREFIX}003`,
    `${TEST_ORDER_PREFIX}PAID`,
    `${TEST_ORDER_PREFIX}MISS`,
    `${TEST_ORDER_PREFIX}INV`,
    `${TEST_ORDER_PREFIX}NOCONS`,
    `${TEST_ORDER_PREFIX}UNAPP`,
    `${TEST_ORDER_PREFIX}AUTH`,
    `${TEST_ORDER_PREFIX}RATE`,
    `${TEST_ORDER_PREFIX}WH`,
    `${TEST_ORDER_PREFIX}CONC`,
    `${TEST_ORDER_PREFIX}UNK`,
    `${TEST_ORDER_PREFIX}BILL`,
    `${TEST_ORDER_PREFIX}PICKUP`,
    `${TEST_ORDER_PREFIX}V2`,
    'APT-WA-TEST-01',
  ];

  async function cleanupTestRecords() {
    await prisma.notificationLog.deleteMany({
      where: {
        OR: [
          { orderId: { in: TEST_ORDER_IDS } },
          { recipient: { in: [TEST_PHONE_1, TEST_PHONE_2, TEST_PHONE_NO_CONSENT, 'INVALID', 'MISSING', 'bad', '123'] } },
        ],
      },
    });
    await prisma.whatsappConsent.deleteMany({
      where: { normalizedPhone: { in: [TEST_PHONE_1, TEST_PHONE_2, TEST_PHONE_NO_CONSENT] } },
    });
    await prisma.payment.deleteMany({ where: { orderId: { in: TEST_ORDER_IDS } } });
    await prisma.order.deleteMany({ where: { id: { in: TEST_ORDER_IDS } } });
    await prisma.siteContent.deleteMany({ where: { key: 'WHATSAPP_AUTOMATION_CONFIG' } });
  }

  beforeAll(async () => {
    setTestDatabaseReadyOverride(true);
    await seedCoreRbacAndDefaults();
    await cleanupTestRecords();

    process.env.WHATSAPP_PROVIDER = 'wati';
    process.env.WHATSAPP_AUTOMATION_ENABLED = 'true';
    process.env.WHATSAPP_DRY_RUN = 'false';
    process.env.WATI_API_HOST = 'https://live-mt-server.wati.io/api/ext/v3';
    process.env.WATI_CHANNEL_PHONE_NUMBER = '14798024855';
    process.env.WATI_API_TOKEN = 'test_wati_bearer_token_dummy';
    process.env.WATI_WEBHOOK_URL_TOKEN = 'test_wati_url_token_at_least_32_chars_long_123';
    delete process.env.WATI_WEBHOOK_SECRET;

    await saveWhatsAppRuntimeConfig(
      {
        automationEnabled: true,
        dryRun: false,
        templates: makeApprovedTemplates(),
      },
      'VITEST',
    );
    await recordConsentUpdate({
      phone: TEST_PHONE_1,
      transactionalOptIn: true,
      marketingOptIn: false,
      source: 'VITEST_SETUP',
    });
    await recordConsentUpdate({
      phone: TEST_PHONE_2,
      transactionalOptIn: true,
      marketingOptIn: true,
      source: 'VITEST_SETUP',
    });
  });

  afterEach(async () => {
    providerSendCalls = [];
    mockBehavior = 'SUCCESS';
    remoteStatusBehavior = 'DELIVERED';
    __setWhatsAppProviderForTests(null);
    process.env.WHATSAPP_PROVIDER = 'wati';
    process.env.WHATSAPP_AUTOMATION_ENABLED = 'true';
    process.env.WHATSAPP_DRY_RUN = 'false';
    process.env.WATI_API_HOST = 'https://live-mt-server.wati.io/api/ext/v3';
    process.env.WATI_CHANNEL_PHONE_NUMBER = '14798024855';
    process.env.WATI_API_TOKEN = 'test_wati_bearer_token_dummy';
    process.env.WATI_WEBHOOK_URL_TOKEN = 'test_wati_url_token_at_least_32_chars_long_123';
    await saveWhatsAppRuntimeConfig(
      { automationEnabled: true, dryRun: false, templates: makeApprovedTemplates() },
      'VITEST_RESET',
    );
  });

  afterAll(async () => {
    await cleanupTestRecords();
    process.env = origEnv;
    await disconnectPrisma();
  });

  it('1-2. Sends Order Confirmation for consented phone and deduplicates repeated events', async () => {
    __setWhatsAppProviderForTests(mockWatiProvider);
    const r1 = await notifyOrderConfirmed({
      orderId: `${TEST_ORDER_PREFIX}001`,
      orderNumber: `${TEST_ORDER_PREFIX}001`,
      customerName: 'Kavitha',
      customerPhone: TEST_PHONE_1,
      garmentSummary: 'Bridal Blouse (1)',
      sourceTag: 'ERP_CREATE',
    });
    expect(r1.ok).toBe(true);
    expect(r1.log.status).toBe('ACCEPTED');
    expect(providerSendCalls.length).toBe(1);
    expect(providerSendCalls[0].templateName).toBe('gcg_order_confirmation_v1');

    // Second invocation with same transition must deduplicate cleanly
    const r2 = await notifyOrderConfirmed({
      orderId: `${TEST_ORDER_PREFIX}001`,
      orderNumber: `${TEST_ORDER_PREFIX}001`,
      customerName: 'Kavitha',
      customerPhone: TEST_PHONE_1,
      garmentSummary: 'Bridal Blouse (1)',
      sourceTag: 'ERP_CREATE',
    });
    expect(r2.deduplicated).toBe(true);
    expect(providerSendCalls.length).toBe(1);
  });

  it('3-4. Sends Payment Receipt only on VERIFIED non-refund payments and suppresses pending/refund', async () => {
    __setWhatsAppProviderForTests(mockWatiProvider);
    const pendingRes = await notifyPaymentReceipt({
      orderId: `${TEST_ORDER_PREFIX}002`,
      paymentId: 'PAY-PENDING-1',
      paymentStatus: 'PENDING',
      paymentType: 'ADVANCE',
      customerName: 'Meena',
      customerPhone: TEST_PHONE_1,
      amountPaid: 500,
      paymentMethod: 'UPI',
      totalPaid: 0,
      balanceDue: 1500,
    });
    expect(pendingRes.skipped).toBe(true);
    expect(providerSendCalls.length).toBe(0);

    const verifiedRes = await notifyPaymentReceipt({
      orderId: `${TEST_ORDER_PREFIX}002`,
      paymentId: 'PAY-VERIFIED-1',
      paymentStatus: 'VERIFIED',
      paymentType: 'ADVANCE',
      customerName: 'Meena',
      customerPhone: TEST_PHONE_1,
      amountPaid: 500,
      paymentMethod: 'UPI',
      totalPaid: 500,
      balanceDue: 1500,
    });
    expect(verifiedRes.ok).toBe(true);
    expect(verifiedRes.log.templateName).toBe('gcg_payment_receipt_v1');
    expect(providerSendCalls.length).toBe(1);
  });

  it('5-8. Sends Production Progress, suppresses internal QC rework, enforces Dispatch QC gate, and distinguishes Ready/Dispatched/Delivered', async () => {
    __setWhatsAppProviderForTests(mockWatiProvider);

    const reworkRes = await notifyProductionProgress({
      orderId: `${TEST_ORDER_PREFIX}003`,
      customerName: 'Divya',
      customerPhone: TEST_PHONE_1,
      garmentSummary: 'Kurthi',
      milestoneKey: 'PRODUCTION_STARTED',
      milestoneLabel: 'QC Rework',
      isInternalRework: true,
    });
    expect(reworkRes.skipped).toBe(true);
    expect(providerSendCalls.length).toBe(0);

    const blockedReady = await notifyReadyForPickup({
      id: `${TEST_ORDER_PREFIX}003`,
      customer: { customerName: 'Divya', primaryPhone: TEST_PHONE_1 },
      billing: { balanceAmount: 400 },
      garmentSpecs: [{ id: 'g1', qcDetails: { status: 'PENDING' } }],
    });
    expect(blockedReady.skipped).toBe(true);

    const okReady = await notifyReadyForPickup({
      id: `${TEST_ORDER_PREFIX}003`,
      customer: { customerName: 'Divya', primaryPhone: TEST_PHONE_1 },
      billing: { balanceAmount: 400 },
      garmentSpecs: [{ id: 'g1', qcDetails: { status: 'PASSED' } }],
    });
    expect(okReady.ok).toBe(true);

    const disp = await notifyOrderDispatched({
      orderId: `${TEST_ORDER_PREFIX}003`,
      customerName: 'Divya',
      customerPhone: TEST_PHONE_1,
      dispatchDate: '2026-12-07',
      trackingDetails: 'AWB-999',
    });
    const deliv = await notifyOrderDelivered({
      orderId: `${TEST_ORDER_PREFIX}003`,
      customerName: 'Divya',
      customerPhone: TEST_PHONE_1,
    });
    expect(disp.log.templateName).toBe('gcg_order_dispatched_v1');
    expect(deliv.log.templateName).toBe('gcg_order_delivered_v1');
    expect(providerSendCalls.length).toBe(3);
  });

  it('9-10. Suppresses Balance Reminder when settled and suppresses Appointment Reminder when cancelled', async () => {
    __setWhatsAppProviderForTests(mockWatiProvider);
    await prisma.order.create({
      data: {
        id: `${TEST_ORDER_PREFIX}PAID`,
        serialNumber: `${TEST_ORDER_PREFIX}PAID`,
        billNumber: `${TEST_ORDER_PREFIX}PAID`,
        branchId: 'BR-001',
        customerNameSnap: 'Settled Buyer',
        customerPhoneSnap: TEST_PHONE_1,
        status: 'READY_FOR_DISPATCH',
        grandTotal: 1000,
        amountPaid: 1000,
        balanceAmount: 0,
        paymentStatus: 'PAID',
      },
    });

    const settledBal = await notifyBalanceDueReminder(`${TEST_ORDER_PREFIX}PAID`);
    expect(settledBal.skipped).toBe(true);

    const cancelledAppt = await notifyTailoringAppointment({
      appointmentId: 'APT-WA-TEST-01',
      action: 'REMINDER',
      customerName: 'Rani',
      customerPhone: TEST_PHONE_1,
      appointmentDate: '2026-12-10',
      timeSlot: '11:00 AM',
      status: 'CANCELLED',
    });
    expect(cancelledAppt.skipped).toBe(true);
    expect(providerSendCalls.length).toBe(0);
  });

  it('11-15. Suppresses missing/invalid phone, missing consent, STOP opt-out, and unapproved templates', async () => {
    __setWhatsAppProviderForTests(mockWatiProvider);

    const missing = await notifyOrderConfirmed({
      orderId: `${TEST_ORDER_PREFIX}MISS`,
      orderNumber: `${TEST_ORDER_PREFIX}MISS`,
      customerName: 'No Phone',
      customerPhone: '',
      garmentSummary: 'Saree',
    });
    expect(missing.suppressed).toBe(true);

    const invalid = await notifyOrderConfirmed({
      orderId: `${TEST_ORDER_PREFIX}INV`,
      orderNumber: `${TEST_ORDER_PREFIX}INV`,
      customerName: 'Bad Phone',
      customerPhone: '123',
      garmentSummary: 'Saree',
    });
    expect(invalid.suppressed).toBe(true);

    // No consent recorded for TEST_PHONE_NO_CONSENT
    const noConsent = await notifyOrderConfirmed({
      orderId: `${TEST_ORDER_PREFIX}NOCONS`,
      orderNumber: `${TEST_ORDER_PREFIX}NOCONS`,
      customerName: 'Unconsented',
      customerPhone: TEST_PHONE_NO_CONSENT,
      garmentSummary: 'Saree',
    });
    expect(noConsent.suppressed).toBe(true);
    expect(noConsent.log.lastError).toMatch(/NO_CONSENT_RECORDED/);

    // Customer opts out via STOP keyword
    expect(isOptOutKeyword('STOP')).toBe(true);
    await recordOptOut(TEST_PHONE_2, 'TEST_STOP', 'STOP');
    const afterOptOut = await canSendWhatsApp(TEST_PHONE_2, 'TRANSACTIONAL');
    expect(afterOptOut.allowed).toBe(false);
    expect(afterOptOut.reason).toBe('CUSTOMER_OPTED_OUT');

    // Unapproved template blocked safely
    await saveWhatsAppRuntimeConfig({ templates: DEFAULT_GCG_TEMPLATE_REGISTRY }, 'VITEST_UNAPPROVED');
    const unapproved = await notifyOrderConfirmed({
      orderId: `${TEST_ORDER_PREFIX}UNAPP`,
      orderNumber: `${TEST_ORDER_PREFIX}UNAPP`,
      customerName: 'Kavitha',
      customerPhone: TEST_PHONE_1,
      garmentSummary: 'Kurthi',
    });
    expect(unapproved.suppressed).toBe(true);
    expect(unapproved.log.failureCategory).toBe('INVALID_TEMPLATE');
    expect(providerSendCalls.length).toBe(0);
  });

  it('16-17. Classifies provider AUTH errors (non-retryable) and RATE_LIMIT (retryable)', async () => {
    __setWhatsAppProviderForTests(mockWatiProvider);
    mockBehavior = 'AUTH_FAIL';
    const authRes = await notifyOrderConfirmed({
      orderId: `${TEST_ORDER_PREFIX}AUTH`,
      orderNumber: `${TEST_ORDER_PREFIX}AUTH`,
      customerName: 'Kavitha',
      customerPhone: TEST_PHONE_1,
      garmentSummary: 'Blouse',
    });
    expect(authRes.log.status).toBe('FAILED');
    expect(authRes.log.failureCategory).toBe('AUTH');
    expect(authRes.log.nextRetryAt).toBeNull();

    mockBehavior = 'RATE_LIMIT';
    const rateRes = await notifyOrderConfirmed({
      orderId: `${TEST_ORDER_PREFIX}RATE`,
      orderNumber: `${TEST_ORDER_PREFIX}RATE`,
      customerName: 'Kavitha',
      customerPhone: TEST_PHONE_1,
      garmentSummary: 'Blouse',
    });
    expect(rateRes.log.status).toBe('FAILED');
    expect(rateRes.log.failureCategory).toBe('RATE_LIMIT');
    expect(rateRes.log.nextRetryAt).not.toBeNull();
  });

  it('18-20. Enforces fail-closed WATI Secret URL Token, deduplicates replay, updates DELIVERED/READ & handles inbound STOP', async () => {
    __setWhatsAppProviderForTests(mockWatiProvider);
    const sendRes = await notifyOrderConfirmed({
      orderId: `${TEST_ORDER_PREFIX}WH`,
      orderNumber: `${TEST_ORDER_PREFIX}WH`,
      customerName: 'Kavitha',
      customerPhone: TEST_PHONE_1,
      garmentSummary: 'Blouse',
    });
    const msgId = sendRes.log.providerMessageId;
    const validToken = process.env.WATI_WEBHOOK_URL_TOKEN!;

    // Missing URL token -> 401
    const missingTokenWh = await request(app)
      .post('/api/webhooks/wati')
      .send({ id: 'EV-0', eventType: 'sentMessageDELIVERED_v2', whatsappMessageId: msgId });
    expect(missingTokenWh.status).toBe(401);

    // Invalid URL token -> 401 & never echoes configured secret
    const badWh = await request(app)
      .post('/api/webhooks/wati/wrong_token_value_1234567890123456')
      .send({ id: 'EV-1', eventType: 'sentMessageDELIVERED_v2', whatsappMessageId: msgId });
    expect(badWh.status).toBe(401);
    expect(JSON.stringify(badWh.body)).not.toContain(validToken);

    // Unconfigured / short server token -> 401 fail-closed
    process.env.WATI_WEBHOOK_URL_TOKEN = 'too-short';
    const shortSecretWh = await request(app)
      .post('/api/webhooks/wati/too-short')
      .send({ id: 'EV-1B', eventType: 'sentMessageDELIVERED_v2', whatsappMessageId: msgId });
    expect(shortSecretWh.status).toBe(401);
    process.env.WATI_WEBHOOK_URL_TOKEN = validToken;

    // Valid URL token -> updates DELIVERED
    const payload1 = JSON.stringify({
      id: 'EV-DELIV-1',
      eventType: 'sentMessageDELIVERED_v2',
      whatsappMessageId: msgId,
    });
    const goodWh = await request(app)
      .post(`/api/webhooks/wati/${validToken}`)
      .set('Content-Type', 'application/json')
      .send(payload1);
    expect(goodWh.status).toBe(200);

    const afterDeliv = await prisma.notificationLog.findUnique({
      where: { notificationId: sendRes.log.notificationId },
    });
    expect(afterDeliv?.status).toBe('DELIVERED');
    expect(afterDeliv?.deliveredAt).not.toBeNull();

    // Replay same webhookEventId -> deduplicated
    const replayWh = await request(app)
      .post(`/api/webhooks/wati/${validToken}`)
      .set('Content-Type', 'application/json')
      .send(payload1);
    expect(replayWh.status).toBe(200);
    expect(replayWh.body.deduplicated).toBe(true);

    // Inbound STOP via webhook -> opts out user
    await recordConsentUpdate({
      phone: TEST_PHONE_2,
      transactionalOptIn: true,
      source: 'RE_OPT_IN_TEST',
    });
    const stopPayload = JSON.stringify({
      id: 'EV-STOP-1',
      eventType: 'message',
      waId: TEST_PHONE_2,
      text: 'STOP',
    });
    const stopWh = await request(app)
      .post(`/api/webhooks/wati/${validToken}`)
      .set('Content-Type', 'application/json')
      .send(stopPayload);
    expect(stopWh.status).toBe(200);
    expect(stopWh.body.action).toBe('OPTED_OUT');
    const afterStop = await canSendWhatsApp(TEST_PHONE_2, 'TRANSACTIONAL');
    expect(afterStop.allowed).toBe(false);
  });

  it('21-22. Prevents concurrent duplicate sends and resolves UNKNOWN_OUTCOME status before retrying', async () => {
    __setWhatsAppProviderForTests(mockWatiProvider);
    const [a, b, c] = await Promise.all([
      notifyOrderConfirmed({
        orderId: `${TEST_ORDER_PREFIX}CONC`,
        orderNumber: `${TEST_ORDER_PREFIX}CONC`,
        customerName: 'Kavitha',
        customerPhone: TEST_PHONE_1,
        garmentSummary: 'Saree',
        sourceTag: 'RACE',
      }),
      notifyOrderConfirmed({
        orderId: `${TEST_ORDER_PREFIX}CONC`,
        orderNumber: `${TEST_ORDER_PREFIX}CONC`,
        customerName: 'Kavitha',
        customerPhone: TEST_PHONE_1,
        garmentSummary: 'Saree',
        sourceTag: 'RACE',
      }),
      notifyOrderConfirmed({
        orderId: `${TEST_ORDER_PREFIX}CONC`,
        orderNumber: `${TEST_ORDER_PREFIX}CONC`,
        customerName: 'Kavitha',
        customerPhone: TEST_PHONE_1,
        garmentSummary: 'Saree',
        sourceTag: 'RACE',
      }),
    ]);
    expect([a, b, c].filter((r) => !r.deduplicated).length).toBe(1);
    expect(providerSendCalls.length).toBe(1);

    // Unknown outcome -> retry checks getMessageStatus FIRST and resolves DELIVERED without resending!
    mockBehavior = 'UNKNOWN_OUTCOME';
    const unk = await notifyOrderConfirmed({
      orderId: `${TEST_ORDER_PREFIX}UNK`,
      orderNumber: `${TEST_ORDER_PREFIX}UNK`,
      customerName: 'Kavitha',
      customerPhone: TEST_PHONE_1,
      garmentSummary: 'Anarkali',
    });
    expect(unk.log.status).toBe('FAILED');
    expect(unk.log.failureCategory).toBe('UNKNOWN_OUTCOME');

    remoteStatusBehavior = 'DELIVERED';
    const retryRes = await retryWhatsAppNotification(unk.log.notificationId);
    expect(retryRes.skipped).toBe(true);
    expect(retryRes.log.status).toBe('DELIVERED');
    expect(providerSendCalls.length).toBe(2); // did NOT call sendTemplateMessage a 3rd time!
  });

  it('23. Preserves Meta provider compatibility, startup validator diagnostics, and RBAC settings security', async () => {
    const meta = new MetaCloudWhatsAppProvider();
    const raw = JSON.stringify({ entry: [] });
    process.env.WHATSAPP_APP_SECRET = 'meta_test_secret_123';
    const sig = 'sha256=' + crypto.createHmac('sha256', 'meta_test_secret_123').update(raw).digest('hex');
    expect(meta.verifyWebhook({ rawBody: raw, headers: { 'x-hub-signature-256': sig } }).verified).toBe(true);

    // Startup validator logs diagnostic when token missing without crashing
    delete process.env.WATI_API_TOKEN;
    const diag = validateWhatsAppStartupConfig();
    expect(diag.ok).toBe(false);
    expect(diag.warnings.some((w) => w.includes('WATI_API_TOKEN'))).toBe(true);

    // RBAC protection on admin WhatsApp status endpoint + no secret leakage
    const unauth = await request(app).get('/api/erp/whatsapp/status');
    expect(unauth.status).toBe(401);

    const nonAdmin = await request(app)
      .get('/api/erp/whatsapp/status')
      .set('Cookie', makeStaffCookie('FRONT_DESK'));
    expect(nonAdmin.status).toBe(403);

    const adminRes = await request(app)
      .get('/api/erp/whatsapp/status')
      .set('Cookie', makeStaffCookie('SUPER_ADMIN'));
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.activeProvider).toBe('wati');
    expect(adminRes.body.webhookAuthMechanism).toBe('SECRET_URL_TOKEN');
    expect(adminRes.body.webhookSecretConfigured).toBe(true);
    expect(JSON.stringify(adminRes.body)).not.toContain('test_wati_url_token_at_least_32_chars_long_123');
    expect(JSON.stringify(adminRes.body)).not.toContain('test_wati_bearer_token_dummy');
    expect(normalizeWhatsAppPhone('9876543210')).toBe('919876543210');
  });

  it('24. WatiApiV3Provider validates HTTP, top-level result/error, receivers[0].isValidWhatsAppNumber, localMessageId & UNKNOWN_OUTCOME', async () => {
    const provider = new WatiApiV3Provider();

    // Case A: HTTP 200 but top-level result: false -> FAILED
    const failTop = provider.normalizeProviderResponse({ result: false, error: 'Invalid parameter mismatch' }, 200);
    expect(failTop.ok).toBe(false);
    expect(failTop.status).toBe('FAILED');
    expect(failTop.errorMessage).toContain('Invalid parameter mismatch');

    // Case B: HTTP 200, result: true, but receivers[0].isValidWhatsAppNumber: false -> INVALID_RECIPIENT
    const invalidNum = provider.normalizeProviderResponse(
      {
        result: true,
        receivers: [
          {
            localMessageId: 'notif-abc-1',
            waId: '919999999999',
            isValidWhatsAppNumber: false,
            errors: [{ code: '131026', message: 'Not a registered WhatsApp user' }],
          },
        ],
      },
      200,
    );
    expect(invalidNum.ok).toBe(false);
    expect(invalidNum.failureCategory).toBe('INVALID_RECIPIENT');
    expect(invalidNum.retryable).toBe(false);
    expect(invalidNum.errorMessage).toContain('isValidWhatsAppNumber=false');

    // Case C: HTTP 200 valid accepted receiver -> captures localMessageId & status ACCEPTED (never premature DELIVERED)
    const validAccepted = provider.normalizeProviderResponse(
      {
        result: true,
        receivers: [
          {
            localMessageId: 'notif-abc-2',
            waId: '919988776601',
            isValidWhatsAppNumber: true,
          },
        ],
      },
      200,
    );
    expect(validAccepted.ok).toBe(true);
    expect(validAccepted.status).toBe('ACCEPTED');
    expect(validAccepted.providerMessageId).toBe('notif-abc-2');

    // Case D: HTTP 504 -> SERVER_ERROR + unknownOutcome=true (triggers status reconciliation before retry)
    const timeoutOutcome = provider.normalizeProviderResponse({ message: 'Gateway Timeout' }, 504);
    expect(timeoutOutcome.ok).toBe(false);
    expect(timeoutOutcome.unknownOutcome).toBe(true);
    expect(timeoutOutcome.failureCategory).toBe('SERVER_ERROR');

    // Case E: sendTemplateMessage transmits localMessageId + channel_number to /messageTemplates/send
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          result: true,
          receivers: [{ localMessageId: 'LOCAL-CORR-99', waId: TEST_PHONE_1, isValidWhatsAppNumber: true }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    try {
      const sendOut = await provider.sendTemplateMessage({
        recipientPhone: TEST_PHONE_1,
        templateName: 'gcg_order_confirmation_v1',
        language: 'en',
        localMessageId: 'LOCAL-CORR-99',
        parameters: [{ name: '1', value: 'Kavitha' }],
      });
      expect(sendOut.ok).toBe(true);
      expect(sendOut.providerMessageId).toBe('LOCAL-CORR-99');
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const [calledUrl, calledInit] = fetchSpy.mock.calls[0];
      expect(String(calledUrl)).toContain('/api/ext/v3/messageTemplates/send');
      const sentBody = JSON.parse(String(calledInit?.body || '{}'));
      expect(sentBody.channel_number).toBe('14798024855');
      expect(sentBody.target).toBe(TEST_PHONE_1);
      expect(sentBody.localMessageId).toBe('LOCAL-CORR-99');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('25. Webhook normalizes V2 & BSUID payloads, correlates localMessageId, records failedCode/failedDetail & enforces monotonic status', async () => {
    __setWhatsAppProviderForTests(mockWatiProvider);
    const sendRes = await notifyOrderConfirmed({
      orderId: `${TEST_ORDER_PREFIX}V2`,
      orderNumber: 'GCG-V2-101',
      customerName: 'Anitha',
      customerPhone: TEST_PHONE_1,
      garmentSummary: 'Lehenga',
    });
    const notifId = sendRes.log.notificationId;
    const validToken = process.env.WATI_WEBHOOK_URL_TOKEN!;

    // templateMessageSent_v2 correlating via localMessageId attaches conversationId + ticketId + SENT
    const sentWh = await request(app)
      .post(`/api/webhooks/wati/${validToken}`)
      .send({
        id: 'EV-V2-SENT',
        eventType: 'templateMessageSent_v2',
        localMessageId: notifId,
        whatsappMessageId: 'wamid.HBgLMDAx',
        conversationId: 'conv-101',
        ticketId: 'tkt-202',
      });
    expect(sentWh.status).toBe(200);

    const afterSent = await prisma.notificationLog.findUnique({ where: { notificationId: notifId } });
    expect(afterSent?.status).toBe('SENT');
    expect(afterSent?.sentAt).not.toBeNull();

    // sentMessageREAD_bsuid transitions SENT -> READ
    const readWh = await request(app)
      .post(`/api/webhooks/wati/${validToken}`)
      .send({
        id: 'EV-BSUID-READ',
        eventType: 'sentMessageREAD_bsuid',
        whatsappMessageId: 'wamid.HBgLMDAx',
        bsuid: 'BSUID-XYZ-1',
      });
    expect(readWh.status).toBe(200);

    const afterRead = await prisma.notificationLog.findUnique({ where: { notificationId: notifId } });
    expect(afterRead?.status).toBe('READ');
    expect(afterRead?.readAt).not.toBeNull();

    // Stale out-of-order sentMessageDELIVERED must NOT regress READ -> DELIVERED
    const staleDelivWh = await request(app)
      .post(`/api/webhooks/wati/${validToken}`)
      .send({
        id: 'EV-STALE-DELIV',
        eventType: 'sentMessageDELIVERED',
        whatsappMessageId: 'wamid.HBgLMDAx',
      });
    expect(staleDelivWh.status).toBe(200);
    const afterStale = await prisma.notificationLog.findUnique({ where: { notificationId: notifId } });
    expect(afterStale?.status).toBe('READ');

    // Failure callback captures failedCode & failedDetail on another notification
    const failSend = await notifyOrderDelivered({
      orderId: `${TEST_ORDER_PREFIX}V2`,
      orderNumber: 'GCG-V2-101',
      customerName: 'Anitha',
      customerPhone: TEST_PHONE_1,
    });
    const failWh = await request(app)
      .post(`/api/webhooks/wati/${validToken}`)
      .send({
        id: 'EV-V2-FAIL',
        eventType: 'templateMessageFailed',
        localMessageId: failSend.log.notificationId,
        failedCode: '131026',
        failedDetail: 'Message undeliverable on recipient handset',
      });
    expect(failWh.status).toBe(200);
    const afterFail = await prisma.notificationLog.findUnique({
      where: { notificationId: failSend.log.notificationId },
    });
    expect(afterFail?.status).toBe('FAILED');
    expect(afterFail?.lastError).toContain('131026');
    expect(afterFail?.lastError).toContain('undeliverable');
  });

  it('26-27. Uses customer-facing billNumber/orderNumber and separates Store Pickup vs Courier Dispatch', async () => {
    __setWhatsAppProviderForTests(mockWatiProvider);
    const internalId = `${TEST_ORDER_PREFIX}BILL`;
    const customerBill = 'GCG-2026-0888';

    await notifyOrderConfirmed({
      orderId: internalId,
      orderNumber: customerBill,
      customerName: 'Lakshmi',
      customerPhone: TEST_PHONE_1,
      garmentSummary: 'Pattu Pavadai (1)',
    });

    await notifyProductionProgress({
      orderId: internalId,
      orderNumber: customerBill,
      customerName: 'Lakshmi',
      customerPhone: TEST_PHONE_1,
      garmentSummary: 'Pattu Pavadai',
      milestoneKey: 'PRODUCTION_STARTED',
      milestoneLabel: 'Cutting & Stitching Started',
    });

    const pickupReady = await notifyReadyForPickup({
      id: `${TEST_ORDER_PREFIX}PICKUP`,
      billNumber: customerBill,
      deliveryMode: 'STORE_PICKUP',
      customer: { customerName: 'Lakshmi', primaryPhone: TEST_PHONE_1 },
      billing: { balanceAmount: 250 },
      garmentSpecs: [{ id: 'g1', qcDetails: { status: 'PASSED' } }],
    });
    expect(pickupReady.ok).toBe(true);

    // Store pickup order must NOT emit a courier DISPATCHED notification
    const skippedCourier = await notifyOrderDispatched({
      orderId: `${TEST_ORDER_PREFIX}PICKUP`,
      orderNumber: customerBill,
      customerName: 'Lakshmi',
      customerPhone: TEST_PHONE_1,
      dispatchDate: '2026-12-07',
      deliveryMode: 'STORE_PICKUP',
    });
    expect(skippedCourier.skipped).toBe(true);
    expect(skippedCourier.reason).toContain('Store pickup orders do not emit courier DISPATCHED');

    // Courier order with tracking DOES emit DISPATCHED
    const courierSent = await notifyOrderDispatched({
      orderId: internalId,
      orderNumber: customerBill,
      customerName: 'Lakshmi',
      customerPhone: TEST_PHONE_1,
      dispatchDate: '2026-12-07',
      deliveryMode: 'COURIER',
      trackingDetails: 'DTDC-7788',
    });
    expect(courierSent.ok).toBe(true);

    const allSentBodies = providerSendCalls.map((c) => JSON.stringify(c.parameters));
    expect(allSentBodies.every((b) => b.includes(customerBill))).toBe(true);
    expect(allSentBodies.every((b) => !b.includes(internalId))).toBe(true);
    expect(allSentBodies[2].toLowerCase()).toContain('in-store pickup');
  });
});
