import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import {
  isPieceEligibleForStitching,
  isPieceEligibleForQc,
  getOrderQcSummary,
  isOrderReadyForDispatch,
  getOrderPipelineBucket,
  computeSlaAging,
} from '../src/utils/pipelineStage';
import { parsePublicRoute } from '../src/utils/seoConfig';
import { Order } from '../src/types/order';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma, disconnectPrisma } from '../server/prisma';
import { syncProductionJobsForOrder, syncProductionJobProgressFromOrder } from '../server/services/productionJobService';
import { seedCoreRbacAndDefaults } from '../prisma/seed';

function makeOrder(overrides: Partial<Order> = {}): Order {
  const base: any = {
    id: 'TEST-STAGE5-001',
    serialNumber: 'GCG-001',
    status: 'NEW',
    cuttingOrderType: 'BLOUSE',
    customer: {
      customerId: 'T001',
      billNumber: 'TEST-STAGE5-001',
      date: '2026-12-06',
      customerName: 'Test Customer',
      relationshipType: 'W/O',
      fatherName: '',
      husbandName: 'Test',
      primaryPhone: '9999900000',
      secondaryPhone: '',
      fullAddress: 'Chennai',
      areaLocation: 'Chennai',
    },
    measurements: { id: 'm1', name: 'Test', unit: 'in', date: '2026-12-06' },
    garmentQuantities: [{ id: 'blouse', category: 'Top', label: 'Blouse', quantity: 1 }],
    garmentSpecs: [
      {
        garmentNumber: 1,
        category: 'Top',
        garmentType: 'Blouse',
        title: 'Blouse #1',
        cuttingStatus: 'Pending',
      },
    ],
    billing: {
      items: [],
      additionalCharges: { stitchingCharges: 0, materialCharges: 0, designCharges: 0, otherCharges: 0, discount: 0 },
      subtotal: 650,
      grandTotal: 650,
      advanceAmount: 200,
      amountPaid: 200,
      balanceAmount: 450,
      paymentMethod: 'UPI',
      paymentStatus: 'PARTIAL',
      orderDate: '2026-12-06',
      dueDate: '2026-12-14',
      priority: 'Normal',
      deliveryNotes: '',
    },
    createdAt: '2026-12-06T09:00:00.000Z',
  };
  return { ...base, ...overrides } as Order;
}

