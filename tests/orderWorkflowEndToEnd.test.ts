import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';

describe('GCG Complete Order Workflow — End-to-End Tests (A, B, C, D)', () => {
  const prisma = getPrisma();
  const suffix = `WF${Date.now().toString().slice(-6)}`;

  const staffToken = signAuthToken({
    userId: 'USR-WF-ADMIN',
    username: 'wf_admin',
    fullName: 'Workflow Admin',
    role: 'SUPER_ADMIN',
    branchIds: ['BR-001'],
    tokenVersion: 1,
  });

  const commerceToken = staffToken;

  let testShopCustomerId = '';
  let testShopOrderId = '';
  let testOnlineOrderId = '';
  let testErpRef = '';
  let testMultiOrderId = '';
  let testMultiErpRef = '';
  let testBlockedOrderId = '';
  let testBlockedErpRef = '';

  beforeAll(() => {
    setTestDatabaseReadyOverride(true);
  });

  afterAll(async () => {
    // Clean up ONLY isolated test records created by this suite
    for (const ref of [testErpRef, testMultiErpRef, testBlockedErpRef].filter(Boolean)) {
      await prisma.erpCommerceHandoff.deleteMany({ where: { erpReference: ref } }).catch(() => {});
    }
    for (const oid of [testOnlineOrderId, testMultiOrderId, testBlockedOrderId].filter(Boolean)) {
      await prisma.commerceOrder.deleteMany({ where: { orderId: oid } }).catch(() => {});
    }
    if (testShopOrderId) {
      await prisma.siteContent.deleteMany({ where: { key: `SHOP_BILL_${testShopOrderId}` } }).catch(() => {});
      await prisma.shopOrder.deleteMany({ where: { id: testShopOrderId } }).catch(() => {});
    }
    if (testShopCustomerId) {
      await prisma.shopCustomer.deleteMany({ where: { shopCustomerId: testShopCustomerId } }).catch(() => {});
    }
  });

  it('UI Verification: CuttingDashboard embeds OnlineOrdersForCuttingView matching ShopOrdersView UX', () => {
    const root = process.cwd();
    const cuttingDash = fs.readFileSync(path.join(root, 'src/modules/cutting/CuttingDashboard.tsx'), 'utf-8');
    const onlineCut = fs.readFileSync(path.join(root, 'src/modules/cutting/OnlineOrdersForCuttingView.tsx'), 'utf-8');
    expect(cuttingDash).toContain('OnlineOrdersForCuttingView');
    expect(cuttingDash).toContain('Online Orders for Cutting');
    expect(onlineCut).toContain('/api/erp/commerce-handoffs');
    expect(onlineCut).toContain('/cutting-status');
    expect(onlineCut).toContain('/items/');
  });

  it('TEST A: Shop Order complete lifecycle (customer -> intake -> billing -> cutting -> stitching -> QC -> delivery)', async () => {
    const custRes = await request(app)
      .post('/api/shop/customers')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        customerName: `Shop Test ${suffix}`,
        primaryPhone: `9876${suffix.slice(-6)}`,
      });
    expect([200, 201]).toContain(custRes.status);
    testShopCustomerId = custRes.body.customer.shopCustomerId;

    const created = await request(app)
      .post('/api/shop/orders')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        shopCustomerId: testShopCustomerId,
        section: 'BLOUSE',
        priority: 'Urgent',
        dueDate: '2027-01-15',
        items: [{ label: 'Lining Blouse', quantity: 2 }],
        measurements: { '01': '14.5', '02': '36', BH: '14' },
        notes: 'Test A end-to-end shop order',
      });
    expect(created.status).toBe(201);
    testShopOrderId = created.body.order.id;

    const billed = await request(app)
      .put(`/api/shop/orders/${testShopOrderId}/billing`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        isFinalized: true,
        items: [{ id: 'g1', label: 'Lining Blouse', category: 'GARMENT', qty: 2, unitPrice: 650 }],
        advancePaid: 500,
        deliveryPaid: 800,
        paymentMode: 'UPI',
      });
    expect(billed.status).toBe(200);
    expect(billed.body.billing.finalTotal).toBe(1300);
    expect(billed.body.billing.balanceDue).toBe(0);

    for (const st of ['CONFIRMED', 'CUTTING', 'STITCHING', 'QC', 'READY', 'DELIVERED']) {
      const patch = await request(app)
        .patch(`/api/shop/orders/${testShopOrderId}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: st });
      expect(patch.status).toBe(200);
      expect(patch.body.order.status).toBe(st);
    }
  });

  it('TEST B: Online Order stays in E-Commerce Admin until explicit Send to ERP -> Online Orders for Cutting -> Delivery', async () => {
    // 1. Customer places online order
    const placed = await request(app)
      .post('/api/commerce/public/orders')
      .send({
        customerName: `Online Buyer ${suffix}`,
        customerPhone: `9777${suffix.slice(-6)}`,
        shippingAddress: '12 Main St, Chennai',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pinCode: '600001',
        specialInstructions: 'Match gold piping',
        items: [
          {
            garmentName: 'Custom Bridal Blouse',
            category: 'Custom Blouse',
            quantity: 1,
            unitPrice: 1800,
            customization: { isCustomTailoring: true, fabricSource: 'GCG_FABRIC', neckDesign: 'ND-012' },
            measurements: { shoulder: '14.5', chest: '36', blouseHeight: '14' },
          },
        ],
      });
    expect(placed.status).toBe(201);
    testOnlineOrderId = placed.body.order.orderId;

    // 2. Verify order is NEW and NOT automatically in ERP
    expect(placed.body.order.status).toBe('NEW');
    expect(placed.body.order.transferStatus).toBe('NOT_SENT');
    const preHandoff = await prisma.erpCommerceHandoff.findFirst({ where: { sourceCommerceOrderId: testOnlineOrderId } });
    expect(preHandoff).toBeNull();

    // 3. Attempting Send to ERP before Admin Review/Approval MUST FAIL (400)
    const prematureSend = await request(app)
      .post(`/api/commerce/admin/orders/${testOnlineOrderId}/send-to-erp`)
      .set('Authorization', `Bearer ${commerceToken}`)
      .send({});
    expect(prematureSend.status).toBe(400);

    // 4. E-Commerce Admin reviews & marks READY_FOR_ERP
    const review = await request(app)
      .patch(`/api/commerce/admin/orders/${testOnlineOrderId}/status`)
      .set('Authorization', `Bearer ${commerceToken}`)
      .send({ status: 'READY_FOR_ERP', note: 'Measurements & fabric verified by Commerce Admin' });
    expect(review.status).toBe(200);

    // 5. Explicit Send to ERP succeeds and lands in AWAITING_CUTTING
    const sent = await request(app)
      .post(`/api/commerce/admin/orders/${testOnlineOrderId}/send-to-erp`)
      .set('Authorization', `Bearer ${commerceToken}`)
      .send({});
    expect(sent.status).toBe(201);
    testErpRef = sent.body.handoff.erpReference;
    expect(sent.body.handoff.productionStatus).toBe('AWAITING_CUTTING');

    // 6. Duplicate Send to ERP MUST be blocked (409)
    const dupSend = await request(app)
      .post(`/api/commerce/admin/orders/${testOnlineOrderId}/send-to-erp`)
      .set('Authorization', `Bearer ${commerceToken}`)
      .send({});
    expect(dupSend.status).toBe(409);

    // 7. Cutting Admin assigns, starts cutting, completes cutting -> auto-advances to Stitching
    const startCut = await request(app)
      .patch(`/api/erp/commerce-handoffs/${testErpRef}/cutting-status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ cuttingStatus: 'CUTTING_IN_PROGRESS', assignedTo: 'Master Kumar' });
    expect(startCut.status).toBe(200);

    const doneCut = await request(app)
      .patch(`/api/erp/commerce-handoffs/${testErpRef}/cutting-status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ cuttingStatus: 'CUTTING_COMPLETED', sendToNextStage: true, completeAllItems: true });
    expect(doneCut.status).toBe(200);
    expect(doneCut.body.handoff.productionStatus).toBe('STITCHING_STARTED');

    // 8. Complete remaining stages through Delivered and verify sync on CommerceOrder
    for (const st of ['READY_FOR_QC', 'QC_PASSED', 'READY_FOR_DISPATCH', 'DISPATCHED', 'DELIVERED']) {
      const upd = await request(app)
        .patch(`/api/erp/commerce-handoffs/${testErpRef}/production-status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ productionStatus: st });
      expect(upd.status).toBe(200);
    }

    const finalCom = await prisma.commerceOrder.findUnique({ where: { orderId: testOnlineOrderId } });
    expect(finalCom?.status).toBe('DELIVERED');
    expect(finalCom?.productionStatus).toBe('DELIVERED');
  });

  it('TEST C & D: Multi-garment item-level tracking + Error Gates (missing measurements, partial completion, cutting issue)', async () => {
    // Multi-garment order: 2 Blouses + 1 Kurthi + 1 Nighty
    const multi = await request(app)
      .post('/api/commerce/public/orders')
      .send({
        customerName: `Multi Buyer ${suffix}`,
        customerPhone: `9666${suffix.slice(-6)}`,
        items: [
          { garmentName: 'Silk Blouse', category: 'Blouse', quantity: 2, unitPrice: 900, measurements: { chest: '36' } },
          { garmentName: 'Cotton Kurthi', category: 'Kurthi', quantity: 1, unitPrice: 1200, measurements: { chest: '36', height: '42' } },
          { garmentName: 'Soft Nighty', category: 'Nighty', quantity: 1, unitPrice: 700, measurements: { fullHeight: '54' } },
        ],
      });
    expect(multi.status).toBe(201);
    testMultiOrderId = multi.body.order.orderId;

    await request(app)
      .patch(`/api/commerce/admin/orders/${testMultiOrderId}/status`)
      .set('Authorization', `Bearer ${commerceToken}`)
      .send({ status: 'CONFIRMED' });

    const sentMulti = await request(app)
      .post(`/api/commerce/admin/orders/${testMultiOrderId}/send-to-erp`)
      .set('Authorization', `Bearer ${commerceToken}`)
      .send({});
    expect(sentMulti.status).toBe(201);
    testMultiErpRef = sentMulti.body.handoff.erpReference;
    const items = sentMulti.body.handoff.workItems;
    expect(items.length).toBe(3);

    // Complete ONLY item #1 (Silk Blouse) -> parent MUST NOT be allowed to complete without other 2 items
    const item1Done = await request(app)
      .patch(`/api/erp/commerce-handoffs/${testMultiErpRef}/items/${items[0].id}/status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ workStatus: 'CUTTING_COMPLETED' });
    expect(item1Done.status).toBe(200);
    expect(item1Done.body.allItemsCuttingCompleted).toBe(false);

    const prematureParentComplete = await request(app)
      .patch(`/api/erp/commerce-handoffs/${testMultiErpRef}/cutting-status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ cuttingStatus: 'CUTTING_COMPLETED' });
    expect(prematureParentComplete.status).toBe(400);

    // Cutting Issue without note MUST be rejected (400), with note succeeds (200)
    const emptyIssue = await request(app)
      .patch(`/api/erp/commerce-handoffs/${testMultiErpRef}/cutting-status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ cuttingStatus: 'CUTTING_ISSUE', note: '' });
    expect(emptyIssue.status).toBe(400);

    const loggedIssue = await request(app)
      .patch(`/api/erp/commerce-handoffs/${testMultiErpRef}/cutting-status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ cuttingStatus: 'CUTTING_ISSUE', note: 'Lining fabric shade mismatch on Kurthi' });
    expect(loggedIssue.status).toBe(200);
    expect(loggedIssue.body.handoff.productionStatus).toBe('CUTTING_ISSUE');

    // Missing measurements gate on custom tailoring order blocks CUTTING_IN_PROGRESS (400)
    const missingMeasOrd = await request(app)
      .post('/api/commerce/public/orders')
      .send({
        customerName: `Missing Meas ${suffix}`,
        customerPhone: `9555${suffix.slice(-6)}`,
        items: [
          {
            garmentName: 'Custom Designer Blouse',
            category: 'Custom Tailoring',
            quantity: 1,
            unitPrice: 1500,
            customization: { isCustomTailoring: true },
          },
        ],
      });
    expect(missingMeasOrd.status).toBe(201);
    testBlockedOrderId = missingMeasOrd.body.order.orderId;

    await request(app)
      .patch(`/api/commerce/admin/orders/${testBlockedOrderId}/status`)
      .set('Authorization', `Bearer ${commerceToken}`)
      .send({ status: 'CONFIRMED' });

    const sentBlocked = await request(app)
      .post(`/api/commerce/admin/orders/${testBlockedOrderId}/send-to-erp`)
      .set('Authorization', `Bearer ${commerceToken}`)
      .send({});
    expect(sentBlocked.status).toBe(201);
    testBlockedErpRef = sentBlocked.body.handoff.erpReference;

    const blockedStart = await request(app)
      .patch(`/api/erp/commerce-handoffs/${testBlockedErpRef}/cutting-status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ cuttingStatus: 'CUTTING_IN_PROGRESS' });
    expect(blockedStart.status).toBe(400);
    expect(blockedStart.body.missingFields).toContain('Measurements for Custom Designer Blouse');
  });
});
