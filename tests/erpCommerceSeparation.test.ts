import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl && !rawTestDbUrl.includes('u728224207_City_garments?') && !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments')
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe.skipIf(!hasIsolatedTestDb)('ERP & E-Commerce Workspace & Data Separation Suite', () => {
  const prisma = getPrisma();
  const suffix = Date.now().toString().slice(-6);
  const sharedPhone = `9999${suffix}`;
  const adminToken = signAuthToken({
    userId: 'USR-ADMIN-SEP',
    username: 'sep_admin',
    fullName: 'Separation Admin',
    role: 'SUPER_ADMIN',
    branchIds: ['BR-001'],
    tokenVersion: 1,
  });
  const frontDeskToken = signAuthToken({
    userId: 'USR-FD-SEP',
    username: 'sep_fd',
    fullName: 'Front Desk Staff',
    role: 'FRONT_DESK',
    branchIds: ['BR-001'],
    tokenVersion: 1,
  });

  let createdCommerceOrderId = '';
  let createdErpReference = '';

  beforeAll(async () => {
    await disconnectPrisma();
    setTestDatabaseReadyOverride(true);
  }, 60000);

  afterAll(async () => {
    if (createdErpReference) {
      await prisma.erpCommerceHandoff.deleteMany({ where: { erpReference: createdErpReference } }).catch(() => {});
    }
    await prisma.commerceOrder.deleteMany({ where: { customerPhone: sharedPhone } }).catch(() => {});
    if (createdCommerceOrderId) {
      await prisma.commerceOrder.deleteMany({ where: { orderId: createdCommerceOrderId } }).catch(() => {});
    }
    await prisma.commerceCustomer.deleteMany({ where: { primaryPhone: sharedPhone } }).catch(() => {});
    await prisma.customer.deleteMany({ where: { primaryPhone: sharedPhone } }).catch(() => {});
    setTestDatabaseReadyOverride(null);
    await disconnectPrisma();
  }, 60000);

  it('1. Registers online customer in commerce_customers without creating an ERP customer', async () => {
    const res = await request(app)
      .post('/api/commerce/public/register')
      .send({ customerName: 'Online Maya', primaryPhone: sharedPhone, email: `maya${suffix}@example.com` });
    expect(res.status).toBe(201);
    expect(res.body.customer.customerId).toMatch(/^CC-/);

    const erpCust = await prisma.customer.findFirst({ where: { primaryPhone: sharedPhone } });
    expect(erpCust).toBeNull();
  }, 15000);

  it('2. Places an online order in commerce_orders with zero ERP order/payment/revenue creation', async () => {
    const res = await request(app)
      .post('/api/commerce/public/orders')
      .send({
        customerName: 'Online Maya',
        customerPhone: sharedPhone,
        deliveryAddress: '12 Silk Street, Chennai',
        advanceAmount: 1500,
        items: [{ garmentName: 'Kanjeevaram Saree', category: 'Saree', size: 'Free', color: 'Maroon', quantity: 1, unitPrice: 3500 }],
      });
    expect(res.status).toBe(201);
    createdCommerceOrderId = res.body.order.orderId;
    expect(res.body.order.status).toBe('NEW');
    expect(res.body.order.transferStatus).toBe('NOT_SENT');

    const erpOrders = await prisma.order.findMany({ where: { id: createdCommerceOrderId } });
    expect(erpOrders.length).toBe(0);
  }, 15000);

  it('3. Blocks SEND TO ERP before CONFIRMED and blocks unauthorized FRONT_DESK role', async () => {
    const unauth = await request(app)
      .post(`/api/commerce/admin/orders/${createdCommerceOrderId}/send-to-erp`)
      .set('Authorization', `Bearer ${frontDeskToken}`)
      .send({});
    expect(unauth.status).toBe(403);

    const notConfirmed = await request(app)
      .post(`/api/commerce/admin/orders/${createdCommerceOrderId}/send-to-erp`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(notConfirmed.status).toBe(400);
  }, 15000);

  it('4. Confirms order, manually runs SEND TO ERP, prevents duplicate transfer, and creates zero ERP sale/customer', async () => {
    const confirmRes = await request(app)
      .patch(`/api/commerce/admin/orders/${createdCommerceOrderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'CONFIRMED' });
    expect(confirmRes.status).toBe(200);

    const transferRes = await request(app)
      .post(`/api/commerce/admin/orders/${createdCommerceOrderId}/send-to-erp`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(transferRes.status).toBe(201);
    createdErpReference = transferRes.body.handoff.erpReference;
    expect(createdErpReference).toMatch(/^CWH-/);
    expect(transferRes.body.handoff.linkedErpCustomerId).toBeNull();

    // Duplicate transfer must be rejected with 409
    const dupRes = await request(app)
      .post(`/api/commerce/admin/orders/${createdCommerceOrderId}/send-to-erp`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(dupRes.status).toBe(409);

    // No ERP customer or ERP sale order was auto-created
    const erpCust = await prisma.customer.findFirst({ where: { primaryPhone: sharedPhone } });
    expect(erpCust).toBeNull();
    const erpOrders = await prisma.order.findMany({ where: { id: createdCommerceOrderId } });
    expect(erpOrders.length).toBe(0);
  }, 15000);

  it('5. Updates ERP production status back to Commerce and allows explicit ERP customer creation', async () => {
    const prodRes = await request(app)
      .patch(`/api/erp/commerce-handoffs/${createdErpReference}/production-status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ productionStatus: 'CUTTING_STARTED' });
    expect(prodRes.status).toBe(200);

    const updatedCommerce = await prisma.commerceOrder.findUnique({ where: { orderId: createdCommerceOrderId } });
    expect(updatedCommerce?.productionStatus).toBe('CUTTING_STARTED');

    const createCustRes = await request(app)
      .post(`/api/erp/commerce-handoffs/${createdErpReference}/create-erp-customer`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(createCustRes.status).toBe(201);
    expect(createCustRes.body.customer.primaryPhone).toBe(sharedPhone);
  }, 15000);
});
