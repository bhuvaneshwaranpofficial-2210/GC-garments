import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { prisma, disconnectPrisma } from '../server/prisma';
import { hashPassword, SESSION_COOKIE_NAME } from '../server/middleware/auth';
import { COMMERCE_SESSION_COOKIE_NAME } from '../server/middleware/commerceAuth';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments'),
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe.skipIf(!hasIsolatedTestDb)('Phase 9 — Independent ERP vs E-Commerce Auth & Consolidated Report', () => {
  const suffix = Date.now().toString().slice(-6);
  const erpUsername = `erp_sep_${suffix}`;
  const commerceEmail = `commerce_sep_${suffix}@girirajcitygarments.com`;
  const testPassword = `TestPass#${suffix}`;

  let erpCookie = '';
  let commerceCookie = '';

  beforeAll(async () => {
    await disconnectPrisma();
    setTestDatabaseReadyOverride(true);
    const pwHash = await hashPassword(testPassword);

    await prisma.staffUser.create({
      data: {
        userId: `USR-SEP-${suffix}`,
        username: erpUsername,
        fullName: 'ERP Test Admin',
        email: `${erpUsername}@girirajcitygarments.com`,
        passwordHash: pwHash,
        roleCode: 'SUPER_ADMIN',
        isActive: true,
      },
    });

    await prisma.commerceAdminUser.create({
      data: {
        adminId: `CADM-SEP-${suffix}`,
        username: commerceEmail,
        email: commerceEmail,
        fullName: 'Commerce Test Admin',
        passwordHash: pwHash,
        roleCode: 'COMMERCE_SUPER_ADMIN',
        isActive: true,
      },
    });
  }, 60000);

  afterAll(async () => {
    await prisma.staffUser.deleteMany({ where: { username: erpUsername } }).catch(() => {});
    await prisma.commerceAdminUser.deleteMany({ where: { email: commerceEmail } }).catch(() => {});
    setTestDatabaseReadyOverride(null);
    await disconnectPrisma();
  }, 60000);

  it('1. ERP login issues giriraj_session and does NOT authenticate E-commerce endpoints', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: erpUsername, password: testPassword });
    expect(loginRes.status).toBe(200);
    const setCookies: string[] = loginRes.headers['set-cookie'] || [];
    const sessionLine = setCookies.find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
    expect(sessionLine).toBeTruthy();
    erpCookie = sessionLine!.split(';')[0];

    // ERP cookie must NOT authenticate /api/commerce/auth/me or /api/commerce/admin/orders
    const commMe = await request(app).get('/api/commerce/auth/me').set('Cookie', erpCookie);
    expect(commMe.status).toBe(401);

    const commOrders = await request(app).get('/api/commerce/admin/orders').set('Cookie', erpCookie);
    expect(commOrders.status).toBe(401);

    const commOps = await request(app).get('/api/commerce/ops/overview').set('Cookie', erpCookie);
    expect(commOps.status).toBe(401);
  }, 20000);

  it('2. E-commerce login issues gcg_commerce_session and does NOT authenticate ERP endpoints', async () => {
    const loginRes = await request(app)
      .post('/api/commerce/auth/login')
      .send({ email: commerceEmail, password: testPassword });
    expect(loginRes.status).toBe(200);
    const setCookies: string[] = loginRes.headers['set-cookie'] || [];
    const commLine = setCookies.find((c) => c.startsWith(`${COMMERCE_SESSION_COOKIE_NAME}=`));
    expect(commLine).toBeTruthy();
    commerceCookie = commLine!.split(';')[0];

    // Commerce cookie works on Commerce endpoints
    const commMe = await request(app).get('/api/commerce/auth/me').set('Cookie', commerceCookie);
    expect(commMe.status).toBe(200);
    expect(commMe.body.user.scope).toBe('COMMERCE_ADMIN');

    const commOrders = await request(app).get('/api/commerce/admin/orders').set('Cookie', commerceCookie);
    expect(commOrders.status).toBe(200);

    // Commerce cookie must NOT authenticate ERP endpoints
    const erpMe = await request(app).get('/api/auth/me').set('Cookie', commerceCookie);
    expect(erpMe.status).toBe(401);
  }, 20000);

  it('3. Logging out of Commerce clears only gcg_commerce_session; ERP session stays valid', async () => {
    const logoutComm = await request(app)
      .post('/api/commerce/auth/logout')
      .set('Cookie', [erpCookie, commerceCookie]);
    expect(logoutComm.status).toBe(200);
    const cleared = (logoutComm.headers['set-cookie'] || []).join(';');
    expect(cleared).toContain(`${COMMERCE_SESSION_COOKIE_NAME}=`);
    expect(cleared).not.toContain(`${SESSION_COOKIE_NAME}=`);

    // ERP session still works
    const erpMe = await request(app).get('/api/auth/me').set('Cookie', erpCookie);
    expect(erpMe.status).toBe(200);
  }, 15000);

  it('4. Owner consolidated report returns ERP and Commerce separately + combined without duplication', async () => {
    const res = await request(app)
      .get('/api/owner/consolidated-report')
      .set('Cookie', erpCookie);
    expect(res.status).toBe(200);
    expect(res.body.walkInErp).toBeDefined();
    expect(res.body.ecommerce).toBeDefined();
    expect(res.body.combined).toBeDefined();
    expect(res.body.duplicationExcluded).toBe(true);
  }, 15000);
});
