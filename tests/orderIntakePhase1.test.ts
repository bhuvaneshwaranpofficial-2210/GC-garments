import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken, hashPassword } from '../server/middleware/auth';
import {
  PREDEFINED_BLOUSE_MODELS,
  PREDEFINED_TOP_WEAR,
  PREDEFINED_BOTTOM_SKIRTS,
  PREDEFINED_BOTTOM_OTHERS,
  computeOrderQuantitySummary,
  validateCustomGarmentName,
} from '../src/data/orderIntakeGarments';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments')
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe('Order Intake Phase 1: Dress Category Selection & Quantity Management', () => {
  it('1. Predefined lists match exact Blouse, 9 Top Wear (Nighty Full Height), and 12 Bottom Wear counts', () => {
    expect(PREDEFINED_BLOUSE_MODELS.map((g) => g.label)).toEqual(['Blouse']);
    expect(PREDEFINED_TOP_WEAR.map((g) => g.label)).toEqual([
      'Gagra Top',
      'Skirt Top',
      'Jean Top',
      'Short Top',
      'Long Top',
      'Anarkali',
      'Frock',
      'Nighty',
      'Kurti',
      'Six Piece Cutting',
      'Princess Seam Top',
    ]);
    const nighty = PREDEFINED_TOP_WEAR.find((g) => g.label === 'Nighty');
    expect(nighty?.requiresFullHeight).toBe(true);

    expect(PREDEFINED_BOTTOM_SKIRTS.map((g) => g.label)).toEqual([
      'Mini Skirt',
      'Knee-Length Skirt',
      '3/4 Length Skirt',
      'Full Skirt',
    ]);
    expect(PREDEFINED_BOTTOM_OTHERS.map((g) => g.label)).toEqual([
      'Salwar',
      'Pattela',
      'Punjabi',
      'Parallel Pant',
      'Narrow Pant',
      'Bell Bottoms',
      'Gathering',
      'Palazzo',
    ]);
  });

  it('2. Calculates totals accurately for Blouse-only, Top-only, Bottom-only, and Mixed selections', () => {
    const blouseSum = computeOrderQuantitySummary([
      { id: 'b1', category: 'Normal / 4-Dart Blouse', label: 'Normal / 4-Dart Blouse', quantity: 2, section: 'BLOUSE' },
      { id: 'b2', category: 'Princess Cut Blouse', label: 'Princess Cut Blouse', quantity: 3, section: 'BLOUSE' },
    ]);
    expect(blouseSum.totalBlouseQty).toBe(5);
    expect(blouseSum.totalOrderQty).toBe(5);

    const topOnly = computeOrderQuantitySummary([
      { id: 't1', category: 'Gagra Top', label: 'Gagra Top', quantity: 2, section: 'TOP_WEAR' },
      { id: 't2', category: 'Kurti', label: 'Kurti', quantity: 3, section: 'TOP_WEAR' },
    ]);
    expect(topOnly.totalTopQty).toBe(5);
    expect(topOnly.totalBottomQty).toBe(0);
    expect(topOnly.totalOrderQty).toBe(5);

    const bottomOnly = computeOrderQuantitySummary([
      { id: 'bm1', category: 'Mini Skirt', label: 'Mini Skirt', quantity: 2, section: 'BOTTOM_WEAR' },
      { id: 'bm2', category: 'Palazzo', label: 'Palazzo', quantity: 1, section: 'BOTTOM_WEAR' },
    ]);
    expect(bottomOnly.totalTopQty).toBe(0);
    expect(bottomOnly.totalBottomQty).toBe(3);
    expect(bottomOnly.totalOrderQty).toBe(3);

    const mixed = computeOrderQuantitySummary([
      { id: 't1', category: 'Gagra Top', label: 'Gagra Top', quantity: 2, section: 'TOP_WEAR' },
      { id: 't2', category: 'Kurti', label: 'Kurti', quantity: 3, section: 'TOP_WEAR' },
      { id: 'bm1', category: 'Mini Skirt', label: 'Mini Skirt', quantity: 2, section: 'BOTTOM_WEAR' },
      { id: 'bm2', category: 'Palazzo', label: 'Palazzo', quantity: 1, section: 'BOTTOM_WEAR' },
    ]);
    expect(mixed.totalTopQty).toBe(5);
    expect(mixed.totalBottomQty).toBe(3);
    expect(mixed.totalOrderQty).toBe(8);
  });

  it('3. Rejects empty and duplicate custom garment names', () => {
    expect(validateCustomGarmentName('   ', 'TOP_WEAR', []).valid).toBe(false);
    expect(validateCustomGarmentName('Gagra Top', 'TOP_WEAR', []).valid).toBe(false);
    expect(validateCustomGarmentName('gagra top', 'TOP_WEAR', []).valid).toBe(false);
    expect(
      validateCustomGarmentName('Cape Top', 'TOP_WEAR', [
        { id: 'c1', name: 'Cape Top', section: 'TOP_WEAR', subGroup: 'TOP', createdAt: '' },
      ]).valid
    ).toBe(false);
    expect(validateCustomGarmentName('Cape Top', 'TOP_WEAR', []).valid).toBe(true);
  });
});

