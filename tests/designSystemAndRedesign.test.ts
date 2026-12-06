import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { disconnectPrisma } from '../server/prisma';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments'),
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe.skipIf(!hasIsolatedTestDb)('Management Redesign — Error Handler & Seeded Commerce Super Admin', () => {
  beforeAll(async () => {
    await disconnectPrisma();
    setTestDatabaseReadyOverride(true);
  }, 60000);

  afterAll(async () => {
    setTestDatabaseReadyOverride(null);
    await disconnectPrisma();
  }, 60000);

  it('1. Attaches X-Trace-Id header and returns safe 401 on unauthenticated Commerce API', async () => {
    const res = await request(app).get('/api/commerce/ops/overview');
    expect(res.status).toBe(401);
    expect(res.headers['x-trace-id']).toMatch(/^GCG-/);
    expect(res.body.error).toBeTruthy();
  }, 15000);

  it('2. Authenticates seeded Commerce Super Admin via email and rejects invalid password safely', async () => {
    const bad = await request(app)
      .post('/api/commerce/auth/login')
      .send({ username: 'boganbhuvanesh2213@gmail.com', password: 'WrongPassword!' });
    expect(bad.status).toBe(401);
    expect(bad.body.error).toBe('Invalid E-commerce credentials');

    const ok = await request(app)
      .post('/api/commerce/auth/login')
      .send({ username: 'boganbhuvanesh2213@gmail.com', password: 'Boganbhuvi007$' });
    expect(ok.status).toBe(200);
    expect(ok.body.user.email).toBe('boganbhuvanesh2213@gmail.com');
    expect(ok.body.user.role).toBe('COMMERCE_SUPER_ADMIN');

    // Part 14: Verify dashboard KPI consistency & reviews endpoint
    const cookie = (ok.headers['set-cookie'] || [])[0]?.split(';')[0] || '';
    const [ovRes, revRes] = await Promise.all([
      request(app).get('/api/commerce/ops/overview?range=30d').set('Cookie', cookie),
      request(app).get('/api/commerce/ops/reviews').set('Cookie', cookie),
    ]);
    expect(ovRes.status).toBe(200);
    expect(typeof ovRes.body.kpis.grossSales).toBe('number');
    expect(typeof ovRes.body.kpis.ordersReceived).toBe('number');
    expect(typeof ovRes.body.kpis.averageOrderValue).toBe('number');
    if (ovRes.body.kpis.ordersReceived > 0) {
      expect(ovRes.body.kpis.grossSales).toBeGreaterThan(0);
    }
    expect(revRes.status).toBe(200);
    expect(Array.isArray(revRes.body.reviews)).toBe(true);
  }, 20000);
});
