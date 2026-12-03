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

describe.skipIf(!hasIsolatedTestDb)('Complete Business Workflow E2E (Isolated MySQL Test DB)', () => {
  let staffCookie: string[] = [];

  beforeAll(async () => {
    setTestDatabaseReadyOverride(true);
    await seedCoreRbacAndDefaults();
    const prisma = getPrisma();

    // Clean any leftover records from prior runs
    await prisma.payment.deleteMany({ where: { orderId: '221026' } });
    await prisma.productionJob.deleteMany({ where: { orderId: '221026' } });
    await prisma.order.deleteMany({ where: { id: '221026' } });
    await prisma.customer.deleteMany({ where: { customerId: 'S552' } });

    const passwordHash = await hashPassword('TestPass123!');
    await prisma.staffUser.upsert({
      where: { username: 'testadmin_e2e' },
      update: { passwordHash, roleCode: 'SUPER_ADMIN', isActive: true },
      create: {
        userId: 'USR-ADMIN-E2E',
        username: 'testadmin_e2e',
        fullName: 'Test Admin E2E',
        passwordHash,
        roleCode: 'SUPER_ADMIN',
        isActive: true,
        branchAccess: { create: [{ branchId: 'BR-001' }] },
      },
    });

    await prisma.customer.create({
      data: {
        customerId: 'S552',
        customerName: 'Sangeetha R',
        primaryPhone: '9876543210',
        measurementUnit: 'in',
        phones: {
          create: [{ slotType: 'PRIMARY', slotOrder: 1, rawPhone: '9876543210', normalized10: '9876543210' }],
        },
        masterMeasurements: {
          create: {
            unit: 'in',
            longDressJson: {
              shoulder: '14.5',
              upperChest: '36',
              lowerChest: '34',
              upperHip: '38',
              lowerHip: '40',
              waist: '30',
              seating: '39',
              bodyHeight: '54',
              bottomHeight: '38',
              sleeveCategory: 'S4',
              armhole: '16',
            },
          },
        },
      },
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'testadmin_e2e', password: 'TestPass123!' });
    expect(loginRes.status).toBe(200);
    staffCookie = loginRes.headers['set-cookie'] || [];
  }, 20000);

  afterAll(async () => {
    const prisma = getPrisma();
    await prisma.payment.deleteMany({ where: { orderId: '221026' } }).catch(() => {});
    await prisma.productionJob.deleteMany({ where: { orderId: '221026' } }).catch(() => {});
    await prisma.order.deleteMany({ where: { id: '221026' } }).catch(() => {});
    await prisma.customer.deleteMany({ where: { customerId: 'S552' } }).catch(() => {});
    await prisma.staffUser.deleteMany({ where: { username: 'testadmin_e2e' } }).catch(() => {});
    setTestDatabaseReadyOverride(null);
    await disconnectPrisma();
  });

  it('executes full business workflow for Customer S552 and Order 221026 in MySQL', async () => {
    const prisma = getPrisma();

    // 1 & 2. Customer selection & master measurement retrieval
    const cust = await prisma.customer.findUnique({
      where: { customerId: 'S552' },
      include: { masterMeasurements: true },
    });
    expect(cust).toBeTruthy();
    expect(cust?.customerName).toBe('Sangeetha R');
    expect((cust?.masterMeasurements?.longDressJson as any)?.waist).toBe('30');

    // 3, 4, 5, 6, 8. Order creation, conversionRecords, bottomWearRecords, billing, confirmation
    const orderPayload = {
      id: '221026',
      idempotencyKey: 'e2e-221026-key',
      customer: {
        customerId: 'S552',
        customerName: 'Sangeetha R',
        primaryPhone: '9876543210',
        billNumber: '221026',
        date: '2026-11-20',
      },
      dueDate: '2026-11-30',
      priority: 'Normal',
      status: 'Confirmed',
      orderStatus: 'CONFIRMED',
      garmentQuantities: [
        { id: 'g-1', category: 'Blouse', label: 'Blouse & Saree', quantity: 2 },
        { id: 'g-2', category: 'Chudidhar', label: 'Chudidhar', quantity: 3 },
        { id: 'g-3', category: 'Anarkali', label: 'Anarkali', quantity: 1 },
        { id: 'g-4', category: 'Bottoms / Pants', label: 'Pant Type', quantity: 2 },
      ],
      measurements: { unit: 'in', waist: 30, chest: 36, shoulder: 14.5 },
      conversionRecords: {
        'Blouse & Saree': { chest: '37.5', waist: '31' },
        Chudidhar: { chest: '38', waist: '32', length: '42' },
        Anarkali: { chest: '38', length: '52' },
        'Pant Type': { waist: '31', seating: '40', bottomHeight: '38' },
      },
      bottomWearRecords: [
        {
          type: 'Pant Type',
          quantity: 2,
          measurements: { waist: 30, seating: 39, bottomHeight: 38 },
          convertedMeasurements: { waist: 31, seating: 40, bottomHeight: 38 },
        },
      ],
      billing: {
        items: [],
        additionalCharges: {
          stitchingCharges: 4500,
          materialCharges: 500,
          designCharges: 0,
          otherCharges: 0,
          discount: 0,
        },
        subtotal: 5000,
        grandTotal: 5000,
        advanceAmount: 2000,
        amountPaid: 0,
        balanceAmount: 5000,
        paymentStatus: 'UNPAID',
        dueDate: '2026-11-30',
      },
    };

    const confirmRes = await request(app)
      .post('/api/orders')
      .set('Cookie', staffCookie)
      .send(orderPayload);

    expect(confirmRes.status).toBe(201);
    expect(confirmRes.body.id).toBe('221026');
    expect(confirmRes.body.productionJobs).toHaveLength(4);

    // 9. Verify ProductionJob records & idempotency on retry
    const retryRes = await request(app)
      .post('/api/orders')
      .set('Cookie', staffCookie)
      .send(orderPayload);
    expect([200, 201]).toContain(retryRes.status);

    const jobsInDb = await prisma.productionJob.findMany({
      where: { orderId: '221026' },
      orderBy: { jobId: 'asc' },
    });
    expect(jobsInDb).toHaveLength(4);
    expect(jobsInDb.map((j) => j.jobId).sort()).toEqual([
      'A-221026',
      'B-221026',
      'C-221026',
      'P-221026',
    ]);

    // 7. Advance payment recording
    const payRes = await request(app)
      .post('/api/payments')
      .set('Cookie', staffCookie)
      .send({
        orderId: '221026',
        customerId: 'S552',
        amount: 2000,
        paymentMethod: 'UPI',
        paymentType: 'ADVANCE',
        transactionReference: 'ADV-221026-2000-UPI',
      });
    expect([200, 201]).toContain(payRes.status);

    // 10. Cutting assignment (B-221026 only)
    const cutRes = await request(app)
      .patch('/api/production-jobs/B-221026')
      .set('Cookie', staffCookie)
      .send({
        productionStatus: 'AWAITING_STITCHING',
        assignedDepartment: 'STITCHING',
        assignedEmployee: 'Master Raju',
        note: 'Cutting completed for Blouse',
      });
    expect(cutRes.status).toBe(200);
    expect(cutRes.body.productionStatus).toBe('AWAITING_STITCHING');

    const chudiJob = await prisma.productionJob.findUnique({ where: { jobId: 'C-221026' } });
    expect(chudiJob?.productionStatus).toBe('AWAITING_CUTTING');

    // 11. Stitching (B-221026)
    const stitchRes = await request(app)
      .patch('/api/production-jobs/B-221026')
      .set('Cookie', staffCookie)
      .send({
        productionStatus: 'AWAITING_QC',
        assignedDepartment: 'QC',
        assignedEmployee: 'Tailor Priya',
      });
    expect(stitchRes.status).toBe(200);
    expect(stitchRes.body.productionStatus).toBe('AWAITING_QC');

    // 12 & 14. QC Approve & Dispatch (B-221026)
    const qcRes = await request(app)
      .patch('/api/production-jobs/B-221026')
      .set('Cookie', staffCookie)
      .send({
        productionStatus: 'QC_APPROVED',
        fulfillmentStatus: 'DISPATCHED',
        assignedDepartment: 'DISPATCH',
      });
    expect(qcRes.status).toBe(200);
    expect(qcRes.body.fulfillmentStatus).toBe('DISPATCHED');

    // 13. Rework on C-221026
    const reworkRes = await request(app)
      .patch('/api/production-jobs/C-221026')
      .set('Cookie', staffCookie)
      .send({
        productionStatus: 'REWORK',
        assignedDepartment: 'STITCHING',
        reworkEntry: {
          defectReason: 'Sleeve length 0.5 inch short',
          routedToDepartment: 'STITCHING',
        },
      });
    expect(reworkRes.status).toBe(200);
    expect(reworkRes.body.reworkHistory).toHaveLength(1);
    expect(reworkRes.body.reworkHistory[0].defectReason).toBe('Sleeve length 0.5 inch short');

    // 15 & 16. Order history & Payment verification
    const getOrderRes = await request(app).get('/api/orders/221026').set('Cookie', staffCookie);
    expect(getOrderRes.status).toBe(200);
    expect(getOrderRes.body.conversionRecords?.['Blouse & Saree']).toEqual({ chest: '37.5', waist: '31' });
    expect(getOrderRes.body.bottomWearRecords).toHaveLength(1);

    const payments = await prisma.payment.findMany({ where: { orderId: '221026' } });
    expect(payments).toHaveLength(1);
    expect(Number(payments[0].amount)).toBe(2000);
  }, 20000);
});
