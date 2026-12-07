import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { prisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';
import { allocateNextBillNumber } from '../server/repositories/orderRepository';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments'),
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

function stats(msList: number[]) {
  const sorted = [...msList].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  return {
    count: sorted.length,
    minMs: Math.round(sorted[0] || 0),
    avgMs: Math.round(sum / Math.max(1, sorted.length)),
    maxMs: Math.round(sorted[sorted.length - 1] || 0),
  };
}

describe.skipIf(!hasIsolatedTestDb)('Multi-Device Parallel Workflow & Data Integrity Suite (Isolated Test DB)', () => {
  const runTag = Date.now().toString(36).toUpperCase().slice(-5);
  const createdCustomerIds: string[] = [];
  const createdOrderIds: string[] = [];
  const createdStaffUserIds: string[] = [];
  const createdProductIds: string[] = [];
  const createdSeqKeys: string[] = [];

  const frontDeskToken = signAuthToken({
    userId: 'USR-MD-FD',
    username: 'md_front_desk',
    fullName: 'MD Front Desk',
    role: 'FRONT_DESK',
    branchIds: ['BR-001'],
    tokenVersion: 0,
  });

  const cuttingToken = signAuthToken({
    userId: 'USR-MD-CUT',
    username: 'md_cutting',
    fullName: 'MD Cutting Master',
    role: 'CUTTING',
    branchIds: ['BR-001'],
    tokenVersion: 0,
  });

  const stitchingToken = signAuthToken({
    userId: 'USR-MD-STITCH',
    username: 'md_stitching',
    fullName: 'MD Stitching Tailor',
    role: 'STITCHING',
    branchIds: ['BR-001'],
    tokenVersion: 0,
  });

  const superAdminToken = signAuthToken({
    userId: 'USR-MD-ADMIN',
    username: 'md_super_admin',
    fullName: 'MD Super Admin',
    role: 'SUPER_ADMIN',
    branchIds: ['BR-001'],
    tokenVersion: 0,
  });

  beforeAll(async () => {
    await disconnectPrisma();
    setTestDatabaseReadyOverride(true);
  }, 60000);

  afterAll(async () => {
    try {
      if (createdOrderIds.length > 0) {
        await prisma.payment.deleteMany({ where: { orderId: { in: createdOrderIds } } }).catch(() => {});
        await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } }).catch(() => {});
      }
      if (createdStaffUserIds.length > 0) {
        await prisma.staffUser.deleteMany({ where: { userId: { in: createdStaffUserIds } } }).catch(() => {});
      }
      if (createdCustomerIds.length > 0) {
        await prisma.customer.deleteMany({ where: { customerId: { in: createdCustomerIds } } }).catch(() => {});
      }
      if (createdProductIds.length > 0) {
        await prisma.catalogProduct.deleteMany({ where: { productId: { in: createdProductIds } } }).catch(() => {});
      }
      if (createdSeqKeys.length > 0) {
        await prisma.siteContent.deleteMany({ where: { key: { in: createdSeqKeys } } }).catch(() => {});
      }
    } finally {
      setTestDatabaseReadyOverride(null);
      await disconnectPrisma();
    }
  }, 60000);

  it('1. Customer registration: 10 concurrent + 25 stress registrations yield strictly unique IDs with zero duplicates', async () => {
    const runBatch = async (count: number, prefix: string, seedOffset: number) => {
      const timings: number[] = [];
      const responses = await Promise.all(
        Array.from({ length: count }).map(async (_, idx) => {
          const t0 = performance.now();
          const uniqueTail = String(100000 + seedOffset + idx * 7 + (Date.now() % 10000)).slice(-6);
          const phone = `98${uniqueTail}${String(idx).padStart(2, '0')}`;
          const res = await request(app)
            .post('/api/customers')
            .set('Authorization', `Bearer ${frontDeskToken}`)
            .send({
              customerName: `${prefix} Guest ${idx + 1}`,
              primaryPhone: phone,
              city: 'Chennai',
            });
          timings.push(performance.now() - t0);
          return res;
        })
      );
      return { responses, timings };
    };

    const batch10 = await runBatch(10, 'Zara', 100);
    createdSeqKeys.push('CUST_SEQ_Z');
    expect(batch10.responses.every((r) => r.status === 201)).toBe(true);
    const ids10 = batch10.responses.map((r) => r.body.customerId);
    createdCustomerIds.push(...ids10);
    expect(new Set(ids10).size).toBe(10);

    const batch25 = await runBatch(25, 'Yamini', 5000);
    createdSeqKeys.push('CUST_SEQ_Y');
    expect(batch25.responses.every((r) => r.status === 201)).toBe(true);
    const ids25 = batch25.responses.map((r) => r.body.customerId);
    createdCustomerIds.push(...ids25);
    expect(new Set(ids25).size).toBe(25);

    console.log('[PERF] Customer Reg 10x:', stats(batch10.timings), '| 25x:', stats(batch25.timings));
  }, 60000);

  it('2. Bill number allocation stress: 25 concurrent allocations produce 25 strictly unique sequential bill numbers', async () => {
    const prefix = `99${runTag.slice(0, 4).padEnd(4, '0')}`;
    createdSeqKeys.push(`BILL_SEQ_${prefix}`);
    const timings: number[] = [];

    const bills = await Promise.all(
      Array.from({ length: 25 }).map(async () => {
        const t0 = performance.now();
        const b = await allocateNextBillNumber(prefix);
        timings.push(performance.now() - t0);
        return b;
      })
    );

    expect(bills).toHaveLength(25);
    expect(new Set(bills).size).toBe(25);
    console.log('[PERF] Bill Allocation 25x:', stats(timings));
  }, 45000);

  it('3. ERP order intake: 10 concurrent + 25 stress creations + same-customer multi-device retention', async () => {
    const custId = createdCustomerIds[0];
    expect(custId).toBeTruthy();

    const makeOrderBody = (idx: number, extra: Record<string, any> = {}) => ({
      isNewOrder: true,
      branchId: 'BR-001',
      cuttingOrderType: idx % 2 === 0 ? 'BLOUSE' : 'KURTHI',
      status: 'NEW',
      customer: {
        customerId: custId,
        customerName: 'Multi Device Patron',
        primaryPhone: '9840011223',
      },
      garmentQuantities: [{ id: `g-${idx}`, category: 'Blouse', label: 'Silk Blouse', quantity: 1 }],
      measurements: { chest: '36', waist: '30', length: '14.5' },
      billing: {
        items: [{ id: `bi-${idx}`, description: 'Tailoring', quantity: 1, rate: 1200, amount: 1200 }],
        subtotal: 1200,
        grandTotal: 1200,
        advanceAmount: 600,
        amountPaid: 600,
        balanceAmount: 600,
        paymentStatus: 'PARTIAL',
      },
      ...extra,
    });

    const timings10: number[] = [];
    const res10 = await Promise.all(
      Array.from({ length: 10 }).map(async (_, idx) => {
        const t0 = performance.now();
        const r = await request(app)
          .post('/api/orders')
          .set('Authorization', `Bearer ${frontDeskToken}`)
          .send(makeOrderBody(idx));
        timings10.push(performance.now() - t0);
        return r;
      })
    );
    expect(res10.every((r) => r.status === 201)).toBe(true);
    const ordIds10 = res10.map((r) => r.body.id);
    createdOrderIds.push(...ordIds10);
    expect(new Set(ordIds10).size).toBe(10);

    const timings25: number[] = [];
    const res25 = await Promise.all(
      Array.from({ length: 25 }).map(async (_, idx) => {
        const t0 = performance.now();
        const r = await request(app)
          .post('/api/orders')
          .set('Authorization', `Bearer ${frontDeskToken}`)
          .send(makeOrderBody(100 + idx));
        timings25.push(performance.now() - t0);
        return r;
      })
    );
    expect(res25.every((r) => r.status === 201)).toBe(true);
    const ordIds25 = res25.map((r) => r.body.id);
    createdOrderIds.push(...ordIds25);
    expect(new Set(ordIds25).size).toBe(25);

    // Same customer, Device A + Device B
    const [devA, devB] = await Promise.all([
      request(app).post('/api/orders').set('Authorization', `Bearer ${frontDeskToken}`).send(makeOrderBody(901)),
      request(app).post('/api/orders').set('Authorization', `Bearer ${frontDeskToken}`).send(makeOrderBody(902)),
    ]);
    expect(devA.status).toBe(201);
    expect(devB.status).toBe(201);
    expect(devA.body.id).not.toBe(devB.body.id);
    createdOrderIds.push(devA.body.id, devB.body.id);

    console.log('[PERF] ERP Order Create 10x:', stats(timings10), '| 25x:', stats(timings25));
  }, 60000);

  it('4. Duplicate submission idempotency: 10 simultaneous retries with same Idempotency-Key create exactly 1 order', async () => {
    const idemKey = `IDEM-ERP-${runTag}-${crypto.randomBytes(4).toString('hex')}`;
    const responses = await Promise.all(
      Array.from({ length: 10 }).map(() =>
        request(app)
          .post('/api/orders')
          .set('Authorization', `Bearer ${frontDeskToken}`)
          .set('Idempotency-Key', idemKey)
          .send({
            isNewOrder: true,
            branchId: 'BR-001',
            cuttingOrderType: 'BLOUSE',
            customer: {
              customerId: createdCustomerIds[0],
              customerName: 'Idempotent Patron',
              primaryPhone: '9840011223',
            },
            garmentQuantities: [{ id: 'g-idem', category: 'Blouse', label: 'Bridal Blouse', quantity: 1 }],
            billing: { subtotal: 1500, grandTotal: 1500 },
          })
      )
    );

    expect(responses.every((r) => r.status === 200 || r.status === 201)).toBe(true);
    const returnedIds = new Set(responses.map((r) => r.body.id));
    expect(returnedIds.size).toBe(1);
    const singleId = Array.from(returnedIds)[0];
    createdOrderIds.push(singleId);

    const dbCount = await prisma.order.count({ where: { idempotencyKey: idemKey } });
    expect(dbCount).toBe(1);
  }, 45000);

  it('5. Ecommerce checkout: 10 concurrent checkouts + 10 retries + atomic last-item stock race (stock=1)', async () => {
    const prodId = `PROD-RACE-${runTag}`;
    const sku = `SKU-RACE-${runTag}`;
    createdProductIds.push(prodId);

    await prisma.catalogProduct.create({
      data: {
        productId: prodId,
        sku,
        name: 'Race Test Silk Saree',
        categoryName: 'Saree',
        price: 2500,
        publicationStatus: 'PUBLISHED',
        isActive: true,
        variants: {
          create: [{ sku: `${sku}-ONE`, size: 'Free Size', color: 'Gold', stock: 50 }],
        },
      },
    });

    // 10 concurrent checkouts
    const timings10: number[] = [];
    const checkouts = await Promise.all(
      Array.from({ length: 10 }).map(async (_, idx) => {
        const t0 = performance.now();
        const r = await request(app)
          .post('/api/public/checkout')
          .send({
            customerName: `Ecom Buyer ${idx + 1}`,
            primaryPhone: `9700000${String(idx).padStart(3, '0')}`,
            deliveryAddress: '12 Atelier Street, Chennai 600001',
            items: [{ productId: prodId, sku: `${sku}-ONE`, name: 'Race Test Silk Saree', quantity: 1 }],
            idempotencyKey: `ECOM-10-${runTag}-${idx}`,
          });
        timings10.push(performance.now() - t0);
        return r;
      })
    );
    expect(checkouts.every((r) => r.status === 201 && r.body.ok)).toBe(true);
    const onlIds = checkouts.map((r) => r.body.orderId);
    createdOrderIds.push(...onlIds);
    expect(new Set(onlIds).size).toBe(10);

    // 10 simultaneous retries with identical idempotency key
    const retryKey = `ECOM-RETRY-${runTag}`;
    const retries = await Promise.all(
      Array.from({ length: 10 }).map(() =>
        request(app)
          .post('/api/public/checkout')
          .send({
            customerName: 'Retry Buyer',
            primaryPhone: '9700009999',
            deliveryAddress: '12 Atelier Street, Chennai 600001',
            items: [{ productId: prodId, sku: `${sku}-ONE`, name: 'Race Test Silk Saree', quantity: 1 }],
            idempotencyKey: retryKey,
          })
      )
    );
    expect(retries.every((r) => (r.status === 200 || r.status === 201) && r.body.ok)).toBe(true);
    const retryIds = new Set(retries.map((r) => r.body.orderId));
    expect(retryIds.size).toBe(1);
    createdOrderIds.push(Array.from(retryIds)[0]);

    // Last-item stock race (set stock=1, fire 2 simultaneous buyers)
    await prisma.productVariant.updateMany({ where: { productId: prodId }, data: { stock: 1 } });
    const [buyer1, buyer2] = await Promise.all([
      request(app).post('/api/public/checkout').send({
        customerName: 'Last Buyer 1',
        primaryPhone: '9700011111',
        deliveryAddress: 'Chennai 600001',
        items: [{ productId: prodId, sku: `${sku}-ONE`, name: 'Race Test Silk Saree', quantity: 1 }],
      }),
      request(app).post('/api/public/checkout').send({
        customerName: 'Last Buyer 2',
        primaryPhone: '9700022222',
        deliveryAddress: 'Chennai 600001',
        items: [{ productId: prodId, sku: `${sku}-ONE`, name: 'Race Test Silk Saree', quantity: 1 }],
      }),
    ]);

    const statuses = [buyer1.status, buyer2.status].sort();
    expect(statuses).toEqual([201, 409]);
    if (buyer1.status === 201) createdOrderIds.push(buyer1.body.orderId);
    if (buyer2.status === 201) createdOrderIds.push(buyer2.body.orderId);

    const finalVariant = await prisma.productVariant.findFirst({ where: { productId: prodId } });
    expect(finalVariant?.stock).toBe(0);
    console.log('[PERF] Ecommerce Checkout 10x:', stats(timings10));
  }, 60000);

  it('6. Cross-device ERP workflow sync, optimistic concurrency (409 conflict), & RBAC enforcement', async () => {
    const orderId = createdOrderIds[0];
    expect(orderId).toBeTruthy();

    // Super Admin reads latest order from Device B
    const readDevB = await request(app)
      .get(`/api/orders/${encodeURIComponent(orderId)}`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(readDevB.status).toBe(200);
    const initialUpdatedAt = readDevB.body.updatedAt;

    // Cutting updates status on Device C
    const cutUpdate = await request(app)
      .put(`/api/orders/${encodeURIComponent(orderId)}`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ status: 'IN_CUTTING', expectedUpdatedAt: initialUpdatedAt });
    expect(cutUpdate.status).toBe(200);
    expect(cutUpdate.body.status).toBe('IN_CUTTING');

    // Stale browser (holding old timestamp shifted > 2s back) attempts overwrite -> 409 ORDER_CONFLICT
    const staleTimestamp = new Date(new Date(initialUpdatedAt).getTime() - 5000).toISOString();
    const staleAttempt = await request(app)
      .put(`/api/orders/${encodeURIComponent(orderId)}`)
      .set('Authorization', `Bearer ${frontDeskToken}`)
      .send({ status: 'READY_FOR_CUTTING', expectedUpdatedAt: staleTimestamp });
    expect(staleAttempt.status).toBe(409);
    expect(staleAttempt.body.code).toBe('ORDER_CONFLICT');

    // Unauthorized role (STITCHING) attempting admin branch creation -> 403
    const unauthSettings = await request(app)
      .post('/api/branches')
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({ name: 'Unauthorized Branch' });
    expect(unauthSettings.status).toBe(403);
  }, 30000);

  it('7. Customer data isolation (IDOR protection) & revoked session rejection across parallel portal sessions', async () => {
    const regA = await request(app).post('/api/auth/customer/register').send({
      customerName: `Iso A ${runTag}`,
      primaryPhone: `96111${String(Math.floor(10000 + Math.random() * 89999))}`,
      password: 'Password123!',
      fullAddress: 'Address A',
    });
    const regB = await request(app).post('/api/auth/customer/register').send({
      customerName: `Iso B ${runTag}`,
      primaryPhone: `96222${String(Math.floor(10000 + Math.random() * 89999))}`,
      password: 'Password123!',
      fullAddress: 'Address B',
    });

    expect(regA.status).toBe(201);
    expect(regB.status).toBe(201);
    createdStaffUserIds.push(regA.body.user.userId, regB.body.user.userId);
    createdCustomerIds.push(regA.body.customer.customerId, regB.body.customer.customerId);

    const tokenA = regA.body.token;
    const tokenB = regB.body.token;

    // Customer A cannot access staff customer endpoints (IDOR / role boundary)
    const idorCust = await request(app)
      .get(`/api/customers/${encodeURIComponent(regB.body.customer.customerId)}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(idorCust.status).toBe(403);

    // Parallel cart/wishlist/profile isolation check: Customer B's /api/auth/me returns only B
    const [meA, meB] = await Promise.all([
      request(app).get('/api/auth/me').set('Authorization', `Bearer ${tokenA}`),
      request(app).get('/api/auth/me').set('Authorization', `Bearer ${tokenB}`),
    ]);
    expect(meA.status).toBe(200);
    expect(meB.status).toBe(200);
    expect(meA.body.user.customerId).toBe(regA.body.customer.customerId);
    expect(meB.body.user.customerId).toBe(regB.body.customer.customerId);

    // Revoke Customer A's session (increment tokenVersion) -> tokenA must be rejected
    await prisma.staffUser.update({
      where: { userId: regA.body.user.userId },
      data: { tokenVersion: { increment: 1 } },
    });
    const afterRevoke = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${tokenA}`);
    expect(afterRevoke.status).toBe(401);
  }, 45000);
});
