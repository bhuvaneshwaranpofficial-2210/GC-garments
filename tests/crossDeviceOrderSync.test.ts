import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { app } from '../server/index';
import { uri } from '../server/db';
import { OrderModel } from '../server/models/Order';
import { CustomerModel } from '../server/models/Customer';
import { UserModel } from '../server/models/User';
import { MediaAssetModel } from '../server/models/MediaAsset';
import { CatalogProductModel } from '../server/models/CatalogProduct';
import { hashPassword, signAuthToken, SESSION_COOKIE_NAME } from '../server/middleware/auth';

const ISOLATED_TEST_DB_NAME = 'giriraj_garments_sync_test';

// Minimal valid 1x1 PNG binary for media upload tests
const VALID_1X1_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

function makeTestOrderPayload(overrides: Record<string, any> = {}) {
  const {
    customer: customerOverrides,
    measurements: measurementOverrides,
    ...restOverrides
  } = overrides;
  const today = new Date().toISOString().slice(0, 10);
  const due = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  const id = restOverrides.id || '021226901';

  return {
    id,
    serialNumber: id,
    branchId: restOverrides.branchId || 'BR-001',
    status: 'NEW',
    currentStep: 2,
    orderSource: 'OFFLINE',
    customer: {
      customerId: 'T901',
      billNumber: id,
      date: today,
      customerName: 'Sync Verification Test Customer',
      relationshipType: 'D/O',
      fatherName: 'Test Guardian',
      primaryPhone: '9000090001',
      secondaryPhone: '',
      additionalPhones: [],
      fullAddress: '10 Test Lane, Test City',
      areaLocation: 'Test Zone',
      ...(customerOverrides || {}),
    },
    garmentQuantities: [
      { id: 'blouse', category: 'Blouse', label: 'Blouse', quantity: 2 },
    ],
    measurements: {
      unit: 'in',
      blouseLength: 14.5,
      chest: 36,
      waist: 30,
      shoulder: 14,
      sleeveLength: 9,
      ...(measurementOverrides || {}),
    },
    garmentSpecs: [
      {
        id: `spec-${id}-1`,
        garmentNumber: 1,
        category: 'Blouse',
        title: 'Blouse #1',
        cuttingStatus: 'Pending',
        stitchingStatus: 'Not Started',
      },
    ],
    billing: {
      items: [
        {
          id: `item-${id}-1`,
          itemName: 'Blouse Stitching',
          description: 'Lining blouse',
          quantity: 2,
          rate: 650,
          amount: 1300,
        },
      ],
      additionalCharges: {
        stitchingCharges: 0,
        materialCharges: 100,
        designCharges: 0,
        otherCharges: 0,
        discount: 0,
      },
      subtotal: 1300,
      grandTotal: 1400,
      advanceAmount: 500,
      amountPaid: 500,
      balanceAmount: 900,
      paymentMethod: 'Cash',
      paymentStatus: 'PARTIAL',
      orderDate: today,
      dueDate: due,
      priority: 'Normal',
    },
    ...restOverrides,
  };
}

