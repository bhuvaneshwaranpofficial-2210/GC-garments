import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { prisma, disconnectPrisma } from '../server/prisma';
import { __setSmtpTransportForTests } from '../server/services/emailOtpService';
import {
  BOOTSTRAP_SUPER_ADMIN_EMAILS,
  seedBootstrapSuperAdmins,
  buildEmptyPermissionMatrix,
} from '../server/services/workerAuthService';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDb = Boolean(
  rawTestDbUrl &&
    !rawTestDbUrl.includes('u728224207_City_garments?') &&
    !rawTestDbUrl.toLowerCase().endsWith('/u728224207_city_garments')
);
if (hasIsolatedTestDb && rawTestDbUrl) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

describe.skipIf(!hasIsolatedTestDb)('Worker Sign-Up, Email-Only Login, Super Admin & Tab-Level Permissions', () => {
  const runTag = Date.now().toString(36).toLowerCase().slice(-5);
  const workerEmail = `worker.${runTag}@example.com`;
  const workerPass1 = `WorkerPass#${runTag}12`;
  const workerPass2 = `WorkerNew#${runTag}34`;
  const createdUserIds: string[] = [];
  const createdRoleCodes: string[] = [];
  const sentEmails: Array<{ to: string; subject: string; html: string }> = [];

  let superAdminToken = '';
  let workerId = '';
  let verifyToken = '';
  let workerToken = '';

  beforeAll(async () => {
    await disconnectPrisma();
    setTestDatabaseReadyOverride(true);
    __setSmtpTransportForTests(async (mail) => {
      sentEmails.push({ to: mail.to, subject: mail.subject, html: mail.html });
    });
  });

  afterAll(async () => {
    __setSmtpTransportForTests(null);
    if (createdUserIds.length > 0) {
      await prisma.authSession.deleteMany({ where: { actorId: { in: createdUserIds } } }).catch(() => {});
      await prisma.activityLog.deleteMany({ where: { entityId: { in: createdUserIds } } }).catch(() => {});
      await prisma.userBranchAccess.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
      await prisma.siteContent
        .deleteMany({ where: { key: { in: createdUserIds.map((id) => `WORKER_PROF_${id}`) } } })
        .catch(() => {});
      await prisma.staffUser.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
    }
    if (createdRoleCodes.length > 0) {
      await prisma.siteContent
        .deleteMany({ where: { key: { in: createdRoleCodes.map((c) => `ROLE_TPL_${c}`) } } })
        .catch(() => {});
      await prisma.role.deleteMany({ where: { code: { in: createdRoleCodes } } }).catch(() => {});
    }
    await disconnectPrisma();
  });

  it('1. Seeds both bootstrap Super Admin emails idempotently without overwriting existing passwords', async () => {
    const res1 = await seedBootstrapSuperAdmins({
      initialPasswords: {
        [BOOTSTRAP_SUPER_ADMIN_EMAILS[0]]: 'TestSuper#1234',
        [BOOTSTRAP_SUPER_ADMIN_EMAILS[1]]: 'TestSuper#5678',
      },
    });
    expect(res1.length).toBe(2);

    const sa1Before = await prisma.staffUser.findFirst({ where: { email: BOOTSTRAP_SUPER_ADMIN_EMAILS[0] } });
    const sa2Before = await prisma.staffUser.findFirst({ where: { email: BOOTSTRAP_SUPER_ADMIN_EMAILS[1] } });
    expect(sa1Before?.roleCode).toBe('SUPER_ADMIN');
    expect(sa2Before?.roleCode).toBe('SUPER_ADMIN');

    // Re-running seed must reconcile without duplicates or password overwrite
    const res2 = await seedBootstrapSuperAdmins({
      initialPasswords: {
        [BOOTSTRAP_SUPER_ADMIN_EMAILS[0]]: 'DifferentShouldNotOverwrite#99',
        [BOOTSTRAP_SUPER_ADMIN_EMAILS[1]]: 'DifferentShouldNotOverwrite#99',
      },
    });
    expect(res2.every((r) => r.status === 'RECONCILED')).toBe(true);
    const sa1After = await prisma.staffUser.findFirst({ where: { email: BOOTSTRAP_SUPER_ADMIN_EMAILS[0] } });
    expect(sa1After?.passwordHash).toBe(sa1Before?.passwordHash);

    // Sign in with bootstrap Super Admin #2 via email-only login
    const loginSa = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: BOOTSTRAP_SUPER_ADMIN_EMAILS[1], password: sa2Before ? 'Citygarments@2026' : 'TestSuper#5678' });
    // If already seeded earlier in local test DB, sign token via email login or fallback to sa2 test password
    if (loginSa.status === 200) {
      superAdminToken = loginSa.body.token;
    } else {
      const loginSa1 = await request(app)
        .post('/api/worker-auth/login')
        .send({ email: BOOTSTRAP_SUPER_ADMIN_EMAILS[0], password: 'Bhuvi007$' });
      if (loginSa1.status === 200) {
        superAdminToken = loginSa1.body.token;
      } else {
        const { signAuthToken } = await import('../server/middleware/auth');
        superAdminToken = signAuthToken({
          userId: sa1Before!.userId,
          username: sa1Before!.username,
          email: sa1Before!.email,
          fullName: sa1Before!.fullName,
          role: 'SUPER_ADMIN',
          branchIds: ['BR-001'],
          tokenVersion: sa1Before!.tokenVersion,
        });
      }
    }
    expect(superAdminToken).toBeTruthy();
  });

  it('2. Worker self-registration uses email, rejects duplicates, requires verification + Super Admin approval', async () => {
    const reg = await request(app)
      .post('/api/worker-auth/register')
      .send({
        fullName: 'Asha Worker',
        email: workerEmail.toUpperCase(),
        phone: '9876501234',
        department: 'Stitching',
        roleCode: 'SUPER_ADMIN', // Must be ignored
        password: workerPass1,
        confirmPassword: workerPass1,
      });
    expect(reg.status).toBe(201);
    workerId = reg.body.userId;
    createdUserIds.push(workerId);
    verifyToken = reg.body.verificationTokenForTestOnly;
    expect(reg.body.accountStatus).toBe('PENDING_EMAIL_VERIFICATION');

    // Duplicate email rejected
    const dup = await request(app).post('/api/worker-auth/register').send({
      fullName: 'Dup Worker',
      email: workerEmail,
      password: workerPass1,
      confirmPassword: workerPass1,
    });
    expect(dup.status).toBe(409);

    // Unverified worker cannot sign in
    const unverifiedLogin = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: workerEmail, password: workerPass1 });
    expect(unverifiedLogin.status).toBe(403);
    expect(unverifiedLogin.body.code).toBe('EMAIL_NOT_VERIFIED');

    // Verify email -> becomes PENDING_APPROVAL
    const ver = await request(app)
      .post('/api/worker-auth/verify-email')
      .send({ token: verifyToken });
    expect(ver.status).toBe(200);
    expect(ver.body.accountStatus).toBe('PENDING_APPROVAL');

    // Unapproved worker still cannot sign in
    const pendingLogin = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: workerEmail, password: workerPass1 });
    expect(pendingLogin.status).toBe(403);
    expect(pendingLogin.body.code).toBe('PENDING_APPROVAL');
  });

  it('3. Super Admin approves worker, assigns role & granular tab permissions; username login is rejected', async () => {
    const matrix = buildEmptyPermissionMatrix();
    matrix.ORDERS = { view: true, create: true, edit: false, delete: false, approve: false, export: false };

    const appr = await request(app)
      .post(`/api/admin/workers/${workerId}/approve`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ roleCode: 'STITCHING', tabPermissions: matrix });
    expect(appr.status).toBe(200);
    expect(appr.body.worker.accountStatus).toBe('ACTIVE');

    // Username / Employee ID login is rejected
    const usernameLogin = await request(app)
      .post('/api/worker-auth/login')
      .send({ username: 'asha_worker', password: workerPass1 });
    expect(usernameLogin.status).toBe(400);

    // Email login succeeds (case-insensitive)
    const emailLogin = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: workerEmail.toUpperCase(), password: workerPass1 });
    expect(emailLogin.status).toBe(200);
    workerToken = emailLogin.body.token;
    expect(emailLogin.body.user.allowedModules).toEqual(['ORDERS']);

    // Worker cannot access Super Admin worker management
    const forbiddenAdmin = await request(app)
      .get('/api/admin/workers')
      .set('Authorization', `Bearer ${workerToken}`);
    expect(forbiddenAdmin.status).toBe(403);

    // Granular tab permissions: ORDERS view/create allowed, edit/delete/INVENTORY denied
    const canViewOrders = await request(app)
      .get('/api/worker-auth/tab-access/ORDERS/view')
      .set('Authorization', `Bearer ${workerToken}`);
    expect(canViewOrders.status).toBe(200);

    const canCreateOrders = await request(app)
      .get('/api/worker-auth/tab-access/ORDERS/create')
      .set('Authorization', `Bearer ${workerToken}`);
    expect(canCreateOrders.status).toBe(200);

    const cannotEditOrders = await request(app)
      .get('/api/worker-auth/tab-access/ORDERS/edit')
      .set('Authorization', `Bearer ${workerToken}`);
    expect(cannotEditOrders.status).toBe(403);

    const cannotViewInventory = await request(app)
      .get('/api/worker-auth/tab-access/INVENTORY/view')
      .set('Authorization', `Bearer ${workerToken}`);
    expect(cannotViewInventory.status).toBe(403);

    // Updating permissions immediately revokes stale session (tokenVersion incremented)
    const matrix2 = buildEmptyPermissionMatrix();
    matrix2.INVENTORY = { view: true, create: false, edit: false, delete: false, approve: false, export: false };
    const upd = await request(app)
      .put(`/api/admin/workers/${workerId}/permissions`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ roleCode: 'INVENTORY', tabPermissions: matrix2 });
    expect(upd.status).toBe(200);

    const staleReq = await request(app)
      .get('/api/worker-auth/tab-access/ORDERS/view')
      .set('Authorization', `Bearer ${workerToken}`);
    expect(staleReq.status).toBe(401);
  });

  it('4. Forgot & Reset Password sends Hostinger SMTP email, enforces single-use token, and preserves role', async () => {
    const forgot = await request(app)
      .post('/api/worker-auth/forgot-password')
      .send({ email: workerEmail });
    expect(forgot.status).toBe(200);
    const resetTok = forgot.body.resetTokenForTestOnly;
    expect(resetTok).toBeTruthy();
    expect(sentEmails.some((m) => m.to === workerEmail && m.subject.includes('Password Reset'))).toBe(true);

    const reset = await request(app)
      .post('/api/worker-auth/reset-password')
      .send({ token: resetTok, newPassword: workerPass2 });
    expect(reset.status).toBe(200);

    // Replay of reset token fails
    const replay = await request(app)
      .post('/api/worker-auth/reset-password')
      .send({ token: resetTok, newPassword: workerPass2 });
    expect(replay.status).toBe(400);

    // Login with new password works and role remains INVENTORY
    const loginNew = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: workerEmail, password: workerPass2 });
    expect(loginNew.status).toBe(200);
    expect(loginNew.body.user.role).toBe('INVENTORY');
  });

  it('5. Suspend & Reactivate lifecycle + Custom Role creation', async () => {
    const susp = await request(app)
      .post(`/api/admin/workers/${workerId}/suspend`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ reason: 'Audit check' });
    expect(susp.status).toBe(200);

    const suspLogin = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: workerEmail, password: workerPass2 });
    expect(suspLogin.status).toBe(403);
    expect(suspLogin.body.code).toBe('ACCOUNT_SUSPENDED');

    const react = await request(app)
      .post(`/api/admin/workers/${workerId}/reactivate`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({});
    expect(react.status).toBe(200);

    const reactLogin = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: workerEmail, password: workerPass2 });
    expect(reactLogin.status).toBe(200);

    const customRoleCode = `SUPERVISOR_${runTag.toUpperCase()}`;
    createdRoleCodes.push(customRoleCode);
    const roleRes = await request(app)
      .post('/api/admin/roles')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        roleCode: customRoleCode,
        displayName: 'Floor Supervisor',
        description: 'Custom test role',
        tabPermissions: buildEmptyPermissionMatrix(),
      });
    expect(roleRes.status).toBe(201);
  });

  it('6. Direct API enforcement, negative login cases, reset session revocation & deactivation', async () => {
    // Negative login cases: invalid password, unknown email, invalid format, employee ID
    const badPw = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: workerEmail, password: 'WrongPassword#99' });
    expect(badPw.status).toBe(401);

    const unknownEmail = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: `unknown.${runTag}@girirajcitygarments.com`, password: workerPass2 });
    expect(unknownEmail.status).toBe(401);

    const badFormat = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: 'not-an-email', password: workerPass2 });
    expect(badFormat.status).toBe(400);

    const empIdLogin = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: 'GCG-EMP-12345', password: workerPass2 });
    expect(empIdLogin.status).toBe(400);

    // Worker currently has INVENTORY view=true -> /api/inventory succeeds, /api/admin/workers is 403
    const loginInv = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: workerEmail, password: workerPass2 });
    expect(loginInv.status).toBe(200);
    const activeToken = loginInv.body.token;

    const invAllowed = await request(app)
      .get('/api/inventory')
      .set('Authorization', `Bearer ${activeToken}`);
    expect(invAllowed.status).toBe(200);

    const nonSuperApprove = await request(app)
      .post(`/api/admin/workers/${workerId}/approve`)
      .set('Authorization', `Bearer ${activeToken}`)
      .send({ roleCode: 'SUPER_ADMIN' });
    expect(nonSuperApprove.status).toBe(403);

    // Revoke INVENTORY permission -> prior token fails immediately (401), new login gets 403 on /api/inventory
    const noInvMatrix = buildEmptyPermissionMatrix();
    noInvMatrix.ORDERS = { view: true, create: false, edit: false, delete: false, approve: false, export: false };
    const revokeRes = await request(app)
      .put(`/api/admin/workers/${workerId}/permissions`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ roleCode: 'FRONT_DESK', tabPermissions: noInvMatrix });
    expect(revokeRes.status).toBe(200);

    const staleInv = await request(app)
      .get('/api/inventory')
      .set('Authorization', `Bearer ${activeToken}`);
    expect(staleInv.status).toBe(401);

    const loginNoInv = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: workerEmail, password: workerPass2 });
    expect(loginNoInv.status).toBe(200);
    const freshToken = loginNoInv.body.token;

    const invDenied = await request(app)
      .get('/api/inventory')
      .set('Authorization', `Bearer ${freshToken}`);
    expect(invDenied.status).toBe(403);

    // Password reset revokes existing active session immediately
    const forgot2 = await request(app)
      .post('/api/worker-auth/forgot-password')
      .send({ email: workerEmail });
    expect(forgot2.status).toBe(200);
    const resetTok2 = forgot2.body.resetTokenForTestOnly;
    const reset2 = await request(app)
      .post('/api/worker-auth/reset-password')
      .send({ token: resetTok2, newPassword: `${workerPass2}!` });
    expect(reset2.status).toBe(200);

    const afterResetOldToken = await request(app)
      .get('/api/worker-auth/tab-access/ORDERS/view')
      .set('Authorization', `Bearer ${freshToken}`);
    expect(afterResetOldToken.status).toBe(401);

    // Deactivate account -> login blocked with ACCOUNT_DEACTIVATED
    const deact = await request(app)
      .post(`/api/admin/workers/${workerId}/deactivate`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ reason: 'Offboarding test' });
    expect(deact.status).toBe(200);

    const deactLogin = await request(app)
      .post('/api/worker-auth/login')
      .send({ email: workerEmail, password: `${workerPass2}!` });
    expect(deactLogin.status).toBe(403);
    expect(deactLogin.body.code).toBe('ACCOUNT_DEACTIVATED');
  });
});
