import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken, hashPassword } from '../server/middleware/auth';
import { buildEmptyPermissionMatrix } from '../server/services/workerAuthService';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments')
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe.skipIf(!hasIsolatedTestDb)('Master Security Remediation & Regression Suite', () => {
  const runId = crypto.randomBytes(3).toString('hex');
  const workerId = `USR-SEC-WRK-${runId}`;
  const adminId = `USR-SEC-ADM-${runId}`;
  let workerToken = '';
  let adminToken = '';

  beforeAll(async () => {
    setTestDatabaseReadyOverride(true);
    const prisma = getPrisma();

    await prisma.role.upsert({
      where: { code: 'STITCHING' },
      create: { code: 'STITCHING', displayName: 'Stitching', description: 'Stitching role' },
      update: {},
    });
    await prisma.role.upsert({
      where: { code: 'SUPER_ADMIN' },
      create: { code: 'SUPER_ADMIN', displayName: 'Super Admin', description: 'Super Admin role' },
      update: {},
    });

    const pwHash = await hashPassword('SecTest#1234');
    await prisma.staffUser.create({
      data: {
        userId: workerId,
        username: `sec.worker.${runId}@example.invalid`,
        email: `sec.worker.${runId}@example.invalid`,
        fullName: 'Security Test Worker',
        passwordHash: pwHash,
        roleCode: 'STITCHING',
        isActive: true,
        tokenVersion: 1,
      },
    });
    await prisma.staffUser.create({
      data: {
        userId: adminId,
        username: `sec.admin.${runId}@example.invalid`,
        email: `sec.admin.${runId}@example.invalid`,
        fullName: 'Security Test Admin',
        passwordHash: pwHash,
        roleCode: 'SUPER_ADMIN',
        isActive: true,
        tokenVersion: 1,
      },
    });

    const restrictedMatrix = buildEmptyPermissionMatrix();
    restrictedMatrix.STITCHING_DEPT = { view: true, create: false, edit: false, delete: false, approve: false, export: false };
    await prisma.siteContent.upsert({
      where: { key: `WORKER_PROF_${workerId}` },
      create: {
        key: `WORKER_PROF_${workerId}`,
        section: 'WORKER_AUTH_PROFILE',
        title: 'Security Worker Profile',
        dataJson: {
          userId: workerId,
          email: `sec.worker.${runId}@example.invalid`,
          fullName: 'Security Test Worker',
          phone: '',
          department: 'Stitching',
          employeeId: `EMP-SEC-${runId}`,
          roleCode: 'STITCHING',
          accountStatus: 'ACTIVE',
          emailVerified: true,
          tabPermissions: restrictedMatrix,
          permissionHistory: [],
        },
        updatedBy: 'TEST',
      },
      update: {},
    });

    workerToken = signAuthToken({
      userId: workerId,
      username: `sec.worker.${runId}@example.invalid`,
      email: `sec.worker.${runId}@example.invalid`,
      fullName: 'Security Test Worker',
      role: 'STITCHING',
      branchIds: ['BR-001'],
      tokenVersion: 1,
    });
    adminToken = signAuthToken({
      userId: adminId,
      username: `sec.admin.${runId}@example.invalid`,
      email: `sec.admin.${runId}@example.invalid`,
      fullName: 'Security Test Admin',
      role: 'SUPER_ADMIN',
      branchIds: ['BR-001'],
      tokenVersion: 1,
    });
  });

  afterAll(async () => {
    const prisma = getPrisma();
    await prisma.siteContent.deleteMany({ where: { key: `WORKER_PROF_${workerId}` } }).catch(() => {});
    await prisma.staffUser.deleteMany({ where: { userId: { in: [workerId, adminId] } } }).catch(() => {});
    await disconnectPrisma();
  });

  it('VULN-001: Blocks restricted worker from /api/erp/activity-logs and /api/erp/automation/status (403); allows Super Admin (200)', async () => {
    const logsDenied = await request(app).get('/api/erp/activity-logs').set('Authorization', `Bearer ${workerToken}`);
    expect(logsDenied.status).toBe(403);

    const autoDenied = await request(app).get('/api/erp/automation/status').set('Authorization', `Bearer ${workerToken}`);
    expect(autoDenied.status).toBe(403);

    const logsAllowed = await request(app).get('/api/erp/activity-logs').set('Authorization', `Bearer ${adminToken}`);
    expect(logsAllowed.status).toBe(200);

    const autoAllowed = await request(app).get('/api/erp/automation/status').set('Authorization', `Bearer ${adminToken}`);
    expect(autoAllowed.status).toBe(200);
  });

  it('VULN-002: Blocks worker without ORDERS permission from billing lifecycle endpoints (403)', async () => {
    const getBilling = await request(app)
      .get('/api/orders/ORD-NONEXISTENT/billing-lifecycle')
      .set('Authorization', `Bearer ${workerToken}`);
    expect(getBilling.status).toBe(403);

    const addWork = await request(app)
      .post('/api/orders/ORD-NONEXISTENT/billing/additional-work')
      .set('Authorization', `Bearer ${workerToken}`)
      .send({ description: 'Unauthorized charge', additionalCharge: 500 });
    expect(addWork.status).toBe(403);
  });

  it('VULN-003 & VULN-005: Enforces 64KB auth payload limit (413) and bounded payment limit', async () => {
    const largeRes = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: 'oversize@example.invalid', password: 'x', padding: 'A'.repeat(70000) });
    expect(largeRes.status).toBe(413);

    const paymentsRes = await request(app)
      .get('/api/payments?limit=5')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(paymentsRes.status).toBe(200);
    expect(Array.isArray(paymentsRes.body)).toBe(true);
    expect(paymentsRes.body.length).toBeLessThanOrEqual(5);
  });

  it('Passive Security Headers, Cache-Control & Injection Resilience', async () => {
    const pub = await request(app).get('/api/public/homepage');
    expect(pub.status).toBe(200);
    expect(pub.headers['x-content-type-options']).toBe('nosniff');
    expect(pub.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(pub.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(pub.headers['x-powered-by']).toBeUndefined();

    const sqli = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: "' OR 1=1 --", password: 'x' });
    expect(sqli.status).toBe(400);

    const traversal = await request(app).get('/api/media/..%2f..%2fpackage.json');
    expect([400, 403, 404]).toContain(traversal.status);
  });
});
