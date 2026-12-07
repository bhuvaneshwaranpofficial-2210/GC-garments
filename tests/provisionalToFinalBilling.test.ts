import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { prisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken, SESSION_COOKIE_NAME } from '../server/middleware/auth';
import { completeWorkflowStage, getOrInitWorkflow } from '../server/services/productionWorkflowService';
import { buildCustomerInvoiceHTML } from '../src/components/print/CustomerReceiptPrint';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments')
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe.skipIf(!hasIsolatedTestDb)('Provisional Billing -> Stage 13 Final Billing -> Stage 15 Dispatch Payment Lifecycle', () => {
  const runTag = Date.now().toString(36).toUpperCase().slice(-5);
  const orderId1 = `ORD-BL1-${runTag}`;
  const orderId2 = `ORD-BL2-${runTag}`;
  let adminCookie: string[] = [];

  beforeAll(async () => {
    await disconnectPrisma();
    setTestDatabaseReadyOverride(true);

    const token = signAuthToken({
      userId: 'USR-ADMIN-TEST',
      username: 'admin_test',
      fullName: 'Billing Admin',
      role: 'SUPER_ADMIN',
      branchId: 'BR-001',
      allowedBranches: ['BR-001', 'BR-002'],
      permissions: ['production', 'financial', 'customers', 'orders', 'reports', 'settings', 'audit'],
    });
    adminCookie = [`${SESSION_COOKIE_NAME}=${token}`];

    // Create 2 BLOUSE orders (which use the 15-stage workflow with Stage 13 FINAL_BILLING & Stage 15 DISPATCHED)
    for (const [oid, bill] of [
      [orderId1, `BL1-${runTag}`],
      [orderId2, `BL2-${runTag}`],
    ]) {
      await prisma.order.create({
        data: {
          id: oid,
          billNumber: bill,
          branchId: 'BR-001',
          cuttingOrderType: 'BLOUSE',
          status: 'NEW',
          orderDateStr: '2026-12-07',
          dueDateStr: '2026-12-14',
          customerNameSnap: 'Priya Billing Test',
          customerPhoneSnap: '9876543210',
          subtotal: 2000,
          stitchingCharges: 0,
          materialCharges: 0,
          designCharges: 0,
          otherCharges: 0,
          discount: 0,
          grandTotal: 2000,
          advanceAmount: 500,
          amountPaid: 500,
          balanceAmount: 1500,
          paymentStatus: 'PARTIAL',
        },
      });
      await prisma.payment.create({
        data: {
          paymentId: `PAY-ADV-${oid}`,
          orderId: oid,
          amount: 500,
          paymentType: 'ADVANCE',
          paymentMethod: 'UPI',
          provider: 'MANUAL',
          transactionReference: `ADV-REF-${oid}`,
          paymentStatus: 'VERIFIED',
          receivedBy: 'Front Desk',
          branchId: 'BR-001',
          notes: 'Initial order intake advance',
        },
      });
    }
  });

  afterAll(async () => {
    await prisma.activityLog.deleteMany({ where: { entityId: { in: [orderId1, orderId2] } } }).catch(() => {});
    await prisma.payment.deleteMany({ where: { orderId: { in: [orderId1, orderId2] } } }).catch(() => {});
    await prisma.siteContent
      .deleteMany({
        where: {
          key: {
            in: [
              `BILLING_LC_${orderId1}`,
              `BILLING_LC_${orderId2}`,
              `PROD_WF_${orderId1}`,
              `PROD_WF_${orderId2}`,
            ],
          },
        },
      })
      .catch(() => {});
    await prisma.order.deleteMany({ where: { id: { in: [orderId1, orderId2] } } }).catch(() => {});
    await disconnectPrisma();
  });

  it('1-3. Generates immutable Provisional Order Estimate marked non-final and records advance payment', async () => {
    const res = await request(app)
      .get(`/api/orders/${orderId1}/billing-lifecycle`)
      .set('Cookie', adminCookie);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    const b = res.body.billing;
    expect(b.provisionalEstimate.title).toBe('PROVISIONAL ORDER ESTIMATE');
    expect(b.provisionalEstimate.notFinalInvoice).toBe(true);
    expect(b.provisionalEstimate.estimatedTotal).toBe(2000);
    expect(b.paymentSummary.advancePaid).toBe(500);
    expect(b.paymentSummary.outstandingBalance).toBe(1500);

    // Printout HTML in provisional mode must be clearly marked non-final
    const html = buildCustomerInvoiceHTML({
      id: orderId1,
      customer: { billNumber: `BL1-${runTag}`, customerName: 'Priya Billing Test', primaryPhone: '9876543210' },
      billing: { items: [{ itemName: 'Bridal Blouse', quantity: 1, rate: 2000, amount: 2000 }], grandTotal: 2000, advanceAmount: 500, balanceAmount: 1500 },
    });
    expect(html).toContain('PROVISIONAL ORDER ESTIMATE');
    expect(html).toContain('NOT A FINAL TAX INVOICE');
  });

  it('4-6. Records additional work, excludes PENDING/REJECTED from final total, and includes APPROVED without mutating provisional estimate', async () => {
    // 1) Approved add-on (+800)
    const add1 = await request(app)
      .post(`/api/orders/${orderId1}/billing/additional-work`)
      .set('Cookie', adminCookie)
      .send({
        description: 'Extra Maggam Embroidery',
        reason: 'Customer requested border work',
        quantity: 1,
        unitCharge: 800,
      });
    expect(add1.status).toBe(201);
    const item1Id = add1.body.billing.additionalWork[0].id;
    expect(add1.body.billing.additionalWork[0].approvalStatus).toBe('PENDING_APPROVAL');

    const appr = await request(app)
      .patch(`/api/orders/${orderId1}/billing/additional-work/${item1Id}`)
      .set('Cookie', adminCookie)
      .send({ approvalStatus: 'APPROVED', approvalMethod: 'WHATSAPP_CONFIRMED' });
    expect(appr.status).toBe(200);

    // 2) Pending add-on (+500) -> must be excluded from final invoice
    const add2 = await request(app)
      .post(`/api/orders/${orderId1}/billing/additional-work`)
      .set('Cookie', adminCookie)
      .send({
        description: 'Optional Stone Lace',
        reason: 'Pending confirmation',
        quantity: 1,
        unitCharge: 500,
      });
    expect(add2.status).toBe(201);

    // 3) Rejected add-on (+300) -> must be excluded from final invoice
    const add3 = await request(app)
      .post(`/api/orders/${orderId1}/billing/additional-work`)
      .set('Cookie', adminCookie)
      .send({
        description: 'Extra Tassels',
        quantity: 1,
        unitCharge: 300,
        approvalStatus: 'REJECTED',
      });
    expect(add3.status).toBe(201);

    // Provisional estimate must remain untouched at 2000
    expect(add3.body.billing.provisionalEstimate.estimatedTotal).toBe(2000);
    expect(add3.body.billing.additionalWorkSummary.approvedTotal).toBe(800);
    expect(add3.body.billing.additionalWorkSummary.pendingTotal).toBe(500);
  });

  it('7-9. Stage 13 generates Final Invoice including all previous payments, locks against edits, and Stage 14 shows exact balance', async () => {
    const fin = await request(app)
      .post(`/api/orders/${orderId1}/billing/finalize-invoice`)
      .set('Cookie', adminCookie)
      .set('Idempotency-Key', `IDEM-FIN-${runTag}`)
      .send({ taxAmount: 100, adjustments: 0, discount: 100 });
    expect(fin.status).toBe(201);
    const inv = fin.body.billing.finalInvoice;
    expect(inv.locked).toBe(true);
    expect(inv.version).toBe(1);
    expect(inv.originalOrderAmount).toBe(2000);
    expect(inv.approvedAdditionalTotal).toBe(800);
    // 2000 + 800 + 100 - 100 = 2800
    expect(inv.finalInvoiceAmount).toBe(2800);
    expect(inv.advancePaid).toBe(500);
    expect(inv.outstandingBalance).toBe(2300);
    expect(fin.body.billing.paymentSummary.paymentStatus).toBe('PARTIALLY_PAID');

    // Duplicate finalize with same Idempotency-Key deduplicates cleanly
    const finDup = await request(app)
      .post(`/api/orders/${orderId1}/billing/finalize-invoice`)
      .set('Cookie', adminCookie)
      .set('Idempotency-Key', `IDEM-FIN-${runTag}`)
      .send({ taxAmount: 100, adjustments: 0, discount: 100 });
    expect(finDup.status).toBe(200);
    expect(finDup.body.deduplicated).toBe(true);

    // Adding additional work after lock is blocked
    const lockedAdd = await request(app)
      .post(`/api/orders/${orderId1}/billing/additional-work`)
      .set('Cookie', adminCookie)
      .send({ description: 'Blocked edit', unitCharge: 100 });
    expect(lockedAdd.status).toBe(409);

    // Final Invoice HTML renders FINAL INVOICE (not provisional)
    const finalHtml = buildCustomerInvoiceHTML(
      {
        id: orderId1,
        customer: { billNumber: `BL1-${runTag}`, customerName: 'Priya Billing Test', primaryPhone: '9876543210' },
        billing: { items: [{ itemName: 'Bridal Blouse', quantity: 1, rate: 2000, amount: 2000 }], grandTotal: 2800, advanceAmount: 500, balanceAmount: 2300 },
      },
      undefined,
      { documentMode: 'FINAL', finalInvoice: inv }
    );
    expect(finalHtml).toContain('FINAL INVOICE');
    expect(finalHtml).toContain(inv.finalInvoiceNumber);
    expect(finalHtml).not.toContain('NOT A FINAL TAX INVOICE');
  });

  it('10-13. Stage 15 blocks unpaid dispatch, collects payment + generates receipt, allows dispatch, and retains revision history', async () => {
    // Advance workflow through stages 1..14 (skipping auto-completed Stage 1)
    const wf = await getOrInitWorkflow(orderId1);
    for (let i = 0; i < 14; i++) {
      if (wf.stages[i].status === 'COMPLETED') continue;
      const stageId = wf.stages[i].stageId;
      await completeWorkflowStage(orderId1, {
        stageId,
        actor: 'Test Operator',
        tailorName: 'Master Tailor',
        branchNote: 'BR-001',
      });
    }

    // Attempt Stage 15 DISPATCHED while balance (2300) is unpaid -> MUST BE BLOCKED
    await expect(
      completeWorkflowStage(orderId1, { stageId: 'DISPATCHED', actor: 'Dispatch Staff' })
    ).rejects.toThrow(/Dispatch blocked/i);

    // Collect full remaining balance at Stage 15
    const payRes = await request(app)
      .post(`/api/orders/${orderId1}/billing/dispatch-payment`)
      .set('Cookie', adminCookie)
      .set('Idempotency-Key', `IDEM-DISP-${runTag}`)
      .send({ amount: 2300, paymentMethod: 'UPI', transactionReference: `UPI-DISP-${runTag}` });
    expect(payRes.status).toBe(201);
    expect(payRes.body.receipt.receiptNumber).toContain('GCG-RCP-');
    expect(payRes.body.billing.paymentSummary.outstandingBalance).toBe(0);
    expect(payRes.body.billing.paymentSummary.paymentStatus).toBe('PAID');

    // Now Stage 15 DISPATCHED succeeds
    const dispRes = await completeWorkflowStage(orderId1, { stageId: 'DISPATCHED', actor: 'Dispatch Staff' });
    expect(dispRes.workflow.isDelivered).toBe(true);

    // Authorized revision increments version and retains revision history
    const revRes = await request(app)
      .post(`/api/orders/${orderId1}/billing/revise-invoice`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Post-audit goodwill adjustment', discount: 100 });
    expect(revRes.status).toBe(200);
    expect(revRes.body.billing.finalInvoice.version).toBe(2);
    expect(revRes.body.billing.invoiceRevisions.length).toBe(1);
    expect(revRes.body.billing.invoiceRevisions[0].version).toBe(1);
  });

  it('12b. Authorized credit exception allows dispatch while preserving unpaid balance', async () => {
    await request(app)
      .post(`/api/orders/${orderId2}/billing/finalize-invoice`)
      .set('Cookie', adminCookie)
      .send({ taxAmount: 0, adjustments: 0, discount: 0 });

    const wf2 = await getOrInitWorkflow(orderId2);
    for (let i = 0; i < 14; i++) {
      if (wf2.stages[i].status === 'COMPLETED') continue;
      await completeWorkflowStage(orderId2, {
        stageId: wf2.stages[i].stageId,
        actor: 'Test Operator',
        tailorName: 'Master Tailor',
        branchNote: 'BR-001',
      });
    }

    const cred = await request(app)
      .post(`/api/orders/${orderId2}/billing/credit-exception`)
      .set('Cookie', adminCookie)
      .send({ reason: 'VIP corporate account net-15 credit' });
    expect(cred.status).toBe(200);
    expect(cred.body.billing.paymentSummary.paymentStatus).toBe('CREDIT_AUTHORIZED');
    expect(cred.body.billing.paymentSummary.outstandingBalance).toBe(1500);

    const disp2 = await completeWorkflowStage(orderId2, { stageId: 'DISPATCHED', actor: 'Dispatch Staff' });
    expect(disp2.workflow.isDelivered).toBe(true);
  });
});