describe.skipIf(!hasIsolatedTestDb)('Order Intake Phase 1: Backend Persistence & Custom Garments', () => {
  const runId = crypto.randomBytes(3).toString('hex');
  const staffId = `USR-INTAKE-${runId}`;
  const orderId = `ORD-INTAKE-${runId}`;
  const customName = `Peplum Jacket ${runId}`;
  let staffToken = '';

  beforeAll(async () => {
    setTestDatabaseReadyOverride(true);
    const prisma = getPrisma();
    await prisma.role.upsert({
      where: { code: 'FRONT_DESK' },
      create: { code: 'FRONT_DESK', displayName: 'Front Desk', description: 'Front Desk' },
      update: {},
    });
    const pwHash = await hashPassword('IntakeTest#12');
    await prisma.staffUser.create({
      data: {
        userId: staffId,
        username: `intake.${runId}@example.invalid`,
        email: `intake.${runId}@example.invalid`,
        fullName: 'Intake Staff',
        passwordHash: pwHash,
        roleCode: 'FRONT_DESK',
        isActive: true,
        tokenVersion: 1,
      },
    });
    staffToken = signAuthToken({
      userId: staffId,
      username: `intake.${runId}@example.invalid`,
      email: `intake.${runId}@example.invalid`,
      fullName: 'Intake Staff',
      role: 'FRONT_DESK',
      branchIds: ['BR-001'],
      tokenVersion: 1,
    });
  });

  afterAll(async () => {
    const prisma = getPrisma();
    await prisma.order.deleteMany({ where: { id: orderId } }).catch(() => {});
    await prisma.staffUser.deleteMany({ where: { userId: staffId } }).catch(() => {});
    // Clean up only the custom garment added by this test run
    const row = await prisma.siteContent.findUnique({ where: { key: 'ERP_CUSTOM_GARMENT_TYPES' } });
    if (Array.isArray(row?.dataJson)) {
      const filtered = (row.dataJson as any[]).filter((i) => i?.name !== customName);
      await prisma.siteContent.update({
        where: { key: 'ERP_CUSTOM_GARMENT_TYPES' },
        data: { dataJson: filtered as any },
      });
    }
    await disconnectPrisma();
  });

  it('4. Creates reusable custom garment type, rejects duplicates (409), and persists order breakdown', async () => {
    const createRes = await request(app)
      .post('/api/erp/custom-garment-types')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ name: customName, section: 'TOP_WEAR' });
    expect(createRes.status).toBe(201);
    expect(createRes.body.item.name).toBe(customName);

    const dupRes = await request(app)
      .post('/api/erp/custom-garment-types')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ name: customName.toUpperCase(), section: 'TOP_WEAR' });
    expect(dupRes.status).toBe(409);

    const listRes = await request(app)
      .get('/api/erp/custom-garment-types')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.items.some((i: any) => i.name === customName)).toBe(true);

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        id: orderId,
        cuttingOrderType: 'KURTHI',
        customer: { customerName: 'Test Patron', primaryPhone: '9876543210' },
        garmentQuantities: [
          { id: 'top_gagra_top', category: 'Gagra Top', label: 'Gagra Top', quantity: 2, section: 'TOP_WEAR' },
          { id: 'top_nighty', category: 'Nighty', label: 'Nighty', quantity: 1, section: 'TOP_WEAR', requiresFullHeight: true },
          { id: 'bottom_mini_skirt', category: 'Mini Skirt', label: 'Mini Skirt', quantity: 2, section: 'BOTTOM_WEAR' },
        ],
      });
    expect([200, 201]).toContain(orderRes.status);
    expect(orderRes.body.quantitySummary).toEqual({
      totalBlouseQty: 0,
      totalTopQty: 3,
      totalBottomQty: 2,
      totalOrderQty: 5,
    });
  });
});