describe('Giriraj City Garments — Cross-Device Order Synchronisation & DB Persistence Suite', () => {
  let deviceAAgent: ReturnType<typeof request.agent>;
  let deviceBAgent: ReturnType<typeof request.agent>;
  let cuttingAgent: ReturnType<typeof request.agent>;
  let stitchingAgent: ReturnType<typeof request.agent>;
  let qcAgent: ReturnType<typeof request.agent>;
  let dispatchAgent: ReturnType<typeof request.agent>;
  let branch2Agent: ReturnType<typeof request.agent>;
  let adminAgent: ReturnType<typeof request.agent>;
  let customerCookie: string;

  let createdOrderId = '';
  let uploadedMediaId = '';

  beforeAll(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }

    // Connect strictly to an isolated test database — NEVER touch live giriraj_garments
    await mongoose.connect(uri, {
      dbName: ISOLATED_TEST_DB_NAME,
      serverSelectionTimeoutMS: 12000,
    });

    // Hard safety assertion to guarantee production database isolation
    expect(mongoose.connection.name).toBe(ISOLATED_TEST_DB_NAME);
    expect(mongoose.connection.name).not.toBe('giriraj_garments');

    // Start from a clean isolated test database
    await mongoose.connection.dropDatabase();

    // Seed isolated test users for multi-device, multi-role, multi-branch login
    const passHash = await hashPassword('SyncTest@2026');
    await UserModel.insertMany([
      {
        userId: 'USR-TEST-ADMIN',
        username: 'sync_admin',
        fullName: 'Sync Test Admin',
        passwordHash: passHash,
        role: 'SUPER_ADMIN',
        branchIds: ['BR-001', 'BR-002'],
        isActive: true,
      },
      {
        userId: 'USR-TEST-FD-A',
        username: 'sync_fd_a',
        fullName: 'Device A Front Desk',
        passwordHash: passHash,
        role: 'FRONT_DESK',
        branchIds: ['BR-001'],
        isActive: true,
      },
      {
        userId: 'USR-TEST-FD-B',
        username: 'sync_fd_b',
        fullName: 'Device B Front Desk',
        passwordHash: passHash,
        role: 'FRONT_DESK',
        branchIds: ['BR-001'],
        isActive: true,
      },
      {
        userId: 'USR-TEST-CUT',
        username: 'sync_cutting',
        fullName: 'Device C Cutting Master',
        passwordHash: passHash,
        role: 'CUTTING',
        branchIds: ['BR-001'],
        isActive: true,
      },
      {
        userId: 'USR-TEST-STITCH',
        username: 'sync_stitching',
        fullName: 'Stitching Supervisor',
        passwordHash: passHash,
        role: 'STITCHING',
        branchIds: ['BR-001'],
        isActive: true,
      },
      {
        userId: 'USR-TEST-QC',
        username: 'sync_qc',
        fullName: 'QC Inspector',
        passwordHash: passHash,
        role: 'QC',
        branchIds: ['BR-001'],
        isActive: true,
      },
      {
        userId: 'USR-TEST-DISP',
        username: 'sync_dispatch',
        fullName: 'Dispatch Coordinator',
        passwordHash: passHash,
        role: 'DISPATCH',
        branchIds: ['BR-001'],
        isActive: true,
      },
      {
        userId: 'USR-TEST-BR2',
        username: 'sync_br2',
        fullName: 'Branch 2 Manager',
        passwordHash: passHash,
        role: 'BRANCH_MANAGER',
        branchIds: ['BR-002'],
        isActive: true,
      },
    ]);

    // Seed a test customer master record & published catalog item for checkout verification
    await CustomerModel.create({
      customerId: 'T901',
      customerName: 'Sync Verification Test Customer',
      relationshipType: 'D/O',
      fatherName: 'Test Guardian',
      primaryPhone: '9000090001',
      fullAddress: '10 Test Lane, Test City',
      areaLocation: 'Test Zone',
      isArchived: false,
    });

    await CatalogProductModel.create({
      productId: 'EC-TEST-001',
      sku: 'SKU-SYNC-001',
      name: 'Test Silk Ready Blouse',
      category: 'Blouses',
      price: 1850,
      publicationStatus: 'PUBLISHED',
      isActive: true,
      availability: 'IN_STOCK',
    });

    // Perform real login flows for independent browser-like cookie contexts (Device A, Device B, etc.)
    const loginAs = async (username: string) => {
      const agent = request.agent(app);
      const res = await agent
        .post('/api/auth/login')
        .send({ username, password: 'SyncTest@2026' });
      expect(res.status).toBe(200);
      expect(res.headers['set-cookie']).toBeDefined();
      return agent;
    };

    deviceAAgent = await loginAs('sync_fd_a');
    deviceBAgent = await loginAs('sync_fd_b');
    cuttingAgent = await loginAs('sync_cutting');
    stitchingAgent = await loginAs('sync_stitching');
    qcAgent = await loginAs('sync_qc');
    dispatchAgent = await loginAs('sync_dispatch');
    branch2Agent = await loginAs('sync_br2');
    adminAgent = await loginAs('sync_admin');

    const custToken = signAuthToken({
      userId: 'CUST-T901',
      username: '9000090001',
      fullName: 'Sync Verification Test Customer',
      role: 'CUSTOMER',
      branchIds: [],
      customerId: 'T901',
      tokenVersion: 1,
    });
    customerCookie = `${SESSION_COOKIE_NAME}=${custToken}`;
  }, 30000);

  afterAll(async () => {
    try {
      // Reconnect if Test 10 disconnected mongoose, solely to drop the isolated test DB
      if (mongoose.connection.readyState !== 1) {
        await mongoose.connect(uri, {
          dbName: ISOLATED_TEST_DB_NAME,
          serverSelectionTimeoutMS: 12000,
        });
      }
      if (mongoose.connection.name === ISOLATED_TEST_DB_NAME) {
        await mongoose.connection.dropDatabase();
      }
    } finally {
      await mongoose.disconnect();
    }
  }, 30000);

  // ── Test 1: Order creation on Device A ────────────────────────────────────
  it('Test 1: creates an order on Device A and verifies authoritative persistence in MongoDB', async () => {
    const nextRes = await deviceAAgent.get('/api/orders/next-number');
    expect(nextRes.status).toBe(200);
    expect(nextRes.body.billNumber).toMatch(/^\d{9,}$/);
    createdOrderId = nextRes.body.billNumber;

    const payload = makeTestOrderPayload({
      id: createdOrderId,
      isNewOrder: true,
      idempotencyKey: `idem-test-1-${createdOrderId}`,
    });

    const createRes = await deviceAAgent
      .post('/api/orders')
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);

    expect(createRes.status).toBe(201);
    expect(createRes.body.id).toBe(createdOrderId);
    expect(createRes.body.branchId).toBe('BR-001');
    expect(createRes.body.billing.grandTotal).toBe(1400);

    // Verify directly against MongoDB Atlas test collection (not merely HTTP 201)
    const dbDoc: any = await OrderModel.findOne({ id: createdOrderId }).lean();
    expect(dbDoc).not.toBeNull();
    expect(dbDoc.customer.customerId).toBe('T901');
    expect(dbDoc.customer.customerName).toBe('Sync Verification Test Customer');
    expect(dbDoc.garmentQuantities).toHaveLength(1);
    expect(dbDoc.garmentSpecs).toHaveLength(1);
    expect(dbDoc.measurements.blouseLength).toBe(14.5);
    expect(dbDoc.measurements.chest).toBe(36);
  });

  // ── Test 2: Independent retrieval on Device B ─────────────────────────────
  it('Test 2: retrieves Device A order independently on Device B (Order Book + Order Detail)', async () => {
    const listRes = await deviceBAgent.get('/api/orders');
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body)).toBe(true);
    const foundInList = listRes.body.find((o: any) => o.id === createdOrderId);
    expect(foundInList).toBeDefined();
    expect(foundInList.customer.customerId).toBe('T901');

    const detailRes = await deviceBAgent.get(`/api/orders/${encodeURIComponent(createdOrderId)}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.id).toBe(createdOrderId);
    expect(detailRes.body.measurements.blouseLength).toBe(14.5);
    expect(detailRes.body.billing.balanceAmount).toBe(900);
  });

  // ── Test 3: Browser refresh simulation on Device B + no-store caching ─────
  it('Test 3: returns fresh MongoDB data on simulated browser refresh with strict anti-cache headers', async () => {
    // Fresh unshared request simulating full browser reload with valid session cookie
    const freshRes = await deviceBAgent
      .get(`/api/orders?q=${encodeURIComponent(createdOrderId)}`)
      .set('Cache-Control', 'no-cache');

    expect(freshRes.status).toBe(200);
    expect(freshRes.body.some((o: any) => o.id === createdOrderId)).toBe(true);
    expect(String(freshRes.headers['cache-control'] || '')).toContain('no-store');
    expect(String(freshRes.headers['cache-control'] || '')).toContain('private');
    expect(String(freshRes.headers['pragma'] || '')).toBe('no-cache');
    expect(String(freshRes.headers['surrogate-control'] || '')).toBe('no-store');
  });

  // ── Test 4: Order updates from department roles visible across devices ────
  it('Test 4: propagates Cutting, Stitching, QC, and Dispatch updates via PUT /api/orders/:id to Device B', async () => {
    // Cutting Master (create: false, update: true) marks noted & IN_CUTTING
    const cutRes = await cuttingAgent
      .put(`/api/orders/${encodeURIComponent(createdOrderId)}`)
      .send({
        status: 'IN_CUTTING',
        cuttingDetails: {
          status: 'IN_CUTTING',
          isNoted: true,
          cuttingRemarks: 'Verified fabric and started cutting',
        },
      });
    expect(cutRes.status).toBe(200);
    expect(cutRes.body.status).toBe('IN_CUTTING');
    expect(cutRes.body.cuttingDetails.isNoted).toBe(true);

    // Stitching Supervisor moves order to IN_STITCHING
    const stitchRes = await stitchingAgent
      .put(`/api/orders/${encodeURIComponent(createdOrderId)}`)
      .send({
        status: 'IN_STITCHING',
        stitchingDetails: {
          assignedTailorName: 'Master Tailor Test',
          status: 'In Progress',
        },
      });
    expect(stitchRes.status).toBe(200);
    expect(stitchRes.body.status).toBe('IN_STITCHING');

    // QC Inspector moves order to READY_FOR_DISPATCH
    const qcRes = await qcAgent
      .put(`/api/orders/${encodeURIComponent(createdOrderId)}`)
      .send({
        status: 'READY_FOR_DISPATCH',
        qcDetails: {
          passed: true,
          remarks: 'Stitching & neckline verified',
        },
      });
    expect(qcRes.status).toBe(200);

    // Dispatch marks DELIVERED
    const dispRes = await dispatchAgent
      .put(`/api/orders/${encodeURIComponent(createdOrderId)}`)
      .send({
        status: 'DELIVERED',
        dispatchDetails: {
          receivedBy: 'Customer',
          notes: 'Delivered at studio counter',
        },
      });
    expect(dispRes.status).toBe(200);

    // Device B (Front Desk) immediately observes the final persisted MongoDB state
    const checkB = await deviceBAgent.get(`/api/orders/${encodeURIComponent(createdOrderId)}`);
    expect(checkB.status).toBe(200);
    expect(checkB.body.status).toBe('DELIVERED');
    expect(checkB.body.cuttingDetails.isNoted).toBe(true);
    expect(checkB.body.cuttingDetails.cuttingRemarks).toBe('Verified fabric and started cutting');
    expect(checkB.body.dispatchDetails.receivedBy).toBe('Customer');
  });

  // ── Test 5: Order-specific measurement snapshot immutability ──────────────
  it('Test 5: preserves order-specific measurement snapshots when customer profile or order updates occur', async () => {
    // 1. Update Customer master profile — order's historical measurement snapshot must stay intact
    const custUpdate = await deviceAAgent
      .put('/api/customers/T901')
      .send({
        customerName: 'Sync Verification Test Customer Updated',
        longDressMeasurements: { chest: '42', waist: '36' },
      });
    expect(custUpdate.status).toBe(200);

    // 2. Update order without amendmentNote trying to mutate measurements -> historical snapshot protected
    const unamendedRes = await deviceAAgent
      .put(`/api/orders/${encodeURIComponent(createdOrderId)}`)
      .send({
        measurements: { unit: 'in', blouseLength: 19, chest: 44, waist: 38 },
      });
    expect(unamendedRes.status).toBe(200);
    expect(unamendedRes.body.measurements.blouseLength).toBe(14.5);
    expect(unamendedRes.body.measurements.chest).toBe(36);

    // 3. Explicit amendment with amendmentNote updates measurements cleanly and syncs to Device B
    const amendedRes = await deviceAAgent
      .put(`/api/orders/${encodeURIComponent(createdOrderId)}`)
      .send({
        amendmentNote: 'Customer requested +0.5in blouse length',
        measurements: { unit: 'in', blouseLength: 15, chest: 36, waist: 30 },
      });
    expect(amendedRes.status).toBe(200);
    expect(amendedRes.body.measurements.blouseLength).toBe(15);

    const checkB = await deviceBAgent.get(`/api/orders/${encodeURIComponent(createdOrderId)}`);
    expect(checkB.status).toBe(200);
    expect(checkB.body.measurements.blouseLength).toBe(15);
    expect(checkB.body.customer.customerName).toBe('Sync Verification Test Customer Updated');
  });

  // ── Test 6: Reference image upload & cross-device retrieval ───────────────
  it('Test 6: uploads a reference image to MongoDB on Device A and retrieves it on Device B', async () => {
    const uploadRes = await deviceAAgent
      .post('/api/media/order-reference')
      .field('orderId', createdOrderId)
      .field('customerId', 'T901')
      .field('garmentType', 'Blouse')
      .field('title', 'Back Neck Pattern Reference')
      .attach('image', VALID_1X1_PNG, {
        filename: 'neck-ref.png',
        contentType: 'image/png',
      });

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.media?.fileId).toBeTruthy();
    uploadedMediaId = uploadRes.body.media.fileId;

    // Confirm binary exists in MongoDB MediaAsset collection
    const mediaDoc: any = await MediaAssetModel.findOne({ fileId: uploadedMediaId }).lean();
    expect(mediaDoc).not.toBeNull();
    expect(mediaDoc.orderId).toBe(createdOrderId);
    expect(mediaDoc.mimeType).toBe('image/png');

    // Device B fetches order detail and gets hydrated referenceImages
    const detailB = await deviceBAgent.get(`/api/orders/${encodeURIComponent(createdOrderId)}`);
    expect(detailB.status).toBe(200);
    expect(Array.isArray(detailB.body.referenceImages)).toBe(true);
    expect(
      detailB.body.referenceImages.some(
        (img: any) => img.mediaId === uploadedMediaId || img.id === uploadedMediaId
      )
    ).toBe(true);

    // Device B fetches the binary image over authenticated GET /api/media/:fileId
    const binaryRes = await deviceBAgent.get(`/api/media/${encodeURIComponent(uploadedMediaId)}`);
    expect(binaryRes.status).toBe(200);
    expect(binaryRes.headers['content-type']).toContain('image/png');
    expect(Buffer.isBuffer(binaryRes.body)).toBe(true);
    expect(binaryRes.body.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBe(true);
  });

  // ── Test 7: Unauthenticated device blocked ────────────────────────────────
  it('Test 7: blocks unauthenticated access across all protected order, media, and status routes', async () => {
    const responses = await Promise.all([
      request(app).get('/api/orders'),
      request(app).get(`/api/orders/${encodeURIComponent(createdOrderId)}`),
      request(app).get('/api/orders/next-number'),
      request(app).post('/api/orders').send(makeTestOrderPayload({ id: '021226999' })),
      request(app).put(`/api/orders/${encodeURIComponent(createdOrderId)}`).send({ status: 'NEW' }),
      request(app).delete(`/api/orders/${encodeURIComponent(createdOrderId)}`),
      request(app).post('/api/orders/reconcile').send({ orderIds: [createdOrderId] }),
      request(app).post('/api/sync').send({ orders: [] }),
      request(app).get(`/api/media/${encodeURIComponent(uploadedMediaId)}`),
      request(app).get('/api/health/status'),
      request(app).get('/api/health/diagnostics'),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(401);
    }
  });

  // ── Test 8: Role-based access control (RBAC) ──────────────────────────────
  it('Test 8: enforces RBAC permissions across CUSTOMER, CUTTING, FRONT_DESK, and SUPER_ADMIN', async () => {
    // CUSTOMER cannot access staff ERP endpoints
    const custList = await request(app).get('/api/orders').set('Cookie', customerCookie);
    const custCreate = await request(app)
      .post('/api/orders')
      .set('Cookie', customerCookie)
      .send(makeTestOrderPayload({ id: '021226998' }));
    const custUpload = await request(app)
      .post('/api/media/order-reference')
      .set('Cookie', customerCookie)
      .attach('image', VALID_1X1_PNG, { filename: 'x.png', contentType: 'image/png' });
    expect(custList.status).toBe(403);
    expect(custCreate.status).toBe(403);
    expect(custUpload.status).toBe(403);

    // CUTTING has read+update, NOT create / deleteArchive / admin
    const cutCreate = await cuttingAgent
      .post('/api/orders')
      .send(makeTestOrderPayload({ id: '021226997', isNewOrder: true }));
    const cutDelete = await cuttingAgent.delete(`/api/orders/${encodeURIComponent(createdOrderId)}`);
    const cutDiag = await cuttingAgent.get('/api/health/diagnostics');
    expect(cutCreate.status).toBe(403);
    expect(cutDelete.status).toBe(403);
    expect(cutDiag.status).toBe(403);

    // FRONT_DESK cannot delete or read admin diagnostics
    const fdDelete = await deviceAAgent.delete(`/api/orders/${encodeURIComponent(createdOrderId)}`);
    const fdDiag = await deviceAAgent.get('/api/health/diagnostics');
    expect(fdDelete.status).toBe(403);
    expect(fdDiag.status).toBe(403);

    // SUPER_ADMIN can read diagnostics
    const adminDiag = await adminAgent.get('/api/health/diagnostics');
    expect(adminDiag.status).toBe(200);
    expect(adminDiag.body.database.connected).toBe(true);
    expect(adminDiag.body.database.name).toBe(ISOLATED_TEST_DB_NAME);
  });

  // ── Test 9: Duplicate prevention, bill-number collision safety & recovery ─
  it('Test 9: prevents duplicate orders via Idempotency-Key, protects colliding bill numbers, and safely reconciles local orders', async () => {
    // 1. Idempotency replay returns 200 deduplicated without inserting duplicate docs
    const dupKey = `idem-dup-${Date.now()}`;
    const first = await deviceAAgent
      .post('/api/orders')
      .set('Idempotency-Key', dupKey)
      .send(makeTestOrderPayload({ id: '021226950', isNewOrder: true, idempotencyKey: dupKey }));
    expect(first.status).toBe(201);

    const replay = await deviceAAgent
      .post('/api/orders')
      .set('Idempotency-Key', dupKey)
      .send(makeTestOrderPayload({ id: '021226950', isNewOrder: true, idempotencyKey: dupKey }));
    expect(replay.status).toBe(200);
    expect(replay.body.deduplicated).toBe(true);
    expect(replay.body.id).toBe(first.body.id);

    const countSameKey = await OrderModel.countDocuments({ idempotencyKey: dupKey });
    expect(countSameKey).toBe(1);

    // 2. Cross-device bill-number collision for a DIFFERENT customer never overwrites Device A's order
    const collisionRes = await deviceBAgent.post('/api/orders').send(
      makeTestOrderPayload({
        id: createdOrderId, // collides with Device A's order!
        isNewOrder: true,
        idempotencyKey: `idem-collision-${Date.now()}`,
        customer: {
          customerId: 'T902',
          customerName: 'Second Device Customer',
          primaryPhone: '9000090002',
        },
      })
    );
    expect(collisionRes.status).toBe(201);
    expect(collisionRes.body.id).not.toBe(createdOrderId);
    expect(collisionRes.body.reassignedFromId).toBe(createdOrderId);

    // Verify Device A's original order and its reference media were NOT overwritten or stolen
    const origCheck: any = await OrderModel.findOne({ id: createdOrderId }).lean();
    expect(origCheck.customer.customerId).toBe('T901');
    const origMedia: any = await MediaAssetModel.findOne({ fileId: uploadedMediaId }).lean();
    expect(origMedia.orderId).toBe(createdOrderId);

    // 3. Controlled non-destructive local recovery (/api/orders/reconcile + /api/sync)
    const reconcileRes = await deviceAAgent.post('/api/orders/reconcile').send({
      orderIds: [createdOrderId, '021226988'],
    });
    expect(reconcileRes.status).toBe(200);
    expect(reconcileRes.body.existingIds).toContain(createdOrderId);
    expect(reconcileRes.body.missingIds).toContain('021226988');

    const syncRes = await deviceAAgent.post('/api/sync').send({
      orders: [
        // Already exists with different status — MUST be skipped, NEVER overwrite MongoDB
        makeTestOrderPayload({
          id: createdOrderId,
          status: 'NEW',
          customer: { customerId: 'T901', customerName: 'Stale Local Overwrite Attempt' },
        }),
        // Truly missing local order — MUST be imported
        makeTestOrderPayload({
          id: '021226988',
          customer: { customerId: 'T903', customerName: 'Recovered Unsynced Local Order' },
        }),
      ],
    });
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.skippedExisting).toBe(1);
    expect(syncRes.body.imported).toBe(1);

    const preservedOrig: any = await OrderModel.findOne({ id: createdOrderId }).lean();
    expect(preservedOrig.status).toBe('DELIVERED'); // NOT overwritten by stale local copy!
    const recoveredDoc: any = await OrderModel.findOne({ id: '021226988' }).lean();
    expect(recoveredDoc).not.toBeNull();
    expect(recoveredDoc.customer.customerName).toBe('Recovered Unsynced Local Order');
  });

  // ── Test 11: Branch permissions isolation ─────────────────────────────────
  it('Test 11: enforces strict branch isolation between BR-001, BR-002, and SUPER_ADMIN', async () => {
    // BR-002 manager cannot see BR-001 orders in list
    const br2ListBefore = await branch2Agent.get('/api/orders');
    expect(br2ListBefore.status).toBe(200);
    expect(br2ListBefore.body.some((o: any) => o.id === createdOrderId)).toBe(false);

    // BR-002 manager gets 403 on BR-001 order GET, PUT, DELETE, and creating into BR-001
    expect((await branch2Agent.get(`/api/orders/${encodeURIComponent(createdOrderId)}`)).status).toBe(403);
    expect(
      (await branch2Agent.put(`/api/orders/${encodeURIComponent(createdOrderId)}`).send({ status: 'NEW' })).status
    ).toBe(403);
    expect((await branch2Agent.delete(`/api/orders/${encodeURIComponent(createdOrderId)}`)).status).toBe(403);
    expect(
      (
        await branch2Agent
          .post('/api/orders')
          .send(makeTestOrderPayload({ id: '021226960', branchId: 'BR-001', isNewOrder: true }))
      ).status
    ).toBe(403);

    // BR-002 manager CAN create and read a BR-002 order
    const br2Create = await branch2Agent.post('/api/orders').send(
      makeTestOrderPayload({
        id: '021226961',
        branchId: 'BR-002',
        isNewOrder: true,
        idempotencyKey: `idem-br2-${Date.now()}`,
      })
    );
    expect(br2Create.status).toBe(201);
    expect(br2Create.body.branchId).toBe('BR-002');

    // Device B (BR-001 only) does NOT see BR-002 order
    const br1List = await deviceBAgent.get('/api/orders');
    expect(br1List.body.some((o: any) => o.id === '021226961')).toBe(false);
    expect((await deviceBAgent.get('/api/orders/021226961')).status).toBe(403);

    // SUPER_ADMIN sees both BR-001 and BR-002 orders
    const adminList = await adminAgent.get('/api/orders');
    expect(adminList.status).toBe(200);
    expect(adminList.body.some((o: any) => o.id === createdOrderId)).toBe(true);
    expect(adminList.body.some((o: any) => o.id === '021226961')).toBe(true);
  });

  // ── Test 12: API/Environment consistency + public order persistence ───────
  it('Test 12: verifies same-origin API config, redacted DB identity, and public order endpoints persisting to MongoDB', async () => {
    // 1. Verify frontend api.ts uses relative /api with credentials & no-store (zero localhost/Render URLs)
    const apiTs = fs.readFileSync(path.resolve(process.cwd(), 'src/services/api.ts'), 'utf8');
    expect(apiTs).toContain("const API_BASE = '/api'");
    expect(apiTs).toContain("credentials: 'include'");
    expect(apiTs).toContain("cache: 'no-store'");
    expect(apiTs).not.toMatch(/onrender\.com/i);
    expect(apiTs).not.toMatch(/localhost:\d+/i);

    // 2. Verify dead localStorage auth gate was completely removed from OrderContext.tsx
    const orderContextTsx = fs.readFileSync(
      path.resolve(process.cwd(), 'src/context/OrderContext.tsx'),
      'utf8'
    );
    expect(orderContextTsx).not.toContain('giriraj_staff_logged_in');

    // 3. Verify safe redacted health & status endpoints disclose zero credentials/hostnames
    const statusRes = await deviceAAgent.get('/api/health/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.database.connected).toBe(true);
    expect(statusRes.body.database.name).toBe(ISOLATED_TEST_DB_NAME);
    const statusJson = JSON.stringify(statusRes.body);
    expect(statusJson).not.toContain('mongodb+srv');
    expect(statusJson).not.toContain('cluster0');
    expect(statusJson).not.toContain('DB_PASSWORD');

    // 4. Public Guided Tailoring order persists to MongoDB & deduplicates via Idempotency-Key
    const tlrKey = `idem-pub-tlr-${Date.now()}`;
    const tlrRes = await request(app)
      .post('/api/public/tailoring/order')
      .set('Idempotency-Key', tlrKey)
      .send({
        customerId: 'T901',
        customerName: 'Public Tailoring Tester',
        primaryPhone: '9000090011',
        deliveryAddress: '22 Public Street, Test City',
        garmentName: 'Long Dress',
        specialInstructions: 'Boat neck with lining',
        measurements: { unit: 'in', chest: 35 },
        idempotencyKey: tlrKey,
      });
    expect(tlrRes.status).toBe(201);
    expect(tlrRes.body.ok).toBe(true);
    expect(tlrRes.body.orderId).toBeTruthy();

    const tlrReplay = await request(app)
      .post('/api/public/tailoring/order')
      .set('Idempotency-Key', tlrKey)
      .send({
        customerId: 'T901',
        customerName: 'Public Tailoring Tester',
        primaryPhone: '9000090011',
        deliveryAddress: '22 Public Street, Test City',
        garmentName: 'Long Dress',
        idempotencyKey: tlrKey,
      });
    expect(tlrReplay.status).toBe(200);
    expect(tlrReplay.body.deduplicated).toBe(true);
    expect(tlrReplay.body.orderId).toBe(tlrRes.body.orderId);

    // 5. Public E-Commerce checkout persists to MongoDB & appears on Device B's staff Order Book
    const chkKey = `idem-pub-chk-${Date.now()}`;
    const chkRes = await request(app)
      .post('/api/public/checkout')
      .set('Idempotency-Key', chkKey)
      .send({
        customerId: 'T901',
        customerName: 'Public Checkout Tester',
        primaryPhone: '9000090012',
        deliveryAddress: '33 Shop Lane, Test City',
        idempotencyKey: chkKey,
        items: [{ productId: 'EC-TEST-001', name: 'Test Silk Ready Blouse', quantity: 1 }],
      });
    expect(chkRes.status).toBe(201);
    expect(chkRes.body.ok).toBe(true);
    expect(chkRes.body.orderId).toBeTruthy();

    // Staff Device B immediately sees both online orders in MongoDB
    const staffOnline = await deviceBAgent.get('/api/orders?orderSource=ONLINE');
    expect(staffOnline.status).toBe(200);
    expect(staffOnline.body.some((o: any) => o.id === tlrRes.body.orderId)).toBe(true);
    expect(staffOnline.body.some((o: any) => o.id === chkRes.body.orderId)).toBe(true);
  });

  // ── Test 10: Database failure simulation (executed last before afterAll) ──
  it('Test 10: fails closed with HTTP 503 when MongoDB is disconnected and never reports fake success', async () => {
    await mongoose.disconnect();
    expect(mongoose.connection.readyState).toBe(0);

    const [statusDown, listDown, createDown, updateDown, pubTlrDown, syncDown] = await Promise.all([
      deviceAAgent.get('/api/health/status'),
      deviceAAgent.get('/api/orders'),
      deviceAAgent.post('/api/orders').send(makeTestOrderPayload({ id: '021226990', isNewOrder: true })),
      deviceAAgent.put(`/api/orders/${encodeURIComponent(createdOrderId)}`).send({ status: 'NEW' }),
      request(app).post('/api/public/tailoring/order').send({
        customerName: 'Offline Test',
        primaryPhone: '9000090099',
        garmentName: 'Blouse',
      }),
      deviceAAgent.post('/api/sync').send({ orders: [makeTestOrderPayload({ id: '021226991' })] }),
    ]);

    expect(statusDown.status).toBe(200);
    expect(statusDown.body.status).toBe('degraded');
    expect(statusDown.body.database.connected).toBe(false);

    expect(listDown.status).toBe(503);
    expect(createDown.status).toBe(503);
    expect(updateDown.status).toBe(503);
    expect(pubTlrDown.status).toBe(503);
    expect(syncDown.status).toBe(503);
  });
});
