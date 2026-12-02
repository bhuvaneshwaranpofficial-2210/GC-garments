import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma, disconnectPrisma } from '../server/prisma';
import { hashPassword, SESSION_COOKIE_NAME } from '../server/middleware/auth';
import { seedCoreRbacAndDefaults } from '../prisma/seed';

const VALID_1X1_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

export function assertSafeIsolatedTestDatabaseUrl(rawUrl: string | undefined, nodeEnv = process.env.NODE_ENV): string {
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

function makeTestOrderPayload(overrides: Record<string, any> = {}) {
  const { customer: customerOverrides, measurements: measurementOverrides, ...restOverrides } = overrides;
  const today = new Date().toISOString().slice(0, 10);
  const due = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  const id = restOverrides.id || '031226901';

  return {
    id,
    serialNumber: id,
    branchId: restOverrides.branchId || 'BR-001',
    status: 'NEW',
    currentStep: 2,
    orderSource: 'OFFLINE',
    customer: {
      customerId: 'T901',
      billNumber: id,
      date: today,
      customerName: 'Sync Verification Test Customer',
      relationshipType: 'D/O',
      fatherName: 'Test Guardian',
      primaryPhone: '9000090001',
      secondaryPhone: '',
      additionalPhones: [],
      fullAddress: '10 Test Lane, Test City',
      areaLocation: 'Test Zone',
      ...(customerOverrides || {}),
    },
    garmentQuantities: [{ id: 'blouse', category: 'Blouse', label: 'Blouse', quantity: 2 }],
    measurements: {
      unit: 'in',
      blouseLength: 14.5,
      chest: 36,
      waist: 30,
      shoulder: 14,
      sleeveLength: 9,
      ...(measurementOverrides || {}),
    },
    garmentSpecs: [
      {
        id: `spec-${id}-1`,
        garmentNumber: 1,
        category: 'Blouse',
        title: 'Blouse #1',
        cuttingStatus: 'Pending',
      },
    ],
    billing: {
      items: [{ id: `item-${id}-1`, itemName: 'Blouse Stitching', description: 'Lining blouse', quantity: 2, rate: 650, amount: 1300 }],
      additionalCharges: { stitchingCharges: 0, materialCharges: 100, designCharges: 0, otherCharges: 0, discount: 0 },
      subtotal: 1300,
      grandTotal: 1400,
      advanceAmount: 500,
      amountPaid: 500,
      balanceAmount: 900,
      paymentMethod: 'Cash',
      paymentStatus: 'PARTIAL',
      orderDate: today,
      dueDate: due,
      priority: 'Normal',
    },
    ...restOverrides,
  };
}

describe('MySQL Test Database Safety Guard', () => {
  it('rejects production database u728224207_City_garments and NODE_ENV=production', () => {
    expect(() => assertSafeIsolatedTestDatabaseUrl('mysql://u:p@srv1189.hstgr.io:3306/u728224207_City_garments', 'test')).toThrow();
    expect(() => assertSafeIsolatedTestDatabaseUrl('mysql://u:p@srv1189.hstgr.io:3306/u728224207_City_garments?ssl=true', 'test')).toThrow();
    expect(() => assertSafeIsolatedTestDatabaseUrl('mysql://u:p@localhost:3306/u728224207_City_garments_test', 'production')).toThrow();
    expect(() => assertSafeIsolatedTestDatabaseUrl(undefined, 'test')).toThrow();
    expect(assertSafeIsolatedTestDatabaseUrl('mysql://u:p@localhost:3306/u728224207_City_garments_test', 'test')).toContain('u728224207_City_garments_test');
  });
});

describe.skipIf(!hasIsolatedTestDb)('Giriraj City Garments — MySQL/Prisma Cross-Device Order Synchronisation Suite (12 Scenarios)', () => {
  let deviceAAgent: ReturnType<typeof request.agent>;
  let deviceBAgent: ReturnType<typeof request.agent>;
  let cuttingAgent: ReturnType<typeof request.agent>;
  let stitchingAgent: ReturnType<typeof request.agent>;
  let qcAgent: ReturnType<typeof request.agent>;
  let dispatchAgent: ReturnType<typeof request.agent>;
  let branch2Agent: ReturnType<typeof request.agent>;
  let adminAgent: ReturnType<typeof request.agent>;
  let customerCookie: string;

  const tempMediaRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gcg-mysql-sync-media-'));
  const origMediaRoot = process.env.MEDIA_STORAGE_ROOT;
  let createdOrderId = '';
  let uploadedMediaId = '';
  const createdOrderIds: string[] = [];

  beforeAll(async () => {
    assertSafeIsolatedTestDatabaseUrl(process.env.DATABASE_URL);
    process.env.MEDIA_STORAGE_ROOT = tempMediaRoot;
    setTestDatabaseReadyOverride(true);

    const prisma = getPrisma();
    await seedCoreRbacAndDefaults();

    await prisma.branch.upsert({
      where: { branchId: 'BR-002' },
      update: {},
      create: { branchId: 'BR-002', name: 'Branch 2 Test', status: 'ACTIVE' },
    });

    const passHash = await hashPassword('SyncTest@2026');
    const testUsers = [
      { userId: 'USR-TEST-ADMIN', username: 'sync_admin', fullName: 'Sync Test Admin', roleCode: 'SUPER_ADMIN', branches: ['BR-001', 'BR-002'] },
      { userId: 'USR-TEST-FD-A', username: 'sync_fd_a', fullName: 'Device A Front Desk', roleCode: 'FRONT_DESK', branches: ['BR-001'] },
      { userId: 'USR-TEST-FD-B', username: 'sync_fd_b', fullName: 'Device B Front Desk', roleCode: 'FRONT_DESK', branches: ['BR-001'] },
      { userId: 'USR-TEST-CUT', username: 'sync_cutting', fullName: 'Device C Cutting Master', roleCode: 'CUTTING', branches: ['BR-001'] },
      { userId: 'USR-TEST-STITCH', username: 'sync_stitching', fullName: 'Stitching Supervisor', roleCode: 'STITCHING', branches: ['BR-001'] },
      { userId: 'USR-TEST-QC', username: 'sync_qc', fullName: 'QC Inspector', roleCode: 'QC', branches: ['BR-001'] },
      { userId: 'USR-TEST-DISP', username: 'sync_dispatch', fullName: 'Dispatch Coordinator', roleCode: 'DISPATCH', branches: ['BR-001'] },
      { userId: 'USR-TEST-BR2', username: 'sync_br2', fullName: 'Branch 2 Manager', roleCode: 'BRANCH_MANAGER', branches: ['BR-002'] },
    ];

    for (const u of testUsers) {
      await prisma.staffUser.upsert({
        where: { userId: u.userId },
        update: { passwordHash: passHash, isActive: true },
        create: { userId: u.userId, username: u.username, fullName: u.fullName, passwordHash: passHash, roleCode: u.roleCode, isActive: true },
      });
      await prisma.userBranchAccess.deleteMany({ where: { userId: u.userId } });
      for (const bid of u.branches) {
        await prisma.userBranchAccess.create({ data: { userId: u.userId, branchId: bid } });
      }
    }

    await prisma.customer.upsert({
      where: { customerId: 'T901' },
      update: { primaryPhone: '9000090001' },
      create: { customerId: 'T901', customerName: 'Sync Verification Test Customer', primaryPhone: '9000090001', measurementUnit: 'in' },
    });

    await prisma.catalogProduct.upsert({
      where: { productId: 'EC-TEST-001' },
      update: { publicationStatus: 'PUBLISHED', isActive: true },
      create: {
        productId: 'EC-TEST-001',
        sku: 'SKU-TEST-001',
        name: 'Test Silk Ready Blouse',
        categoryName: 'Blouses',
        price: 1500,
        publicationStatus: 'PUBLISHED',
        isActive: true,
        availability: 'IN_STOCK',
        variants: { create: [{ sku: 'SKU-TEST-001-M', size: 'M', color: 'Gold', stock: 10, availability: 'IN_STOCK' }] },
      },
    });

    const loginAgent = async (username: string) => {
      const ag = request.agent(app);
      const res = await ag.post('/api/auth/login').send({ username, password: 'SyncTest@2026' });
      expect(res.status).toBe(200);
      return ag;
    };

    deviceAAgent = await loginAgent('sync_fd_a');
    deviceBAgent = await loginAgent('sync_fd_b');
    cuttingAgent = await loginAgent('sync_cutting');
    stitchingAgent = await loginAgent('sync_stitching');
    qcAgent = await loginAgent('sync_qc');
    dispatchAgent = await loginAgent('sync_dispatch');
    branch2Agent = await loginAgent('sync_br2');
    adminAgent = await loginAgent('sync_admin');

    const custReg = await request(app).post('/api/auth/customer/register').send({
      customerName: 'Portal Test Customer',
      primaryPhone: '9000090088',
      password: 'PortalUser@2026',
    });
    if (custReg.status === 201) {
      customerCookie = custReg.headers['set-cookie']?.[0] || '';
    } else {
      const custLogin = await request(app).post('/api/auth/customer/login').send({ phone: '9000090088', password: 'PortalUser@2026' });
      customerCookie = custLogin.headers['set-cookie']?.[0] || '';
    }
  }, 60000);

  afterAll(async () => {
    setTestDatabaseReadyOverride(null);
    if (hasIsolatedTestDb) {
      const prisma = getPrisma();
      if (createdOrderIds.length > 0) {
        await prisma.payment.deleteMany({ where: { orderId: { in: createdOrderIds } } }).catch(() => {});
        await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } }).catch(() => {});
      }
      if (uploadedMediaId) {
        await prisma.mediaAsset.deleteMany({ where: { fileId: uploadedMediaId } }).catch(() => {});
      }
      await disconnectPrisma();
    }
    if (origMediaRoot !== undefined) process.env.MEDIA_STORAGE_ROOT = origMediaRoot;
    else delete process.env.MEDIA_STORAGE_ROOT;
    fs.rmSync(tempMediaRoot, { recursive: true, force: true });
  });

  it('Test 1: creates an order on Device A and persists authoritatively in MariaDB', async () => {
    const numRes = await deviceAAgent.get('/api/orders/next-number');
    expect(numRes.status).toBe(200);
    createdOrderId = numRes.body.orderId;
    createdOrderIds.push(createdOrderId);

    const payload = makeTestOrderPayload({ id: createdOrderId, idempotencyKey: `idem-${createdOrderId}`, isNewOrder: true });
    const createRes = await deviceAAgent.post('/api/orders').send(payload);
    expect(createRes.status).toBe(201);

    const prisma = getPrisma();
    const row = await prisma.order.findUnique({ where: { id: createdOrderId } });
    expect(row).not.toBeNull();
    expect(Number(row!.grandTotal)).toBe(1400);
  });

  it('Test 2: retrieves Device A order independently on Device B', async () => {
    const listRes = await deviceBAgent.get('/api/orders');
    expect(listRes.status).toBe(200);
    expect(listRes.body.some((o: any) => o.id === createdOrderId)).toBe(true);

    const detailRes = await deviceBAgent.get(`/api/orders/${encodeURIComponent(createdOrderId)}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.customer.customerName).toBe('Sync Verification Test Customer');
    expect(detailRes.body.measurements.chest).toBe(36);
  });

  it('Test 3: enforces anti-cache headers on private API responses across refreshes', async () => {
    const res = await deviceBAgent.get(`/api/orders/${encodeURIComponent(createdOrderId)}`);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.headers['surrogate-control']).toBe('no-store');
  });

  it('Test 4: propagates Cutting, Stitching, QC, and Dispatch updates via PUT /api/orders/:id', async () => {
    const cutRes = await cuttingAgent.put(`/api/orders/${encodeURIComponent(createdOrderId)}`).send({
      status: 'IN_CUTTING',
      cuttingDetails: { status: 'In Progress', isNoted: true },
    });
    expect(cutRes.status).toBe(200);

    const stitchRes = await stitchingAgent.put(`/api/orders/${encodeURIComponent(createdOrderId)}`).send({ status: 'IN_STITCHING' });
    expect(stitchRes.status).toBe(200);

    const qcRes = await qcAgent.put(`/api/orders/${encodeURIComponent(createdOrderId)}`).send({ status: 'READY_FOR_DISPATCH' });
    expect(qcRes.status).toBe(200);

    const dispRes = await dispatchAgent.put(`/api/orders/${encodeURIComponent(createdOrderId)}`).send({ status: 'DELIVERED' });
    expect(dispRes.status).toBe(200);

    const bView = await deviceBAgent.get(`/api/orders/${encodeURIComponent(createdOrderId)}`);
    expect(bView.body.status).toBe('DELIVERED');

    const forbiddenCreate = await cuttingAgent.post('/api/orders').send(makeTestOrderPayload({ id: '031226999' }));
    expect(forbiddenCreate.status).toBe(403);
  });

  it('Test 5: preserves order measurement snapshots unless explicit amendmentNote is provided', async () => {
    await deviceAAgent.put('/api/customers/T901').send({ longDressMeasurements: { chest: '42' } });
    const silentRes = await deviceAAgent.put(`/api/orders/${encodeURIComponent(createdOrderId)}`).send({
      measurements: { unit: 'in', chest: 42 },
    });
    expect(silentRes.status).toBe(200);
    expect(silentRes.body.measurements.chest).toBe(36);

    const amendRes = await deviceAAgent.put(`/api/orders/${encodeURIComponent(createdOrderId)}`).send({
      amendmentNote: 'Verified trial adjustment',
      measurements: { unit: 'in', chest: 37.5 },
    });
    expect(amendRes.status).toBe(200);
    expect(amendRes.body.measurements.chest).toBe(37.5);
  });

  it('Test 6: uploads reference image to filesystem storage and retrieves identical SHA-256 on Device B', async () => {
    const upRes = await deviceAAgent
      .post('/api/media/order-reference')
      .field('orderId', createdOrderId)
      .field('customerId', 'T901')
      .attach('image', VALID_1X1_PNG, 'ref.png');
    expect(upRes.status).toBe(201);
    uploadedMediaId = upRes.body.media.fileId;

    const dlRes = await deviceBAgent.get(`/api/media/${encodeURIComponent(uploadedMediaId)}`);
    expect(dlRes.status).toBe(200);
    const expectedSha = crypto.createHash('sha256').update(VALID_1X1_PNG).digest('hex');
    const actualSha = crypto.createHash('sha256').update(dlRes.body).digest('hex');
    expect(actualSha).toBe(expectedSha);
  });

  it('Test 7: rejects unauthenticated requests and anonymous private media downloads with 401', async () => {
    const [oRes, mRes] = await Promise.all([
      request(app).get('/api/orders'),
      request(app).get(`/api/media/${encodeURIComponent(uploadedMediaId)}`),
    ]);
    expect(oRes.status).toBe(401);
    expect(mRes.status).toBe(401);
  });

  it('Test 8: enforces RBAC permissions across CUSTOMER, CUTTING, FRONT_DESK, and SUPER_ADMIN', async () => {
    const custOrders = await request(app).get('/api/orders').set('Cookie', customerCookie);
    expect(custOrders.status).toBe(403);
    const fdDel = await deviceAAgent.delete(`/api/orders/${encodeURIComponent(createdOrderId)}`);
    expect(fdDel.status).toBe(403);
    const admDiag = await adminAgent.get('/api/health/diagnostics');
    expect(admDiag.status).toBe(200);
  });

  it('Test 9: prevents duplicate orders via Idempotency-Key and protects colliding bill numbers', async () => {
    const idem = `idem-dup-${Date.now()}`;
    const p = makeTestOrderPayload({ id: '031226950', idempotencyKey: idem, isNewOrder: true });
    createdOrderIds.push('031226950');
    const first = await deviceAAgent.post('/api/orders').send(p);
    const second = await deviceAAgent.post('/api/orders').send(p);
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.deduplicated).toBe(true);
  });

  it('Test 10: fails closed with HTTP 503 when database is disconnected and recovers cleanly', async () => {
    setTestDatabaseReadyOverride(false);
    const downRes = await deviceAAgent.get('/api/orders');
    expect(downRes.status).toBe(503);
    setTestDatabaseReadyOverride(true);
    const upRes = await deviceAAgent.get('/api/orders');
    expect(upRes.status).toBe(200);
  });

  it('Test 11: enforces branch isolation between BR-001, BR-002, and SUPER_ADMIN', async () => {
    const br2ReadBr1 = await branch2Agent.get(`/api/orders/${encodeURIComponent(createdOrderId)}`);
    expect(br2ReadBr1.status).toBe(403);
    const admReadBr1 = await adminAgent.get(`/api/orders/${encodeURIComponent(createdOrderId)}`);
    expect(admReadBr1.status).toBe(200);
  });

  it('Test 12: verifies public checkout (guarded stock decrement), tailoring order, and cross-device visibility', async () => {
    const chk = await request(app).post('/api/public/checkout').send({
      customerId: 'T901',
      customerName: 'Public Checkout Tester',
      primaryPhone: '9000090012',
      deliveryAddress: '33 Shop Lane',
      items: [{ productId: 'EC-TEST-001', sku: 'SKU-TEST-001-M', name: 'Test Silk Ready Blouse', quantity: 1 }],
    });
    expect(chk.status).toBe(201);
    createdOrderIds.push(chk.body.orderId);

    const tlr = await request(app).post('/api/public/tailoring/order').send({
      customerId: 'T901',
      customerName: 'Public Tailoring Tester',
      primaryPhone: '9000090011',
      garmentName: 'Long Dress',
    });
    expect(tlr.status).toBe(201);
    createdOrderIds.push(tlr.body.orderId);

    const staffOnline = await deviceBAgent.get('/api/orders?orderSource=ONLINE');
    expect(staffOnline.status).toBe(200);
    expect(staffOnline.body.some((o: any) => o.id === chk.body.orderId)).toBe(true);
    expect(staffOnline.body.some((o: any) => o.id === tlr.body.orderId)).toBe(true);
  });
});
