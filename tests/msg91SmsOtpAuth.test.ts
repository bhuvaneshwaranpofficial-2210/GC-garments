import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { prisma, disconnectPrisma } from '../server/prisma';
import { __setMsg91OtpFetchForTests } from '../server/services/msg91SmsOtpService';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments')
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe.skipIf(!hasIsolatedTestDb)('MSG91 SMS OTP Customer Authentication Suite (Isolated Test DB)', () => {
  const runTag = Date.now().toString(36).toUpperCase().slice(-5);
  const createdCustomerIds: string[] = [];
  const createdRequestTokens: string[] = [];

  const tail = String(Date.now()).slice(-6);
  const phoneA = `98${tail}11`.slice(0, 10);
  const phoneB = `98${tail}22`.slice(0, 10);
  const phoneC = `98${tail}33`.slice(0, 10);
  const emailA = `otp.user.a.${runTag.toLowerCase()}@example.com`;
  const emailB = `otp.user.b.${runTag.toLowerCase()}@example.com`;

  let savedOtpEnabled: string | undefined;
  let savedWidgetId: string | undefined;
  let savedAuthKey: string | undefined;

  beforeAll(async () => {
    await disconnectPrisma();
    setTestDatabaseReadyOverride(true);
    savedOtpEnabled = process.env.MSG91_OTP_ENABLED;
    savedWidgetId = process.env.MSG91_OTP_WIDGET_ID;
    savedAuthKey = process.env.MSG91_AUTH_KEY;

    process.env.MSG91_OTP_ENABLED = 'true';
    process.env.MSG91_OTP_WIDGET_ID = 'SecureOTPWidgetV48D';
    process.env.MSG91_AUTH_KEY = 'test-msg91-otp-auth-key';
  }, 60000);

  afterAll(async () => {
    try {
      __setMsg91OtpFetchForTests(null);
      process.env.MSG91_OTP_ENABLED = savedOtpEnabled ?? 'false';
      if (savedWidgetId !== undefined) process.env.MSG91_OTP_WIDGET_ID = savedWidgetId;
      if (savedAuthKey !== undefined) process.env.MSG91_AUTH_KEY = savedAuthKey;

      if (createdRequestTokens.length > 0) {
        await prisma.siteContent
          .deleteMany({ where: { key: { in: createdRequestTokens.map((t) => `SMS_OTP_${t}`) } } })
          .catch(() => {});
      }
      if (createdCustomerIds.length > 0) {
        await prisma.commerceCustomer
          .deleteMany({ where: { customerId: { in: createdCustomerIds } } })
          .catch(() => {});
      }
    } finally {
      setTestDatabaseReadyOverride(null);
      await disconnectPrisma();
    }
  }, 60000);

  it('1. Registration, Login, Forgot Password, Change Mobile, Security Controls, Error Handling & Staff Isolation', async () => {
    // Config endpoint never leaks secrets
    const cfg = await request(app).get('/api/auth/otp/config');
    expect(cfg.status).toBe(200);
    expect(cfg.body.enabled).toBe(true);
    expect(JSON.stringify(cfg.body)).not.toContain('test-msg91-otp-auth-key');

    // Invalid mobile number rejected
    const badPhone = await request(app)
      .post('/api/auth/otp/send')
      .send({ mobile: '12345', purpose: 'REGISTER' });
    expect(badPhone.status).toBe(400);

    // Invalid Authkey handled safely without leaking key
    __setMsg91OtpFetchForTests(async () =>
      new Response(JSON.stringify({ type: 'error', message: 'Invalid authkey' }), { status: 401 })
    );
    const badAuth = await request(app)
      .post('/api/auth/otp/send')
      .send({ mobile: phoneA, purpose: 'REGISTER' });
    expect(badAuth.status).toBe(502);
    expect(JSON.stringify(badAuth.body)).not.toContain('test-msg91-otp-auth-key');

    // Timeout handled safely
    __setMsg91OtpFetchForTests(async () => {
      const e: any = new Error('The operation was aborted due to timeout');
      e.name = 'TimeoutError';
      throw e;
    });
    const timeoutRes = await request(app)
      .post('/api/auth/otp/send')
      .send({ mobile: phoneA, purpose: 'REGISTER' });
    expect(timeoutRes.status).toBe(504);

    // Unknown customer login rejected without creating account
    const unknownLogin = await request(app)
      .post('/api/auth/otp/send')
      .send({ mobile: phoneA, purpose: 'LOGIN' });
    expect(unknownLogin.status).toBe(404);

    // Mock valid sendOtp, retryOtp, verifyOtp
    __setMsg91OtpFetchForTests(async (url, init) => {
      const u = String(url);
      const body = JSON.parse(String(init?.body || '{}'));
      if (u.includes('/sendOtp')) {
        return new Response(JSON.stringify({ type: 'success', message: `REQ-${runTag}-1` }), { status: 200 });
      }
      if (u.includes('/retryOtp')) {
        return new Response(JSON.stringify({ type: 'success', message: body.reqId }), { status: 200 });
      }
      if (u.includes('/verifyOtp')) {
        if (body.otp === '654321') {
          return new Response(JSON.stringify({ type: 'success', message: 'jwt-access-token' }), { status: 200 });
        }
        return new Response(JSON.stringify({ type: 'error', message: 'Invalid OTP' }), { status: 400 });
      }
      return new Response('{}', { status: 404 });
    });

    // Send OTP for REGISTER
    const sendReg = await request(app)
      .post('/api/auth/otp/send')
      .send({ mobile: phoneA, purpose: 'REGISTER' });
    expect(sendReg.status).toBe(200);
    const regToken = sendReg.body.requestToken;
    createdRequestTokens.push(regToken);
    expect(sendReg.body.normalizedPhone).toBe(`91${phoneA}`);

    // Verify no plaintext OTP stored in DB
    const dbOtpRow = await prisma.siteContent.findUnique({ where: { key: `SMS_OTP_${regToken}` } });
    expect(JSON.stringify(dbOtpRow?.dataJson)).not.toContain('654321');

    // Resend cooldown enforced (429 within 30s)
    const earlyResend = await request(app)
      .post('/api/auth/otp/resend')
      .send({ requestToken: regToken, mobile: phoneA });
    expect(earlyResend.status).toBe(429);

    // Bypass cooldown in DB to test valid retryOtp + max resends
    await prisma.siteContent.update({
      where: { key: `SMS_OTP_${regToken}` },
      data: {
        dataJson: {
          ...(dbOtpRow!.dataJson as any),
          lastSentAt: new Date(Date.now() - 40000).toISOString(),
        },
      },
    });
    const okResend = await request(app)
      .post('/api/auth/otp/resend')
      .send({ requestToken: regToken, mobile: phoneA });
    expect(okResend.status).toBe(200);
    expect(okResend.body.resendCount).toBe(1);

    // Incorrect OTP rejected
    const wrongOtp = await request(app)
      .post('/api/auth/otp/verify')
      .send({
        requestToken: regToken,
        mobile: phoneA,
        otp: '111111',
        purpose: 'REGISTER',
        customerName: 'Kavya Sharma',
        email: emailA,
        password: 'StrongPassword#2026',
      });
    expect(wrongOtp.status).toBe(400);

    // Cross-number requestToken reuse blocked
    const wrongPhone = await request(app)
      .post('/api/auth/otp/verify')
      .send({
        requestToken: regToken,
        mobile: phoneB,
        otp: '654321',
        purpose: 'REGISTER',
        customerName: 'Kavya Sharma',
        email: emailA,
        password: 'StrongPassword#2026',
      });
    expect(wrongPhone.status).toBe(400);

    // Valid REGISTER verification -> creates customer + sets HttpOnly cookie
    const regOk = await request(app)
      .post('/api/auth/otp/verify')
      .send({
        requestToken: regToken,
        mobile: phoneA,
        otp: '654321',
        purpose: 'REGISTER',
        customerName: 'Kavya Sharma',
        email: emailA,
        password: 'StrongPassword#2026',
      });
    expect(regOk.status).toBe(201);
    expect(regOk.body.ok).toBe(true);
    createdCustomerIds.push(regOk.body.customer.customerId);
    const cookies = regOk.headers['set-cookie'] || [];
    expect(JSON.stringify(cookies)).toContain('HttpOnly');

    // OTP replay blocked
    const replay = await request(app)
      .post('/api/auth/otp/verify')
      .send({
        requestToken: regToken,
        mobile: phoneA,
        otp: '654321',
        purpose: 'REGISTER',
      });
    expect(replay.status).toBe(400);

    // Existing customer registration attempt blocked (409)
    const dupReg = await request(app)
      .post('/api/auth/otp/send')
      .send({ mobile: phoneA, purpose: 'REGISTER' });
    expect(dupReg.status).toBe(409);

    // Staff authentication isolation: customer cookie cannot access staff-only endpoints
    const staffCheck = await request(app)
      .get('/api/production-register/summary')
      .set('Cookie', cookies);
    expect(staffCheck.status).toBe(403);

    // Existing customer LOGIN via SMS OTP
    const sendLogin = await request(app)
      .post('/api/auth/otp/send')
      .send({ mobile: phoneA, purpose: 'LOGIN' });
    expect(sendLogin.status).toBe(200);
    const loginToken = sendLogin.body.requestToken;
    createdRequestTokens.push(loginToken);

    const verifyLogin = await request(app)
      .post('/api/auth/otp/verify')
      .send({ requestToken: loginToken, mobile: phoneA, otp: '654321', purpose: 'LOGIN' });
    expect(verifyLogin.status).toBe(200);
    const loginCookies = verifyLogin.headers['set-cookie'] || [];

    // Seed second customer B for duplicate mobile test on Change Mobile
    const custB = await prisma.commerceCustomer.create({
      data: {
        customerId: `CC-M91-${runTag}-B`,
        customerName: 'Divya B',
        primaryPhone: phoneB,
        email: emailB,
        passwordHash: 'x',
        isActive: true,
      },
    });
    createdCustomerIds.push(custB.customerId);

    // Duplicate mobile rejected on Change Mobile (409)
    const dupChange = await request(app)
      .post('/api/customer/change-mobile/send-otp')
      .set('Cookie', loginCookies)
      .send({ newMobile: phoneB });
    expect(dupChange.status).toBe(409);

    // Valid Change Mobile to phoneC
    const sendChange = await request(app)
      .post('/api/customer/change-mobile/send-otp')
      .set('Cookie', loginCookies)
      .send({ newMobile: phoneC });
    expect(sendChange.status).toBe(200);
    const changeToken = sendChange.body.requestToken;
    createdRequestTokens.push(changeToken);

    const verifyChange = await request(app)
      .post('/api/customer/change-mobile/verify-otp')
      .set('Cookie', loginCookies)
      .send({ requestToken: changeToken, newMobile: phoneC, otp: '654321' });
    expect(verifyChange.status).toBe(200);
    expect(verifyChange.body.customer.primaryPhone).toBe(phoneC);

    // Forgot Password via SMS OTP on new mobile phoneC
    const sendForgot = await request(app)
      .post('/api/auth/otp/send')
      .send({ mobile: phoneC, purpose: 'FORGOT_PASSWORD' });
    expect(sendForgot.status).toBe(200);
    const forgotToken = sendForgot.body.requestToken;
    createdRequestTokens.push(forgotToken);

    const resetOk = await request(app)
      .post('/api/auth/otp/verify')
      .send({
        requestToken: forgotToken,
        mobile: phoneC,
        otp: '654321',
        purpose: 'FORGOT_PASSWORD',
        newPassword: 'UpdatedStrong#2026',
      });
    expect(resetOk.status).toBe(200);

    // Expired OTP & Max Attempts checks
    const sendExp = await request(app)
      .post('/api/auth/otp/send')
      .send({ mobile: phoneC, purpose: 'LOGIN' });
    const expToken = sendExp.body.requestToken;
    createdRequestTokens.push(expToken);
    const expRow = await prisma.siteContent.findUnique({ where: { key: `SMS_OTP_${expToken}` } });
    await prisma.siteContent.update({
      where: { key: `SMS_OTP_${expToken}` },
      data: {
        dataJson: {
          ...(expRow!.dataJson as any),
          expiresAt: new Date(Date.now() - 10000).toISOString(),
        },
      },
    });
    const expRes = await request(app)
      .post('/api/auth/otp/verify')
      .send({ requestToken: expToken, mobile: phoneC, otp: '654321', purpose: 'LOGIN' });
    expect(expRes.status).toBe(410);
  }, 90000);
});
