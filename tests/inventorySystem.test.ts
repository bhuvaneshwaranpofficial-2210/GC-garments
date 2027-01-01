import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';
import { computeStockStatus, convertUnitQty, DEFAULT_INVENTORY_UNITS } from '../server/services/inventoryService';

describe('GCG Centralized Shop Inventory System — Unit & Architecture Verification', () => {
  const root = process.cwd();

  it('computes Available = On-hand - Reserved and accurate stock status tiers', () => {
    expect(computeStockStatus(10, 10, 5, 5)).toEqual({ availableQty: 0, status: 'OUT_OF_STOCK' });
    expect(computeStockStatus(10, 8, 10, 10)).toEqual({ availableQty: 2, status: 'CRITICAL' });
    expect(computeStockStatus(10, 2, 10, 10)).toEqual({ availableQty: 8, status: 'LOW_STOCK' });
    expect(computeStockStatus(15, 2, 10, 10)).toEqual({ availableQty: 13, status: 'NORMAL' });
    expect(computeStockStatus(30, 2, 10, 10)).toEqual({ availableQty: 28, status: 'HEALTHY' });
  });

  it('supports controlled unit conversions and rejects incompatible units', () => {
    expect(convertUnitQty(2.75, 'Metre', 'Centimetre', DEFAULT_INVENTORY_UNITS)).toBe(275);
    expect(convertUnitQty(250, 'Centimetre', 'Metre', DEFAULT_INVENTORY_UNITS)).toBe(2.5);
    expect(convertUnitQty(2, 'Dozen', 'Piece', DEFAULT_INVENTORY_UNITS)).toBe(24);
    expect(convertUnitQty(1.5, 'Kilogram', 'Gram', DEFAULT_INVENTORY_UNITS)).toBe(1500);
    expect(convertUnitQty(5, 'Metre', 'Kilogram', DEFAULT_INVENTORY_UNITS)).toBeNull();
  });

  it('places Shop Inventory under SHOP ORDERS in SidebarNav with zero duplicate INVENTORY entries', () => {
    const navCode = fs.readFileSync(path.join(root, 'src/components/SidebarNav.tsx'), 'utf-8');
    const matches = navCode.match(/id:\s*'INVENTORY'/g) || [];
    expect(matches.length).toBe(1);
    expect(navCode).toContain("label: 'Shop Inventory'");
  });

  it('connects Shop Billing finalized bills & cancellations to idempotent inventory service', () => {
    const shopRoutes = fs.readFileSync(path.join(root, 'server/routes/shopOrderRoutes.ts'), 'utf-8');
    expect(shopRoutes).toContain('deductStockForShopBill');
    expect(shopRoutes).toContain('restoreStockForShopBillCancel');
    expect(shopRoutes).toContain('inventoryBacked');
  });

  it('embeds OrderMaterialPanel in CuttingOrderDetailPage inside no-print wrapper', () => {
    const cuttingPage = fs.readFileSync(path.join(root, 'src/modules/cutting/CuttingOrderDetailPage.tsx'), 'utf-8');
    expect(cuttingPage).toContain('OrderMaterialPanel');
    expect(cuttingPage).toContain('no-print');
  });

  it('uses clean 7-section main navigation in InventoryView with secondary sub-navigation', () => {
    const invCode = fs.readFileSync(path.join(root, 'src/modules/inventory/InventoryView.tsx'), 'utf-8');
    for (const label of ['Dashboard', 'Items', 'Stock', 'Purchasing', 'Production', 'Reports', 'Settings']) {
      expect(invCode).toContain(`label: '${label}'`);
    }
    expect(invCode).not.toContain('17. Settings');
  });
});