describe('Stage 5 Phase 2–4 — Pipeline Consistency, QC Gate, SLA & Storefront Route Aliases', () => {
  it('routes uncut NEW orders strictly to CUTTING and keeps Stitching/QC/Dispatch empty', () => {
    const order = makeOrder({ status: 'NEW' });
    const spec = order.garmentSpecs[0];
    expect(getOrderPipelineBucket(order)).toBe('CUTTING');
    expect(isPieceEligibleForStitching(order, spec)).toBe(false);
    expect(isPieceEligibleForQc(order, spec)).toBe(false);
    expect(isOrderReadyForDispatch(order)).toBe(false);
  });

  it('promotes CUTTING_COMPLETED order cleanly into STITCHING only', () => {
    const order = makeOrder({
      status: 'CUTTING_COMPLETED',
      cuttingDetails: { status: 'CUTTING_COMPLETED' } as any,
      garmentSpecs: [
        {
          garmentNumber: 1,
          category: 'Top',
          garmentType: 'Blouse',
          title: 'Blouse #1',
          cuttingStatus: 'Completed',
        } as any,
      ],
    });
    const spec = order.garmentSpecs[0];
    expect(getOrderPipelineBucket(order)).toBe('STITCHING');
    expect(isPieceEligibleForStitching(order, spec)).toBe(true);
    expect(isPieceEligibleForQc(order, spec)).toBe(false);
    expect(isOrderReadyForDispatch(order)).toBe(false);
  });

  it('requires explicit QC pass on every garment piece before Dispatch Ready is unlocked', () => {
    const readyQcOrder = makeOrder({
      status: 'READY_FOR_QC',
      garmentSpecs: [
        {
          garmentNumber: 1,
          category: 'Top',
          garmentType: 'Blouse',
          title: 'Blouse #1',
          cuttingStatus: 'Completed',
          stitchingDetails: { status: 'READY_FOR_QC', tailorName: 'Ramesh' },
        } as any,
      ],
    });

    expect(getOrderPipelineBucket(readyQcOrder)).toBe('QC');
    expect(isPieceEligibleForQc(readyQcOrder, readyQcOrder.garmentSpecs[0])).toBe(true);
    expect(getOrderQcSummary(readyQcOrder).passed).toBe(false);
    expect(isOrderReadyForDispatch(readyQcOrder)).toBe(false);

    const passedOrder = makeOrder({
      status: 'READY_FOR_DISPATCH',
      garmentSpecs: [
        {
          garmentNumber: 1,
          category: 'Top',
          garmentType: 'Blouse',
          title: 'Blouse #1',
          cuttingStatus: 'Completed',
          stitchingDetails: { status: 'READY_FOR_QC', tailorName: 'Ramesh' },
          qcDetails: {
            inspectorName: 'Master Anita',
            inspectedAt: '2026-12-06T12:00:00.000Z',
            status: 'PASSED',
            measurementsVerified: true,
            measurementToleranceMm: 6,
            stitchingQualityPassed: true,
            designMatchesSpec: true,
            fittingPassed: true,
            finishingPassed: true,
          },
        } as any,
      ],
    });

    expect(getOrderPipelineBucket(passedOrder)).toBe('DISPATCH');
    expect(getOrderQcSummary(passedOrder).passed).toBe(true);
    expect(isOrderReadyForDispatch(passedOrder)).toBe(true);
  });

  it('excludes DELIVERED orders from all active work queues', () => {
    const delivered = makeOrder({
      status: 'DELIVERED',
      dispatchDetails: { isDelivered: true },
    });
    const spec = delivered.garmentSpecs[0];
    expect(getOrderPipelineBucket(delivered)).toBe('DELIVERED');
    expect(isPieceEligibleForStitching(delivered, spec)).toBe(false);
    expect(isPieceEligibleForQc(delivered, spec)).toBe(false);
    expect(isOrderReadyForDispatch(delivered)).toBe(false);
  });

  it('computes accurate SLA aging labels from dueDate and createdAt timestamps', () => {
    const refNow = new Date('2026-12-06T10:00:00');
    const overdue = computeSlaAging('2026-12-04', '2026-12-01', false, refNow);
    expect(overdue.severity).toBe('OVERDUE');
    expect(overdue.label).toBe('Overdue 2d');

    const dueToday = computeSlaAging('2026-12-06', '2026-12-06', false, refNow);
    expect(dueToday.severity).toBe('DUE_TODAY');
    expect(dueToday.label).toBe('Due Today');

    const completed = computeSlaAging('2026-12-04', '2026-12-01', true, refNow);
    expect(completed.severity).toBe('DELIVERED');
  });

  it('resolves legacy storefront route aliases safely without 404s', () => {
    expect(parsePublicRoute('/login')).toEqual({
      page: 'ACCOUNT',
      accountSection: 'profile',
      redirectTo: '/account',
    });
    expect(parsePublicRoute('/register')).toEqual({
      page: 'ACCOUNT',
      accountSection: 'profile',
      redirectTo: '/account',
    });
    expect(parsePublicRoute('/tailoring/appointment')).toEqual({
      page: 'TAILORING',
      tailoringStep: 'appointment',
      redirectTo: '/custom-tailoring',
    });
  });
});

