import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { prisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';
import {
  resolveReportingPeriod,
  computeDelta,
  getIstDateStr,
} from '../server/services/erpAnalyticsService';
import {
  runScheduledPriorityEscalation,
  runDailyManagementDigest,
} from '../server/services/prioritySchedulerService';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments'),
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe('Sprint 3 — Advanced ERP, Business Intelligence & Automation Suite', () => {
  describe('Period Boundaries, Zero-Baseline Deltas & Frontend Route Splitting', () => {
    it('resolves Asia/Kolkata presets and handles zero previous-period baselines safely', () => {
      const todayP = resolveReportingPeriod('TODAY');
      expect(todayP.timezone).toBe('Asia/Kolkata');
      expect(todayP.startIso).toBe(todayP.todayIso);
      expect(todayP.endIso).toBe(todayP.todayIso);
      expect(todayP.previousStartIso < todayP.startIso).toBe(true);

      const customP = resolveReportingPeriod('CUSTOM', '2026-12-01', '2026-12-05');
      expect(customP.startIso).toBe('2026-12-01');
      expect(customP.endIso).toBe('2026-12-05');
      expect(customP.previousEndIso).toBe('2026-11-30');
      expect(customP.previousStartIso).toBe('2026-11-26');

      const zeroBase = computeDelta(5000, 0);
      expect(zeroBase.pctChange).toBeNull();
      expect(zeroBase.zeroBaseline).toBe(true);
      expect(zeroBase.displayChange).toBe('No prior baseline');

      const normalUp = computeDelta(150, 100);
      expect(normalUp.pctChange).toBe(50);
      expect(normalUp.sentiment).toBe('positive');

      // Increasing overdue count must trigger negative sentiment, not positive growth
      const overdueUp = computeDelta(5, 2, true);
      expect(overdueUp.pctChange).toBe(150);
      expect(overdueUp.sentiment).toBe('negative');
    });

    it('lazy-loads non-initial public routes in PublicWebsite.tsx with React.lazy & Suspense', () => {
      const src = fs.readFileSync(path.resolve(process.cwd(), 'src/public-site/PublicWebsite.tsx'), 'utf8');
      expect(src).toContain('lazy(');
      expect(src).toContain('<Suspense');
      expect(src).toContain("import('./CheckoutPage')");
      expect(src).toContain("import('./TailoringPage')");
      expect(src).toContain("import('./DesignStudioPage')");
    });
  });

  describe.skipIf(!hasIsolatedTestDb)('Backend BI, CLV, Saved Views, Escalation, GST, Excel & Audit (Isolated Test DB)', () => {
    const suffix = Date.now().toString().slice(-6);
    const custId = `SP3-C-${suffix}`;
    const inactiveCustId = `SP3-CI-${suffix}`;
    const order1Id = `SP3-ORD1-${suffix}`;
    const order2Id = `SP3-ORD2-${suffix}`;
    const cancelOrdId = `SP3-CAN-${suffix}`;
    const br2OrdId = `SP3-BR2-${suffix}`;
    const tailorId = `SP3-TLR-${suffix}`;
    const pay1Id = `SP3-PAY1-${suffix}`;
    const expId = `SP3-EXP-${suffix}`;
    let createdViewId = '';

    const adminToken = signAuthToken({
      userId: 'USR-SP3-ADMIN',
      username: 'sp3_admin',
      fullName: 'Sprint 3 Admin',
      role: 'SUPER_ADMIN',
      branchIds: ['BR-001', 'BR-002'],
      tokenVersion: 1,
    });

    const br2StaffToken = signAuthToken({
      userId: 'USR-SP3-BR2',
      username: 'sp3_br2',
      fullName: 'Branch 2 Manager',
      role: 'MANAGER',
      branchIds: ['BR-002'],
      tokenVersion: 1,
    });

    const frontDeskToken = signAuthToken({
      userId: 'USR-SP3-FD',
      username: 'sp3_fd',
      fullName: 'Front Desk',
      role: 'FRONT_DESK',
      branchIds: ['BR-001'],
      tokenVersion: 1,
    });

    beforeAll(async () => {
      await disconnectPrisma();
      setTestDatabaseReadyOverride(true);

      const todayIso = getIstDateStr();
      const oldIso = '2026-01-10';
      const overdueDue = '2026-11-01';

      await prisma.branch.upsert({
        where: { branchId: 'BR-001' },
        update: {},
        create: { branchId: 'BR-001', name: 'Main Atelier', status: 'ACTIVE' },
      });
      await prisma.branch.upsert({
        where: { branchId: 'BR-002' },
        update: {},
        create: { branchId: 'BR-002', name: 'Annex Studio', status: 'ACTIVE' },
      });

      await prisma.customer.createMany({
        data: [
          { customerId: custId, customerName: 'SP3 VIP Patron', primaryPhone: `9111${suffix}` },
          { customerId: inactiveCustId, customerName: 'SP3 Inactive Patron', primaryPhone: `9222${suffix}` },
        ],
      });

      await prisma.tailor.create({
        data: {
          id: tailorId,
          name: `SP3 Master Tailor ${suffix}`,
          phone: `9333${suffix}`,
          specialization: 'Blouse Specialist',
          branchId: 'BR-001',
          active: true,
        },
      });

      // Eligible BR-001 Order 1 (with GST in prioritySnapshotJson & overdue date)
      await prisma.order.create({
        data: {
          id: order1Id,
          branchId: 'BR-001',
          billNumber: `B-${order1Id}`,
          customerId: custId,
          customerNameSnap: 'SP3 VIP Patron',
          customerPhoneSnap: `9111${suffix}`,
          orderDateStr: todayIso,
          dueDateStr: overdueDue,
          status: 'IN_STITCHING',
          grandTotal: 10500,
          advanceAmount: 5000,
          amountPaid: 5000,
          balanceAmount: 5500,
          paymentStatus: 'PARTIAL',
          priority: 'Normal',
          prioritySnapshotJson: { gstPercent: 5, gstAmount: 500 },
          stitchingDetailsJson: { tailorName: `SP3 Master Tailor ${suffix}` },
          items: {
            create: [{ id: `ITM-1-${suffix}`, category: 'Bridal Blouse', itemName: 'Zari Blouse', quantity: 2, rate: 5000, amount: 10000 }],
          },
        },
      });

      // Inactive patron historical order (BR-001)
      await prisma.order.create({
        data: {
          id: order2Id,
          branchId: 'BR-001',
          billNumber: `B-${order2Id}`,
          customerId: inactiveCustId,
          customerNameSnap: 'SP3 Inactive Patron',
          customerPhoneSnap: `9222${suffix}`,
          orderDateStr: oldIso,
          dueDateStr: '2026-01-20',
          status: 'DELIVERED',
          fulfillmentStatus: 'DELIVERED',
          grandTotal: 4000,
          advanceAmount: 4000,
          amountPaid: 4000,
          balanceAmount: 0,
          paymentStatus: 'PAID',
        },
      });

      // Cancelled order (must be excluded from CLV & GST!)
      await prisma.order.create({
        data: {
          id: cancelOrdId,
          branchId: 'BR-001',
          billNumber: `B-${cancelOrdId}`,
          customerId: custId,
          customerNameSnap: 'SP3 VIP Patron',
          customerPhoneSnap: `9111${suffix}`,
          orderDateStr: todayIso,
          dueDateStr: todayIso,
          status: 'CANCELLED',
          orderStatus: 'CANCELLED',
          grandTotal: 90000,
          amountPaid: 0,
          balanceAmount: 0,
          prioritySnapshotJson: { gstPercent: 12, gstAmount: 9642 },
        },
      });

      // BR-002 order to test branch RBAC isolation & mismatch reconciliation
      await prisma.order.create({
        data: {
          id: br2OrdId,
          branchId: 'BR-002',
          billNumber: `B-${br2OrdId}`,
          customerId: custId,
          customerNameSnap: 'SP3 VIP Patron',
          customerPhoneSnap: `9111${suffix}`,
          orderDateStr: todayIso,
          dueDateStr: todayIso,
          status: 'NEW',
          grandTotal: 2500,
          amountPaid: 1000, // Deliberate mismatch with 0 Payment rows
          balanceAmount: 1500,
          paymentStatus: 'PARTIAL',
        },
      });

      await prisma.payment.create({
        data: {
          paymentId: pay1Id,
          orderId: order1Id,
          customerId: custId,
          amount: 5000,
          paymentType: 'ADVANCE',
          paymentMethod: 'UPI',
          paymentStatus: 'VERIFIED',
          branchId: 'BR-001',
        },
      });

      await prisma.erpExpense.create({
        data: {
          expenseId: expId,
          branchId: 'BR-001',
          category: 'MATERIAL',
          description: 'Zari Thread',
          amount: 1200,
        },
      });
    }, 60000);

    afterAll(async () => {
      if (createdViewId) {
        await request(app)
          .delete(`/api/erp/order-views/${createdViewId}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .catch(() => {});
      }
      await prisma.operationalAlert.deleteMany({ where: { orderId: { in: [order1Id, order2Id, br2OrdId] } } }).catch(() => {});
      await prisma.activityLog.deleteMany({ where: { entityId: { in: [order1Id, order2Id, br2OrdId, custId] } } }).catch(() => {});
      await prisma.payment.deleteMany({ where: { orderId: { in: [order1Id, order2Id, br2OrdId] } } }).catch(() => {});
      await prisma.erpExpense.deleteMany({ where: { expenseId: expId } }).catch(() => {});
      await prisma.orderItem.deleteMany({ where: { orderId: order1Id } }).catch(() => {});
      await prisma.order.deleteMany({ where: { id: { in: [order1Id, order2Id, cancelOrdId, br2OrdId] } } }).catch(() => {});
      await prisma.tailor.deleteMany({ where: { id: tailorId } }).catch(() => {});
      await prisma.customer.deleteMany({ where: { customerId: { in: [custId, inactiveCustId] } } }).catch(() => {});
      setTestDatabaseReadyOverride(null);
    }, 30000);

    it('computes dashboard analytics with real KPIs, charts, and enforces branch RBAC scope', async () => {
      const br2Res = await request(app)
        .get('/api/erp/analytics/dashboard?period=THIS_MONTH&branchId=BR-001')
        .set('Authorization', `Bearer ${br2StaffToken}`);
      expect(br2Res.status).toBe(200);
      expect(br2Res.body.ok).toBe(true);
      // BR-002 manager requesting BR-001 only sees BR-002
      expect(br2Res.body.allowedBranches.every((b: any) => b.branchId === 'BR-002')).toBe(true);

      const adminRes = await request(app)
        .get('/api/erp/analytics/dashboard?period=THIS_MONTH')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.kpis.orders.totalOrders.value).toBeGreaterThanOrEqual(3);
      expect(adminRes.body.charts.dailyOrderTrends).toHaveLength(14);
      expect(adminRes.body.charts.weeklyRevenueTrends).toHaveLength(8);
      expect(adminRes.body.charts.monthlyCollectionTrends).toHaveLength(6);
      expect(adminRes.body.businessIntelligence.businessHealthSummary.length).toBeGreaterThanOrEqual(4);
    });

    it('computes Customer Lifetime Value excluding cancelled orders and applies segmentation', async () => {
      const res = await request(app)
        .get(`/api/erp/analytics/customers?search=${suffix}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      const vipCust = res.body.customers.find((c: any) => c.customerId === custId);
      const inactCust = res.body.customers.find((c: any) => c.customerId === inactiveCustId);

      expect(vipCust).toBeDefined();
      // 10500 (BR-001) + 2500 (BR-002) = 13000; cancelled 90000 excluded!
      expect(vipCust.lifetimeValue).toBe(13000);
      expect(vipCust.cancelledOrdersExcluded).toBe(1);
      expect(vipCust.totalCollected).toBe(5000);
      expect(vipCust.totalOutstanding).toBe(8000);
      expect(vipCust.segments).toContain('REPEAT');

      expect(inactCust).toBeDefined();
      expect(inactCust.segments).toContain('INACTIVE');
    });

    it('saves custom Order Book views and collects payments transactionally with idempotency', async () => {
      const saveRes = await request(app)
        .post('/api/erp/order-views')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `Due Today View ${suffix}`, filter: { key: 'DUE_TODAY' } });
      expect(saveRes.status).toBe(201);
      createdViewId = saveRes.body.view.id;

      const listViews = await request(app)
        .get('/api/erp/order-views')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(listViews.status).toBe(200);
      expect(listViews.body.views.length).toBeGreaterThanOrEqual(11);

      const idem = `SP3-IDEM-${suffix}`;
      const pay1 = await request(app)
        .post(`/api/erp/orders/${order1Id}/collect-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Idempotency-Key', idem)
        .send({ amount: 2500, paymentMethod: 'CASH', transactionReference: `REF-${suffix}` });
      expect(pay1.status).toBe(201);
      expect(pay1.body.order.billing.amountPaid).toBe(7500);
      expect(pay1.body.order.billing.balanceAmount).toBe(3000);

      // Duplicate retry with identical idempotency key must not double-charge
      const payDup = await request(app)
        .post(`/api/erp/orders/${order1Id}/collect-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Idempotency-Key', idem)
        .send({ amount: 2500, paymentMethod: 'CASH' });
      expect(payDup.status).toBe(200);
      expect(payDup.body.duplicatePrevented).toBe(true);

      // Branch RBAC check: BR-002 staff cannot collect on BR-001 order
      const denied = await request(app)
        .post(`/api/erp/orders/${order1Id}/collect-payment`)
        .set('Authorization', `Bearer ${br2StaffToken}`)
        .send({ amount: 500, paymentMethod: 'CASH' });
      expect(denied.status).toBe(403);
    });

    it('runs tailor workload analytics and scheduled priority escalation with audit + alert dedupe', async () => {
      const capRes = await request(app)
        .get('/api/erp/analytics/production-capacity')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(capRes.status).toBe(200);
      const t = capRes.body.tailors.find((x: any) => x.tailorId === tailorId);
      expect(t).toBeDefined();
      expect(t.activeAssignments).toBeGreaterThanOrEqual(1);
      expect(t.overdueWork).toBeGreaterThanOrEqual(1);

      // Run priority escalation (force=true runs scan regardless of earlier same-day lock)
      const esc1 = await runScheduledPriorityEscalation({ source: 'MANUAL', actor: 'TEST_ESC', force: true });
      expect(esc1.ok).toBe(true);
      expect(esc1.skipped).toBe(false);

      const updatedOrd = await prisma.order.findUnique({ where: { id: order1Id } });
      expect(updatedOrd?.priority).toBe('Express'); // P1 overdue escalated from Normal
      const snap = updatedOrd?.prioritySnapshotJson as any;
      expect(Array.isArray(snap?.history)).toBe(true);
      expect(snap.history[0].previousPriority).toBe('Normal');
      expect(snap.history[0].newPriority).toBe('Express');
      // GST fields must be preserved across priority escalation!
      expect(snap.gstPercent).toBe(5);
      expect(snap.gstAmount).toBe(500);

      // Running digest twice on same date skips duplicate sends safely
      const dig1 = await runDailyManagementDigest({ source: 'MANUAL', actor: 'TEST', recipientEmails: [`mgr.${suffix}@example.com`] });
      expect(dig1.ok).toBe(true);
      const dig2 = await runDailyManagementDigest({ source: 'MANUAL', actor: 'TEST', recipientEmails: [`mgr.${suffix}@example.com`] });
      expect(dig2.dispatches[0].skippedDuplicate).toBe(true);
    });

    it('computes GST reporting, payment reconciliation mismatches, and valid 8-sheet Excel export', async () => {
      const finRes = await request(app)
        .get('/api/erp/analytics/finance?period=THIS_MONTH')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(finRes.status).toBe(200);
      expect(finRes.body.gstSummary.gstCollected).toBeGreaterThanOrEqual(500);
      expect(finRes.body.reconciliation.mismatches.some((m: any) => m.orderId === br2OrdId)).toBe(true);

      const xlsRes = await request(app)
        .get('/api/erp/reports/excel?period=THIS_MONTH')
        .set('Authorization', `Bearer ${adminToken}`)
        .buffer(true)
        .parse((res, cb) => {
          const chunks: Buffer[] = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => cb(null, Buffer.concat(chunks)));
        });
      expect(xlsRes.status).toBe(200);
      expect(xlsRes.headers['content-type']).toContain('spreadsheetml.sheet');

      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(xlsRes.body);
      expect(wb.worksheets.map((w) => w.name)).toEqual([
        'Order Summary',
        'Revenue',
        'Collections',
        'Expenses',
        'Outstanding Payments',
        'Branch Performance',
        'Customer Analytics',
        'Production Performance',
      ]);
      expect(wb.getWorksheet('Order Summary')!.rowCount).toBeGreaterThan(2);
    });

    it('serves paginated server-side Activity Logs and blocks unauthorized CSV export', async () => {
      const logsRes = await request(app)
        .get(`/api/erp/activity-logs?page=1&pageSize=10&search=${order1Id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(logsRes.status).toBe(200);
      expect(logsRes.body.total).toBeGreaterThanOrEqual(1);
      expect(logsRes.body.items.some((i: any) => i.entityId === order1Id)).toBe(true);

      const deniedExport = await request(app)
        .get('/api/erp/activity-logs/export')
        .set('Authorization', `Bearer ${frontDeskToken}`);
      expect(deniedExport.status).toBe(403);

      const okExport = await request(app)
        .get(`/api/erp/activity-logs/export?search=${order1Id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(okExport.status).toBe(200);
      expect(okExport.headers['content-type']).toContain('text/csv');
      expect(okExport.text).toContain(order1Id);
    });
  });
});
