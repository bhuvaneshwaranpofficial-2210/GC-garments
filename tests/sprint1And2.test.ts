import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { prisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';
import { calculateOrderBilling } from '../src/utils/billingCalculator';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments'),
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe('Sprint 1 & Sprint 2 Verification Suite', () => {
  describe('ERP Billing & GST Calculator', () => {
    it('calculates subtotal, add-ons, discount, GST, and remaining balance accurately', () => {
      const result = calculateOrderBilling({
        items: [
          { quantity: 1, rate: 1000, amount: 1000 },
          { quantity: 2, rate: 500, amount: 1000 },
        ],
        additionalCharges: {
          stitchingCharges: 300,
          materialCharges: 200,
          designCharges: 0,
          otherCharges: 0,
          discount: 500,
        },
        priorityFee: 0,
        gstPercent: 5,
        advanceAmount: 1000,
        amountPaid: 1000,
      });

      expect(result.itemsSubtotal).toBe(2000);
      expect(result.additionalTotal).toBe(500);
      expect(result.taxableAmount).toBe(2000);
      expect(result.gstAmount).toBe(100);
      expect(result.grandTotal).toBe(2100);
      expect(result.remainingBalance).toBe(1100);
      expect(result.paymentStatus).toBe('PARTIAL');
      expect(result.displayStatus).toBe('Partially Paid');
    });

    it('detects Fully Paid and Refund Pending statuses', () => {
      const paid = calculateOrderBilling({
        items: [{ quantity: 1, rate: 1000, amount: 1000 }],
        gstPercent: 12,
        advanceAmount: 1120,
        amountPaid: 1120,
      });
      expect(paid.grandTotal).toBe(1120);
      expect(paid.remainingBalance).toBe(0);
      expect(paid.paymentStatus).toBe('PAID');
      expect(paid.displayStatus).toBe('Fully Paid');

      const overpaid = calculateOrderBilling({
        items: [{ quantity: 1, rate: 1000, amount: 1000 }],
        gstPercent: 0,
        advanceAmount: 1500,
        amountPaid: 1500,
      });
      expect(overpaid.displayStatus).toBe('Refund Pending');
      expect(overpaid.remainingBalance).toBe(0);
    });
  });

  describe.skipIf(!hasIsolatedTestDb)('Backend Integration (Isolated Test DB)', () => {
    const suffix = Date.now().toString().slice(-6);
    const prodId = `SPR-PROD-${suffix}`;
    const prodSku = `SPR-SKU-${suffix}`;
    const custId = `SPR-CUST-${suffix}`;
    const orderId = `SPR-ORD-${suffix}`;
    const orderNum = `GCG-SPR-${suffix}`;
    let erpRef = '';

    const adminToken = signAuthToken({
      userId: 'USR-ADMIN-SPR',
      username: 'sprint_admin',
      fullName: 'Sprint Admin',
      role: 'SUPER_ADMIN',
      branchIds: ['BR-001'],
      tokenVersion: 1,
    });

    const customerToken = signAuthToken({
      userId: `USR-${custId}`,
      username: `9777${suffix}`,
      fullName: 'Sprint Customer',
      role: 'CUSTOMER',
      customerId: custId,
      branchIds: ['BR-001'],
      tokenVersion: 1,
    });

    beforeAll(async () => {
      await disconnectPrisma();
      setTestDatabaseReadyOverride(true);

      await prisma.catalogProduct.create({
        data: {
          productId: prodId,
          sku: prodSku,
          name: 'Sprint Ready Kurthi',
          categoryName: 'Kurthi',
          price: 0,
          availability: 'MADE_TO_ORDER',
          publicationStatus: 'PUBLISHED',
          isActive: true,
          mainImage: '/assets/fashion/categories/cat-kurthi.webp',
          description: 'Published ready-to-wear product for Sprint 1 bulk pricing verification.',
        },
      });

      await prisma.commerceCustomer.create({
        data: {
          customerId: custId,
          customerName: 'Sprint Customer',
          primaryPhone: `9777${suffix}`,
          email: `sprint.${suffix}@example.com`,
          passwordHash: 'test-hash',
        },
      });

      await prisma.commerceOrder.create({
        data: {
          orderId,
          orderNumber: orderNum,
          customerId: custId,
          customerName: 'Sprint Customer',
          customerPhone: `9777${suffix}`,
          status: 'CONFIRMED',
          totalAmount: 2500,
        },
      });
    }, 60000);

    afterAll(async () => {
      if (erpRef) {
        const h = await prisma.erpCommerceHandoff.findUnique({ where: { erpReference: erpRef } });
        if (h) {
          await prisma.erpCommerceHandoffHistory.deleteMany({ where: { handoffId: h.id } }).catch(() => {});
          await prisma.erpCommerceHandoff.deleteMany({ where: { erpReference: erpRef } }).catch(() => {});
        }
      }
      await prisma.commerceOrderFulfillmentRecord.deleteMany({ where: { orderId } }).catch(() => {});
      await prisma.commerceOrder.deleteMany({ where: { orderId } }).catch(() => {});
      await prisma.siteContent.deleteMany({ where: { key: `CUSTOMER_CART_${custId}` } }).catch(() => {});
      await prisma.commerceCustomer.deleteMany({ where: { customerId: custId } }).catch(() => {});
      await prisma.commerceInventoryItem.deleteMany({ where: { sku: prodSku } }).catch(() => {});
      await prisma.productVariant.deleteMany({ where: { productId: prodId } }).catch(() => {});
      await prisma.catalogProduct.deleteMany({ where: { productId: prodId } }).catch(() => {});
      setTestDatabaseReadyOverride(null);
    }, 30000);

    it('rejects invalid bulk pricing (mrp < price) and persists valid pricing + variants', async () => {
      const badRes = await request(app)
        .post('/api/commerce/admin/catalog/bulk-pricing')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          updates: [{ productId: prodId, price: 2499, mrp: 1999 }],
        });
      expect(badRes.status).toBe(400);

      const okRes = await request(app)
        .post('/api/commerce/admin/catalog/bulk-pricing')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          updates: [
            {
              productId: prodId,
              price: 2499,
              mrp: 2999,
              availability: 'IN_STOCK',
              variants: [
                { size: 'M', color: 'Wine', stock: 4 },
                { size: 'L', color: 'Wine', stock: 2 },
              ],
            },
          ],
        });
      expect(okRes.status).toBe(200);
      expect(okRes.body.ok).toBe(true);
      expect(okRes.body.results[0].price).toBe(2499);
      expect(okRes.body.results[0].totalVariantStock).toBe(6);

      const inv = await prisma.commerceInventoryItem.findUnique({ where: { sku: prodSku } });
      expect(inv?.onHandQty).toBe(6);
    });

    it('merges guest cart items idempotently for authenticated customer', async () => {
      const merge1 = await request(app)
        .post('/api/cart/merge')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          items: [{ productId: prodId, quantity: 2, size: 'M', color: 'Wine' }],
        });
      expect(merge1.status).toBe(200);
      expect(merge1.body.ok).toBe(true);
      expect(merge1.body.items).toHaveLength(1);
      expect(merge1.body.items[0].quantity).toBe(2);

      const merge2 = await request(app)
        .post('/api/cart/merge')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          items: [{ productId: prodId, quantity: 2, size: 'M', color: 'Wine' }],
        });
      expect(merge2.status).toBe(200);
      expect(merge2.body.items).toHaveLength(1);
      expect(merge2.body.items[0].quantity).toBe(2);
    });

    it('logs deduplicated customer email event on ERP production status milestone change', async () => {
      const transfer = await request(app)
        .post(`/api/commerce/admin/orders/${orderId}/send-to-erp`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});
      expect(transfer.status).toBe(201);
      erpRef = transfer.body.handoff.erpReference;

      const step1 = await request(app)
        .patch(`/api/erp/commerce-handoffs/${erpRef}/production-status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ productionStatus: 'CUTTING_STARTED', note: 'Cutting scheduled' });
      expect(step1.status).toBe(200);

      // Repeat same status update should NOT create duplicate CUSTOMER_EMAIL_SENT history event
      const stepRepeat = await request(app)
        .patch(`/api/erp/commerce-handoffs/${erpRef}/production-status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ productionStatus: 'CUTTING_STARTED', note: 'Duplicate check' });
      expect(stepRepeat.status).toBe(200);

      const h = await prisma.erpCommerceHandoff.findUnique({ where: { erpReference: erpRef } });
      const emailLogs = await prisma.erpCommerceHandoffHistory.findMany({
        where: { handoffId: h!.id, eventType: 'CUSTOMER_EMAIL_SENT', status: 'CUTTING_STARTED' },
      });
      expect(emailLogs).toHaveLength(1);
    });
  });
});
