import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments'),
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe.skipIf(!hasIsolatedTestDb)('GCG Seller Central / Commerce Operations Suite', () => {
  const prisma = getPrisma();
  const suffix = Date.now().toString().slice(-6);
  const testSku = `GCG-TEST-SKU-${suffix}`;
  const testPhone = `9888${suffix}`;
  const adminToken = signAuthToken({
    userId: 'USR-ADMIN-OPS',
    username: 'ops_admin',
    fullName: 'Commerce Ops Admin',
    role: 'SUPER_ADMIN',
    branchIds: ['BR-001'],
    tokenVersion: 1,
  });

  let createdOrderId = '';
  let createdInboundId = '';
  let createdShipmentId = '';
  let createdReturnId = '';
  let createdSettlementId = '';

  beforeAll(async () => {
    await disconnectPrisma();
    setTestDatabaseReadyOverride(true);
  }, 60000);

  afterAll(async () => {
    if (createdReturnId) {
      await prisma.commerceReturnItem.deleteMany({ where: { returnId: createdReturnId } }).catch(() => {});
      await prisma.commerceReturn.deleteMany({ where: { returnId: createdReturnId } }).catch(() => {});
    }
    if (createdShipmentId) {
      await prisma.commerceShipment.deleteMany({ where: { shipmentId: createdShipmentId } }).catch(() => {});
    }
    if (createdInboundId) {
      await prisma.commerceInboundShipmentItem.deleteMany({ where: { shipmentId: createdInboundId } }).catch(() => {});
      await prisma.commerceInboundShipment.deleteMany({ where: { shipmentId: createdInboundId } }).catch(() => {});
    }
    if (createdSettlementId) {
      await prisma.commerceGatewaySettlement.deleteMany({ where: { settlementId: createdSettlementId } }).catch(() => {});
    }
    if (createdOrderId) {
      await prisma.commerceRefund.deleteMany({ where: { orderId: createdOrderId } }).catch(() => {});
      await prisma.commerceOrder.deleteMany({ where: { orderId: createdOrderId } }).catch(() => {});
    }
    await prisma.commerceCustomer.deleteMany({ where: { primaryPhone: testPhone } }).catch(() => {});
    await prisma.commerceInventoryLedger.deleteMany({ where: { sku: testSku } }).catch(() => {});
    await prisma.commerceInventoryItem.deleteMany({ where: { sku: testSku } }).catch(() => {});
    setTestDatabaseReadyOverride(null);
    await disconnectPrisma();
  }, 60000);

  it('1. Upserts SKU inventory, adjusts stock, and prevents overselling with 409', async () => {
    const upsertRes = await request(app)
      .post('/api/commerce/ops/inventory/upsert')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: testSku,
        title: 'Test Silk Kurthi',
        category: 'Kurthi',
        onHandQty: 5,
        reorderPoint: 2,
        maxStockLevel: 20,
        unitCost: 1200,
      });
    expect(upsertRes.status).toBe(201);
    expect(upsertRes.body.item.onHandQty).toBe(5);

    const adjRes = await request(app)
      .post('/api/commerce/ops/inventory/adjust')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ sku: testSku, onHandDelta: 1, damagedDelta: 1, note: 'Audit adjustment' });
    expect(adjRes.status).toBe(200);
    // onHand = 6, damaged = 1 => available = 5
    expect(adjRes.body.item.onHandQty).toBe(6);
    expect(adjRes.body.item.damagedQty).toBe(1);

    // Concurrent reservation guard: two parallel requests for 4 units each when only 5 are available
    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/commerce/ops/inventory/reserve')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ sku: testSku, qty: 4, orderId: `ORD-CONC-1-${suffix}` }),
      request(app)
        .post('/api/commerce/ops/inventory/reserve')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ sku: testSku, qty: 4, orderId: `ORD-CONC-2-${suffix}` }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);

    // Release the 4 reserved units back
    const relRes = await request(app)
      .post('/api/commerce/ops/inventory/release')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ sku: testSku, qty: 4, orderId: `ORD-CONC-REL-${suffix}` });
    expect(relRes.status).toBe(200);
    expect(relRes.body.item.reservedQty).toBe(0);
  }, 20000);

  it('2. Creates Inbound PO and handles partial receiving & inspection (only accepted enters available)', async () => {
    const createRes = await request(app)
      .post('/api/commerce/ops/inbound')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        supplierName: 'Surat Weavers',
        poNumber: `PO-${suffix}`,
        items: [{ sku: testSku, productName: 'Test Silk Kurthi', orderedQty: 10, purchasePrice: 1100 }],
      });
    expect(createRes.status).toBe(201);
    createdInboundId = createRes.body.shipment.shipmentId;
    expect(createRes.body.shipment.status).toBe('ORDERED');

    // Partial receive: 6 accepted, 2 damaged, 1 rejected (9 of 10 processed -> PARTIALLY_RECEIVED)
    const recRes = await request(app)
      .patch(`/api/commerce/ops/inbound/${encodeURIComponent(createdInboundId)}/receive`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        items: [{ sku: testSku, acceptedQty: 6, damagedQty: 2, rejectedQty: 1, inspectionNotes: '1 shade mismatch' }],
      });
    expect(recRes.status).toBe(200);
    expect(recRes.body.shipment.status).toBe('PARTIALLY_RECEIVED');

    // Inventory should have gained +6 onHand & available (5 -> 11) and +2 damaged (1 -> 3)
    const invRes = await request(app)
      .get('/api/commerce/ops/inventory')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invRes.status).toBe(200);
    const item = (invRes.body.items || []).find((i: any) => i.sku === testSku);
    expect(item).toBeDefined();
    expect(item.availableQty).toBe(11);
    expect(item.damagedQty).toBe(3);
  }, 20000);

  it('3. Places Commerce order, advances fulfilment lifecycle, and processes return + restock + refund', async () => {
    const ordRes = await request(app)
      .post('/api/commerce/public/orders')
      .send({
        customerName: 'Ops Buyer',
        customerPhone: testPhone,
        deliveryAddress: '45 Anna Salai, Chennai',
        items: [{ garmentName: 'Test Silk Kurthi', sku: testSku, quantity: 1, unitPrice: 2500 }],
      });
    expect(ordRes.status).toBe(201);
    createdOrderId = ordRes.body.order.orderId;

    // Start fulfilment
    const fulRes = await request(app)
      .post('/api/commerce/ops/fulfilment')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        orderId: createdOrderId,
        fulfillmentPath: 'GCG_FULFILLED',
        fulfillmentStatus: 'PICKING',
        carrier: 'Delhivery',
        trackingNumber: `AWB-${suffix}`,
      });
    expect(fulRes.status).toBe(201);
    createdShipmentId = fulRes.body.shipment.shipmentId;

    const shipRes = await request(app)
      .patch(`/api/commerce/ops/fulfilment/${encodeURIComponent(createdShipmentId)}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ fulfillmentStatus: 'DELIVERED' });
    expect(shipRes.status).toBe(200);
    expect(shipRes.body.shipment.fulfillmentStatus).toBe('DELIVERED');

    // Create return & inspect + restock + refund
    const retCreate = await request(app)
      .post('/api/commerce/ops/returns')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        orderId: createdOrderId,
        reason: 'Size mismatch',
        refundAmount: 2500,
        items: [{ sku: testSku, quantity: 1 }],
      });
    expect(retCreate.status).toBe(201);
    createdReturnId = retCreate.body.ret.returnId;

    const retRestock = await request(app)
      .patch(`/api/commerce/ops/returns/${encodeURIComponent(createdReturnId)}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACCEPTED', restockApproved: true, inspectionResult: 'SELLABLE' });
    expect(retRestock.status).toBe(200);
    expect(retRestock.body.ret.restockApproved).toBe(true);

    const retRefund = await request(app)
      .patch(`/api/commerce/ops/returns/${encodeURIComponent(createdReturnId)}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'REFUNDED', refundAmount: 2500 });
    expect(retRefund.status).toBe(200);
    expect(retRefund.body.ret.status).toBe('REFUNDED');
  }, 25000);

  it('4. Records gateway settlement and serves accurate overview, listing health & reports', async () => {
    const setRes = await request(app)
      .post('/api/commerce/ops/settlements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ gateway: 'RAZORPAY', grossAmount: 2500, feeAmount: 50, status: 'SETTLED', referenceNotes: `UTR-${suffix}` });
    expect(setRes.status).toBe(201);
    createdSettlementId = setRes.body.settlement.settlementId;
    expect(Number(setRes.body.settlement.netSettled)).toBe(2450);

    const [ovRes, lhRes, repRes] = await Promise.all([
      request(app).get('/api/commerce/ops/overview?range=30d').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/commerce/ops/listing-health').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/commerce/ops/reports').set('Authorization', `Bearer ${adminToken}`),
    ]);
    expect(ovRes.status).toBe(200);
    expect(ovRes.body.kpis).toBeDefined();
    expect(ovRes.body.actionCentre).toBeDefined();
    expect(lhRes.status).toBe(200);
    expect(repRes.status).toBe(200);
    expect(repRes.body.inventory.totalSkus).toBeGreaterThanOrEqual(1);
    expect(Number(repRes.body.financial.settled)).toBeGreaterThanOrEqual(2450);
  }, 20000);
});
