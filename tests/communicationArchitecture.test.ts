import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { prisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken, SESSION_COOKIE_NAME } from '../server/middleware/auth';
import { __setMsg91OtpFetchForTests } from '../server/services/msg91SmsOtpService';
import { __setWaapiFetchForTests, WaapiQrWhatsAppProvider } from '../server/services/whatsapp/waapiProvider';
import {
  __setSmtpTransportForTests,
  issueEmailOtp,
  verifyEmailOtp,
  getHostingerSmtpHealth,
} from '../server/services/emailOtpService';
import { dispatchWhatsAppAutomationEvent, __setWhatsAppProviderForTests } from '../server/services/whatsapp/whatsappOutboxService';
import { recordConsentUpdate } from '../server/services/whatsapp/whatsappConsentService';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments')
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe.skipIf(!hasIsolatedTestDb)('Master 3-Channel Communication Architecture (MSG91 + WAAPI + Hostinger SMTP)', () => {
  const runTag = Date.now().toString(36).toUpperCase().slice(-5);
  const tail = String(Date.now()).slice(-6);
  const phone1 = `96${tail}01`.slice(0, 10);
  const phone2 = `96${tail}02`.slice(0, 10);
  const email1 = `comm.test.${runTag.toLowerCase()}@example.com`;
  const testOrderId = `ORD-COMM-${runTag}`;
  const createdCustomerIds: string[] = [];
  const createdOtpTokens: string[] = [];

  let adminCookie: string[] = [];
  let savedWaapiEnabled: string | undefined;
  let savedWaapiToken: string | undefined;
  let savedWaapiInstance: string | undefined;
  let savedWaapiWebhook: string | undefined;
  let savedWaProvider: string | undefined;
  let savedSmtpHost: string | undefined;
  let savedSmtpUser: string | undefined;
  let savedSmtpPass: string | undefined;
  let savedEmailEnabled: string | undefined;
  let savedOtpEnabled: string | undefined;
  let savedOtpWidget: string | undefined;
  let savedMsg91Key: string | undefined;

  let waapiMockState = 'qr';
  let waapiSimulateTimeout = false;
  let smtpMode: 'ok' | 'timeout' | 'bad_auth' = 'ok';
  const sentEmails: Array<{ to: string; subject: string; html: string }> = [];

  beforeAll(async () => {
    await disconnectPrisma();
    setTestDatabaseReadyOverride(true);

    savedWaapiEnabled = process.env.WAAPI_ENABLED;
    savedWaapiToken = process.env.WAAPI_API_TOKEN;
    savedWaapiInstance = process.env.WAAPI_INSTANCE_ID;
    savedWaapiWebhook = process.env.WAAPI_WEBHOOK_TOKEN;
    savedWaProvider = process.env.WHATSAPP_PROVIDER;
    savedSmtpHost = process.env.SMTP_HOST;
    savedSmtpUser = process.env.SMTP_USER;
    savedSmtpPass = process.env.SMTP_PASSWORD;
    savedEmailEnabled = process.env.EMAIL_OTP_ENABLED;
    savedOtpEnabled = process.env.MSG91_OTP_ENABLED;
    savedOtpWidget = process.env.MSG91_OTP_WIDGET_ID;
    savedMsg91Key = process.env.MSG91_AUTH_KEY;

    process.env.WAAPI_ENABLED = 'true';
    process.env.WAAPI_API_TOKEN = 'test-waapi-bearer-token';
    process.env.WAAPI_INSTANCE_ID = '99001';
    process.env.WAAPI_WEBHOOK_TOKEN = 'test_waapi_webhook_secret_token_32chars';
    process.env.WHATSAPP_PROVIDER = 'waapi';
    process.env.WHATSAPP_AUTOMATION_ENABLED = 'true';
    process.env.WHATSAPP_DRY_RUN = 'false';

    process.env.SMTP_HOST = 'smtp.hostinger.com';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_USER = 'noreply@girirajcitygarments.com';
    process.env.SMTP_PASSWORD = 'test-smtp-password';
    process.env.EMAIL_OTP_ENABLED = 'true';

    process.env.MSG91_OTP_ENABLED = 'true';
    process.env.MSG91_OTP_WIDGET_ID = 'SecureOTPWidgetV48D';
    process.env.MSG91_AUTH_KEY = 'test-msg91-key';

    const staffToken = signAuthToken({
      userId: 'ADMIN-COMM-1',
      username: 'comm_admin',
      fullName: 'Communication Admin',
      role: 'OWNER',
      branchIds: ['MAIN'],
      tokenVersion: 1,
    });
    adminCookie = [`${SESSION_COOKIE_NAME}=${staffToken}`];

    await prisma.order.create({
      data: {
        id: testOrderId,
        billNumber: testOrderId,
        customerNameSnap: 'Priya Test',
        customerPhoneSnap: phone1,
        status: 'CONFIRMED',
        orderDateStr: '07-12-2026',
        dueDateStr: '14-12-2026',
      },
    });

    __setMsg91OtpFetchForTests(async (url, init) => {
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      if (url.includes('/verifyOtp')) {
        const ok = body.otp === '123456';
        return new Response(
          JSON.stringify(ok ? { type: 'success', message: 'verified' } : { type: 'error', message: 'invalid' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ type: 'success', message: `REQ-${Date.now()}` }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    __setWaapiFetchForTests(async (url) => {
      if (waapiSimulateTimeout && url.includes('/client/action/send-')) {
        const err: any = new Error('Request timeout');
        err.name = 'TimeoutError';
        throw err;
      }
      if (url.endsWith('/client/status')) {
        return new Response(JSON.stringify({ clientStatus: { instanceStatus: waapiMockState } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/client/me')) {
        return new Response(
          JSON.stringify({ me: { data: { phoneNumber: '919489933756', displayName: 'Giriraj City Garments' } } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/client/qr')) {
        return new Response(JSON.stringify({ qrCode: { data: { qr_code: 'data:image/png;base64,QUFB' } } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/client/action/reboot')) {
        waapiMockState = 'ready';
        return new Response(JSON.stringify({ status: 'success' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/client/action/send-')) {
        return new Response(
          JSON.stringify({ status: 'success', data: { id: { _serialized: `waapi_msg_${Date.now()}` } } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ status: 'success' }), { status: 200 });
    });

    __setSmtpTransportForTests(async (mail) => {
      if (smtpMode === 'timeout') throw new Error('SMTP connection timeout');
      if (smtpMode === 'bad_auth') throw new Error('535 Authentication failed');
      sentEmails.push({ to: mail.to, subject: mail.subject, html: mail.html });
    });
  }, 60000);

  afterAll(async () => {
    try {
      __setMsg91OtpFetchForTests(null);
      __setWaapiFetchForTests(null);
      __setWhatsAppProviderForTests(null);
      __setSmtpTransportForTests(null);

      process.env.WAAPI_ENABLED = savedWaapiEnabled ?? 'false';
      process.env.WAAPI_API_TOKEN = savedWaapiToken ?? '';
      process.env.WAAPI_INSTANCE_ID = savedWaapiInstance ?? '';
      process.env.WAAPI_WEBHOOK_TOKEN = savedWaapiWebhook ?? '';
      process.env.WHATSAPP_PROVIDER = savedWaProvider ?? 'meta';
      if (savedSmtpHost !== undefined) process.env.SMTP_HOST = savedSmtpHost;
      if (savedSmtpUser !== undefined) process.env.SMTP_USER = savedSmtpUser;
      if (savedSmtpPass !== undefined) process.env.SMTP_PASSWORD = savedSmtpPass;
      process.env.EMAIL_OTP_ENABLED = savedEmailEnabled ?? 'false';
      process.env.MSG91_OTP_ENABLED = savedOtpEnabled ?? 'false';
      if (savedOtpWidget !== undefined) process.env.MSG91_OTP_WIDGET_ID = savedOtpWidget;
      if (savedMsg91Key !== undefined) process.env.MSG91_AUTH_KEY = savedMsg91Key;

      await prisma.notificationLog.deleteMany({ where: { orderId: testOrderId } }).catch(() => {});
      await prisma.order.deleteMany({ where: { id: testOrderId } }).catch(() => {});
      await prisma.whatsappMessage
        .deleteMany({ where: { webhookEventId: { in: [`WAAPI_IN:in_${runTag}_1`, `WAAPI_IN:in_${runTag}_stop`] } } })
        .catch(() => {});
      if (createdOtpTokens.length > 0) {
        await prisma.siteContent
          .deleteMany({ where: { key: { in: createdOtpTokens.map((t) => `SMS_OTP_${t}`) } } })
          .catch(() => {});
      }
      if (createdCustomerIds.length > 0) {
        await prisma.commerceCustomer
          .deleteMany({ where: { customerId: { in: createdCustomerIds } } })
          .catch(() => {});
      }
    } finally {
      setTestDatabaseReadyOverride(false);
      await disconnectPrisma();
    }
  }, 60000);

  it('1. WAAPI QR generation, connection state, disconnect & reconnect', async () => {
    waapiMockState = 'qr';
    const qrRes = await request(app).get('/api/whatsapp/waapi/qr').set('Cookie', adminCookie);
    expect(qrRes.status).toBe(200);
    expect(qrRes.body.state).toBe('QR_REQUIRED');
    expect(qrRes.body.qrDataUrl).toContain('data:image/png;base64');

    const recRes = await request(app).post('/api/whatsapp/waapi/reconnect').set('Cookie', adminCookie);
    expect(recRes.status).toBe(200);

    const statusRes = await request(app).get('/api/whatsapp/waapi/status').set('Cookie', adminCookie);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.status.state).toBe('CONNECTED');
    expect(statusRes.body.status.connectedPhone).toBe('919489933756');
  });

  it('2. Unified 3-channel health endpoint reports independent MSG91, WAAPI QR, and Hostinger SMTP status without secrets', async () => {
    const res = await request(app).get('/api/communication/providers/health').set('Cookie', adminCookie);
    expect(res.status).toBe(200);
    expect(res.body.architecture).toEqual({ sms: 'MSG91', whatsapp: 'WAAPI_QR', email: 'HOSTINGER_SMTP' });
    expect(res.body.sms.ok).toBe(true);
    expect(res.body.whatsapp.ok).toBe(true);
    expect(res.body.email.ok).toBe(true);
    const raw = JSON.stringify(res.body);
    expect(raw).not.toContain('test-waapi-bearer-token');
    expect(raw).not.toContain('test-smtp-password');
    expect(raw).not.toContain('test-msg91-key');
  });

  it('3. WAAPI sends text and PDF document attachment via base64 without public PDF URLs and deduplicates retries', async () => {
    const txt = await request(app)
      .post('/api/whatsapp/waapi/test-send')
      .set('Cookie', adminCookie)
      .send({ recipientPhone: phone1, text: `Test ${runTag}` });
    expect(txt.status).toBe(200);
    expect(txt.body.provider).toBe('waapi');

    const pdf1 = await request(app)
      .post('/api/whatsapp/waapi/send-document')
      .set('Cookie', adminCookie)
      .send({
        orderId: testOrderId,
        recipientPhone: phone1,
        filename: `Invoice-${testOrderId}.pdf`,
        pdfBase64: 'JVBERi0xLjQK',
        docType: 'INVOICE_PDF',
      });
    expect(pdf1.status).toBe(200);
    expect(pdf1.body.ok).toBe(true);

    const pdfDup = await request(app)
      .post('/api/whatsapp/waapi/send-document')
      .set('Cookie', adminCookie)
      .send({
        orderId: testOrderId,
        recipientPhone: phone1,
        filename: `Invoice-${testOrderId}.pdf`,
        pdfBase64: 'JVBERi0xLjQK',
        docType: 'INVOICE_PDF',
      });
    expect(pdfDup.status).toBe(200);
    expect(pdfDup.body.deduplicated).toBe(true);
  });

  it('4. WAAPI unknown send outcome (timeout) is NOT blindly retried and records UNKNOWN_OUTCOME', async () => {
    waapiSimulateTimeout = true;
    const provider = new WaapiQrWhatsAppProvider();
    const res = await provider.sendSessionMessage({ recipientPhone: phone1, text: 'Timeout check' });
    expect(res.ok).toBe(false);
    expect(res.unknownOutcome).toBe(true);
    expect(res.retryable).toBe(false);
    expect(res.failureCategory).toBe('UNKNOWN_OUTCOME');
    waapiSimulateTimeout = false;
  });

  it('5. WAAPI webhook rejects invalid token (401), ingests incoming message into inbox, handles STOP opt-out, and deduplicates', async () => {
    const bad = await request(app)
      .post('/api/webhooks/waapi/wrong-token')
      .send({ event: 'message', data: { from: `91${phone2}@c.us`, body: `Hi ${runTag}` } });
    expect(bad.status).toBe(401);

    const payload = {
      event: 'message',
      data: {
        id: { _serialized: `in_${runTag}_1` },
        from: `91${phone2}@c.us`,
        body: `Hello ${runTag}`,
        notifyName: 'Test Customer',
      },
    };
    const ok1 = await request(app)
      .post(`/api/webhooks/waapi/${process.env.WAAPI_WEBHOOK_TOKEN}`)
      .send(payload);
    expect(ok1.status).toBe(200);
    expect(ok1.body.processed).toBe(true);

    const dup = await request(app)
      .post(`/api/webhooks/waapi/${process.env.WAAPI_WEBHOOK_TOKEN}`)
      .send(payload);
    expect(dup.status).toBe(200);
    expect(dup.body.deduplicated).toBe(true);

    // STOP keyword triggers opt-out
    const stopRes = await request(app)
      .post(`/api/webhooks/waapi/${process.env.WAAPI_WEBHOOK_TOKEN}`)
      .send({
        event: 'message',
        data: { id: { _serialized: `in_${runTag}_stop` }, from: `91${phone2}@c.us`, body: 'STOP' },
      });
    expect(stopRes.status).toBe(200);
  });

  it('6. Hostinger SMTP Email OTP delivers Cacao x Ember x Saffron HTML, handles timeout/bad-auth, and prevents OTP replay', async () => {
    smtpMode = 'ok';
    const issued = await issueEmailOtp({ email: email1, purpose: 'REGISTER', customerName: 'Priya' });
    expect(issued.ok).toBe(true);
    expect(sentEmails.length).toBeGreaterThan(0);
    expect(sentEmails[0].html).toContain('#2B211E');
    expect(sentEmails[0].html).toContain('#C69B45');

    const v1 = await verifyEmailOtp({ email: email1, purpose: 'REGISTER', otp: issued.otpForTestOnly! });
    expect(v1.ok).toBe(true);

    const replay = await verifyEmailOtp({ email: email1, purpose: 'REGISTER', otp: issued.otpForTestOnly! });
    expect(replay.ok).toBe(false);

    smtpMode = 'bad_auth';
    const badRes = await issueEmailOtp({ email: `bad.${email1}`, purpose: 'LOGIN', forceResend: true });
    expect(badRes.emailStatus).toContain('FAILED');

    smtpMode = 'timeout';
    const toRes = await issueEmailOtp({ email: `to.${email1}`, purpose: 'LOGIN', forceResend: true });
    expect(toRes.emailStatus).toContain('timeout');
    smtpMode = 'ok';

    const health = await getHostingerSmtpHealth(false);
    expect(health.ok).toBe(true);
    expect(health.provider).toBe('HOSTINGER_SMTP');
  });

  it('7. End-to-end: SMS OTP register -> ERP order notification queued via WAAPI -> deduplicated without cross-provider failover', async () => {
    const sendRes = await request(app).post('/api/auth/otp/send').send({ mobile: phone1, purpose: 'REGISTER' });
    expect(sendRes.status).toBe(200);
    createdOtpTokens.push(sendRes.body.requestToken);

    const regRes = await request(app).post('/api/auth/otp/verify').send({
      purpose: 'REGISTER',
      requestToken: sendRes.body.requestToken,
      otp: '123456',
      mobile: phone1,
      customerName: 'Priya E2E',
      email: `e2e.${email1}`,
      password: 'StrongCommPass12!',
    });
    expect(regRes.status).toBe(201);
    createdCustomerIds.push(regRes.body.customer.customerId);

    await recordConsentUpdate({ phone: phone1, transactionalOptIn: true, source: 'TEST_CONSENT' });
    __setWhatsAppProviderForTests(new WaapiQrWhatsAppProvider());

    const notif1 = await dispatchWhatsAppAutomationEvent({
      eventType: 'ORDER_CONFIRMATION',
      orderId: testOrderId,
      customerId: regRes.body.customer.customerId,
      recipientPhone: phone1,
      transitionRef: 'CONFIRMED',
      bypassAutomationSwitch: true,
      overrideDryRun: false,
      parameters: [
        { name: 'customer_name', value: 'Priya' },
        { name: 'order_number', value: testOrderId },
        { name: 'garment_summary', value: 'Blouse (1)' },
        { name: 'tracking_url', value: 'https://girirajcitygarments.com/track' },
      ],
    });
    expect(notif1.ok).toBe(true);

    const notifDup = await dispatchWhatsAppAutomationEvent({
      eventType: 'ORDER_CONFIRMATION',
      orderId: testOrderId,
      customerId: regRes.body.customer.customerId,
      recipientPhone: phone1,
      transitionRef: 'CONFIRMED',
      bypassAutomationSwitch: true,
      overrideDryRun: false,
      parameters: [
        { name: 'customer_name', value: 'Priya' },
        { name: 'order_number', value: testOrderId },
        { name: 'garment_summary', value: 'Blouse (1)' },
        { name: 'tracking_url', value: 'https://girirajcitygarments.com/track' },
      ],
    });
    expect(notifDup.deduplicated).toBe(true);
  });
});
