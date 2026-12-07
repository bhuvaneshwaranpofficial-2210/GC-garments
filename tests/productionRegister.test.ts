import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { prisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments')
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe.skipIf(!hasIsolatedTestDb)('Production Register & Automatic Archival Suite (Isolated Test DB)', () => {
  const runTag = Date.now().toString(36).toUpperCase().slice(-6);
  const createdOrderIds: string[] = [];
  const createdSiteKeys: string[] = [];
  const todayStr = new Date().toISOString().slice(0, 10);

  const cuttingToken = signAuthToken({
    userId: `USR-PR-CUT-${runTag}`,
    username: `pr_cut_${runTag}`,
    fullName: 'Ramesh Cutter',
    role: 'CUTTING',
    branchIds: ['BR-001'],
    tokenVersion: 0,
  });

  const stitchingToken = signAuthToken({
    userId: `USR-PR-STITCH-${runTag}`,
    username: `pr_stitch_${runTag}`,
    fullName: 'Kavitha Tailor',
    role: 'STITCHING',
    branchIds: ['BR-001'],
    tokenVersion: 0,
  });

  const qcToken = signAuthToken({
    userId: `USR-PR-QC-${runTag}`,
    username: `pr_qc_${runTag}`,
    fullName: 'Suresh QC',
    role: 'QC',
    branchIds: ['BR-001'],
    tokenVersion: 0,
  });

  const managerToken = signAuthToken({
    userId: `USR-PR-MGR-${runTag}`,
    username: `pr_mgr_${runTag}`,
    fullName: 'Priya Manager',
    role: 'BRANCH_MANAGER',
    branchIds: ['BR-001'],
    tokenVersion: 0,
  });

  async function createTestOrder(suffix: string, cuttingOrderType: 'BLOUSE' | 'KURTHI' = 'BLOUSE') {
    const id = `ORD-PR-${runTag}-${suffix}`;
    createdOrderIds.push(id);
    createdSiteKeys.push(`PROD_REG_${id}`);
    await prisma.order.create({
      data: {
        id,
        serialNumber: `SER-${suffix}`,
        branchId: 'BR-001',
        billNumber: `PR-${runTag}-${suffix}`,
        orderSource: 'OFFLINE',
        cuttingOrderType,
        status: 'NEW',
        orderStatus: 'CONFIRMED',
        productionStatus: 'AWAITING_CUTTING',
        fulfillmentStatus: 'NOT_READY',
        paymentStatus: 'UNPAID',
        orderDateStr: todayStr,
        dueDateStr: '2026-12-20',
        customerNameSnap: `Test Customer ${suffix}`,
        customerPhoneSnap: '9876543210',
        items: {
          create: [
            {
              id: `${id}-ITEM-1`,
              category: cuttingOrderType,
              itemName: cuttingOrderType === 'BLOUSE' ? 'Aari Blouse' : 'Designer Kurthi',
              quantity: 2,
              rate: 1200,
              amount: 2400,
            },
          ],
        },
      },
    });
    return id;
  }

  beforeAll(async () => {
    await disconnectPrisma();
    setTestDatabaseReadyOverride(true);
  }, 60000);

  afterAll(async () => {
    try {
      if (createdSiteKeys.length > 0) {
        await prisma.siteContent.deleteMany({ where: { key: { in: createdSiteKeys } } }).catch(() => {});
      }
      if (createdOrderIds.length > 0) {
        await prisma.activityLog
          .deleteMany({ where: { entityType: 'PRODUCTION_REGISTER', entityId: { in: createdOrderIds } } })
          .catch(() => {});
        await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } }).catch(() => {});
      }
    } finally {
      setTestDatabaseReadyOverride(null);
      await disconnectPrisma();
    }
  }, 60000);

  it('1. Full lifecycle: cutting -> handover -> stitching accept -> stitching -> physical return -> verify -> auto-archive (without altering ERP delivery/payment)', async () => {
    const orderId = await createTestOrder('FULL1', 'BLOUSE');

    // RBAC check: STITCHING cannot start cutting
    const forbiddenCut = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({ action: 'CUTTING_START' });
    expect(forbiddenCut.status).toBe(403);

    // Cutting start
    const cutStart = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'CUTTING_START' });
    expect(cutStart.status).toBe(200);
    expect(cutStart.body.record.cuttingStatus).toBe('IN_PROGRESS');
    expect(cutStart.body.record.cuttingStartedAt).toBeTruthy();

    // Duplicate cutting start prevented
    const dupCutStart = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'CUTTING_START' });
    expect(dupCutStart.status).toBe(409);

    // Out-of-order: cannot handover before cutting completed
    const earlyHandover = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'HANDOVER_INITIATE', piecesHandedOver: 2 });
    expect(earlyHandover.status).toBe(400);

    // Cutting complete
    const cutDone = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'CUTTING_COMPLETE', piecesCut: 2, cuttingRemarks: '2 blouses cut cleanly' });
    expect(cutDone.status).toBe(200);
    expect(cutDone.body.record.cuttingCompletedBy).toBe('Ramesh Cutter');
    expect(cutDone.body.record.piecesCut).toBe(2);
    expect(cutDone.body.record.currentStage).toBe('CUTTING_COMPLETED_AWAITING_HANDOVER');

    // Handover initiate
    const handover = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'HANDOVER_INITIATE', piecesHandedOver: 2 });
    expect(handover.status).toBe(200);
    expect(handover.body.record.handedOverBy).toBe('Ramesh Cutter');
    expect(handover.body.record.handoverAcceptanceStatus).toBe('PENDING_ACCEPTANCE');
    expect(handover.body.record.receivedByStitching).toBeNull();

    // Cannot start stitching before stitching confirms receipt
    const earlyStitch = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({ action: 'STITCHING_START' });
    expect(earlyStitch.status).toBe(400);

    // Stitching confirms receipt
    const accept = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({ action: 'HANDOVER_ACCEPT' });
    expect(accept.status).toBe(200);
    expect(accept.body.record.handoverAcceptanceStatus).toBe('ACCEPTED');
    expect(accept.body.record.receivedByStitching).toBe('Kavitha Tailor');
    expect(accept.body.record.currentStage).toBe('STITCHING_RECEIVED_NOT_STARTED');

    // Optimistic concurrency conflict check with stale version
    const staleRes = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({ action: 'STITCHING_START', expectedVersion: 1 });
    expect(staleRes.status).toBe(409);

    // Stitching start & complete (must NOT auto-archive yet!)
    const stitchStart = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({ action: 'STITCHING_START' });
    expect(stitchStart.status).toBe(200);
    expect(stitchStart.body.record.currentStage).toBe('STITCHING_IN_PROGRESS');

    const stitchDone = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({ action: 'STITCHING_COMPLETE' });
    expect(stitchDone.status).toBe(200);
    expect(stitchDone.body.record.isArchived).toBe(false);
    expect(stitchDone.body.record.currentStage).toBe('STITCHING_COMPLETED_AWAITING_RETURN');

    // Physical return (must still NOT auto-archive before verification)
    const physReturn = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({ action: 'PHYSICAL_RETURN' });
    expect(physReturn.status).toBe(200);
    expect(physReturn.body.record.isArchived).toBe(false);
    expect(physReturn.body.record.currentStage).toBe('RETURNED_AWAITING_VERIFICATION');

    // Return verify -> triggers automatic archival
    const verify = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${qcToken}`)
      .send({ action: 'RETURN_VERIFY' });
    expect(verify.status).toBe(200);
    expect(verify.body.record.isArchived).toBe(true);
    expect(verify.body.record.currentStage).toBe('ARCHIVED');
    expect(verify.body.record.returnVerifiedBy).toBe('Suresh QC');

    // Summary separates active vs archived cleanly (no duplicates)
    const summary = await request(app)
      .get(`/api/production-register/summary?date=${todayStr}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(summary.status).toBe(200);
    expect(summary.body.activeRecords.some((r: any) => r.orderId === orderId)).toBe(false);
    expect(summary.body.archivedRecords.some((r: any) => r.orderId === orderId)).toBe(true);
    expect(summary.body.dailyOverview.cuttingCompletedToday).toBeGreaterThanOrEqual(1);
    expect(summary.body.dailyOverview.stitchingCompletedToday).toBeGreaterThanOrEqual(1);
    expect(summary.body.dailyOverview.physicallyReturnedToday).toBeGreaterThanOrEqual(1);
    expect(summary.body.dailyOverview.archivedToday).toBeGreaterThanOrEqual(1);

    // Employee report counts reflect actual events
    const cutterRow = summary.body.employeeReport.find((e: any) => e.employeeName === 'Ramesh Cutter');
    expect(cutterRow?.cuttingCompleted).toBeGreaterThanOrEqual(1);
    expect(cutterRow?.handovers).toBeGreaterThanOrEqual(1);

    // ERP Order status & payment remain untouched by production archival
    const dbOrder = await prisma.order.findUnique({ where: { id: orderId } });
    expect(dbOrder?.status).toBe('NEW');
    expect(dbOrder?.paymentStatus).toBe('UNPAID');
  }, 60000);

  it('2. Rework restoration from Production Archive preserves history, returns to active list, and re-archives after verification', async () => {
    const orderId = await createTestOrder('REWORK1', 'KURTHI');

    // Fast-forward through cycle 1
    for (const [token, body] of [
      [cuttingToken, { action: 'CUTTING_COMPLETE', piecesCut: 2 }],
      [cuttingToken, { action: 'HANDOVER_INITIATE', piecesHandedOver: 2 }],
      [stitchingToken, { action: 'HANDOVER_ACCEPT' }],
      [stitchingToken, { action: 'STITCHING_COMPLETE' }],
      [stitchingToken, { action: 'PHYSICAL_RETURN' }],
      [qcToken, { action: 'RETURN_VERIFY' }],
    ] as const) {
      const r = await request(app)
        .post(`/api/production-register/orders/${orderId}/action`)
        .set('Authorization', `Bearer ${token}`)
        .send(body);
      expect(r.status).toBe(200);
    }

    // Reopen archived record for rework
    const reopen = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${qcToken}`)
      .send({
        action: 'REWORK_REOPEN',
        reason: 'Sleeve hem adjustment required',
        targetStage: 'STITCHING_RECEIVED_NOT_STARTED',
      });
    expect(reopen.status).toBe(200);
    expect(reopen.body.record.isArchived).toBe(false);
    expect(reopen.body.record.cycle).toBe(2);
    expect(reopen.body.record.reworkCount).toBe(1);
    expect(reopen.body.record.completedCycles.length).toBe(1);
    expect(reopen.body.record.currentStage).toBe('REWORK_REQUIRED');

    // Should now be in activeRecords and REWORK_REQUIRED pending bucket, NOT in archivedRecords
    const midSummary = await request(app)
      .get(`/api/production-register/summary?date=${todayStr}&garmentType=KURTHI`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(midSummary.status).toBe(200);
    expect(midSummary.body.activeRecords.some((r: any) => r.orderId === orderId)).toBe(true);
    expect(midSummary.body.archivedRecords.some((r: any) => r.orderId === orderId)).toBe(false);
    expect(midSummary.body.pendingBuckets.REWORK_REQUIRED.some((r: any) => r.orderId === orderId)).toBe(true);

    // Complete cycle 2 stitching & return -> verify (blocked until rework resolved)
    await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({ action: 'STITCHING_START' });
    await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({ action: 'STITCHING_COMPLETE' });
    await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({ action: 'PHYSICAL_RETURN' });

    const verifyWhileReworkOpen = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${qcToken}`)
      .send({ action: 'RETURN_VERIFY' });
    expect(verifyWhileReworkOpen.status).toBe(200);
    // Unresolved rework flag prevents premature archival
    expect(verifyWhileReworkOpen.body.record.isArchived).toBe(false);

    // Resolve rework flag -> automatically re-archives
    const resolve = await request(app)
      .post(`/api/production-register/orders/${orderId}/action`)
      .set('Authorization', `Bearer ${qcToken}`)
      .send({ action: 'RESOLVE_DISCREPANCY', reason: 'Rework verified & passed' });
    expect(resolve.status).toBe(200);
    expect(resolve.body.record.isArchived).toBe(true);
    expect(resolve.body.record.currentStage).toBe('ARCHIVED');
    expect(resolve.body.record.completedCycles.length).toBe(1);
    expect(resolve.body.record.events.length).toBeGreaterThanOrEqual(10);
  }, 60000);
});