function hasSafeIsolatedTestDb(): boolean {
  const rawUrl = process.env.TEST_DATABASE_URL;
  if (!rawUrl || rawUrl.includes('u728224207_City_garments?')) return false;
  try {
    const dbName = new URL(rawUrl).pathname.replace(/^\//, '').toLowerCase();
    return Boolean(dbName && dbName !== 'u728224207_city_garments');
  } catch {
    return false;
  }
}

const useIsolatedDb = hasSafeIsolatedTestDb();

describe.skipIf(!useIsolatedDb)('Stage 5 Backend — Serviceability, Checkout Config & ProductionJob Sync', () => {
  const createdOrderIds: string[] = [];

  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL!;
    setTestDatabaseReadyOverride(true);
    getPrisma();
    await seedCoreRbacAndDefaults();
  });

  afterAll(async () => {
    const prisma = getPrisma();
    for (const id of createdOrderIds) {
      await prisma.productionJob.deleteMany({ where: { orderId: id } }).catch(() => {});
      await prisma.order.deleteMany({ where: { id } }).catch(() => {});
    }
    await disconnectPrisma();
  });

  it('exposes real /api/checkout/config and /api/serviceability/check metadata', async () => {
    const cfgRes = await request(app).get('/api/checkout/config');
    expect(cfgRes.status).toBe(200);
    expect(cfgRes.body.ok).toBe(true);
    expect(typeof cfgRes.body.razorpayConfigured).toBe('boolean');
    expect(typeof cfgRes.body.codEnabled).toBe('boolean');

    const badPin = await request(app).post('/api/serviceability/check').send({ pinCode: '123' });
    expect(badPin.status).toBe(400);

    const okPin = await request(app).post('/api/serviceability/check').send({ pinCode: '600001' });
    expect(okPin.status).toBe(200);
    expect(okPin.body.ok).toBe(true);
    expect(typeof okPin.body.codAvailable).toBe('boolean');
  });

  it('syncs ProductionJob department & status when Order progresses across Cutting -> QC -> Dispatch', async () => {
    const prisma = getPrisma();
    const orderId = `S5JOB-${Date.now()}`;
    createdOrderIds.push(orderId);

    const cust = await prisma.customer.upsert({
      where: { customerId: 'S5C001' },
      update: { customerName: 'Stage5 Job Sync Test' },
      create: {
        customerId: 'S5C001',
        customerName: 'Stage5 Job Sync Test',
        primaryPhone: '9888877777',
      },
    });

    await prisma.order.create({
      data: {
        id: orderId,
        serialNumber: 'SN-S5',
        branchId: 'BR-001',
        customerId: cust.customerId,
        customerNameSnap: cust.customerName,
        customerPhoneSnap: cust.primaryPhone,
        billNumber: orderId,
        orderDateStr: '2026-12-06',
        dueDateStr: '2026-12-15',
        priority: 'Normal',
        status: 'NEW',
        cuttingOrderType: 'BLOUSE',
        subtotal: 500,
        grandTotal: 500,
        advanceAmount: 200,
        amountPaid: 200,
        balanceAmount: 300,
        paymentMethod: 'UPI',
        paymentStatus: 'PARTIAL',
      },
    });

    await syncProductionJobsForOrder({
      orderId,
      customerId: cust.customerId,
      customerName: cust.customerName,
      dueDate: '2026-12-15',
      priority: 'Normal',
      garmentQuantities: [{ id: 'blouse', label: 'Blouse', quantity: 1 }],
    });

    await syncProductionJobProgressFromOrder({
      id: orderId,
      status: 'READY_FOR_QC',
      garmentSpecs: [
        {
          title: 'Blouse #1',
          stitchingDetails: { status: 'READY_FOR_QC', tailorName: 'Ramesh' },
        },
      ],
    });

    const qcJobs = await prisma.productionJob.findMany({ where: { orderId } });
    expect(qcJobs.length).toBeGreaterThan(0);
    expect(qcJobs[0].assignedDepartment).toBe('QC');
    expect(qcJobs[0].productionStatus).toBe('AWAITING_QC');
    expect(qcJobs[0].assignedEmployee).toBe('Ramesh');

    await syncProductionJobProgressFromOrder({
      id: orderId,
      status: 'READY_FOR_DISPATCH',
      garmentSpecs: [{ title: 'Blouse #1', qcDetails: { status: 'PASSED' } }],
    });

    const dispatchJobs = await prisma.productionJob.findMany({ where: { orderId } });
    expect(dispatchJobs[0].assignedDepartment).toBe('DISPATCH');
    expect(dispatchJobs[0].productionStatus).toBe('QC_APPROVED');
    expect(dispatchJobs[0].fulfillmentStatus).toBe('READY_FOR_PICKUP');
  });
});
