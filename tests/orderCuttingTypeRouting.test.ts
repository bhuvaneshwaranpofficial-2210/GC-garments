import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma, disconnectPrisma } from '../server/prisma';
import { hashPassword } from '../server/middleware/auth';
import { seedCoreRbacAndDefaults } from '../prisma/seed';
import {
  normalizeCuttingOrderType,
  validateAndPrepareOrderMutation,
} from '../server/services/orderMutationService';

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

function makeOrderPayload(id: string, overrides: Record<string, any> = {}) {
  const today = new Date().toISOString().slice(0, 10);
  const due = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  return {
    id,
    serialNumber: id,
    branchId: 'BR-001',
    status: 'NEW',
    currentStep: 3,
    orderSource: 'OFFLINE',
    customer: {
      customerId: 'CT901',
      billNumber: id,
      date: today,
      customerName: 'Kavitha R',
      primaryPhone: '9876500111',
      fullAddress: 'Chennai',
    },
    garmentQuantities: [{ id: 'blouse', label: 'Blouse', quantity: 1 }],
    measurements: { id: 'meas-1', name: 'Kavitha R', unit: 'in', chest: 36, waist: 30 },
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
      items: [{ id: `item-${id}-1`, itemName: 'Stitching', description: 'Tailoring', quantity: 1, rate: 850, amount: 850 }],
      additionalCharges: { stitchingCharges: 0, materialCharges: 0, designCharges: 0, otherCharges: 0, discount: 0 },
      subtotal: 850,
      grandTotal: 850,
      advanceAmount: 300,
      amountPaid: 300,
      balanceAmount: 550,
      paymentMethod: 'Cash',
      paymentStatus: 'PARTIAL',
      orderDate: today,
      dueDate: due,
      priority: 'Normal',
      deliveryNotes: '',
      referralId: '',
      referredBy: '',
      referralNotes: '',
    },
    ...overrides,
  };
}

describe('Cutting Order Type Validation & Reclassification Guards (Unit)', () => {
  it('normalizes BLOUSE and KURTHI case-insensitively and rejects unknown values', () => {
    expect(normalizeCuttingOrderType('blouse')).toEqual({ ok: true, value: 'BLOUSE' });
    expect(normalizeCuttingOrderType(' KURTHI ')).toEqual({ ok: true, value: 'KURTHI' });
    expect(normalizeCuttingOrderType(null)).toEqual({ ok: true, value: null });
    expect(normalizeCuttingOrderType(undefined)).toEqual({ ok: true, value: null });
    expect(normalizeCuttingOrderType('')).toEqual({ ok: true, value: null });
    expect(normalizeCuttingOrderType('LEHANGA').ok).toBe(false);
  });

  it('requires cuttingOrderType when requireCuttingOrderType flag is set (Front Desk save/submit)', () => {
    const res = validateAndPrepareOrderMutation(
      makeOrderPayload('UNIT-REQ-1', { requireCuttingOrderType: true })
    );
    expect(res.valid).toBe(false);
    expect(res.error).toContain('BLOUSE or KURTHI');

    const okRes = validateAndPrepareOrderMutation(
      makeOrderPayload('UNIT-REQ-2', { cuttingOrderType: 'BLOUSE', requireCuttingOrderType: true })
    );
    expect(okRes.valid).toBe(true);
    expect(okRes.sanitizedOrder?.cuttingOrderType).toBe('BLOUSE');
    expect(okRes.sanitizedOrder?.requireCuttingOrderType).toBeUndefined();
  });

  it('preserves existing cuttingOrderType on normal edits and requires confirmation + reason to reclassify', () => {
    const existing = {
      id: 'UNIT-EDIT-1',
      status: 'NEW',
      orderStatus: 'CONFIRMED',
      cuttingOrderType: 'BLOUSE',
      customer: { customerId: 'CT901' },
      measurements: { chest: 36 },
      workflowHistory: [],
    };

    const editDesc = validateAndPrepareOrderMutation(
      { ...makeOrderPayload('UNIT-EDIT-1'), cuttingOrderType: undefined },
      existing,
      'frontdesk_1'
    );
    expect(editDesc.valid).toBe(true);
    expect(editDesc.sanitizedOrder?.cuttingOrderType).toBe('BLOUSE');

    const blockedReclass = validateAndPrepareOrderMutation(
      makeOrderPayload('UNIT-EDIT-1', { cuttingOrderType: 'KURTHI' }),
      existing,
      'admin_1'
    );
    expect(blockedReclass.valid).toBe(false);
    expect(blockedReclass.error).toContain('confirmation and a reason');

    const confirmedReclass = validateAndPrepareOrderMutation(
      makeOrderPayload('UNIT-EDIT-1', {
        cuttingOrderType: 'KURTHI',
        orderTypeChangeConfirmed: true,
        orderTypeChangeReason: 'Customer converted booking from blouse to kurthi',
      }),
      existing,
      'admin_1'
    );
    expect(confirmedReclass.valid).toBe(true);
    expect(confirmedReclass.sanitizedOrder?.cuttingOrderType).toBe('KURTHI');
    expect(confirmedReclass.sanitizedOrder?.workflowHistory?.[0]?.note).toContain('BLOUSE -> KURTHI');
  });
});

