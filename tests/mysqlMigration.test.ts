import { describe, it, expect, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import {
  detectImageMimeFromBytes,
  resolveMediaStorageRoot,
  resolveSafeMediaPath,
  writeMediaBinaryAtomic,
  buildMediaFileKey,
} from '../server/services/mediaStorageService';
import { validateAndPrepareOrderMutation, recalculateBillingTotals } from '../server/services/orderMutationService';
import { toCustomerDTO } from '../server/repositories/customerRepository';
import { toOrderDTO } from '../server/repositories/orderRepository';

const VALID_1X1_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

describe('Phase 3–8 MariaDB/Prisma & Hostinger Filesystem Media Verification', () => {
  const tempMediaRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gcg-media-test-'));
  const origMediaRoot = process.env.MEDIA_STORAGE_ROOT;

  afterAll(() => {
    setTestDatabaseReadyOverride(null);
    if (origMediaRoot !== undefined) process.env.MEDIA_STORAGE_ROOT = origMediaRoot;
    else delete process.env.MEDIA_STORAGE_ROOT;
    fs.rmSync(tempMediaRoot, { recursive: true, force: true });
  });

  it('1. Prisma schema defines 52 models and MySQL/MariaDB migration SQL defines 52 tables', () => {
    const schemaSrc = fs.readFileSync(path.resolve(process.cwd(), 'prisma/schema.prisma'), 'utf8');
    const modelMatches = schemaSrc.match(/^model\s+\w+/gm) || [];
    expect(modelMatches.length).toBeGreaterThanOrEqual(52);
    expect(schemaSrc).toContain('provider = "mysql"');

    const initSql = fs.readFileSync(
      path.resolve(process.cwd(), 'prisma/migrations/20261202000001_init/migration.sql'),
      'utf8'
    );
    const tableMatches = initSql.match(/CREATE TABLE `/g) || [];
    expect(tableMatches.length).toBe(52);

    const ftSql = fs.readFileSync(
      path.resolve(process.cwd(), 'prisma/migrations/20261202000002_fulltext_indexes/migration.sql'),
      'utf8'
    );
    expect(ftSql).toContain('ft_customers_search');
    expect(ftSql).toContain('ft_orders_search');
    expect(ftSql).toContain('ft_media_search');
  });

  it('2. Rejects deployment-managed directories (hbuilds, public_html) for MEDIA_STORAGE_ROOT', () => {
    process.env.MEDIA_STORAGE_ROOT = '/home/u728224207/domains/girirajcitygarments.com/hbuilds/current/media';
    expect(() => resolveMediaStorageRoot()).toThrow(/forbidden/i);

    process.env.MEDIA_STORAGE_ROOT = '/home/u728224207/domains/girirajcitygarments.com/public_html/uploads';
    expect(() => resolveMediaStorageRoot()).toThrow(/forbidden/i);
  });

  it('3. Writes media binaries atomically with SHA-256 verification and blocks path traversal', () => {
    process.env.MEDIA_STORAGE_ROOT = tempMediaRoot;
    expect(() => resolveSafeMediaPath('../../etc/passwd')).toThrow(/traversal/i);
    expect(() => resolveSafeMediaPath('/etc/passwd')).toThrow(/traversal/i);

    const fileKey = buildMediaFileKey('CATALOG_PRODUCT', 'MED-TEST-001', 'image/png', new Date('2026-12-02T00:00:00Z'));
    expect(fileKey).toBe('products/2026/12/MED-TEST-001.png');

    const sha = crypto.createHash('sha256').update(VALID_1X1_PNG).digest('hex');
    const writtenPath = writeMediaBinaryAtomic(fileKey, VALID_1X1_PNG, sha);
    expect(fs.existsSync(writtenPath)).toBe(true);
    const readBack = fs.readFileSync(writtenPath);
    expect(crypto.createHash('sha256').update(readBack).digest('hex')).toBe(sha);
  });

  it('4. Rejects spoofed/executable payloads via magic-byte inspection', () => {
    expect(detectImageMimeFromBytes(VALID_1X1_PNG)).toBe('image/png');
    expect(detectImageMimeFromBytes(Buffer.from('<svg onload="alert(1)">'))).toBeNull();
    expect(detectImageMimeFromBytes(Buffer.from('<?php echo 1; ?>'))).toBeNull();
    expect(detectImageMimeFromBytes(Buffer.from('<html><script>alert(1)</script></html>'))).toBeNull();
  });

  it('5. Preserves historical measurement snapshots unless explicit amendmentNote is provided', () => {
    const existing = {
      id: '021226001',
      status: 'IN_CUTTING',
      orderSource: 'OFFLINE',
      customer: { customerId: 'G124', billNumber: '021226001', date: '2026-12-02', fullAddress: 'Addr' },
      measurements: { unit: 'in', chest: 36, waist: 30 },
    };
    const silentEdit = validateAndPrepareOrderMutation(
      { id: '021226001', orderSource: 'ONLINE', measurements: { unit: 'in', chest: 40, waist: 34 } },
      existing
    );
    expect(silentEdit.valid).toBe(true);
    expect(silentEdit.sanitizedOrder?.measurements.chest).toBe(36);
    expect(silentEdit.sanitizedOrder?.orderSource).toBe('OFFLINE');

    const amended = validateAndPrepareOrderMutation(
      { id: '021226001', amendmentNote: 'Customer requested 1in chest ease', measurements: { unit: 'in', chest: 37, waist: 30 } },
      existing
    );
    expect(amended.valid).toBe(true);
    expect(amended.sanitizedOrder?.measurements.chest).toBe(37);
  });

  it('6. Recalculates billing totals accurately in paise without floating-point drift', () => {
    const b = recalculateBillingTotals({
      items: [{ quantity: 2, rate: 499.99 }],
      additionalCharges: { materialCharges: 100.02, discount: 50 },
      amountPaid: 500,
    });
    expect(b.subtotal).toBe(1100);
    expect(b.grandTotal).toBe(1050);
    expect(b.balanceAmount).toBe(550);
    expect(b.paymentStatus).toBe('PARTIAL');
  });

  it('7. Round-trips Customer and Order Prisma rows to legacy frontend DTO contracts', () => {
    const custDto = toCustomerDTO({
      customerId: 'G124',
      oldRNo: 'CG039',
      customerName: 'Gowri M',
      relationshipType: 'W_O',
      husbandName: 'Murugan',
      fatherName: '',
      primaryPhone: '9199769797',
      secondaryPhone: '9876543210',
      additionalPhonesJson: ['9111122222'],
      measurementUnit: 'in',
      isArchived: false,
      addresses: [{ doorNo: '12', street: 'Main', areaLocation: 'Town', city: 'Salem', state: 'TN', pinCode: '636001', fullAddress: '12 Main' }],
      masterMeasurements: { longDressJson: { chest: '36' }, conversionTemplateJson: {} },
      history: [{ action: 'CREATED', createdAt: new Date(), note: 'Init' }],
    });
    expect(custDto.relationshipType).toBe('W/O');
    expect(custDto.additionalPhones).toEqual(['9111122222']);
    expect(custDto.longDressMeasurements).toEqual({ chest: '36' });

    const ordDto = toOrderDTO({
      id: '021226002',
      serialNumber: '021226002',
      branchId: 'BR-001',
      orderSource: 'OFFLINE',
      status: 'IN_CUTTING',
      orderStatus: 'CONFIRMED',
      productionStatus: 'CUTTING',
      fulfillmentStatus: 'NOT_READY',
      currentStep: 2,
      customerId: null,
      rawCustomerId: 'J192',
      billNumber: '021226002',
      orderDateStr: '2026-12-02',
      dueDateStr: '2026-12-10',
      customerNameSnap: 'Jayabharathi',
      customerPhoneSnap: '9999999999',
      customerAddressSnap: '',
      customerEmailSnap: '',
      customerSnapshotJson: { customerId: 'J192', customerName: 'Jayabharathi' },
      subtotal: 1200,
      grandTotal: 1200,
      amountPaid: 500,
      balanceAmount: 700,
      paymentStatus: 'PARTIAL',
      priority: 'Normal',
      items: [],
      garmentSpecs: [],
      measurementSnapshot: { unit: 'in', shoulder: 14.5, customFields: [], rawMeasurementsJson: { SL1: '4/13' } },
      manualConversions: [{ garmentKey: '__WORKSHEET_KURTHI__', worksheetJson: { kurthi_top_s1: '4/13' } }],
      bottomWearRecords: [],
      statusHistory: [],
    });
    expect(ordDto.customer.customerId).toBe('J192');
    expect(ordDto.conversionRecords.__WORKSHEET_KURTHI__).toEqual({ kurthi_top_s1: '4/13' });
    expect(ordDto.measurements.shoulder).toBe(14.5);
  });

  it('8. Enforces guarded atomic variant stock update in erpRoutes.ts', () => {
    const erpSrc = fs.readFileSync(path.resolve(process.cwd(), 'server/routes/erpRoutes.ts'), 'utf8');
    expect(erpSrc).toContain('UPDATE product_variants');
    expect(erpSrc).toContain('SET stock = stock -');
    expect(erpSrc).toContain('AND stock >=');
  });

  it('9. Fails closed with HTTP 503 when MariaDB is disconnected', async () => {
    const { signAuthToken, SESSION_COOKIE_NAME } = await import('../server/middleware/auth');
    const token = signAuthToken({
      userId: 'USR-TEST-01',
      username: 'tester',
      fullName: 'Tester',
      role: 'SUPER_ADMIN',
      branchIds: ['BR-001'],
      tokenVersion: 0,
    });
    setTestDatabaseReadyOverride(false);
    const resOrders = await request(app)
      .get('/api/orders')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${token}`);
    expect(resOrders.status).toBe(503);
    const resTrack = await request(app).get('/api/public/track?q=021226001');
    expect(resTrack.status).toBe(503);
    setTestDatabaseReadyOverride(null);
  });

  it('10. Protects /api/media/admin/storage-diagnostic behind SUPER_ADMIN and writes deterministic canary', async () => {
    process.env.MEDIA_STORAGE_ROOT = tempMediaRoot;
    const { signAuthToken, SESSION_COOKIE_NAME } = await import('../server/middleware/auth');

    const unauth = await request(app).get('/api/media/admin/storage-diagnostic');
    expect(unauth.status).toBe(401);

    const fdToken = signAuthToken({
      userId: 'USR-FD-01',
      username: 'fd_user',
      fullName: 'Front Desk',
      role: 'FRONT_DESK',
      branchIds: ['BR-001'],
      tokenVersion: 0,
    });
    const forbidden = await request(app)
      .get('/api/media/admin/storage-diagnostic')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${fdToken}`);
    expect(forbidden.status).toBe(403);

    const adminToken = signAuthToken({
      userId: 'USR-ADMIN-01',
      username: 'admin',
      fullName: 'Super Admin',
      role: 'SUPER_ADMIN',
      branchIds: ['BR-001'],
      tokenVersion: 0,
    });
    const res = await request(app)
      .get('/api/media/admin/storage-diagnostic')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.outsideDeploymentPaths).toBe(true);
    expect(res.body.canaryExists).toBe(true);
    expect(res.body.checksumMatch).toBe(true);
    const bodyText = JSON.stringify(res.body);
    expect(bodyText).not.toContain('DATABASE_URL');
    expect(bodyText).not.toContain('JWT_SECRET');
  });

  it('11. Handles 10 concurrent atomic media writes without collisions or partial files', async () => {
    process.env.MEDIA_STORAGE_ROOT = tempMediaRoot;
    const sha = crypto.createHash('sha256').update(VALID_1X1_PNG).digest('hex');
    const paths = await Promise.all(
      Array.from({ length: 10 }, (_, idx) => {
        const key = buildMediaFileKey('ORDER_REFERENCE', `MED-CONC-${idx}-${Date.now()}`, 'image/png', new Date('2026-12-02T00:00:00Z'));
        return Promise.resolve(writeMediaBinaryAtomic(key, VALID_1X1_PNG, sha));
      })
    );
    expect(new Set(paths).size).toBe(10);
    for (const p of paths) {
      expect(fs.existsSync(p)).toBe(true);
      const buf = fs.readFileSync(p);
      expect(crypto.createHash('sha256').update(buf).digest('hex')).toBe(sha);
    }
    const dirEntries = fs.readdirSync(path.dirname(paths[0]));
    expect(dirEntries.some((name) => name.includes('.tmp-'))).toBe(false);
  });
});
