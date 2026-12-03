import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma, disconnectPrisma } from '../server/prisma';
import { hashPassword } from '../server/middleware/auth';
import { seedCoreRbacAndDefaults } from '../prisma/seed';

function assertSafeIsolatedTestDatabaseUrl(rawUrl: string | undefined, nodeEnv = process.env.NODE_ENV): string {
  if (nodeEnv === 'production' || !rawUrl || rawUrl.includes('u728224207_City_garments?')) {
    throw new Error('Unsafe database configuration for integration tests');
  }
  const parsed = new URL(rawUrl);
  const dbName = parsed.pathname.replace(/^\//, '');
  if (!dbName || dbName.toLowerCase() === 'u728224207_city_garments') {
    throw new Error(`Unsafe database name "${dbName}" for integration tests: production database is forbidden.`);
  }
  return rawUrl;
}

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
let hasIsolatedTestDb = false;
try {
  if (rawTestDbUrl) {
    assertSafeIsolatedTestDatabaseUrl(rawTestDbUrl);
    process.env.DATABASE_URL = rawTestDbUrl;
    hasIsolatedTestDb = true;
  }
} catch {
  hasIsolatedTestDb = false;
}

describe.skipIf(!hasIsolatedTestDb)('Phase 6 — ERP Customer Management Verification (MySQL)', () => {
  let staffCookieA: string[] = [];
  let staffCookieB: string[] = [];
  let createdCustomerId = '';

  beforeAll(async () => {
    setTestDatabaseReadyOverride(true);
    await seedCoreRbacAndDefaults();
    const prisma = getPrisma();

    await prisma.order.deleteMany({ where: { id: 'CM-ORD-001' } });
    await prisma.customer.deleteMany({
      where: { primaryPhone: '9888877771' },
    });
    await prisma.staffUser.deleteMany({
      where: { username: { in: ['cm_device_a', 'cm_device_b', '9888877771'] } },
    });

    const passHash = await hashPassword('CustTestPass123!');
    for (const [uid, uname] of [
      ['USR-CM-A', 'cm_device_a'],
      ['USR-CM-B', 'cm_device_b'],
    ]) {
      await prisma.staffUser.upsert({
        where: { username: uname },
        update: { passwordHash: passHash, roleCode: 'SUPER_ADMIN', isActive: true },
        create: {
          userId: uid,
          username: uname,
          fullName: `Staff ${uname}`,
          passwordHash: passHash,
          roleCode: 'SUPER_ADMIN',
          isActive: true,
          branchAccess: { create: [{ branchId: 'BR-001' }] },
        },
      });
    }

    const loginA = await request(app)
      .post('/api/auth/login')
      .send({ username: 'cm_device_a', password: 'CustTestPass123!' });
    const loginB = await request(app)
      .post('/api/auth/login')
      .send({ username: 'cm_device_b', password: 'CustTestPass123!' });
    staffCookieA = loginA.headers['set-cookie'] || [];
    staffCookieB = loginB.headers['set-cookie'] || [];
  }, 20000);

  afterAll(async () => {
    const prisma = getPrisma();
    await prisma.order.deleteMany({ where: { id: 'CM-ORD-001' } }).catch(() => {});
    if (createdCustomerId) {
      await prisma.customer.deleteMany({ where: { customerId: createdCustomerId } }).catch(() => {});
    }
    await prisma.staffUser
      .deleteMany({ where: { username: { in: ['cm_device_a', 'cm_device_b', '9888877771'] } } })
      .catch(() => {});
    setTestDatabaseReadyOverride(null);
    await disconnectPrisma();
  });

  it('verifies creation, initial-wise ID, search, edit, phones, address, measurements, unit, history, archive/restore, order snapshot isolation, cross-device & portal', async () => {
    // 1 & 3. Customer creation + initial-wise ID allocation on Device A
    const createRes = await request(app)
      .post('/api/customers')
      .set('Cookie', staffCookieA)
      .send({
        customerName: 'Kavitha Devi',
        relationshipType: 'W/O',
        husbandName: 'Murugan',
        primaryPhone: '9888877771',
        secondaryPhone: '9888877772',
        additionalPhones: ['9888877773'],
        doorNo: '42',
        street: 'Gandhi Road',
        areaLocation: 'RS Puram',
        city: 'Coimbatore',
        state: 'Tamil Nadu',
        pinCode: '641002',
        fullAddress: '42, Gandhi Road, RS Puram, Coimbatore, Tamil Nadu 641002',
        measurementUnit: 'in',
        longDressMeasurements: { shoulder: '14.5', chest: '36', waist: '30', customTopNote: 'Deep V' },
      });
    expect(createRes.status).toBe(201);
    createdCustomerId = createRes.body.customerId;
    expect(createdCustomerId).toMatch(/^K\d{3,}$/i);
    expect(createRes.body.history.length).toBeGreaterThanOrEqual(1);

    // 2 & 14. Customer search & cross-device retrieval on Device B
    const searchRes = await request(app)
      .get('/api/customers?q=Kavitha')
      .set('Cookie', staffCookieB);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.some((c: any) => c.customerId === createdCustomerId)).toBe(true);

    // 13. Order linkage with historical measurement snapshot (waist: 30)
    const orderRes = await request(app)
      .post('/api/orders')
      .set('Cookie', staffCookieA)
      .send({
        id: 'CM-ORD-001',
        idempotencyKey: 'cm-ord-001-key',
        customer: {
          customerId: createdCustomerId,
          customerName: 'Kavitha Devi',
          primaryPhone: '9888877771',
          billNumber: 'CM-ORD-001',
          date: '2026-12-03',
        },
        measurements: { unit: 'in', waist: 30, chest: 36, shoulder: 14.5 },
        billing: { subtotal: 1200, grandTotal: 1200, advanceAmount: 0, balanceAmount: 1200 },
      });
    expect(orderRes.status).toBe(201);

    // 5, 6, 7, 8, 9, 10. Edit customer phones, address, master measurements & unit (in -> cm), and verify history
    const editRes = await request(app)
      .put(`/api/customers/${createdCustomerId}`)
      .set('Cookie', staffCookieB)
      .send({
        secondaryPhone: '9888877779',
        city: 'Chennai',
        measurementUnit: 'cm',
        longDressMeasurements: { shoulder: '36.83', chest: '91.44', waist: '81.28', customTopNote: 'Deep V' },
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.secondaryPhone).toBe('9888877779');
    expect(editRes.body.city).toBe('Chennai');
    expect(editRes.body.measurementUnit).toBe('cm');
    expect(editRes.body.longDressMeasurements.waist).toBe('81.28');
    expect(editRes.body.history.length).toBeGreaterThanOrEqual(2);

    // Crucial: Verify historical order measurement snapshot was NOT overwritten by master edit!
    const getOrderRes = await request(app)
      .get('/api/orders/CM-ORD-001')
      .set('Cookie', staffCookieA);
    expect(getOrderRes.status).toBe(200);
    expect(getOrderRes.body.measurements.unit).toBe('in');
    expect(getOrderRes.body.measurements.waist).toBe(30);

    // 11 & 12. Customer archiving (because linked order exists) & restoration
    const archiveRes = await request(app)
      .delete(`/api/customers/${createdCustomerId}`)
      .set('Cookie', staffCookieA);
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.archived).toBe(true);
    expect(archiveRes.body.customer.isArchived).toBe(true);

    const restoreRes = await request(app)
      .put(`/api/customers/${createdCustomerId}`)
      .set('Cookie', staffCookieA)
      .send({ isArchived: false });
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.isArchived).toBe(false);

    // 15. Customer portal registration/login & self-service order access
    const regRes = await request(app)
      .post('/api/auth/customer/register')
      .send({
        customerName: 'Kavitha Devi',
        primaryPhone: '9888877771',
        password: 'CustomerPass123!',
      });
    expect(regRes.status).toBe(201);
    const custCookie = regRes.headers['set-cookie'] || [];
    const portalOrders = await request(app)
      .get('/api/customer/me/orders')
      .set('Cookie', custCookie);
    expect(portalOrders.status).toBe(200);
    expect(portalOrders.body.some((o: any) => o.id === 'CM-ORD-001')).toBe(true);
  }, 25000);
});