describe.skipIf(!hasIsolatedTestDb)(
  'Automatic Blouse / Kurthi Workspace Routing & MariaDB Persistence (Integration)',
  () => {
    const fdAgent = request.agent(app);
    const cuttingAgent = request.agent(app);
    const createdIds: string[] = [];

    beforeAll(async () => {
      assertSafeIsolatedTestDatabaseUrl(process.env.DATABASE_URL);
      setTestDatabaseReadyOverride(true);
      const prisma = getPrisma();
      await seedCoreRbacAndDefaults();

      const passHash = await hashPassword('TypeTest@2026');
      for (const u of [
        { userId: 'USR-CT-FD', username: 'ct_fd_user', fullName: 'CT Front Desk', roleCode: 'FRONT_DESK' },
        { userId: 'USR-CT-CUT', username: 'ct_cutting_user', fullName: 'CT Cutting Master', roleCode: 'CUTTING' },
      ]) {
        await prisma.staffUser.upsert({
          where: { userId: u.userId },
          update: { passwordHash: passHash, isActive: true },
          create: { userId: u.userId, username: u.username, fullName: u.fullName, passwordHash: passHash, roleCode: u.roleCode, isActive: true },
        });
        await prisma.userBranchAccess.deleteMany({ where: { userId: u.userId } });
        await prisma.userBranchAccess.create({ data: { userId: u.userId, branchId: 'BR-001' } });
      }

      await prisma.customer.upsert({
        where: { customerId: 'CT901' },
        update: { primaryPhone: '9876500111' },
        create: { customerId: 'CT901', customerName: 'Kavitha R', primaryPhone: '9876500111', measurementUnit: 'in' },
      });

      const fdLogin = await fdAgent.post('/api/auth/login').send({ username: 'ct_fd_user', password: 'TypeTest@2026' });
      expect(fdLogin.status).toBe(200);
      const cutLogin = await cuttingAgent.post('/api/auth/login').send({ username: 'ct_cutting_user', password: 'TypeTest@2026' });
      expect(cutLogin.status).toBe(200);
    });

    afterAll(async () => {
      try {
        const prisma = getPrisma();
        if (createdIds.length > 0) {
          await prisma.order.deleteMany({ where: { id: { in: createdIds } } });
        }
      } finally {
        await disconnectPrisma();
      }
    });

    it('Test A — Persists BLOUSE selection at Front Desk and syncs to Cutting device + search', async () => {
      const orderId = `CTBL-${Date.now()}`.slice(0, 20);
      createdIds.push(orderId);

      const createRes = await fdAgent.post('/api/orders').send(
        makeOrderPayload(orderId, {
          cuttingOrderType: 'BLOUSE',
          requireCuttingOrderType: true,
        })
      );
      expect(createRes.status).toBe(201);
      expect(createRes.body.cuttingOrderType).toBe('BLOUSE');

      const fetchCutting = await cuttingAgent.get(`/api/orders/${encodeURIComponent(orderId)}`);
      expect(fetchCutting.status).toBe(200);
      expect(fetchCutting.body.cuttingOrderType).toBe('BLOUSE');

      const searchRes = await cuttingAgent.get('/api/orders?q=BLOUSE');
      expect(searchRes.status).toBe(200);
      expect(Array.isArray(searchRes.body)).toBe(true);
      expect(searchRes.body.some((o: any) => o.id === orderId && o.cuttingOrderType === 'BLOUSE')).toBe(true);
    });

    it('Test B — Persists KURTHI selection at Front Desk with Kurthi worksheet data across devices', async () => {
      const orderId = `CTKU-${Date.now()}`.slice(0, 20);
      createdIds.push(orderId);

      const createRes = await fdAgent.post('/api/orders').send(
        makeOrderPayload(orderId, {
          cuttingOrderType: 'KURTHI',
          requireCuttingOrderType: true,
          conversionRecords: {
            __WORKSHEET_KURTHI__: { kurthi_top_gt: '16', kurthi_conv_gt: '18' },
          },
        })
      );
      expect(createRes.status).toBe(201);
      expect(createRes.body.cuttingOrderType).toBe('KURTHI');

      const filterRes = await cuttingAgent.get('/api/orders?cuttingOrderType=KURTHI');
      expect(filterRes.status).toBe(200);
      const found = filterRes.body.find((o: any) => o.id === orderId);
      expect(found).toBeDefined();
      expect(found.cuttingOrderType).toBe('KURTHI');
      expect(found.conversionRecords?.__WORKSHEET_KURTHI__?.kurthi_conv_gt).toBe('18');
    });

    it('Test C — Enforces mandatory intake validation, preserves cuttingOrderType on edits, and preserves conversion data on controlled reclassification', async () => {
      const missingRes = await fdAgent.post('/api/orders').send(
        makeOrderPayload(`CTMISS-${Date.now()}`.slice(0, 20), { requireCuttingOrderType: true })
      );
      expect(missingRes.status).toBe(400);

      const invalidRes = await fdAgent.post('/api/orders').send(
        makeOrderPayload(`CTINV-${Date.now()}`.slice(0, 20), { cuttingOrderType: 'SAREE_ONLY' })
      );
      expect(invalidRes.status).toBe(400);

      const orderId = `CTRE-${Date.now()}`.slice(0, 20);
      createdIds.push(orderId);

      const initRes = await fdAgent.post('/api/orders').send(
        makeOrderPayload(orderId, {
          cuttingOrderType: 'BLOUSE',
          requireCuttingOrderType: true,
          conversionRecords: {
            __WORKSHEET__: { main_fc: '14', main_sh: '5.5' },
          },
        })
      );
      expect(initRes.status).toBe(201);

      // Normal PUT edit to billing/delivery notes keeps cuttingOrderType untouched
      const putRes = await cuttingAgent.put(`/api/orders/${encodeURIComponent(orderId)}`).send({
        id: orderId,
        billing: { ...initRes.body.billing, deliveryNotes: 'Updated delivery note only' },
      });
      expect(putRes.status).toBe(200);
      expect(putRes.body.cuttingOrderType).toBe('BLOUSE');

      // Reclassification without confirmation & reason must fail
      const unconfirmedPatch = await cuttingAgent
        .patch(`/api/orders/${encodeURIComponent(orderId)}/cutting-type`)
        .send({ cuttingOrderType: 'KURTHI' });
      expect(unconfirmedPatch.status).toBe(400);

      // Controlled reclassification succeeds, updates type, appends history, and preserves Blouse worksheet
      const confirmedPatch = await cuttingAgent
        .patch(`/api/orders/${encodeURIComponent(orderId)}/cutting-type`)
        .send({
          cuttingOrderType: 'KURTHI',
          confirmed: true,
          reason: 'Customer switched order garment to Kurthi',
        });
      expect(confirmedPatch.status).toBe(200);
      expect(confirmedPatch.body.cuttingOrderType).toBe('KURTHI');
      expect(confirmedPatch.body.conversionRecords?.__WORKSHEET__?.main_fc).toBe('14');
      expect(
        confirmedPatch.body.workflowHistory?.some(
          (h: any) => h.fromStatus === 'BLOUSE' && h.toStatus === 'KURTHI'
        )
      ).toBe(true);
    });

    it('Test D — Leaves historical unclassified orders as null without guessing and allows controlled classification', async () => {
      const orderId = `CTHIST-${Date.now()}`.slice(0, 20);
      createdIds.push(orderId);

      const createHist = await fdAgent.post('/api/orders').send(makeOrderPayload(orderId));
      expect(createHist.status).toBe(201);
      expect(createHist.body.cuttingOrderType).toBeNull();

      const listUnclassified = await cuttingAgent.get('/api/orders?cuttingOrderType=UNCLASSIFIED');
      expect(listUnclassified.status).toBe(200);
      expect(listUnclassified.body.some((o: any) => o.id === orderId && o.cuttingOrderType === null)).toBe(true);

      const classifyRes = await cuttingAgent
        .patch(`/api/orders/${encodeURIComponent(orderId)}/cutting-type`)
        .send({
          cuttingOrderType: 'BLOUSE',
          confirmed: true,
          reason: 'Verified against historical physical bill book',
        });
      expect(classifyRes.status).toBe(200);
      expect(classifyRes.body.cuttingOrderType).toBe('BLOUSE');
    });
  }
);
