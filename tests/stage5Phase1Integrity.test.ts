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
    throw new Error(`Unsafe database name "${dbName}" for integration tests.`);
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

describe.skipIf(!hasIsolatedTestDb)('Stage 5 Phase 1 — P0 Financial Integrity, Reconciliation, Security Events & Concurrency', () => {
  const adminAgent = request.agent(app);
  const createdOrderIds: string[] = [];

  beforeAll(async () => {
    assertSafeIsolatedTestDatabaseUrl(process.env.DATABASE_URL);
    setTestDatabaseReadyOverride(true);
    const prisma = getPrisma();
    await seedCoreRbacAndDefaults();

    const passHash = await hashPassword('Phase1Test@2026');
    await prisma.staffUser.upsert({
      where: { userId: 'USR-P1-ADMIN' },
      update: { passwordHash: passHash, isActive: true, roleCode: 'SUPER_ADMIN' },
      create: {
        userId: 'USR-P1-ADMIN',
        username: 'p1_admin',
        fullName: 'Phase 1 Admin',
        passwordHash: passHash,
        roleCode: 'SUPER_ADMIN',
        isActive: true,
      },
    });
    await prisma.userBranchAccess.deleteMany({ where: { userId: 'USR-P1-ADMIN' } });
    await prisma.userBranchAccess.create({ data: { userId: 'USR-P1-ADMIN', branchId: 'BR-001' } });

    await prisma.customer.upsert({
      where: { customerId: 'CTP101' },
      update: { primaryPhone: '9888800101' },
      create: { customerId: 'CTP101', customerName: 'Phase 1 Test Customer', primaryPhone: '9888800101', measurementUnit: 'in' },
    });

    const loginRes = await adminAgent.post('/api/auth/login').send({ username: 'p1_admin', password: 'Phase1Test@2026' });
    expect(loginRes.status).toBe(200);
  });

  afterAll(async () => {
    try {
      const prisma = getPrisma();
      if (createdOrderIds.length > 0) {
        await prisma.payment.deleteMany({ where: { orderId: { in: createdOrderIds } } });
        await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
      }
    } finally {
      await disconnectPrisma();
    }
  });

  it('prevents overpayments, rejects further payments once PAID, honors idempotency, and serializes concurrent attempts', async () => {
    const orderId = `P1PAY-${Date.now()}`.slice(0, 20);
    createdOrderIds.push(orderId);
    const today = new Date().toISOString().slice(0, 10);

    const createOrderRes = await adminAgent.post('/api/orders').send({
      id: orderId,
      serialNumber: orderId,
      branchId: 'BR-001',
      status: 'NEW',
      orderSource: 'OFFLINE',
      cuttingOrderType: 'BLOUSE',
      customer: { customerId: 'CTP101', billNumber: orderId, date: today, customerName: 'Phase 1 Test Customer', primaryPhone: '9888800101' },
      billing: {
        items: [{ id: 'it-1', itemName: 'Blouse', quantity: 1, rate: 1000, amount: 1000 }],
        additionalCharges: { stitchingCharges: 0, materialCharges: 0, designCharges: 0, otherCharges: 0, discount: 0 },
        subtotal: 1000,
        grandTotal: 1000,
        advanceAmount: 0,
        amountPaid: 0,
        balanceAmount: 1000,
        paymentMethod: 'Cash',
        paymentStatus: 'UNPAID',
        orderDate: today,
        dueDate: today,
        priority: 'Normal',
      },
    });
    expect(createOrderRes.status).toBe(201);

    // 1. Overpayment (> balance 1000) rejected with 400
    const overRes = await adminAgent.post('/api/payments').send({
      orderId,
      amount: 1200,
      paymentType: 'PARTIAL',
      paymentMethod: 'CASH',
    });
    expect(overRes.status).toBe(400);
    expect(overRes.body.code).toBe('AMOUNT_EXCEEDS_BALANCE');

    // 2. Partial payment ₹400 with Idempotency-Key succeeds once, retry deduplicates
    const idemKey = `IDEM-${orderId}-400`;
    const p1 = await adminAgent
      .post('/api/payments')
      .set('Idempotency-Key', idemKey)
      .send({ orderId, amount: 400, paymentType: 'ADVANCE', paymentMethod: 'CASH' });
    expect(p1.status).toBe(201);
    expect(p1.body.totalPaid).toBe(400);
    expect(p1.body.balance).toBe(600);

    const p1Retry = await adminAgent
      .post('/api/payments')
      .set('Idempotency-Key', idemKey)
      .send({ orderId, amount: 400, paymentType: 'ADVANCE', paymentMethod: 'CASH' });
    expect(p1Retry.status).toBe(200);
    expect(p1Retry.body.duplicatePrevented).toBe(true);

    // 3. Two simultaneous ₹600 FINAL requests race -> only ONE may succeed; totalPaid must never exceed ₹1,000
    const [rA, rB] = await Promise.all([
      adminAgent
        .post(`/api/erp/orders/${encodeURIComponent(orderId)}/collect-payment`)
        .set('Idempotency-Key', `RACE-A-${orderId}`)
        .send({ amount: 600, paymentMethod: 'UPI' }),
      adminAgent
        .post(`/api/erp/orders/${encodeURIComponent(orderId)}/collect-payment`)
        .set('Idempotency-Key', `RACE-B-${orderId}`)
        .send({ amount: 600, paymentMethod: 'UPI' }),
    ]);

    const statuses = [rA.status, rB.status].sort((a, b) => a - b);
    expect(statuses[0]).toBe(201);
    expect([400, 409]).toContain(statuses[1]);

    // 4. Subsequent attempt on PAID order rejected with 409 ORDER_ALREADY_PAID
    const afterPaidRes = await adminAgent.post('/api/payments').send({
      orderId,
      amount: 10,
      paymentType: 'FINAL',
      paymentMethod: 'CASH',
    });
    expect(afterPaidRes.status).toBe(409);
    expect(afterPaidRes.body.code).toBe('ORDER_ALREADY_PAID');
  });

  it('flags historical overpayments and rapid duplicate payment rows in finance reconciliation', async () => {
    const orderId = `P1REC-${Date.now()}`.slice(0, 20);
    createdOrderIds.push(orderId);
    const prisma = getPrisma();

    await prisma.order.create({
      data: {
        id: orderId,
        serialNumber: orderId,
        billNumber: orderId,
        branchId: 'BR-001',
        customerId: 'CTP101',
        rawCustomerId: 'CTP101',
        customerNameSnap: 'Phase 1 Test Customer',
        customerPhoneSnap: '9888800101',
        grandTotal: 650,
        amountPaid: 1300,
        balanceAmount: 0,
        paymentStatus: 'PAID',
      },
    });
    await prisma.payment.createMany({
      data: [
        {
          paymentId: `PAY-DUP1-${Date.now()}`,
          orderId,
          customerId: 'CTP101',
          amount: 650,
          paymentType: 'FINAL',
          paymentMethod: 'UPI',
          paymentStatus: 'VERIFIED',
          branchId: 'BR-001',
        },
        {
          paymentId: `PAY-DUP2-${Date.now() + 1}`,
          orderId,
          customerId: 'CTP101',
          amount: 650,
          paymentType: 'FINAL',
          paymentMethod: 'UPI',
          paymentStatus: 'VERIFIED',
          branchId: 'BR-001',
        },
      ],
    });

    const finRes = await adminAgent.get('/api/erp/analytics/finance?period=THIS_MONTH');
    expect(finRes.status).toBe(200);
    expect(finRes.body.reconciliation?.mismatchCount).toBeGreaterThanOrEqual(1);
    const flagged = (finRes.body.reconciliation?.mismatches || []).find((m: any) => m.orderId === orderId);
    expect(flagged).toBeDefined();
    expect(flagged.category).toBe('OVERPAYMENT_EXCEEDS_TOTAL');
    expect(flagged.difference).toBe(650);
    expect(
      (finRes.body.reconciliation?.duplicatePayments || []).some((d: any) => d.orderId === orderId)
    ).toBe(true);
  });

  it('serves GET /api/erp/security/events cleanly without BigInt 500 error', async () => {
    const prisma = getPrisma();
    await prisma.activityLog.create({
      data: {
        actorId: 'USR-P1-ADMIN',
        actorName: 'p1_admin',
        actorRole: 'SUPER_ADMIN',
        branchId: 'BR-001',
        entityType: 'SECURITY',
        entityId: 'SEC-TEST',
        action: 'SECURITY_EVENT_AUDIT_TEST',
        detailsJson: { ip: '127.0.0.1' },
      },
    });

    const secRes = await adminAgent.get('/api/erp/security/events?limit=10&offset=0');
    expect(secRes.status).toBe(200);
    expect(secRes.body.ok).toBe(true);
    expect(Array.isArray(secRes.body.events)).toBe(true);
    expect(secRes.body.events.length).toBeGreaterThanOrEqual(1);
    expect(typeof secRes.body.events[0].id).toBe('string');
  });

  it('enforces optimistic concurrency on PUT /api/orders/:id and returns HTTP 409 ORDER_CONFLICT on stale updates', async () => {
    const orderId = `P1CON-${Date.now()}`.slice(0, 20);
    createdOrderIds.push(orderId);
    const today = new Date().toISOString().slice(0, 10);

    const createRes = await adminAgent.post('/api/orders').send({
      id: orderId,
      serialNumber: orderId,
      branchId: 'BR-001',
      status: 'NEW',
      cuttingOrderType: 'KURTHI',
      customer: { customerId: 'CTP101', billNumber: orderId, date: today, customerName: 'Phase 1 Test Customer', primaryPhone: '9888800101' },
      billing: {
        items: [{ id: 'it-c1', itemName: 'Kurthi', quantity: 1, rate: 1200, amount: 1200 }],
        subtotal: 1200,
        grandTotal: 1200,
        advanceAmount: 0,
        amountPaid: 0,
        balanceAmount: 1200,
        orderDate: today,
        dueDate: today,
        priority: 'Normal',
      },
    });
    expect(createRes.status).toBe(201);
    const staleTimestamp = new Date(Date.now() - 60_000).toISOString();

    const conflictRes = await adminAgent.put(`/api/orders/${encodeURIComponent(orderId)}`).send({
      id: orderId,
      expectedUpdatedAt: staleTimestamp,
      billing: { ...createRes.body.billing, deliveryNotes: 'Stale overwrite attempt' },
    });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.code).toBe('ORDER_CONFLICT');
    expect(conflictRes.body.latestUpdatedAt).toBeDefined();

    const validRes = await adminAgent.put(`/api/orders/${encodeURIComponent(orderId)}`).send({
      id: orderId,
      expectedUpdatedAt: createRes.body.updatedAt,
      billing: { ...createRes.body.billing, deliveryNotes: 'Fresh valid update' },
    });
    expect(validRes.status).toBe(200);
    expect(validRes.body.billing.deliveryNotes).toBe('Fresh valid update');
  });
});
