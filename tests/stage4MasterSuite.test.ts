import { describe, it, expect, afterEach } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import ExcelJS from 'exceljs';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import {
  assertProductionAuthSafety,
  signAuthToken,
  SESSION_COOKIE_NAME,
} from '../server/middleware/auth';
import {
  signCommerceAuthToken,
  COMMERCE_SESSION_COOKIE_NAME,
} from '../server/middleware/commerceAuth';
import {
  getTrustedShopIps,
  isIpMatchingList,
  hashRefreshToken,
  parseDeviceLabel,
} from '../server/services/authSessionService';
import {
  getPublicCache,
  setPublicCache,
  invalidatePublicCache,
  getPublicCacheStats,
} from '../server/services/publicCacheService';
import {
  parseCsvLines,
  parseXlsxBufferToObjects,
  analyzeCustomerImportRows,
} from '../server/routes/customerImportRoutes';
import { buildJobQrSvgMarkup } from '../src/components/print/StitchingJobCardPrint';
import {
  resolveJobPieceRate,
  buildTailorWageSummary,
} from '../server/routes/tailorWageRoutes';
import {
  runAutomatedBackup,
  verifyBackupIntegrity,
} from '../server/services/backupService';

function makeCustomerCookie() {
  const token = signAuthToken({
    userId: 'CC-STAGE4-TEST',
    username: 'cust@test.local',
    fullName: 'Stage 4 Customer',
    role: 'CUSTOMER',
    branchIds: [],
    customerId: 'CC-STAGE4-TEST',
    tokenVersion: 1,
  });
  return `${SESSION_COOKIE_NAME}=${token}`;
}

function makeErpCookie() {
  const token = signAuthToken({
    userId: 'USR-ADMIN-STAGE4',
    username: 'admin_stage4',
    fullName: 'Stage 4 ERP Admin',
    role: 'SUPER_ADMIN',
    branchIds: ['BR-001'],
    tokenVersion: 1,
  });
  return `${SESSION_COOKIE_NAME}=${token}`;
}

function makeCommerceCookie() {
  const token = signCommerceAuthToken({
    adminId: 'COM-ADMIN-STAGE4',
    username: 'commerce_stage4',
    email: 'commerce@test.local',
    fullName: 'Stage 4 Commerce Admin',
    role: 'COMMERCE_SUPER_ADMIN',
    tokenVersion: 1,
  });
  return `${COMMERCE_SESSION_COOKIE_NAME}=${token}`;
}

