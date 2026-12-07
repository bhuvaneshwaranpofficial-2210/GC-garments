import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { prisma, disconnectPrisma } from '../server/prisma';
import { hashPassword, SESSION_COOKIE_NAME } from '../server/middleware/auth';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments'),
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe('Phase 10 — Public Session Probe Guard & Auth Contract', () => {
  it('1. Guards api.getMe() behind isAdminMode in src/App.tsx so public visitors do not trigger /api/auth/me', () => {
    const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    expect(appSource).toMatch(/if\s*\(\s*isAdminMode\s*&&\s*!isCommercePathname\(currentPathname\)\s*\)\s*\{[\s\S]*?api\.getMe\(\)/);
  });

  it('2. Returns 401 for unauthenticated GET /api/auth/me (protected ERP endpoint)', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('3. Returns 401 for malformed or invalid Bearer JWT on GET /api/auth/me', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(res.status).toBe(401);
  });

  it('4. Returns 401 for expired JWT on GET /api/auth/me', async () => {
    const secret = process.env.JWT_SECRET || 'giriraj_dev_jwt_secret_change_in_production';
    const expiredToken = jwt.sign(
      { userId: 'USR-EXP-01', username: 'expired', fullName: 'Expired', role: 'SUPER_ADMIN', branchIds: ['BR-001'], tokenVersion: 1 },
      secret,
      { expiresIn: -10 },
    );
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(res.status).toBe(401);
  });

  it('5. Customer logout returns 200 and clears giriraj_customer_session cookie', async () => {
    const res = await request(app).post('/api/auth/customer/logout');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    const setCookie = String(res.headers['set-cookie'] || '');
    expect(setCookie).toContain('giriraj_customer_session=;');
  });

  it('6. Protected customer endpoint GET /api/customer/me/orders remains 401 without authentication', async () => {
    const res = await request(app).get('/api/customer/me/orders');
    expect(res.status).toBe(401);
  });
});

describe.skipIf(!hasIsolatedTestDb)('Phase 10 — Isolated DB Session Lifecycle & Revocation', () => {
  const suffix = Date.now().toString().slice(-6);
  const username = `p10_staff_${suffix}`;
  const password = `P10Pass#${suffix}`;
  const agent = request.agent(app);

  beforeAll(async () => {
    await disconnectPrisma();
    setTestDatabaseReadyOverride(true);
    const passwordHash = await hashPassword(password);
    await prisma.staffUser.create({
      data: {
        userId: `USR-P10-${suffix}`,
        username,
        fullName: 'Phase 10 Auth Test',
        email: `${username}@girirajcitygarments.com`,
        passwordHash,
        roleCode: 'SUPER_ADMIN',
        isActive: true,
      },
    });
  });

  afterAll(async () => {
    await prisma.staffUser.deleteMany({ where: { username } }).catch(() => {});
    await disconnectPrisma();
  });

  it('7. Valid staff session on GET /api/auth/me returns 200 with Cache-Control: no-store and user', async () => {
    const loginRes = await agent
      .post('/api/auth/login')
      .send({ username, password });
    expect(loginRes.status).toBe(200);

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.headers['cache-control']).toBe('no-store');
    expect(meRes.body.user?.username).toBe(username);
  });

  it('8. Revoked session after POST /api/auth/logout clears session and returns 401 on GET /api/auth/me', async () => {
    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);

    const replayRes = await agent.get('/api/auth/me');
    expect(replayRes.status).toBe(401);
  });

  it('9. Public browsing routes return 200 after logout without authentication', async () => {
    const [homeRes, catalogRes] = await Promise.all([
      agent.get('/api/public/homepage'),
      agent.get('/api/catalog'),
    ]);
    expect(homeRes.status).toBe(200);
    expect(catalogRes.status).toBe(200);
  });
});
