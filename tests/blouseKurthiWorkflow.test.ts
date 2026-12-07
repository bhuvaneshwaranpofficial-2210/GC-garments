import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { prisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';
import {
  BLOUSE_WORKFLOW_STAGES,
  KURTHI_WORKFLOW_STAGES,
} from '../server/services/productionRegisterService';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments')
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe.skipIf(!hasIsolatedTestDb)('BLOUSE & KURTHI Separate Production Workflows (Isolated Test DB)', () => {
  const runTag = Date.now().toString(36).toUpperCase().slice(-5);
  const createdOrderIds: string[] = [];
  const createdSiteKeys: string[] = [];
  const todayStr = new Date().toISOString().slice(0, 10);

  const cuttingToken = signAuthToken({
    userId: `USR-BK-CUT-${runTag}`,
    username: `bk_cut_${runTag}`,
    fullName: 'Lakshmi Cutter',
    role: 'CUTTING',
    branchIds: ['BR-001'],
    tokenVersion: 0,
  });

  const stitchingToken = signAuthToken({
    userId: `USR-BK-ST-${runTag}`,
    username: `bk_st_${runTag}`,
    fullName: 'Meena Tailor',
    role: 'STITCHING',
    branchIds: ['BR-001'],
    tokenVersion: 0,
  });

  const adminToken = signAuthToken({
    userId: `USR-BK-ADM-${runTag}`,
    username: `bk_adm_${runTag}`,
    fullName: 'GCG Admin',
    role: 'SUPER_ADMIN',
    branchIds: ['BR-001'],
    tokenVersion: 0,
  });

  async function seedOrder(suffix: string, type: 'BLOUSE' | 'KURTHI' | null) {
    const id = `ORD-BK-${runTag}-${suffix}`;
    createdOrderIds.push(id);
    createdSiteKeys.push(`PROD_REG_${id}`);
    await prisma.order.create({
      data: {
        id,
        serialNumber: `BK-${suffix}`,
        branchId: 'BR-001',
        billNumber: `BK-${runTag}-${suffix}`,
        orderSource: 'OFFLINE',
        cuttingOrderType: type,
        status: 'NEW',
        orderDateStr: todayStr,
        dueDateStr: '2026-12-25',
        customerNameSnap: `BK Guest ${suffix}`,
        customerPhoneSnap: '9876500001',
        items: {
          create: [
            {
              id: `${id}-IT-1`,
              category: type || 'CUSTOM',
              itemName: type === 'BLOUSE' ? 'Bridal Blouse' : type === 'KURTHI' ? 'Anarkali Kurthi' : 'Legacy Garment',
              quantity: 2,
              rate: 1500,
              amount: 3000,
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

  it('1. BLOUSE 15-stage workflow: Saree Falls & Embroidery branch combinations, incomplete branch gate, duplicate protection & auto-archive', async () => {
    expect(BLOUSE_WORKFLOW_STAGES).toHaveLength(15);
    expect(BLOUSE_WORKFLOW_STAGES[2].stageId).toBe('SEGREGATION');
    expect(BLOUSE_WORKFLOW_STAGES[14].stageId).toBe('DISPATCHED');

    const blouseBothId = await seedOrder('BL-BOTH', 'BLOUSE');
    const blouseNeitherId = await seedOrder('BL-NONE', 'BLOUSE');

    // Configure both Saree Falls and Embroidery as required on blouseBothId
    const reqFalls = await request(app)
      .post(`/api/production-register/orders/${blouseBothId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'BRANCH_CONFIGURE', branchKey: 'SAREE_FALLS', required: true, quantity: 1 });
    expect(reqFalls.status).toBe(200);
    expect(reqFalls.body.record.garmentBranches.sareeFalls.status).toBe('PENDING');
    expect(reqFalls.body.record.garmentBranches.bottoms).toBeUndefined();

    const reqEmb = await request(app)
      .post(`/api/production-register/orders/${blouseBothId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'BRANCH_CONFIGURE', branchKey: 'BLOUSE_EMBROIDERY', required: true, quantity: 1 });
    expect(reqEmb.status).toBe(200);

    // Reject Kurthi-only BOTTOMS branch on BLOUSE order
    const invalidBottoms = await request(app)
      .post(`/api/production-register/orders/${blouseBothId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'BRANCH_CONFIGURE', branchKey: 'BOTTOMS', required: true });
    expect(invalidBottoms.status).toBe(400);

    // Attempting to complete Stage 3 SEGREGATION while branches are incomplete is blocked
    const blockedSeg = await request(app)
      .post(`/api/production-register/orders/${blouseBothId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'STAGE_UPDATE', stageId: 'SEGREGATION', stageStatus: 'COMPLETED' });
    expect(blockedSeg.status).toBe(400);
    expect(blockedSeg.body.code).toBe('BRANCH_INCOMPLETE');

    // Complete both branches -> Segregation & Handover succeed
    await request(app)
      .post(`/api/production-register/orders/${blouseBothId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'BRANCH_UPDATE', branchKey: 'SAREE_FALLS', branchStatus: 'COMPLETED', remarks: 'Falls stitched' });

    await request(app)
      .post(`/api/production-register/orders/${blouseBothId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'BRANCH_UPDATE', branchKey: 'BLOUSE_EMBROIDERY', branchStatus: 'COMPLETED', remarks: 'Aari work done' });

    const segOk = await request(app)
      .post(`/api/production-register/orders/${blouseBothId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'STAGE_UPDATE', stageId: 'SEGREGATION', stageStatus: 'COMPLETED' });
    expect(segOk.status).toBe(200);

    // Duplicate stage completion blocked 409
    const dupSeg = await request(app)
      .post(`/api/production-register/orders/${blouseBothId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'STAGE_UPDATE', stageId: 'SEGREGATION', stageStatus: 'COMPLETED' });
    expect(dupSeg.status).toBe(409);

    // Blouse with neither branch required proceeds straight through Cutting -> Handover -> Stitching -> Return -> Verify -> Auto-archive
    await request(app)
      .post(`/api/production-register/orders/${blouseNeitherId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'CUTTING_COMPLETE', piecesCut: 2 });
    await request(app)
      .post(`/api/production-register/orders/${blouseNeitherId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'HANDOVER_INITIATE', piecesHandedOver: 2 });
    await request(app)
      .post(`/api/production-register/orders/${blouseNeitherId}/action`)
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({ action: 'HANDOVER_ACCEPT' });
    await request(app)
      .post(`/api/production-register/orders/${blouseNeitherId}/action`)
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({ action: 'STITCHING_COMPLETE' });
    await request(app)
      .post(`/api/production-register/orders/${blouseNeitherId}/action`)
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({ action: 'PHYSICAL_RETURN' });
    const verified = await request(app)
      .post(`/api/production-register/orders/${blouseNeitherId}/action`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'RETURN_VERIFY' });
    expect(verified.status).toBe(200);
    expect(verified.body.record.isArchived).toBe(true);
  }, 60000);

  it('2. KURTHI 15-stage workflow (Folding + Bottoms branch), unclassified guard, concurrency conflict, daily overview & employee report', async () => {
    expect(KURTHI_WORKFLOW_STAGES).toHaveLength(15);
    expect(KURTHI_WORKFLOW_STAGES[2].stageId).toBe('FOLDING');
    expect(KURTHI_WORKFLOW_STAGES[2].name).toBe('Folding');

    const kurthiId = await seedOrder('KR-1', 'KURTHI');
    const unclassId = await seedOrder('UN-1', null);

    // Unclassified order blocks garment-specific stage/branch updates
    const unclassBlocked = await request(app)
      .post(`/api/production-register/orders/${unclassId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'STAGE_UPDATE', stageId: 'SEGREGATION', stageStatus: 'COMPLETED' });
    expect(unclassBlocked.status).toBe(400);
    expect(unclassBlocked.body.code).toBe('CLASSIFICATION_REQUIRED');

    // Kurthi rejects Blouse-only branches
    const invalidFalls = await request(app)
      .post(`/api/production-register/orders/${kurthiId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'BRANCH_CONFIGURE', branchKey: 'SAREE_FALLS', required: true });
    expect(invalidFalls.status).toBe(400);

    // Configure Bottoms required on KURTHI -> blocks FOLDING & HANDOVER until completed
    const reqBottoms = await request(app)
      .post(`/api/production-register/orders/${kurthiId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'BRANCH_CONFIGURE', branchKey: 'BOTTOMS', required: true, quantity: 1 });
    expect(reqBottoms.status).toBe(200);
    expect(reqBottoms.body.record.garmentBranches.bottoms.status).toBe('PENDING');
    expect(reqBottoms.body.record.garmentBranches.sareeFalls).toBeUndefined();

    // Optimistic concurrency conflict check with stale expectedVersion
    const staleRes = await request(app)
      .post(`/api/production-register/orders/${kurthiId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'BRANCH_UPDATE', branchKey: 'BOTTOMS', branchStatus: 'COMPLETED', expectedVersion: 1 });
    expect(staleRes.status).toBe(409);

    const blockedFolding = await request(app)
      .post(`/api/production-register/orders/${kurthiId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'STAGE_UPDATE', stageId: 'FOLDING', stageStatus: 'COMPLETED' });
    expect(blockedFolding.status).toBe(400);

    // Complete Bottoms -> Folding & Cutting -> Handover succeed
    await request(app)
      .post(`/api/production-register/orders/${kurthiId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'BRANCH_UPDATE', branchKey: 'BOTTOMS', branchStatus: 'COMPLETED' });

    const foldOk = await request(app)
      .post(`/api/production-register/orders/${kurthiId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'STAGE_UPDATE', stageId: 'FOLDING', stageStatus: 'COMPLETED' });
    expect(foldOk.status).toBe(200);

    await request(app)
      .post(`/api/production-register/orders/${kurthiId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'CUTTING_COMPLETE', piecesCut: 2 });

    const handoverOk = await request(app)
      .post(`/api/production-register/orders/${kurthiId}/action`)
      .set('Authorization', `Bearer ${cuttingToken}`)
      .send({ action: 'HANDOVER_INITIATE', piecesHandedOver: 2 });
    expect(handoverOk.status).toBe(200);

    // Verify Daily Overview & Employee Report reflect garment-specific & branch counts
    const summary = await request(app)
      .get(`/api/production-register/summary?date=${todayStr}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(summary.status).toBe(200);
    expect(summary.body.blouseWorkflowStages).toHaveLength(15);
    expect(summary.body.kurthiWorkflowStages).toHaveLength(15);
    expect(summary.body.dailyOverview.blouseCutToday).toBeGreaterThanOrEqual(1);
    expect(summary.body.dailyOverview.kurthiCutToday).toBeGreaterThanOrEqual(1);

    const cutterEmp = summary.body.employeeReport.find((e: any) => e.employeeName === 'Lakshmi Cutter');
    expect(cutterEmp?.sareeFallsCompleted).toBeGreaterThanOrEqual(1);
    expect(cutterEmp?.embroideryCompleted).toBeGreaterThanOrEqual(1);
    expect(cutterEmp?.bottomsCompleted).toBeGreaterThanOrEqual(1);

    // Verify existing 15-Stage Smart Production Workflow switches dynamically by garment type
    const blouseOrdId = createdOrderIds.find((id) => id.includes('BL-BOTH'))!;
    const blouseWfRes = await request(app)
      .get(`/api/orders/${blouseOrdId}/workflow`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(blouseWfRes.status).toBe(200);
    expect(blouseWfRes.body.workflow.garmentWorkflowType).toBe('BLOUSE');
    expect(blouseWfRes.body.workflow.stages[2].name).toBe('Segregation');

    const kurthiWfRes = await request(app)
      .get(`/api/orders/${kurthiId}/workflow`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(kurthiWfRes.status).toBe(200);
    expect(kurthiWfRes.body.workflow.garmentWorkflowType).toBe('KURTHI');
    expect(kurthiWfRes.body.workflow.stages[2].name).toBe('Folding');
  }, 60000);
});