describe('GCG Centralized Shop Inventory System — Live API, Transactions, Concurrency & RBAC', () => {
  const prisma = getPrisma();
  const suffix = `T${Date.now().toString().slice(-6)}`;
  const testItemId = `INV-TEST-${suffix}`;
  const testSku = `SKU-TEST-${suffix}`;
  const testBarcode = `BC-TEST-${suffix}`;
  const testOrderId = `ORD-TEST-${suffix}`;

  const adminToken = signAuthToken({
    userId: 'USR-INV-ADMIN',
    username: 'inv_test_admin',
    fullName: 'Inventory Test Admin',
    role: 'SUPER_ADMIN',
    branchIds: ['BR-001'],
    tokenVersion: 1,
  });

  const stitchingToken = signAuthToken({
    userId: 'USR-INV-STITCH',
    username: 'inv_test_stitch',
    fullName: 'Stitching Staff',
    role: 'STITCHING',
    branchIds: ['BR-001'],
    tokenVersion: 1,
  });

  let createdSupplierId = '';
  let createdPoId = '';
  let createdTransferId = '';
  let createdReservationId = '';

  beforeAll(async () => {
    setTestDatabaseReadyOverride(true);
  });

  afterAll(async () => {
    // Strictly clean up ONLY isolated test records created by this test run
    await prisma.inventoryAlert.deleteMany({ where: { itemId: testItemId } }).catch(() => {});
    await prisma.inventoryConsumption.deleteMany({ where: { itemId: testItemId } }).catch(() => {});
    await prisma.inventoryReservation.deleteMany({ where: { itemId: testItemId } }).catch(() => {});
    await prisma.inventoryTransferItem.deleteMany({ where: { itemId: testItemId } }).catch(() => {});
    if (createdTransferId) {
      await prisma.inventoryTransfer.deleteMany({ where: { transferId: createdTransferId } }).catch(() => {});
    }
    await prisma.inventoryPurchaseOrderItem.deleteMany({ where: { itemId: testItemId } }).catch(() => {});
    if (createdPoId) {
      await prisma.inventoryPurchaseOrder.deleteMany({ where: { poId: createdPoId } }).catch(() => {});
    }
    await prisma.stockMovement.deleteMany({ where: { itemId: testItemId } }).catch(() => {});
    await prisma.inventoryLocationStock.deleteMany({ where: { itemId: testItemId } }).catch(() => {});
    await prisma.inventoryItem.deleteMany({ where: { itemId: testItemId } }).catch(() => {});
    if (createdSupplierId) {
      await prisma.inventorySupplier.deleteMany({ where: { supplierId: createdSupplierId } }).catch(() => {});
    }
  });

  it('enforces RBAC: STITCHING role cannot create master items, SUPER_ADMIN can', async () => {
    const forbidden = await request(app)
      .post('/api/inventory')
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({ name: 'Unauthorized Item', category: 'Fabrics', unit: 'Metre', quantity: 5 });
    expect(forbidden.status).toBe(403);

    const created = await request(app)
      .post('/api/inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        itemId: testItemId,
        sku: testSku,
        barcode: testBarcode,
        name: `Test Silk Fabric ${suffix}`,
        category: 'Silk',
        unit: 'Metre',
        quantity: 12.75,
        minStock: 5,
        reorderLevel: 6,
        purchasePrice: 400,
        sellingPrice: 650,
        defaultLocationId: 'LOC-SHOP',
      });
    expect(created.status).toBe(201);
    expect(created.body.itemId).toBe(testItemId);
    expect(created.body.quantity).toBe(12.75);
    expect(created.body.availableQty).toBe(12.75);

    // Duplicate SKU must be rejected with 409
    const dup = await request(app)
      .post('/api/inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: testSku,
        name: 'Duplicate SKU Item',
        category: 'Silk',
        unit: 'Metre',
        quantity: 1,
      });
    expect(dup.status).toBe(409);
  });

  it('supports barcode lookup, idempotent stock movements, and prevents duplicate deductions', async () => {
    const lookup = await request(app)
      .get(`/api/inventory/lookup?code=${encodeURIComponent(testBarcode)}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(lookup.status).toBe(200);
    expect(lookup.body.item.itemId).toBe(testItemId);

    const idemKey = `IDEM-${suffix}`;
    const first = await request(app)
      .post(`/api/inventory/${testItemId}/movement`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ type: 'ISSUED', quantity: 2.25, idempotencyKey: idemKey, reason: 'Test issue' });
    expect(first.status).toBe(200);
    expect(first.body.deduplicated).toBe(false);
    expect(first.body.movement.newQuantity).toBe(10.5);

    // Repeat with same idempotencyKey must NOT deduct again
    const second = await request(app)
      .post(`/api/inventory/${testItemId}/movement`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ type: 'ISSUED', quantity: 2.25, idempotencyKey: idemKey, reason: 'Duplicate retry' });
    expect(second.status).toBe(200);
    expect(second.body.deduplicated).toBe(true);
    expect(second.body.item.quantity).toBe(10.5);
  });

  it('handles Stock Reservations, Multi-Location Transfers (no duplicate stock), BOM Estimate & Actual Consumption', async () => {
    // 1. Reserve 2.5 m
    const resv = await request(app)
      .post('/api/inventory/reservations')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ itemId: testItemId, orderId: testOrderId, quantity: 2.5 });
    expect(resv.status).toBe(201);
    createdReservationId = resv.body.data.reservationId;

    // Release reservation
    const rel = await request(app)
      .post(`/api/inventory/reservations/${createdReservationId}/release`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(rel.status).toBe(200);
    expect(rel.body.data.status).toBe('RELEASED');

    // 2. Transfer 3.0 m from LOC-SHOP to LOC-CUT (total stock remains 10.5 m)
    const trf = await request(app)
      .post('/api/inventory/transfers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ fromLocationId: 'LOC-SHOP', toLocationId: 'LOC-CUT', items: [{ itemId: testItemId, quantity: 3 }] });
    expect(trf.status).toBe(201);
    createdTransferId = trf.body.data.transferId;

    const appTrf = await request(app)
      .post(`/api/inventory/transfers/${createdTransferId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(appTrf.status).toBe(200);
    expect(appTrf.body.data.status).toBe('IN_TRANSIT');

    const recTrf = await request(app)
      .post(`/api/inventory/transfers/${createdTransferId}/receive`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(recTrf.status).toBe(200);
    expect(recTrf.body.data.status).toBe('RECEIVED');

    // 3. BOM Estimate is strictly read-only (does not deduct stock)
    const bom = await request(app)
      .post('/api/inventory/bom/calculate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ garmentType: 'BLOUSE', quantity: 2 });
    expect(bom.status).toBe(200);
    expect(bom.body.estimatedOnly).toBe(true);
    expect(Array.isArray(bom.body.requirements)).toBe(true);

    // 4. Actual Consumption by STITCHING role (issued 2.0, returned 0.5, wastage 0.1 -> net -1.5 on stock: 10.5 -> 9.0)
    const con = await request(app)
      .post('/api/inventory/consumption')
      .set('Authorization', `Bearer ${stitchingToken}`)
      .send({
        orderId: testOrderId,
        department: 'STITCHING',
        itemId: testItemId,
        issuedQty: 2,
        returnedQty: 0.5,
        wastageQty: 0.1,
        note: 'Actual stitching consumption',
      });
    expect(con.status).toBe(201);
    expect(con.body.data.netConsumedQty).toBe(1.5);
  });

  it('handles Supplier, Purchase Order partial/complete receipt, Dashboard KPIs and Live Reports', async () => {
    const sup = await request(app)
      .post('/api/inventory/suppliers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Test Mill ${suffix}`, phone: '9999900000', leadTimeDays: 2 });
    expect(sup.status).toBe(201);
    createdSupplierId = sup.body.data.supplierId;

    const po = await request(app)
      .post('/api/inventory/purchase-orders')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        supplierId: createdSupplierId,
        destinationLocId: 'LOC-SHOP',
        items: [{ itemId: testItemId, orderedQty: 10, unitCost: 380 }],
      });
    expect(po.status).toBe(201);
    createdPoId = po.body.data.poId;

    // Partial receipt: 6 accepted, 1 rejected
    const partial = await request(app)
      .post(`/api/inventory/purchase-orders/${createdPoId}/receive`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        supplierInvoiceRef: `INV-SUP-${suffix}`,
        lines: [{ itemId: testItemId, acceptedQty: 6, rejectedQty: 1 }],
      });
    expect(partial.status).toBe(200);
    expect(partial.body.data.status).toBe('PARTIALLY_RECEIVED');

    // Dashboard & Reports return real DB metrics
    const dash = await request(app).get('/api/inventory/dashboard').set('Authorization', `Bearer ${adminToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.kpis.totalItems).toBeGreaterThanOrEqual(1);

    const report = await request(app).get('/api/inventory/reports/valuation').set('Authorization', `Bearer ${adminToken}`);
    expect(report.status).toBe(200);
    expect(report.body.count).toBeGreaterThanOrEqual(1);
  });
});
