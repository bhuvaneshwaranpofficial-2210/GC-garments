import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';
import { calculateOrderPriority, MASTER_PRODUCTION_STAGES } from '../server/services/productionWorkflowService';

const TEST_ORDER_ID = `SMWF-ORD-${Date.now()}`;

describe('Smart Production Workflow (15 Stages), QC Rework, Priority Engine & Notifications', () => {
  let adminToken = '';
  let frontDeskToken = '';

  beforeAll(async () => {
    setTestDatabaseReadyOverride(true);
    const prisma = getPrisma();
    adminToken = signAuthToken({
      staffId: 'SMWF-ADMIN',
      name: 'Production Manager',
      role: 'SUPER_ADMIN',
      workspace: 'ERP',
      branchIds: ['BR-001'],
      permissions: ['admin', 'production', 'financial', 'orders'],
    });
    frontDeskToken = signAuthToken({
      staffId: 'SMWF-FD',
      name: 'Front Desk Staff',
      role: 'FRONT_DESK',
      workspace: 'ERP',
      branchIds: ['BR-001'],
      permissions: ['orders'],
    });

    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    await prisma.order.create({
      data: {
        id: TEST_ORDER_ID,
        serialNumber: 'SN-SMWF-1',
        branchId: 'BR-001',
        status: 'NEW',
        billNumber: 'BILL-SMWF-1',
        orderDateStr: new Date().toISOString().slice(0, 10),
        dueDateStr: tomorrow,
        customerNameSnap: 'Kavya Sharma',
        customerPhoneSnap: '9876501234',
        grandTotal: 3200,
      },
    });
  });

  afterAll(async () => {
    const prisma = getPrisma();
    await prisma.siteContent.deleteMany({ where: { key: `PROD_WF_${TEST_ORDER_ID}` } });
    await prisma.order.deleteMany({ where: { id: TEST_ORDER_ID } });
    setTestDatabaseReadyOverride(null);
  });

  it('calculates automatic Priority 1, 2, and 3 accurately across delivery dates, stage risk, blockers, and rework', () => {
    const now = new Date('2026-12-10T10:00:00Z');
    expect(calculateOrderPriority({ dueDateStr: '2026-12-09', currentStageIndex: 10, now }).priority).toBe(1);
    expect(calculateOrderPriority({ dueDateStr: '2026-12-10', currentStageIndex: 13, now }).priority).toBe(1);
    expect(calculateOrderPriority({ dueDateStr: '2026-12-12', currentStageIndex: 13, now }).priority).toBe(1);
    expect(calculateOrderPriority({ dueDateStr: '2026-12-13', currentStageIndex: 2, now }).priority).toBe(1); // High stage risk
    expect(calculateOrderPriority({ dueDateStr: '2026-12-16', currentStageIndex: 10, now }).priority).toBe(2);
    expect(calculateOrderPriority({ dueDateStr: '2026-12-25', currentStageIndex: 10, now }).priority).toBe(3);
    expect(calculateOrderPriority({ dueDateStr: '2026-12-14', currentStageIndex: 10, blocked: true, now }).priority).toBe(1);
    expect(calculateOrderPriority({ dueDateStr: '2026-12-14', currentStageIndex: 11, reworkActive: true, now }).priority).toBe(1);
  });

  it('executes all 15 milestones in order, enforces permissions & sequence, and handles QC rework + blockers + overrides', async () => {
    // 1. Initialize 15-stage workflow
    const initRes = await request(app)
      .get(`/api/orders/${TEST_ORDER_ID}/workflow`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(initRes.status).toBe(200);
    expect(initRes.body.workflow.stages.length).toBe(15);
    expect(initRes.body.workflow.currentStageId).toBe('SEGMENTATION');
    expect(initRes.body.workflow.priorityInfo.priority).toBe(1);

    // 2. Front Desk without production permission cannot complete stage
    const denied = await request(app)
      .post(`/api/orders/${TEST_ORDER_ID}/workflow/complete-stage`)
      .set('Authorization', `Bearer ${frontDeskToken}`)
      .send({ stageId: 'SEGMENTATION' });
    expect(denied.status).toBe(403);

    // 3. Out-of-sequence stage completion rejected
    const outOfSeq = await request(app)
      .post(`/api/orders/${TEST_ORDER_ID}/workflow/complete-stage`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ stageId: 'STITCHING' });
    expect(outOfSeq.status).toBe(400);

    // 4. Blocker blocks stage and unblock resumes IN_PROGRESS without auto-completing
    const blkRes = await request(app)
      .post(`/api/orders/${TEST_ORDER_ID}/workflow/block`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ stageId: 'SEGMENTATION', reason: 'Lining fabric pending', responsibleDepartment: 'Segmentation' });
    expect(blkRes.status).toBe(200);
    expect(blkRes.body.workflow.blocked).toBe(true);
    const blockerId = blkRes.body.workflow.blockers[0].blockerId;

    const unblkRes = await request(app)
      .post(`/api/orders/${TEST_ORDER_ID}/workflow/unblock`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ blockerId, resolutionNote: 'Lining arrived' });
    expect(unblkRes.status).toBe(200);
    expect(unblkRes.body.workflow.blocked).toBe(false);
    expect(unblkRes.body.workflow.currentStageId).toBe('SEGMENTATION');

    // 5. Complete stages 2..10 (SEGMENTATION through STITCHING) with idempotency check
    const idem = `IDEM-SEG-${Date.now()}`;
    const segRes = await request(app)
      .post(`/api/orders/${TEST_ORDER_ID}/workflow/complete-stage`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', idem)
      .send({ stageId: 'SEGMENTATION', notes: 'Main silk + cotton lining confirmed' });
    expect(segRes.status).toBe(200);
    expect(segRes.body.workflow.currentStageId).toBe('PATTERN_MARKING');

    const dupSeg = await request(app)
      .post(`/api/orders/${TEST_ORDER_ID}/workflow/complete-stage`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', idem)
      .send({ stageId: 'SEGMENTATION' });
    expect(dupSeg.status).toBe(200);
    expect(dupSeg.body.deduplicated).toBe(true);

    for (const st of MASTER_PRODUCTION_STAGES.slice(2, 10)) {
      if (st.id === 'ACCESSORIES_PREPARATION') {
        const missingFields = await request(app)
          .post(`/api/orders/${TEST_ORDER_ID}/workflow/complete-stage`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ stageId: st.id });
        expect(missingFields.status).toBe(400);

        const withMandatory = await request(app)
          .post(`/api/orders/${TEST_ORDER_ID}/workflow/complete-stage`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            stageId: st.id,
            tailorName: 'Rahim Bhai',
            branchNote: 'BR-001 Main Studio',
          });
        expect(withMandatory.status).toBe(200);
        const stitchStage = withMandatory.body.workflow.stages.find((s: any) => s.stageId === 'STITCHING');
        expect(stitchStage.tailorName).toBe('Rahim Bhai');
        expect(stitchStage.branchNote).toBe('BR-001 Main Studio');
      } else {
        const r = await request(app)
          .post(`/api/orders/${TEST_ORDER_ID}/workflow/complete-stage`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ stageId: st.id });
        expect(r.status).toBe(200);
      }
    }

    // Now at QC (stage 11); A6 & Design Assignment did not send customer notifications
    const atQc = await request(app)
      .get(`/api/orders/${TEST_ORDER_ID}/workflow`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(atQc.body.workflow.currentStageId).toBe('QC');
    const notifiedStages = atQc.body.workflow.notifications.map((n: any) => n.stageId);
    expect(notifiedStages).not.toContain('A6_PAPER_GENERATION');
    expect(notifiedStages).not.toContain('DESIGN_ASSIGNMENT');
    expect(notifiedStages).toContain('STITCHING');

    // 6. Reject QC -> route rework to Stitching -> Complete rework -> Return to QC
    const rejRes = await request(app)
      .post(`/api/orders/${TEST_ORDER_ID}/workflow/qc-reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        problemDescription: 'Armhole seam requires 0.25 in adjustment',
        problemCategory: 'Stitching',
        responsibleDepartment: 'Stitching',
        instructions: 'Re-stitch left armhole and press',
      });
    expect(rejRes.status).toBe(200);
    expect(rejRes.body.workflow.reworkActive).toBe(true);
    const reworkId = rejRes.body.workflow.reworks[0].reworkId;

    const rwDone = await request(app)
      .post(`/api/orders/${TEST_ORDER_ID}/workflow/rework-complete`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reworkId, resolutionNotes: 'Seam adjusted' });
    expect(rwDone.status).toBe(200);
    expect(rwDone.body.workflow.reworkActive).toBe(false);
    expect(rwDone.body.workflow.currentStageId).toBe('QC');

    // 7. Manual priority override + return to auto
    const ovRes = await request(app)
      .post(`/api/orders/${TEST_ORDER_ID}/workflow/priority-override`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ priority: 2, reason: 'Customer requested later pickup' });
    expect(ovRes.status).toBe(200);
    expect(ovRes.body.workflow.priorityInfo.priority).toBe(2);
    expect(ovRes.body.workflow.priorityInfo.isManualOverride).toBe(true);

    const autoRes = await request(app)
      .post(`/api/orders/${TEST_ORDER_ID}/workflow/priority-override`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ priority: null });
    expect(autoRes.status).toBe(200);
    expect(autoRes.body.workflow.priorityInfo.isManualOverride).toBe(false);

    // 8. Complete remaining stages 11..15 (QC -> QC_APPROVAL -> PACKING -> DISPATCH -> DELIVERY)
    for (const st of MASTER_PRODUCTION_STAGES.slice(10, 15)) {
      const r = await request(app)
        .post(`/api/orders/${TEST_ORDER_ID}/workflow/complete-stage`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ stageId: st.id });
      expect(r.status).toBe(200);
    }

    const finalWf = await request(app)
      .get(`/api/orders/${TEST_ORDER_ID}/workflow`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(finalWf.body.workflow.completedCount).toBe(15);
    expect(finalWf.body.workflow.isDelivered).toBe(true);

    // 9. Dashboard & production orders list return valid data
    const [listRes, dashRes] = await Promise.all([
      request(app).get('/api/production/orders').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/production/dashboard').set('Authorization', `Bearer ${adminToken}`),
    ]);
    expect(listRes.status).toBe(200);
    expect(dashRes.status).toBe(200);
    expect(Object.keys(dashRes.body.departmentWorkload).length).toBe(15);
  }, 30000);
});
