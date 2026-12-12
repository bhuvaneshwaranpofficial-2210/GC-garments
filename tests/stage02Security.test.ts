import { describe, it, expect, afterEach } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { app } from '../server/index';
import {
  TEMPORARY_BYPASS_AUTH,
  isDevAuthBypassEnabled,
  assertProductionAuthSafety,
  signAuthToken,
  SESSION_COOKIE_NAME,
} from '../server/middleware/auth';
import {
  sanitizeReturnTo,
  buildStaffLoginUrl,
  resolvePostLoginDestination,
} from '../src/utils/authRedirect';
import { INITIAL_CUSTOMERS } from '../src/data/initialCustomers';
import { detectImageMimeFromBytes } from '../server/services/mediaStorageService';

function makeAuthCookie(role: any, branchIds = ['BR-001']) {
  const token = signAuthToken({
    userId: `USR-TEST-${role}`,
    username: `test_${String(role).toLowerCase()}`,
    fullName: `Test ${role}`,
    role,
    branchIds,
    tokenVersion: 1,
  });
  return `${SESSION_COOKIE_NAME}=${token}`;
}

describe('Stage 02 P0 Security & Data Integrity Verification', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalBypass = process.env.ALLOW_DEV_AUTH_BYPASS;
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalCommerceSecret = process.env.COMMERCE_JWT_SECRET;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalBypass === undefined) {
      delete process.env.ALLOW_DEV_AUTH_BYPASS;
    } else {
      process.env.ALLOW_DEV_AUTH_BYPASS = originalBypass;
    }
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
    if (originalCommerceSecret === undefined) {
      delete process.env.COMMERCE_JWT_SECRET;
    } else {
      process.env.COMMERCE_JWT_SECRET = originalCommerceSecret;
    }
  });

  // ── F-01: Auth Bypass Removal & Safe returnTo ────────────────────────────
  describe('F-01: Authentication Bypass Removal & Safe returnTo', () => {
    it('disables TEMPORARY_BYPASS_AUTH unconditionally', () => {
      expect(TEMPORARY_BYPASS_AUTH).toBe(false);
    });

    it('rejects dev auth bypass whenever NODE_ENV=production and fails closed on startup', () => {
      process.env.NODE_ENV = 'production';
      process.env.ALLOW_DEV_AUTH_BYPASS = 'true';
      expect(isDevAuthBypassEnabled()).toBe(false);
      expect(() => assertProductionAuthSafety()).toThrow(/ALLOW_DEV_AUTH_BYPASS/);
    });

    it('enforces >= 32-char independent JWT_SECRET and COMMERCE_JWT_SECRET in production', () => {
      process.env.NODE_ENV = 'production';
      delete process.env.ALLOW_DEV_AUTH_BYPASS;

      // 24-char secret (below 32-char threshold) must fail
      process.env.JWT_SECRET = 'a'.repeat(24);
      process.env.COMMERCE_JWT_SECRET = 'b'.repeat(32);
      expect(() => assertProductionAuthSafety()).toThrow(/min 32 chars/);

      // Commerce secret below 32 chars must fail
      process.env.JWT_SECRET = 'Erp_Prod_Secret_Key_With_High_Entropy_9182';
      process.env.COMMERCE_JWT_SECRET = 'Comm_Short_Entropy_Key_12345';
      expect(() => assertProductionAuthSafety()).toThrow(/COMMERCE_JWT_SECRET.*min 32 chars/);

      // Identical secrets must fail even when >= 32 chars and high entropy
      process.env.JWT_SECRET = 'Shared_High_Entropy_Secret_Key_9876543210';
      process.env.COMMERCE_JWT_SECRET = 'Shared_High_Entropy_Secret_Key_9876543210';
      expect(() => assertProductionAuthSafety()).toThrow(/independent distinct secrets/);

      // Distinct >= 32-char secrets must pass
      process.env.JWT_SECRET = 'erp_prod_secret_at_least_32_chars_long_1';
      process.env.COMMERCE_JWT_SECRET = 'commerce_prod_secret_at_least_32_chars_2';
      expect(() => assertProductionAuthSafety()).not.toThrow();
    });

    it('keeps dev auth bypass disabled by default even in development unless explicitly opted in', () => {
      process.env.NODE_ENV = 'development';
      delete process.env.ALLOW_DEV_AUTH_BYPASS;
      expect(isDevAuthBypassEnabled()).toBe(false);
    });

    it('rejects unauthenticated access to protected ERP APIs', async () => {
      const [custRes, ordRes, tailorsRes] = await Promise.all([
        request(app).get('/api/customers'),
        request(app).get('/api/orders'),
        request(app).get('/api/tailors'),
      ]);
      expect(custRes.status).toBe(401);
      expect(ordRes.status).toBe(401);
      expect(tailorsRes.status).toBe(401);
    });

    it('validates safe local ERP returnTo paths and rejects open redirects', () => {
      expect(sanitizeReturnTo('/erp/cutting')).toBe('/erp/cutting');
      expect(sanitizeReturnTo('/erp/orders?status=NEW')).toBe('/erp/orders?status=NEW');
      expect(buildStaffLoginUrl('/erp/cutting')).toBe('/staff/login?returnTo=%2Ferp%2Fcutting');

      // Open redirect / unsafe payloads must all be rejected
      expect(sanitizeReturnTo('https://evil.com/erp/cutting')).toBeNull();
      expect(sanitizeReturnTo('//evil.com/erp/cutting')).toBeNull();
      expect(sanitizeReturnTo('/\\evil.com')).toBeNull();
      expect(sanitizeReturnTo('javascript:alert(1)')).toBeNull();
      expect(sanitizeReturnTo('/erp/cutting\r\nSet-Cookie: x=1')).toBeNull();
      expect(sanitizeReturnTo('/@evil.com')).toBeNull();
      expect(sanitizeReturnTo('/staff/login')).toBeNull();
      expect(sanitizeReturnTo('/shop')).toBeNull();
    });

    it('restores authorized returnTo destination and enforces RBAC fallback', () => {
      const cuttingAllowed = resolvePostLoginDestination('CUTTING', '?returnTo=%2Ferp%2Fcutting');
      expect(cuttingAllowed.path).toBe('/erp/cutting');
      expect(cuttingAllowed.module).toBe('CUTTING_DEPT');

      // CUTTING staff cannot access /erp/accounts — must fall back to their default module
      const cuttingDenied = resolvePostLoginDestination('CUTTING', '?returnTo=%2Ferp%2Faccounts');
      expect(cuttingDenied.path).toBe('/erp/cutting');
      expect(cuttingDenied.module).toBe('CUTTING_DEPT');

      // Invalid external returnTo falls back to default module for SUPER_ADMIN
      const adminExternal = resolvePostLoginDestination('SUPER_ADMIN', '?returnTo=https%3A%2F%2Fevil.com');
      expect(adminExternal.path).toBe('/erp/cutting');
      expect(adminExternal.path).not.toContain('evil.com');
    });
  });

  // ── F-02: Customer PII Removal from Public Frontend ──────────────────────
  describe('F-02: Customer PII Removed from Public JavaScript', () => {
    it('exports an empty INITIAL_CUSTOMERS array with zero bundled PII', () => {
      expect(Array.isArray(INITIAL_CUSTOMERS)).toBe(true);
      expect(INITIAL_CUSTOMERS.length).toBe(0);
    });

    it('does not import initialCustomers.json in frontend source files', () => {
      const initialCustomersTs = fs.readFileSync(
        path.resolve(process.cwd(), 'src/data/initialCustomers.ts'),
        'utf8'
      );
      const orderContextTsx = fs.readFileSync(
        path.resolve(process.cwd(), 'src/context/OrderContext.tsx'),
        'utf8'
      );
      expect(initialCustomersTs).not.toContain('initialCustomers.json');
      expect(orderContextTsx).not.toContain('initialCustomers');
    });
  });

  // ── F-03: Tailor PUT & DELETE Security ───────────────────────────────────
  describe('F-03: Tailor PUT and DELETE Endpoints Protected', () => {
    it('returns 401 when unauthenticated', async () => {
      const putRes = await request(app).put('/api/tailors/TLR-001').send({ name: 'Test' });
      const delRes = await request(app).delete('/api/tailors/TLR-001');
      expect(putRes.status).toBe(401);
      expect(delRes.status).toBe(401);
    });

    it('returns 401 for an invalid session cookie', async () => {
      const putRes = await request(app)
        .put('/api/tailors/TLR-001')
        .set('Cookie', `${SESSION_COOKIE_NAME}=invalid.jwt.token`)
        .send({ name: 'Test' });
      const delRes = await request(app)
        .delete('/api/tailors/TLR-001')
        .set('Cookie', `${SESSION_COOKIE_NAME}=invalid.jwt.token`);
      expect(putRes.status).toBe(401);
      expect(delRes.status).toBe(401);
    });

    it('returns 403 for authenticated users without required role/permissions', async () => {
      const customerCookie = makeAuthCookie('CUSTOMER');
      const frontDeskCookie = makeAuthCookie('FRONT_DESK');
      const cuttingCookie = makeAuthCookie('CUTTING');

      const putCust = await request(app)
        .put('/api/tailors/TLR-001')
        .set('Cookie', customerCookie)
        .send({ name: 'Unauthorized' });
      expect(putCust.status).toBe(403);

      const putFrontDesk = await request(app)
        .put('/api/tailors/TLR-001')
        .set('Cookie', frontDeskCookie)
        .send({ name: 'No Production Perm' });
      expect(putFrontDesk.status).toBe(403);

      const delCutting = await request(app)
        .delete('/api/tailors/TLR-001')
        .set('Cookie', cuttingCookie);
      expect(delCutting.status).toBe(403);
    });
  });

  // ── F-07: Catalog Uploads Migrated to MySQL Binary Storage ─────────────
  describe('F-07: Catalog Uploads Use MySQL Binary Storage (No Disk Storage)', () => {
    it('does not use multer.diskStorage or public/uploads/catalog in erpRoutes.ts', () => {
      const erpRoutesSrc = fs.readFileSync(
        path.resolve(process.cwd(), 'server/routes/erpRoutes.ts'),
        'utf8'
      );
      expect(erpRoutesSrc).not.toContain('multer.diskStorage');
      expect(erpRoutesSrc).not.toContain("uploads', 'catalog'");
      expect(erpRoutesSrc).toContain('multer.memoryStorage()');
      expect(erpRoutesSrc).toContain('saveBinaryImageToStorage');
    });

    it('rejects unauthenticated and non-staff catalog upload requests', async () => {
      const unauthRes = await request(app).post('/api/catalog/upload');
      expect(unauthRes.status).toBe(401);

      const custRes = await request(app)
        .post('/api/catalog/upload')
        .set('Cookie', makeAuthCookie('CUSTOMER'));
      expect(custRes.status).toBe(403);
    });

    it('validates actual image magic bytes and rejects spoofed payloads', () => {
      const fakeText = Buffer.from('not-an-image-payload-12345');
      expect(detectImageMimeFromBytes(fakeText)).toBeNull();

      const validPngHeader = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      ]);
      expect(detectImageMimeFromBytes(validPngHeader)).toBe('image/png');
    });
  });

  // ── F-08: Public Health Endpoint Sanitisation ────────────────────────────
  describe('F-08: Public Health Endpoint Sanitisation', () => {
    it('returns minimal safe payload without DB credentials, hostnames, or X-Powered-By', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(typeof res.body.timestamp).toBe('string');
      expect(res.body.database).toBeUndefined();
      expect(res.headers['x-powered-by']).toBeUndefined();

      const serialized = JSON.stringify(res.body);
      expect(serialized).not.toContain('MySQL+srv');
      expect(serialized).not.toContain('cluster0');
      expect(serialized).not.toContain('uriMasked');
      expect(serialized).not.toContain('db_user');
    });

    it('protects /api/health/diagnostics behind admin authentication and redacts sensitive fields', async () => {
      const unauth = await request(app).get('/api/health/diagnostics');
      expect(unauth.status).toBe(401);

      const nonAdmin = await request(app)
        .get('/api/health/diagnostics')
        .set('Cookie', makeAuthCookie('FRONT_DESK'));
      expect(nonAdmin.status).toBe(403);

      const adminRes = await request(app)
        .get('/api/health/diagnostics')
        .set('Cookie', makeAuthCookie('SUPER_ADMIN'));
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.database).toBeDefined();
      expect(adminRes.body.database.uriMasked).toBeUndefined();
      expect(adminRes.body.database.host).toBeUndefined();
    });
  });
});
