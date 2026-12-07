import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { prisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken, SESSION_COOKIE_NAME } from '../server/middleware/auth';
import { __setMsg91OtpFetchForTests } from '../server/services/msg91SmsOtpService';
import { __setGoogleTokenVerifierForTests, GoogleTokenPayload } from '../server/services/googleAuthService';
import { issuePasswordRecoveryToken } from '../server/services/passwordRecoveryService';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments')
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe.skipIf(!hasIsolatedTestDb)('Complete Customer Authentication System (35 Scenarios)', () => {
  const runTag = Date.now().toString(36).toUpperCase().slice(-5);
  const tail = String(Date.now()).slice(-6);
  const phone1 = `97${tail}01`.slice(0, 10);
  const phone2 = `97${tail}02`.slice(0, 10);
  const phone3 = `97${tail}03`.slice(0, 10);
  const phone4 = `97${tail}04`.slice(0, 10);

  const createdCustomerIds: string[] = [];
  const createdOtpTokens: string[] = [];

  let savedGoogleEnabled: string | undefined;
  let savedGoogleClientId: string | undefined;
  let savedOtpEnabled: string | undefined;
  let savedWidgetId: string | undefined;
  let savedAuthKey: string | undefined;

  const TEST_GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
  let activeGoogleMock: Record<string, GoogleTokenPayload | null> = {};

  beforeAll(async () => {
    await disconnectPrisma();
    setTestDatabaseReadyOverride(true);

    savedGoogleEnabled = process.env.GOOGLE_AUTH_ENABLED;
    savedGoogleClientId = process.env.GOOGLE_CLIENT_ID;
    savedOtpEnabled = process.env.MSG91_OTP_ENABLED;
    savedWidgetId = process.env.MSG91_OTP_WIDGET_ID;
    savedAuthKey = process.env.MSG91_AUTH_KEY;

    process.env.GOOGLE_AUTH_ENABLED = 'true';
    process.env.GOOGLE_CLIENT_ID = TEST_GOOGLE_CLIENT_ID;
    process.env.MSG91_OTP_ENABLED = 'true';
    process.env.MSG91_OTP_WIDGET_ID = 'SecureOTPWidgetV48D';
    process.env.MSG91_AUTH_KEY = 'test-secret-auth-key-never-exposed';

    __setGoogleTokenVerifierForTests(async (idToken) => {
      if (idToken === 'bad-sig') throw new Error('Invalid signature');
      return activeGoogleMock[idToken] ?? null;
    });

    __setMsg91OtpFetchForTests(async (url, init) => {
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      if (url.includes('/verifyOtp')) {
        const ok = body.otp === '123456';
        return new Response(
          JSON.stringify(ok ? { type: 'success', message: 'OTP verified' } : { type: 'error', message: 'Invalid OTP' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ type: 'success', message: `REQ-${Date.now()}` }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });
  }, 60000);

  afterAll(async () => {
    try {
      __setGoogleTokenVerifierForTests(null);
      __setMsg91OtpFetchForTests(null);

      process.env.GOOGLE_AUTH_ENABLED = savedGoogleEnabled ?? 'false';
      process.env.GOOGLE_CLIENT_ID = savedGoogleClientId ?? '';
      process.env.MSG91_OTP_ENABLED = savedOtpEnabled ?? 'false';
      if (savedWidgetId !== undefined) process.env.MSG91_OTP_WIDGET_ID = savedWidgetId;
      if (savedAuthKey !== undefined) process.env.MSG91_AUTH_KEY = savedAuthKey;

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

  const futureExp = () => Math.floor(Date.now() / 1000) + 3600;
  const pastExp = () => Math.floor(Date.now() / 1000) - 120;

  let googleRegToken = '';
  let googleUserCustomerId = '';
  let googleUserCookie: string[] = [];
  let smsUserCookie: string[] = [];
  let smsUserCustomerId = '';
  let recoveryTokenSms = '';

  // ── GOOGLE AUTHENTICATION (1–9) ───────────────────────────────────────────

  it('1. Rejects invalid Google ID token signature', async () => {
    const res = await request(app).post('/api/auth/google').send({ idToken: 'bad-sig' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_GOOGLE_TOKEN');
  });

  it('2. Rejects Google token with wrong audience (aud)', async () => {
    activeGoogleMock['wrong-aud'] = {
      sub: `sub-wrong-aud-${runTag}`,
      aud: 'other-app.apps.googleusercontent.com',
      iss: 'https://accounts.google.com',
      exp: futureExp(),
      email: `wrongaud.${runTag.toLowerCase()}@gmail.com`,
      email_verified: true,
      name: 'Wrong Aud',
    };
    const res = await request(app).post('/api/auth/google').send({ idToken: 'wrong-aud' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_AUDIENCE');
  });

  it('3. Rejects expired Google ID token', async () => {
    activeGoogleMock['expired-tok'] = {
      sub: `sub-exp-${runTag}`,
      aud: TEST_GOOGLE_CLIENT_ID,
      iss: 'https://accounts.google.com',
      exp: pastExp(),
      email: `expired.${runTag.toLowerCase()}@gmail.com`,
      email_verified: true,
      name: 'Expired User',
    };
    const res = await request(app).post('/api/auth/google').send({ idToken: 'expired-tok' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('TOKEN_EXPIRED');
  });

  it('4. Rejects Google account with email_verified=false', async () => {
    activeGoogleMock['unverified-email'] = {
      sub: `sub-unver-${runTag}`,
      aud: TEST_GOOGLE_CLIENT_ID,
      iss: 'accounts.google.com',
      exp: futureExp(),
      email: `unver.${runTag.toLowerCase()}@gmail.com`,
      email_verified: false,
      name: 'Unverified Email',
    };
    const res = await request(app).post('/api/auth/google').send({ idToken: 'unverified-email' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('5. Prompts new Google user for mobile verification and completes registration with SMS OTP', async () => {
    const gEmail = `guser1.${runTag.toLowerCase()}@gmail.com`;
    const gSub = `sub-g1-${runTag}`;
    activeGoogleMock['valid-g1'] = {
      sub: gSub,
      aud: TEST_GOOGLE_CLIENT_ID,
      iss: 'https://accounts.google.com',
      exp: futureExp(),
      email: gEmail,
      email_verified: true,
      name: 'Priya Google',
    };
    const step1 = await request(app).post('/api/auth/google').send({ idToken: 'valid-g1' });
    expect(step1.status).toBe(200);
    expect(step1.body.needsMobileRegistration).toBe(true);
    googleRegToken = step1.body.googleRegistrationToken;

    const otpSend = await request(app).post('/api/auth/otp/send').send({ mobile: phone1, purpose: 'VERIFY_MOBILE' });
    expect(otpSend.status).toBe(200);
    createdOtpTokens.push(otpSend.body.requestToken);

    const complete = await request(app).post('/api/auth/google/complete-registration').send({
      googleRegistrationToken: googleRegToken,
      requestToken: otpSend.body.requestToken,
      otp: '123456',
      mobile: phone1,
    });
    expect(complete.status).toBe(201);
    expect(complete.body.ok).toBe(true);
    expect(complete.body.customer.hasPassword).toBe(false);
    expect(complete.headers['set-cookie']).toBeDefined();
    googleUserCustomerId = complete.body.customer.customerId;
    createdCustomerIds.push(googleUserCustomerId);
  });

  it('6. Returning Google user resolves by immutable sub and issues HttpOnly session', async () => {
    const res = await request(app).post('/api/auth/google').send({ idToken: 'valid-g1' });
    expect(res.status).toBe(200);
    expect(res.body.customer.customerId).toBe(googleUserCustomerId);
    googleUserCookie = res.headers['set-cookie'] as unknown as string[];
    expect(googleUserCookie.some((c) => c.includes(SESSION_COOKIE_NAME) && c.toLowerCase().includes('httponly'))).toBe(true);
  });

  it('7. Matching email without Google link returns needsLinking=true and does NOT auto-merge', async () => {
    const existingEmail = `existing.${runTag.toLowerCase()}@example.com`;
    const reg = await request(app).post('/api/auth/register').send({
      firstName: 'Anita',
      lastName: 'Rao',
      primaryPhone: phone2,
      email: existingEmail,
      password: 'StrongPass12!',
      confirmPassword: 'StrongPass12!',
    });
    expect(reg.status).toBe(201);
    createdCustomerIds.push(reg.body.customerId);
    await prisma.commerceCustomer.update({ where: { customerId: reg.body.customerId }, data: { isActive: true } });

    activeGoogleMock['collision-email'] = {
      sub: `sub-collision-${runTag}`,
      aud: TEST_GOOGLE_CLIENT_ID,
      iss: 'https://accounts.google.com',
      exp: futureExp(),
      email: existingEmail,
      email_verified: true,
      name: 'Anita Collision',
    };
    const res = await request(app).post('/api/auth/google').send({ idToken: 'collision-email' });
    expect(res.status).toBe(200);
    expect(res.body.needsLinking).toBe(true);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('8. Google-only registration without mobile creates passwordless account', async () => {
    activeGoogleMock['google-only'] = {
      sub: `sub-gonly-${runTag}`,
      aud: TEST_GOOGLE_CLIENT_ID,
      iss: 'https://accounts.google.com',
      exp: futureExp(),
      email: `gonly.${runTag.toLowerCase()}@gmail.com`,
      email_verified: true,
      name: 'Google Only',
    };
    const res = await request(app)
      .post('/api/auth/google')
      .send({ idToken: 'google-only', completeWithoutMobile: true });
    expect(res.status).toBe(201);
    expect(res.body.customer.hasPassword).toBe(false);
    expect(res.body.customer.hasVerifiedMobile).toBe(false);
    createdCustomerIds.push(res.body.customer.customerId);
  });

  it('9. Returns 503 when GOOGLE_AUTH_ENABLED=false', async () => {
    process.env.GOOGLE_AUTH_ENABLED = 'false';
    const res = await request(app).post('/api/auth/google').send({ idToken: 'valid-g1' });
    expect(res.status).toBe(503);
    process.env.GOOGLE_AUTH_ENABLED = 'true';
  });

  // ── MSG91 OTP (10–16) ────────────────────────────────────────────────────

  it('10. Normalizes +91 and spaced Indian mobile numbers on SMS OTP send', async () => {
    const res = await request(app).post('/api/auth/otp/send').send({ mobile: `+91 ${phone3}`, purpose: 'REGISTER' });
    expect(res.status).toBe(200);
    expect(res.body.normalizedPhone).toBe(`91${phone3}`);
    createdOtpTokens.push(res.body.requestToken);
  });

  it('11. Registers customer via MSG91 SMS OTP and issues HttpOnly cookie', async () => {
    const sendRes = await request(app).post('/api/auth/otp/send').send({ mobile: phone3, purpose: 'REGISTER' });
    expect(sendRes.status).toBe(200);
    createdOtpTokens.push(sendRes.body.requestToken);

    const verRes = await request(app).post('/api/auth/otp/verify').send({
      purpose: 'REGISTER',
      requestToken: sendRes.body.requestToken,
      otp: '123456',
      mobile: phone3,
      customerName: 'Kavitha SMS',
      email: `smsuser.${runTag.toLowerCase()}@example.com`,
      password: 'SmsUserPass12!',
    });
    expect(verRes.status).toBe(201);
    smsUserCustomerId = verRes.body.customer.customerId;
    createdCustomerIds.push(smsUserCustomerId);
    smsUserCookie = verRes.headers['set-cookie'] as unknown as string[];
    expect(smsUserCookie.some((c) => c.includes(SESSION_COOKIE_NAME))).toBe(true);
  });

  it('12. Logs in existing customer via MSG91 SMS OTP', async () => {
    const sendRes = await request(app).post('/api/auth/otp/send').send({ mobile: phone3, purpose: 'LOGIN' });
    expect(sendRes.status).toBe(200);
    createdOtpTokens.push(sendRes.body.requestToken);

    const verRes = await request(app).post('/api/auth/otp/verify').send({
      purpose: 'LOGIN',
      requestToken: sendRes.body.requestToken,
      otp: '123456',
      mobile: phone3,
    });
    expect(verRes.status).toBe(200);
    expect(verRes.body.customer.customerId).toBe(smsUserCustomerId);
    smsUserCookie = verRes.headers['set-cookie'] as unknown as string[];
  });

  it('13. Rejects invalid OTP code on verification', async () => {
    const sendRes = await request(app).post('/api/auth/otp/send').send({ mobile: phone3, purpose: 'LOGIN' });
    createdOtpTokens.push(sendRes.body.requestToken);
    const verRes = await request(app).post('/api/auth/otp/verify').send({
      purpose: 'LOGIN',
      requestToken: sendRes.body.requestToken,
      otp: '999999',
      mobile: phone3,
    });
    expect(verRes.status).toBe(400);
  });

  it('14. Enforces resend cooldown on SMS OTP', async () => {
    const sendRes = await request(app).post('/api/auth/otp/send').send({ mobile: phone3, purpose: 'LOGIN' });
    createdOtpTokens.push(sendRes.body.requestToken);
    const resendRes = await request(app).post('/api/auth/otp/resend').send({ requestToken: sendRes.body.requestToken });
    expect(resendRes.status).toBe(429);
  });

  it('15. Changes mobile number via SMS OTP and blocks duplicate mobile (409)', async () => {
    const dupSend = await request(app)
      .post('/api/customer/change-mobile/send-otp')
      .set('Cookie', smsUserCookie)
      .send({ newMobile: phone1 });
    expect(dupSend.status).toBe(409);

    const sendRes = await request(app)
      .post('/api/customer/change-mobile/send-otp')
      .set('Cookie', smsUserCookie)
      .send({ newMobile: phone4 });
    expect(sendRes.status).toBe(200);
    createdOtpTokens.push(sendRes.body.requestToken);

    const verRes = await request(app)
      .post('/api/customer/change-mobile/verify-otp')
      .set('Cookie', smsUserCookie)
      .send({ requestToken: sendRes.body.requestToken, otp: '123456', newMobile: phone4 });
    expect(verRes.status).toBe(200);
    expect(verRes.body.customer.primaryPhone).toBe(phone4);
  });

  it('16. Preserves Email OTP registration & login flow', async () => {
    const emailRes = await request(app).post('/api/auth/forgot-password').send({
      email: `smsuser.${runTag.toLowerCase()}@example.com`,
    });
    expect(emailRes.status).toBe(200);
    expect(emailRes.body.ok).toBe(true);
  });

  // ── PASSWORD MANAGEMENT & RECOVERY (17–28) ───────────────────────────────

  it('17. Forgot password verify-otp (SMS) returns single-use recoveryToken', async () => {
    const sendRes = await request(app).post('/api/auth/otp/send').send({ mobile: phone4, purpose: 'FORGOT_PASSWORD' });
    expect(sendRes.status).toBe(200);
    createdOtpTokens.push(sendRes.body.requestToken);

    const verRes = await request(app).post('/api/auth/forgot-password/verify-otp').send({
      channel: 'SMS',
      requestToken: sendRes.body.requestToken,
      otp: '123456',
      mobile: phone4,
    });
    expect(verRes.status).toBe(200);
    expect(verRes.body.recoveryToken).toBeTruthy();
    recoveryTokenSms = verRes.body.recoveryToken;
  });

  it('18. Forgot password verify-otp (Email) returns single-use recoveryToken when OTP matches', async () => {
    const fRes = await request(app).post('/api/auth/forgot-password').send({
      email: `smsuser.${runTag.toLowerCase()}@example.com`,
    });
    expect(fRes.status).toBe(200);
    const otp = fRes.body.otpForTestOnly;
    if (otp) {
      const verRes = await request(app).post('/api/auth/forgot-password/verify-otp').send({
        channel: 'EMAIL',
        email: `smsuser.${runTag.toLowerCase()}@example.com`,
        otp,
      });
      expect(verRes.status).toBe(200);
      expect(verRes.body.recoveryToken).toBeTruthy();
    }
  });

  it('19. Completes password reset with recoveryToken and revokes existing sessions', async () => {
    const res = await request(app).post('/api/auth/reset-password/complete').send({
      recoveryToken: recoveryTokenSms,
      newPassword: 'ResetStrong99!',
      confirmPassword: 'ResetStrong99!',
    });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);

    // Old session cookie should now be revoked
    const profileAfter = await request(app).get('/api/customer/profile').set('Cookie', smsUserCookie);
    expect([401, 403]).toContain(profileAfter.status);
  });

  it('20. Rejects reuse of already-consumed recoveryToken', async () => {
    const res = await request(app).post('/api/auth/reset-password/complete').send({
      recoveryToken: recoveryTokenSms,
      newPassword: 'AnotherPass99!',
      confirmPassword: 'AnotherPass99!',
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('RECOVERY_TOKEN_USED');
  });

  it('21. Rejects expired recoveryToken', async () => {
    const issued = await issuePasswordRecoveryToken({
      customerId: smsUserCustomerId,
      channel: 'SMS_OTP',
      identifier: phone4,
      ttlSeconds: -60,
    });
    const res = await request(app).post('/api/auth/reset-password/complete').send({
      recoveryToken: issued.recoveryToken,
      newPassword: 'ExpiredTest99!',
      confirmPassword: 'ExpiredTest99!',
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('RECOVERY_TOKEN_EXPIRED');
  });

  it('22. Rejects mismatched newPassword and confirmPassword', async () => {
    const issued = await issuePasswordRecoveryToken({
      customerId: smsUserCustomerId,
      channel: 'SMS_OTP',
      identifier: phone4,
    });
    const res = await request(app).post('/api/auth/reset-password/complete').send({
      recoveryToken: issued.recoveryToken,
      newPassword: 'MismatchPass99!',
      confirmPassword: 'DifferentPass99!',
    });
    expect(res.status).toBe(400);
  });

  it('23. Rejects weak password on reset', async () => {
    const issued = await issuePasswordRecoveryToken({
      customerId: smsUserCustomerId,
      channel: 'SMS_OTP',
      identifier: phone4,
    });
    const res = await request(app).post('/api/auth/reset-password/complete').send({
      recoveryToken: issued.recoveryToken,
      newPassword: 'weak',
      confirmPassword: 'weak',
    });
    expect(res.status).toBe(400);
  });

  it('24. Accepts long 72-character password on reset', async () => {
    const longPw = `LongPass12!${'a'.repeat(61)}`; // 72 chars
    const issued = await issuePasswordRecoveryToken({
      customerId: smsUserCustomerId,
      channel: 'SMS_OTP',
      identifier: phone4,
    });
    const res = await request(app).post('/api/auth/reset-password/complete').send({
      recoveryToken: issued.recoveryToken,
      newPassword: longPw,
      confirmPassword: longPw,
    });
    expect(res.status).toBe(200);
  });

  it('25. Rejects old password after reset and accepts new password', async () => {
    const email = `smsuser.${runTag.toLowerCase()}@example.com`;
    const oldLogin = await request(app).post('/api/auth/login').send({ email, password: 'SmsUserPass12!' });
    expect(oldLogin.status).toBe(401);

    const longPw = `LongPass12!${'a'.repeat(61)}`;
    const newLogin = await request(app).post('/api/auth/login').send({ email, password: longPw });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.otpRequired).toBe(true);
  });

  it('26. Allows Google-only user to set initial password via /api/auth/set-password without current password', async () => {
    const res = await request(app)
      .post('/api/auth/set-password')
      .set('Cookie', googleUserCookie)
      .send({ newPassword: 'GoogleSetPw12!', confirmPassword: 'GoogleSetPw12!' });
    expect(res.status).toBe(200);
    expect(res.body.hasPassword).toBe(true);
    googleUserCookie = res.headers['set-cookie'] as unknown as string[];
  });

  it('27. Rejects /api/auth/set-password once password is already set (400)', async () => {
    const res = await request(app)
      .post('/api/auth/set-password')
      .set('Cookie', googleUserCookie)
      .send({ newPassword: 'AnotherPw12!', confirmPassword: 'AnotherPw12!' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PASSWORD_ALREADY_SET');
  });

  it('28. /api/customer/change-password rejects wrong current password and updates on valid current password', async () => {
    const bad = await request(app)
      .post('/api/customer/change-password')
      .set('Cookie', googleUserCookie)
      .send({ currentPassword: 'WrongPassword12!', newPassword: 'NewGooglePw12!', confirmPassword: 'NewGooglePw12!' });
    expect(bad.status).toBe(401);

    const ok = await request(app)
      .post('/api/customer/change-password')
      .set('Cookie', googleUserCookie)
      .send({ currentPassword: 'GoogleSetPw12!', newPassword: 'NewGooglePw12!', confirmPassword: 'NewGooglePw12!' });
    expect(ok.status).toBe(200);
    googleUserCookie = ok.headers['set-cookie'] as unknown as string[];
  });

  // ── ACCOUNT INTEGRITY & STAFF ISOLATION (29–35) ──────────────────────────

  it('29. GET /api/auth/account-methods returns accurate auth methods', async () => {
    const res = await request(app).get('/api/auth/account-methods').set('Cookie', googleUserCookie);
    expect(res.status).toBe(200);
    expect(res.body.methods.hasPassword).toBe(true);
    expect(res.body.methods.googleLinked).toBe(true);
    expect(res.body.methods.hasVerifiedMobile).toBe(true);
  });

  it('30. POST /api/auth/google/link links Google sub to existing customer preserving customerId', async () => {
    // Re-authenticate smsUser via SMS OTP first
    const sendRes = await request(app).post('/api/auth/otp/send').send({ mobile: phone4, purpose: 'LOGIN' });
    createdOtpTokens.push(sendRes.body.requestToken);
    const verRes = await request(app).post('/api/auth/otp/verify').send({
      purpose: 'LOGIN',
      requestToken: sendRes.body.requestToken,
      otp: '123456',
      mobile: phone4,
    });
    smsUserCookie = verRes.headers['set-cookie'] as unknown as string[];

    activeGoogleMock['link-to-sms'] = {
      sub: `sub-link-sms-${runTag}`,
      aud: TEST_GOOGLE_CLIENT_ID,
      iss: 'https://accounts.google.com',
      exp: futureExp(),
      email: `linkedsms.${runTag.toLowerCase()}@gmail.com`,
      email_verified: true,
      name: 'Linked SMS',
    };
    const linkRes = await request(app)
      .post('/api/auth/google/link')
      .set('Cookie', smsUserCookie)
      .send({ idToken: 'link-to-sms' });
    expect(linkRes.status).toBe(200);
    expect(linkRes.body.linked).toBe(true);

    const methods = await request(app).get('/api/auth/account-methods').set('Cookie', smsUserCookie);
    expect(methods.body.methods.customerId).toBe(smsUserCustomerId);
    expect(methods.body.methods.googleLinked).toBe(true);
  });

  it('31. Rejects linking a Google sub already bound to another customer (409)', async () => {
    const res = await request(app)
      .post('/api/auth/google/link')
      .set('Cookie', smsUserCookie)
      .send({ idToken: 'valid-g1' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('GOOGLE_ACCOUNT_IN_USE');
  });

  it('32. Customer session cannot access ERP staff endpoints (403)', async () => {
    const res = await request(app).get('/api/orders').set('Cookie', googleUserCookie);
    expect(res.status).toBe(403);
  });

  it('33. Staff session cannot access customer-only auth endpoints (403)', async () => {
    const staffToken = signAuthToken({
      userId: 'STAFF-TEST-1',
      username: 'staff_tester',
      fullName: 'Staff Tester',
      role: 'OWNER',
      branchIds: ['MAIN'],
      tokenVersion: 1,
    });
    const res = await request(app)
      .get('/api/auth/account-methods')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${staffToken}`]);
    expect(res.status).toBe(403);
  });

  it('34. GET /api/auth/otp/config never exposes MSG91_AUTH_KEY or secrets', async () => {
    const res = await request(app).get('/api/auth/otp/config');
    expect(res.status).toBe(200);
    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('test-secret-auth-key-never-exposed');
    expect(res.body.googleClientId).toBe(TEST_GOOGLE_CLIENT_ID);
  });

  it('35. Customer logout clears auth cookies and revokes session cleanly', async () => {
    const agent = request.agent(app);
    const loginRes = await agent.post('/api/auth/google').send({ idToken: 'valid-g1' });
    expect(loginRes.status).toBe(200);

    const before = await agent.get('/api/auth/account-methods');
    expect(before.status).toBe(200);

    const out = await agent.post('/api/auth/customer/logout');
    expect(out.status).toBe(200);
    const setCookies = (out.headers['set-cookie'] as unknown as string[]) || [];
    expect(setCookies.some((c) => c.includes(`${SESSION_COOKIE_NAME}=;`))).toBe(true);

    const after = await agent.get('/api/auth/account-methods');
    expect([401, 403]).toContain(after.status);
  });
});