describe('Stage 4 Master Implementation Suite (4A → 4F)', () => {
  const origNodeEnv = process.env.NODE_ENV;
  const origJwtSecret = process.env.JWT_SECRET;
  const origComSecret = process.env.COMMERCE_JWT_SECRET;
  const origTrusted = process.env.STAGE4_TRUSTED_SHOP_IPS;

  afterEach(() => {
    process.env.NODE_ENV = origNodeEnv;
    if (origJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = origJwtSecret;
    if (origComSecret === undefined) delete process.env.COMMERCE_JWT_SECRET;
    else process.env.COMMERCE_JWT_SECRET = origComSecret;
    if (origTrusted === undefined) delete process.env.STAGE4_TRUSTED_SHOP_IPS;
    else process.env.STAGE4_TRUSTED_SHOP_IPS = origTrusted;
    setTestDatabaseReadyOverride(null);
  });

  // ── STAGE 4A: Persistent Auth, Refresh Hashing, Trusted IP & 3-Domain Isolation ──
  describe('Stage 4A — Unified Persistent Auth & 3-Domain Isolation', () => {
    it('hashes refresh tokens deterministically with SHA-256 and parses browser/OS labels', () => {
      const h1 = hashRefreshToken('sess-abc.secret-xyz');
      const h2 = hashRefreshToken('sess-abc.secret-xyz');
      const h3 = hashRefreshToken('sess-abc.other-xyz');
      expect(h1).toHaveLength(64);
      expect(h1).toBe(h2);
      expect(h1).not.toBe(h3);
      expect(h1).not.toContain('secret-xyz');

      const label = parseDeviceLabel(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36'
      );
      expect(label.os).toBe('Windows');
      expect(label.browser).toBe('Chrome');
      expect(label.deviceLabel).toContain('Chrome on Windows');
    });

    it('detects trusted shop IP prefixes without blocking unknown mobile IPs', async () => {
      process.env.TRUSTED_SHOP_IPS = '192.168.1.,127.0.0.1';
      const patterns = ['192.168.1.', '127.0.0.1'];
      expect(isIpMatchingList('192.168.1.42', patterns)).toBe(true);
      expect(isIpMatchingList('49.37.210.88', patterns)).toBe(false);
      const saved = await getTrustedShopIps();
      expect(Array.isArray(saved)).toBe(true);
    });

    it('enforces production secret separation and minimum secret length in assertProductionAuthSafety()', () => {
      process.env.NODE_ENV = 'production';
      process.env.JWT_SECRET = 'same_secret_used_for_both_domains_1234567890';
      process.env.COMMERCE_JWT_SECRET = 'same_secret_used_for_both_domains_1234567890';
      expect(() => assertProductionAuthSafety()).toThrow(/COMMERCE_JWT_SECRET/);

      process.env.JWT_SECRET = 'short';
      process.env.COMMERCE_JWT_SECRET = 'another_strong_commerce_secret_value_123456';
      expect(() => assertProductionAuthSafety()).toThrow(/JWT_SECRET/);

      process.env.JWT_SECRET = 'strong_erp_and_customer_jwt_secret_key_value_2026';
      expect(() => assertProductionAuthSafety()).not.toThrow();
    });

    it('strictly isolates CUSTOMER, ERP_STAFF, and COMMERCE_ADMIN sessions across domains', async () => {
      setTestDatabaseReadyOverride(true);
      const custResOnErp = await request(app).get('/api/erp/sessions').set('Cookie', makeCustomerCookie());
      expect([401, 403]).toContain(custResOnErp.status);

      const erpResOnCustomer = await request(app).get('/api/customer/sessions').set('Cookie', makeErpCookie());
      expect([401, 403]).toContain(erpResOnCustomer.status);

      const erpResOnCommerce = await request(app)
        .get('/api/commerce/admin/catalog/bulk-pricing')
        .set('Cookie', makeErpCookie());
      expect([401, 403]).toContain(erpResOnCommerce.status);

      const custResOnBackup = await request(app).get('/api/erp/backups/status').set('Cookie', makeCustomerCookie());
      expect([401, 403]).toContain(custResOnBackup.status);

      const custResOnWages = await request(app).get('/api/erp/tailor-wages').set('Cookie', makeCustomerCookie());
      expect([401, 403]).toContain(custResOnWages.status);
    });
  });

  // ── STAGE 4B: Public TTL Cache & Customer Search / Pagination ──
  describe('Stage 4B — TTL Public Cache & Paginated Customer API', () => {
    it('stores cached entries with TTL and clears all keys on invalidation', () => {
      invalidatePublicCache();
      setPublicCache('stage4:test:categories', [{ id: 'cat-1' }], 10_000);
      expect(getPublicCache('stage4:test:categories')).toEqual([{ id: 'cat-1' }]);
      expect(getPublicCacheStats().activeEntries).toBeGreaterThanOrEqual(1);

      invalidatePublicCache();
      expect(getPublicCache('stage4:test:categories')).toBeNull();
      expect(getPublicCacheStats().activeEntries).toBe(0);
    });

    it('rejects unauthenticated access to /api/customers and preserves pagination contract auth guard', async () => {
      const unauth = await request(app).get('/api/customers?page=1&limit=30');
      expect(unauth.status).toBe(401);
    });
  });

  // ── STAGE 4C: Bulk Customer CSV & Excel Importer Validation ──
  describe('Stage 4C — Bulk Customer CSV/XLSX Parser & Dry-Run Duplicate Analyzer', () => {
    it('parses CSV & Excel rows and catches DB duplicate phone / Old R.No / within-file conflicts without overwriting', async () => {
      const csv = [
        'Customer Name,Primary Phone,Old R.No,Area Location,City',
        'Abirami M,9876543210,BA001,R.S. Puram,Coimbatore',
        'Existing Duplicate,9999988888,BA002,Gandhipuram,Coimbatore',
        'Duplicate Old RNo,9888877777,CM079,Peelamedu,Coimbatore',
        'Invalid Missing Phone,,BA003,Town Hall,Coimbatore',
        'Duplicate In File,9876543210,BA004,Saibaba Colony,Coimbatore',
      ].join('\n');

      const parsedCsv = parseCsvLines(csv);
      expect(parsedCsv).toHaveLength(5);

      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Customers');
      ws.addRow(['Customer Name', 'Primary Phone', 'Old R.No', 'City']);
      ws.addRow(['Karpagam S', '9123456789', 'BA010', 'Coimbatore']);
      const xlsxBuf = Buffer.from(await wb.xlsx.writeBuffer());
      const parsedXlsx = await parseXlsxBufferToObjects(xlsxBuf);
      expect(parsedXlsx).toHaveLength(1);
      expect(parsedXlsx[0]['Old R.No']).toBe('BA010');

      const mapped = parsedCsv.map((r, i) => ({
        rowNumber: i + 2,
        oldRNo: String(r['Old R.No'] || '').toUpperCase(),
        customerName: String(r['Customer Name'] || ''),
        relationshipType: 'None' as const,
        fatherName: '',
        husbandName: '',
        primaryPhone: String(r['Primary Phone'] || ''),
        secondaryPhone: '',
        fullAddress: '',
        areaLocation: String(r['Area Location'] || ''),
        city: String(r['City'] || ''),
        pinCode: '',
      }));

      const analysis = await analyzeCustomerImportRows(mapped, {
        customers: [{ customerId: 'M314', oldRNo: 'CM079', customerName: 'Malarvizhi P' }],
        phones: [{ normalized10: '9999988888', customerId: 'C0101' }],
      });

      expect(analysis.summary.validCount).toBe(1);
      expect(analysis.summary.duplicateCount).toBe(3);
      expect(analysis.summary.errorCount).toBe(1);
      expect(analysis.errorReportCsv).toContain('DUPLICATE_PHONE_DB');
      expect(analysis.errorReportCsv).toContain('DUPLICATE_OLDRNO_DB');
      expect(analysis.errorReportCsv).toContain('INVALID_PHONE');
    });
  });

  // ── STAGE 4D: Track Order CSS Override, Bulk Pricing Guard & Payment Retry Security ──
  describe('Stage 4D — Track Order Fix, Zero-Price Guard & Customer Payment Retry', () => {
    it('applies !pl-12 important padding class on Track Order search input to prevent icon overlap', () => {
      const trackSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/public-site/OrderTrackingPage.tsx'), 'utf8');
      expect(trackSrc).toContain('!pl-12');
    });

    it('rejects negative selling prices cleanly on bulk-pricing endpoint', async () => {
      setTestDatabaseReadyOverride(true);
      const res = await request(app)
        .post('/api/commerce/admin/catalog/bulk-pricing')
        .set('Cookie', makeCommerceCookie())
        .send({ updates: [{ productId: 'PROD-TEST-1', price: -50 }] });
      expect(res.status).toBe(400);
      expect(String(res.body?.error || '')).toMatch(/selling price/i);
    });

    it('requires customer authentication for retry-payment endpoint', async () => {
      const res = await request(app).post('/api/customer/orders/ONL-2026-TEST/retry-payment');
      expect(res.status).toBe(401);
    });
  });

  // ── STAGE 4E: Job Card QR Code SVG, Tailor Wage Calculations & Route Guard ──
  describe('Stage 4E — Job Card QR Generation, Staff Job Route & Tailor Wage Math', () => {
    it('renders crisp compact inline QR SVG synchronously without breaking job card HTML', () => {
      const svg = buildJobQrSvgMarkup('220326001');
      expect(svg).toContain('<svg');
      expect(svg).toContain('aria-label="Job QR Code"');
      expect(svg).toContain('<rect');
    });

    it('calculates piece rates and aggregates tailor wage totals without double counting', () => {
      expect(resolveJobPieceRate('Bridal Blouse', 0)).toBe(350);
      expect(resolveJobPieceRate('Silk Lehenga', 400)).toBe(400);

      const summary = buildTailorWageSummary([
        {
          entryId: 'TW-1',
          productionJobId: 'JOB-1',
          orderId: 'ORD-1',
          tailorId: 'T-1',
          tailorName: 'Master Selvam',
          garmentType: 'Blouse',
          stage: 'STITCHING',
          piecesCompleted: 1,
          pieceRate: 350,
          amount: 350,
          adjustment: 50,
          netPayable: 400,
          payoutStatus: 'UNPAID',
          syncedAt: new Date().toISOString(),
        },
        {
          entryId: 'TW-2',
          productionJobId: 'JOB-2',
          orderId: 'ORD-2',
          tailorId: 'T-1',
          tailorName: 'Master Selvam',
          garmentType: 'Kurti',
          stage: 'STITCHING',
          piecesCompleted: 1,
          pieceRate: 300,
          amount: 300,
          adjustment: 0,
          netPayable: 300,
          payoutStatus: 'PAID',
          syncedAt: new Date().toISOString(),
        },
      ]);

      expect(summary).toHaveLength(1);
      expect(summary[0].totalPieces).toBe(2);
      expect(summary[0].grossAmount).toBe(650);
      expect(summary[0].adjustments).toBe(50);
      expect(summary[0].netPayable).toBe(700);
      expect(summary[0].paidAmount).toBe(300);
      expect(summary[0].pendingAmount).toBe(400);
    });
  });

  // ── STAGE 4F: Automated Backup Snapshot, SHA-256 Integrity Check & Tamper Detection ──
  describe('Stage 4F — Automated Backup Snapshot & Integrity Verification', () => {
    it('writes backup manifest + checksums, passes verification, and detects tampering', async () => {
      const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gcg-stage4-bkp-'));
      const tmpMedia = fs.mkdtempSync(path.join(os.tmpdir(), 'gcg-stage4-media-'));
      fs.writeFileSync(path.join(tmpMedia, 'sample-proof.txt'), 'private-media-ok', 'utf8');

      try {
        const res = await runAutomatedBackup({
          source: 'TEST',
          actor: 'VITEST_STAGE4',
          baseDir: tmpRoot,
          mediaDir: tmpMedia,
          retentionCount: 3,
          skipDbPersist: true,
        });

        expect(res.ok).toBe(true);
        expect(res.run.verified).toBe(true);
        expect(res.run.mediaFileCount).toBe(1);

        const verifyOk = await verifyBackupIntegrity(res.run.backupId, tmpRoot);
        expect(verifyOk.ok).toBe(true);
        expect(verifyOk.checkedFiles).toBe(2);

        // Simulate tampering on backed up media file and ensure verifyBackupIntegrity catches checksum mismatch
        const backedMediaPath = path.join(tmpRoot, res.run.backupId, 'media', 'sample-proof.txt');
        fs.appendFileSync(backedMediaPath, '-tampered', 'utf8');
        const verifyTampered = await verifyBackupIntegrity(res.run.backupId, tmpRoot);
        expect(verifyTampered.ok).toBe(false);
        expect(String(verifyTampered.error || '')).toMatch(/Checksum mismatch/i);
      } finally {
        fs.rmSync(tmpRoot, { recursive: true, force: true });
        fs.rmSync(tmpMedia, { recursive: true, force: true });
      }
    });
  });
});
