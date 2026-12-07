import crypto from 'crypto';
import { getPrisma } from '../prisma';
import { hashPassword, verifyPassword, ROLE_PERMISSIONS } from '../middleware/auth';
import { UserRole } from '../types/domain';
import {
  renderBrandedEmailHtml,
  sendSmtpMail,
  validateStrongPassword,
} from './emailOtpService';
import { revokeAllActorSessions } from './authSessionService';

export const BOOTSTRAP_SUPER_ADMIN_EMAILS = [
  'boganbhuvanesh2213@gmail.com',
  'girirajcitygatments@gmail.com',
] as const;

export const ERP_TAB_KEYS = [
  'OVERVIEW',
  'FRONT_DESK',
  'CUSTOMERS',
  'ORDERS',
  'ONLINE_ORDERS',
  'INCOMING_COMMERCE',
  'CUTTING_DEPT',
  'STITCHING_DEPT',
  'QC_DEPT',
  'DISPATCH_DEPT',
  'INVENTORY',
  'TAILORS',
  'ECOMMERCE',
  'WEBSITE_MANAGEMENT',
  'ACCOUNTS',
  'CUSTOMER_COMMUNICATION',
  'REPORTS',
  'WORKER_MANAGEMENT',
  'SETTINGS',
] as const;

export type ErpTabKey = (typeof ERP_TAB_KEYS)[number];
export type TabActionKey = 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'export';

export interface TabActionPermissions {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  approve: boolean;
  export: boolean;
}

export type TabPermissionMatrix = Record<string, TabActionPermissions>;

export type WorkerAccountStatus =
  | 'PENDING_EMAIL_VERIFICATION'
  | 'PENDING_APPROVAL'
  | 'ACTIVE'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'DEACTIVATED';

export interface WorkerProfileData {
  userId: string;
  email: string;
  fullName: string;
  phone: string;
  department: string;
  employeeId: string;
  roleCode: string;
  accountStatus: WorkerAccountStatus;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  suspendedReason: string | null;
  isBootstrapSuperAdmin: boolean;
  tabPermissions: TabPermissionMatrix;
  permissionHistory: Array<{
    id: string;
    actor: string;
    timestamp: string;
    action: string;
    previousRole?: string;
    newRole?: string;
    details: string;
  }>;
  verificationTokenHash?: string | null;
  verificationTokenExpiresAt?: string | null;
  resetTokenHash?: string | null;
  resetTokenExpiresAt?: string | null;
  activationTokenHash?: string | null;
  activationTokenExpiresAt?: string | null;
}

export class WorkerAuthError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = 'WORKER_AUTH_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function normalizeWorkerEmail(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeWorkerEmail(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function sha256(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generateSecureToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

function emptyTabPerm(): TabActionPermissions {
  return { view: false, create: false, edit: false, delete: false, approve: false, export: false };
}

function fullTabPerm(): TabActionPermissions {
  return { view: true, create: true, edit: true, delete: true, approve: true, export: true };
}

export function buildEmptyPermissionMatrix(): TabPermissionMatrix {
  const m: TabPermissionMatrix = {};
  for (const k of ERP_TAB_KEYS) m[k] = emptyTabPerm();
  return m;
}

const DEFAULT_ROLE_TABS: Record<string, ErpTabKey[]> = {
  SUPER_ADMIN: [...ERP_TAB_KEYS],
  OWNER: [...ERP_TAB_KEYS],
  BRANCH_MANAGER: ERP_TAB_KEYS.filter((k) => k !== 'WORKER_MANAGEMENT' && k !== 'SETTINGS'),
  FRONT_DESK: ['CUSTOMERS', 'FRONT_DESK', 'ORDERS', 'CUSTOMER_COMMUNICATION'],
  CUTTING: ['CUTTING_DEPT', 'INCOMING_COMMERCE', 'OVERVIEW', 'ORDERS'],
  STITCHING: ['STITCHING_DEPT', 'INCOMING_COMMERCE'],
  QC: ['QC_DEPT', 'INCOMING_COMMERCE'],
  DISPATCH: ['DISPATCH_DEPT', 'INCOMING_COMMERCE'],
  ACCOUNTS: ['ACCOUNTS', 'ORDERS', 'REPORTS'],
  INVENTORY: ['INVENTORY'],
};

export function buildDefaultMatrixForRole(roleCode: string): TabPermissionMatrix {
  const upper = String(roleCode || '').toUpperCase();
  if (upper === 'SUPER_ADMIN' || upper === 'OWNER') {
    const m: TabPermissionMatrix = {};
    for (const k of ERP_TAB_KEYS) m[k] = fullTabPerm();
    return m;
  }
  const rolePerm = ROLE_PERMISSIONS[upper as UserRole] || ROLE_PERMISSIONS.FRONT_DESK;
  const allowedTabs = new Set(DEFAULT_ROLE_TABS[upper] || []);
  const m: TabPermissionMatrix = {};
  for (const k of ERP_TAB_KEYS) {
    if (allowedTabs.has(k)) {
      m[k] = {
        view: true,
        create: Boolean(rolePerm.create),
        edit: Boolean(rolePerm.update),
        delete: Boolean(rolePerm.deleteArchive),
        approve: Boolean(rolePerm.approve),
        export: Boolean(rolePerm.export),
      };
    } else {
      m[k] = emptyTabPerm();
    }
  }
  return m;
}

function profileKey(userId: string): string {
  return `WORKER_PROF_${userId}`;
}

function roleTemplateKey(roleCode: string): string {
  return `ROLE_TPL_${roleCode.toUpperCase()}`;
}

export function extractAllowedModules(matrix: TabPermissionMatrix): string[] {
  return ERP_TAB_KEYS.filter((k) => Boolean(matrix?.[k]?.view));
}

async function ensureRoleRow(roleCode: string, displayName?: string, description?: string) {
  const prisma = getPrisma();
  const code = roleCode.toUpperCase().slice(0, 32);
  await prisma.role.upsert({
    where: { code },
    create: {
      code,
      displayName: displayName || code.replace(/_/g, ' '),
      description: description || `${code} ERP role`,
    },
    update: {},
  });
}

async function loadProfile(userId: string): Promise<WorkerProfileData | null> {
  const prisma = getPrisma();
  const row = await prisma.siteContent.findUnique({ where: { key: profileKey(userId) } });
  if (!row?.dataJson || typeof row.dataJson !== 'object') return null;
  return row.dataJson as unknown as WorkerProfileData;
}

async function saveProfile(profile: WorkerProfileData, updatedBy = 'SYSTEM') {
  const prisma = getPrisma();
  await prisma.siteContent.upsert({
    where: { key: profileKey(profile.userId) },
    create: {
      key: profileKey(profile.userId),
      section: 'WORKER_AUTH_PROFILE',
      title: `Worker Profile ${profile.email}`,
      dataJson: profile as any,
      updatedBy,
    },
    update: {
      title: `Worker Profile ${profile.email}`,
      dataJson: profile as any,
      updatedBy,
    },
  });
}

async function writeAudit(params: {
  actorId?: string | null;
  actorName: string;
  actorRole: string;
  entityId: string;
  action: string;
  details: Record<string, any>;
}) {
  const prisma = getPrisma();
  const actorExists = params.actorId
    ? await prisma.staffUser.findUnique({ where: { userId: params.actorId }, select: { userId: true } })
    : null;
  await prisma.activityLog
    .create({
      data: {
        actorId: actorExists ? actorExists.userId : null,
        actorName: params.actorName.slice(0, 120),
        actorRole: params.actorRole.slice(0, 32),
        branchId: 'BR-001',
        entityType: 'WORKER_AUTH',
        entityId: params.entityId.slice(0, 64),
        action: params.action.slice(0, 48),
        detailsJson: params.details,
      },
    })
    .catch(() => {});
}

export async function getWorkerEffectivePermissions(userId: string, roleCode: string): Promise<{
  tabPermissions: TabPermissionMatrix;
  allowedModules: string[];
  accountStatus: WorkerAccountStatus;
  emailVerified: boolean;
}> {
  const upperRole = String(roleCode || '').toUpperCase();
  const prof = await loadProfile(userId);
  if (upperRole === 'SUPER_ADMIN') {
    const full = buildDefaultMatrixForRole('SUPER_ADMIN');
    return {
      tabPermissions: full,
      allowedModules: [...ERP_TAB_KEYS],
      accountStatus: prof?.accountStatus || 'ACTIVE',
      emailVerified: prof?.emailVerified ?? true,
    };
  }
  if (prof?.tabPermissions) {
    return {
      tabPermissions: prof.tabPermissions,
      allowedModules: extractAllowedModules(prof.tabPermissions),
      accountStatus: prof.accountStatus,
      emailVerified: prof.emailVerified,
    };
  }
  const def = buildDefaultMatrixForRole(upperRole);
  return {
    tabPermissions: def,
    allowedModules: extractAllowedModules(def),
    accountStatus: 'ACTIVE',
    emailVerified: true,
  };
}

/**
 * Idempotent bootstrap of the two authorized Super Admin email accounts.
 * Never hard-codes passwords in source; reads optional initial password from
 * BOOTSTRAP_SUPER_ADMIN_1_PASSWORD / BOOTSTRAP_SUPER_ADMIN_2_PASSWORD env vars,
 * otherwise sends a single-use hashed activation link via Hostinger SMTP.
 * Never overwrites existing passwords on repeat runs.
 */
export async function seedBootstrapSuperAdmins(options?: {
  baseUrl?: string;
  initialPasswords?: Record<string, string | undefined>;
}): Promise<Array<{ email: string; userId: string; status: 'CREATED' | 'RECONCILED'; activationEmailed: boolean }>> {
  const prisma = getPrisma();
  await ensureRoleRow('SUPER_ADMIN', 'Super Admin', 'Full Giriraj City Garments ERP Administrator');
  await prisma.branch.upsert({
    where: { branchId: 'BR-001' },
    create: { branchId: 'BR-001', name: 'Main Boutique', status: 'ACTIVE' },
    update: {},
  });

  const envPwMap: Record<string, string | undefined> = {
    [BOOTSTRAP_SUPER_ADMIN_EMAILS[0]]:
      options?.initialPasswords?.[BOOTSTRAP_SUPER_ADMIN_EMAILS[0]] || process.env.BOOTSTRAP_SUPER_ADMIN_1_PASSWORD,
    [BOOTSTRAP_SUPER_ADMIN_EMAILS[1]]:
      options?.initialPasswords?.[BOOTSTRAP_SUPER_ADMIN_EMAILS[1]] || process.env.BOOTSTRAP_SUPER_ADMIN_2_PASSWORD,
  };

  const results: Array<{ email: string; userId: string; status: 'CREATED' | 'RECONCILED'; activationEmailed: boolean }> = [];

  for (let i = 0; i < BOOTSTRAP_SUPER_ADMIN_EMAILS.length; i++) {
    const email = normalizeWorkerEmail(BOOTSTRAP_SUPER_ADMIN_EMAILS[i]);
    if (!isValidEmail(email)) {
      throw new WorkerAuthError(400, `Invalid bootstrap Super Admin email: ${email}`);
    }

    const existing = await prisma.staffUser.findFirst({
      where: { email },
    });

    const initialPassword = envPwMap[email];
    const nowIso = new Date().toISOString();

    if (existing) {
      // Preserve existing passwordHash & personal info; reconcile role & active status
      await prisma.staffUser.update({
        where: { userId: existing.userId },
        data: {
          roleCode: 'SUPER_ADMIN',
          isActive: true,
        },
      });
      await prisma.userBranchAccess.upsert({
        where: { userId_branchId: { userId: existing.userId, branchId: 'BR-001' } },
        create: { userId: existing.userId, branchId: 'BR-001' },
        update: {},
      });
      const existingProf = await loadProfile(existing.userId);
      const prof: WorkerProfileData = {
        userId: existing.userId,
        email,
        fullName: existing.fullName,
        phone: existing.phone || existingProf?.phone || '',
        department: existingProf?.department || 'Administration',
        employeeId: existingProf?.employeeId || `EMP-SA-0${i + 1}`,
        roleCode: 'SUPER_ADMIN',
        accountStatus: 'ACTIVE',
        emailVerified: true,
        emailVerifiedAt: existingProf?.emailVerifiedAt || nowIso,
        approvedBy: existingProf?.approvedBy || 'SYSTEM_BOOTSTRAP',
        approvedAt: existingProf?.approvedAt || nowIso,
        rejectionReason: null,
        suspendedReason: null,
        isBootstrapSuperAdmin: true,
        tabPermissions: buildDefaultMatrixForRole('SUPER_ADMIN'),
        permissionHistory: existingProf?.permissionHistory || [],
        activationTokenHash: existingProf?.activationTokenHash || null,
        activationTokenExpiresAt: existingProf?.activationTokenExpiresAt || null,
      };
      await saveProfile(prof, 'SYSTEM_BOOTSTRAP');
      results.push({ email, userId: existing.userId, status: 'RECONCILED', activationEmailed: false });
      continue;
    }

    const userId = `USR-SA-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const hasInitialPassword = Boolean(initialPassword && initialPassword.trim().length > 0);
    const passwordHash = hasInitialPassword
      ? await hashPassword(initialPassword!.trim())
      : await hashPassword(crypto.randomBytes(32).toString('hex'));

    let activationToken: string | null = null;
    let activationHash: string | null = null;
    let activationExp: string | null = null;
    if (!hasInitialPassword) {
      activationToken = generateSecureToken();
      activationHash = sha256(activationToken);
      activationExp = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    }

    await prisma.staffUser.create({
      data: {
        userId,
        username: email,
        fullName: i === 0 ? 'Bhuvanesh (Super Admin)' : 'Giriraj City Garments (Super Admin)',
        email,
        phone: '',
        passwordHash,
        roleCode: 'SUPER_ADMIN',
        isActive: true,
        tokenVersion: 1,
      },
    });
    await prisma.userBranchAccess.create({
      data: { userId, branchId: 'BR-001' },
    });

    const prof: WorkerProfileData = {
      userId,
      email,
      fullName: i === 0 ? 'Bhuvanesh (Super Admin)' : 'Giriraj City Garments (Super Admin)',
      phone: '',
      department: 'Administration',
      employeeId: `EMP-SA-0${i + 1}`,
      roleCode: 'SUPER_ADMIN',
      accountStatus: 'ACTIVE',
      emailVerified: true,
      emailVerifiedAt: nowIso,
      approvedBy: 'SYSTEM_BOOTSTRAP',
      approvedAt: nowIso,
      rejectionReason: null,
      suspendedReason: null,
      isBootstrapSuperAdmin: true,
      tabPermissions: buildDefaultMatrixForRole('SUPER_ADMIN'),
      permissionHistory: [
        {
          id: `PH-${Date.now()}`,
          actor: 'SYSTEM_BOOTSTRAP',
          timestamp: nowIso,
          action: 'BOOTSTRAP_SUPER_ADMIN_CREATED',
          newRole: 'SUPER_ADMIN',
          details: 'Bootstrap Super Admin initialized.',
        },
      ],
      activationTokenHash: activationHash,
      activationTokenExpiresAt: activationExp,
    };
    await saveProfile(prof, 'SYSTEM_BOOTSTRAP');

    let activationEmailed = false;
    if (activationToken) {
      const base = options?.baseUrl || process.env.APP_BASE_URL || 'https://girirajcitygarments.com';
      const link = `${base}/admin?workerAction=activate&token=${encodeURIComponent(activationToken)}`;
      const mail = await sendSmtpMail({
        to: email,
        subject: 'Giriraj City Garments ERP — Super Admin Account Activation',
        html: renderBrandedEmailHtml({
          title: 'Super Admin Account Activation',
          greeting: `Hello ${prof.fullName},`,
          bodyHtml: `<p>Your Super Admin account has been provisioned. Click below to set your password (valid for 24 hours):</p>
            <p><a href="${link}" style="display:inline-block;padding:10px 18px;background:#2B211E;color:#fff;text-decoration:none;border-radius:6px;font-weight:700;">Activate Super Admin Account</a></p>`,
        }),
        eventType: 'ADMIN_ACTIVATION',
      });
      activationEmailed = mail.delivered;
    }

    await writeAudit({
      actorName: 'SYSTEM_BOOTSTRAP',
      actorRole: 'SYSTEM',
      entityId: userId,
      action: 'SUPER_ADMIN_SEEDED',
      details: { email, hasInitialPassword, activationEmailed },
    });

    results.push({ email, userId, status: 'CREATED', activationEmailed });
  }

  return results;
}

export async function registerWorkerAccount(input: {
  fullName: string;
  email: string;
  phone?: string;
  department?: string;
  password: string;
  confirmPassword?: string;
  baseUrl?: string;
}) {
  const prisma = getPrisma();
  const fullName = String(input.fullName || '').trim();
  const email = normalizeWorkerEmail(input.email);
  const phone = String(input.phone || '').trim();
  const department = String(input.department || 'General').trim();
  const password = String(input.password || '');

  if (!fullName) throw new WorkerAuthError(400, 'Full name is required.');
  if (!isValidEmail(email)) throw new WorkerAuthError(400, 'Please enter a valid email address.');
  if (input.confirmPassword !== undefined && password !== input.confirmPassword) {
    throw new WorkerAuthError(400, 'Password and confirm password do not match.');
  }
  const pwCheck = validateStrongPassword(password);
  if (!pwCheck.valid) {
    throw new WorkerAuthError(400, `Password policy failed: ${pwCheck.errors.join(' ')}`);
  }

  const existing = await prisma.staffUser.findFirst({
    where: { OR: [{ email }, { username: email }] },
  });
  if (existing) {
    throw new WorkerAuthError(409, 'An account with this email address already exists.', 'EMAIL_EXISTS');
  }

  // Least-privilege default role; public signup can NEVER choose SUPER_ADMIN or privileged role
  await ensureRoleRow('FRONT_DESK', 'Front Desk', 'Default pending worker role');

  const userId = `USR-WRK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const employeeId = `GCG-EMP-${Date.now().toString().slice(-5)}`;
  const passwordHash = await hashPassword(password);
  const verificationToken = generateSecureToken();
  const verificationHash = sha256(verificationToken);
  const verificationExp = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  await prisma.staffUser.create({
    data: {
      userId,
      username: email,
      fullName,
      email,
      phone,
      passwordHash,
      roleCode: 'FRONT_DESK',
      isActive: false,
      tokenVersion: 1,
    },
  });
  await prisma.userBranchAccess.create({
    data: { userId, branchId: 'BR-001' },
  });

  const profile: WorkerProfileData = {
    userId,
    email,
    fullName,
    phone,
    department,
    employeeId,
    roleCode: 'FRONT_DESK',
    accountStatus: 'PENDING_EMAIL_VERIFICATION',
    emailVerified: false,
    emailVerifiedAt: null,
    approvedBy: null,
    approvedAt: null,
    rejectionReason: null,
    suspendedReason: null,
    isBootstrapSuperAdmin: false,
    tabPermissions: buildEmptyPermissionMatrix(),
    permissionHistory: [],
    verificationTokenHash: verificationHash,
    verificationTokenExpiresAt: verificationExp,
  };
  await saveProfile(profile, email);

  const base = input.baseUrl || process.env.APP_BASE_URL || 'https://girirajcitygarments.com';
  const verifyLink = `${base}/admin?workerAction=verify&token=${encodeURIComponent(verificationToken)}`;
  await sendSmtpMail({
    to: email,
    subject: 'Giriraj City Garments ERP — Verify Your Worker Email',
    html: renderBrandedEmailHtml({
      title: 'Verify Your Email Address',
      greeting: `Hello ${fullName},`,
      bodyHtml: `<p>Thank you for registering as a worker with Giriraj City Garments.</p>
        <p>Please verify your email address before your account can be reviewed by the Super Admin:</p>
        <p><a href="${verifyLink}" style="display:inline-block;padding:10px 18px;background:#2B211E;color:#fff;text-decoration:none;border-radius:6px;font-weight:700;">Verify Email</a></p>
        <p style="font-size:12px;color:#706862;">Verification Token: <code>${verificationToken}</code></p>`,
    }),
    eventType: 'WORKER_VERIFY_EMAIL',
  });

  await writeAudit({
    actorId: userId,
    actorName: fullName,
    actorRole: 'PENDING',
    entityId: userId,
    action: 'WORKER_REGISTERED',
    details: { email, department, employeeId, status: 'PENDING_EMAIL_VERIFICATION' },
  });

  return {
    userId,
    email,
    employeeId,
    accountStatus: profile.accountStatus,
    message: 'Registration submitted. Please verify your email address, then await Super Admin approval.',
    // Returned only in test environment so automated tests can verify without email scraping
    ...(process.env.NODE_ENV === 'test' ? { verificationTokenForTestOnly: verificationToken } : {}),
  };
}

export async function verifyWorkerEmailToken(token: string) {
  const prisma = getPrisma();
  const clean = String(token || '').trim();
  if (!clean) throw new WorkerAuthError(400, 'Verification token is required.');
  const hash = sha256(clean);

  const rows = await prisma.siteContent.findMany({ where: { section: 'WORKER_AUTH_PROFILE' } });
  const match = rows.find((r) => (r.dataJson as any)?.verificationTokenHash === hash);
  if (!match) {
    throw new WorkerAuthError(400, 'Invalid or already used verification token.', 'INVALID_TOKEN');
  }

  const prof = match.dataJson as unknown as WorkerProfileData;
  if (prof.verificationTokenExpiresAt && Date.now() > Date.parse(prof.verificationTokenExpiresAt)) {
    throw new WorkerAuthError(400, 'Verification token has expired.', 'TOKEN_EXPIRED');
  }

  const now = new Date().toISOString();
  prof.emailVerified = true;
  prof.emailVerifiedAt = now;
  prof.verificationTokenHash = null;
  prof.verificationTokenExpiresAt = null;
  if (prof.accountStatus === 'PENDING_EMAIL_VERIFICATION') {
    prof.accountStatus = 'PENDING_APPROVAL';
  }
  await saveProfile(prof, prof.email);

  await writeAudit({
    actorId: prof.userId,
    actorName: prof.fullName,
    actorRole: prof.roleCode,
    entityId: prof.userId,
    action: 'WORKER_EMAIL_VERIFIED',
    details: { email: prof.email, accountStatus: prof.accountStatus },
  });

  return {
    ok: true,
    email: prof.email,
    accountStatus: prof.accountStatus,
    message: 'Email verified successfully. Your account is now awaiting Super Admin approval.',
  };
}

export async function authenticateWorkerByEmail(emailRaw: string, passwordRaw: string) {
  const prisma = getPrisma();
  const email = normalizeWorkerEmail(emailRaw);
  const password = String(passwordRaw || '');

  if (!isValidEmail(email)) {
    throw new WorkerAuthError(
      400,
      'Valid email address is required. Username or Employee ID login is disabled.',
      'EMAIL_REQUIRED'
    );
  }
  if (!password) {
    throw new WorkerAuthError(400, 'Password is required.', 'PASSWORD_REQUIRED');
  }

  // Strictly match by email only — never username or employeeId
  const user = await prisma.staffUser.findFirst({
    where: { email },
    include: { branchAccess: true },
  });

  if (!user) {
    await writeAudit({
      actorName: email,
      actorRole: 'UNKNOWN',
      entityId: email,
      action: 'SECURITY_LOGIN_FAILED',
      details: { reason: 'EMAIL_NOT_FOUND' },
    });
    throw new WorkerAuthError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const validPw = await verifyPassword(password, user.passwordHash);
  if (!validPw) {
    await writeAudit({
      actorId: user.userId,
      actorName: user.fullName,
      actorRole: user.roleCode,
      entityId: user.userId,
      action: 'SECURITY_LOGIN_FAILED',
      details: { email, reason: 'INVALID_PASSWORD' },
    });
    throw new WorkerAuthError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const prof = await loadProfile(user.userId);
  if (prof) {
    if (!prof.emailVerified || prof.accountStatus === 'PENDING_EMAIL_VERIFICATION') {
      throw new WorkerAuthError(
        403,
        'Please verify your email address before signing in.',
        'EMAIL_NOT_VERIFIED'
      );
    }
    if (prof.accountStatus === 'PENDING_APPROVAL') {
      throw new WorkerAuthError(
        403,
        'Your account is verified and awaiting Super Admin approval.',
        'PENDING_APPROVAL'
      );
    }
    if (prof.accountStatus === 'REJECTED') {
      throw new WorkerAuthError(403, 'Your worker registration was rejected by the administrator.', 'ACCOUNT_REJECTED');
    }
    if (prof.accountStatus === 'SUSPENDED') {
      throw new WorkerAuthError(403, 'Your account is currently suspended. Contact the Super Admin.', 'ACCOUNT_SUSPENDED');
    }
    if (prof.accountStatus === 'DEACTIVATED' || !user.isActive) {
      throw new WorkerAuthError(403, 'Your account has been deactivated.', 'ACCOUNT_DEACTIVATED');
    }
  } else if (!user.isActive) {
    throw new WorkerAuthError(403, 'Your account is inactive or awaiting approval.', 'ACCOUNT_INACTIVE');
  }

  await prisma.staffUser.update({
    where: { userId: user.userId },
    data: { lastLoginAt: new Date() },
  });

  const eff = await getWorkerEffectivePermissions(user.userId, user.roleCode);
  await writeAudit({
    actorId: user.userId,
    actorName: user.fullName,
    actorRole: user.roleCode,
    entityId: user.userId,
    action: 'WORKER_LOGIN_SUCCESS',
    details: { email },
  });

  return {
    userId: user.userId,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    role: user.roleCode as UserRole,
    branchIds: user.branchAccess.map((b) => b.branchId),
    customerId: user.customerId || undefined,
    tokenVersion: user.tokenVersion,
    allowedModules: eff.allowedModules,
    tabPermissions: eff.tabPermissions,
  };
}

export async function requestWorkerPasswordReset(emailRaw: string, baseUrl?: string) {
  const prisma = getPrisma();
  const email = normalizeWorkerEmail(emailRaw);
  const genericMsg = 'If an account exists for this email address, a password reset link has been sent.';
  if (!isValidEmail(email)) {
    throw new WorkerAuthError(400, 'Please enter a valid email address.');
  }

  const user = await prisma.staffUser.findFirst({ where: { email } });
  if (!user) {
    return { ok: true, message: genericMsg };
  }

  const resetToken = generateSecureToken();
  const resetHash = sha256(resetToken);
  const resetExp = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  const existingProf = (await loadProfile(user.userId)) || {
    userId: user.userId,
    email,
    fullName: user.fullName,
    phone: user.phone || '',
    department: 'General',
    employeeId: user.userId,
    roleCode: user.roleCode,
    accountStatus: user.isActive ? 'ACTIVE' : 'PENDING_APPROVAL',
    emailVerified: true,
    emailVerifiedAt: new Date().toISOString(),
    approvedBy: null,
    approvedAt: null,
    rejectionReason: null,
    suspendedReason: null,
    isBootstrapSuperAdmin: false,
    tabPermissions: buildDefaultMatrixForRole(user.roleCode),
    permissionHistory: [],
  };

  existingProf.resetTokenHash = resetHash;
  existingProf.resetTokenExpiresAt = resetExp;
  await saveProfile(existingProf, email);

  const base = baseUrl || process.env.APP_BASE_URL || 'https://girirajcitygarments.com';
  const resetLink = `${base}/admin?workerAction=reset&token=${encodeURIComponent(resetToken)}`;
  await sendSmtpMail({
    to: email,
    subject: 'Giriraj City Garments ERP — Password Reset Request',
    html: renderBrandedEmailHtml({
      title: 'Reset Your Worker Password',
      greeting: `Hello ${user.fullName},`,
      bodyHtml: `<p>A password reset was requested for your ERP account. This link expires in 30 minutes and can only be used once:</p>
        <p><a href="${resetLink}" style="display:inline-block;padding:10px 18px;background:#2B211E;color:#fff;text-decoration:none;border-radius:6px;font-weight:700;">Reset Password</a></p>
        <p style="font-size:12px;color:#706862;">Reset Token: <code>${resetToken}</code></p>`,
    }),
    eventType: 'WORKER_PASSWORD_RESET_REQUEST',
  });

  await writeAudit({
    actorId: user.userId,
    actorName: user.fullName,
    actorRole: user.roleCode,
    entityId: user.userId,
    action: 'WORKER_PASSWORD_RESET_REQUESTED',
    details: { email },
  });

  return {
    ok: true,
    message: genericMsg,
    ...(process.env.NODE_ENV === 'test' ? { resetTokenForTestOnly: resetToken } : {}),
  };
}

export async function resetWorkerPassword(tokenRaw: string, newPassword: string) {
  const prisma = getPrisma();
  const clean = String(tokenRaw || '').trim();
  if (!clean) throw new WorkerAuthError(400, 'Reset token is required.');

  const pwCheck = validateStrongPassword(newPassword);
  if (!pwCheck.valid) {
    throw new WorkerAuthError(400, `Password policy failed: ${pwCheck.errors.join(' ')}`);
  }

  const hash = sha256(clean);
  const rows = await prisma.siteContent.findMany({ where: { section: 'WORKER_AUTH_PROFILE' } });
  const match = rows.find((r) => (r.dataJson as any)?.resetTokenHash === hash);
  if (!match) {
    throw new WorkerAuthError(400, 'Invalid or already used password reset token.', 'INVALID_RESET_TOKEN');
  }

  const prof = match.dataJson as unknown as WorkerProfileData;
  if (prof.resetTokenExpiresAt && Date.now() > Date.parse(prof.resetTokenExpiresAt)) {
    throw new WorkerAuthError(400, 'Password reset token has expired.', 'RESET_TOKEN_EXPIRED');
  }

  const newHash = await hashPassword(newPassword);
  await prisma.staffUser.update({
    where: { userId: prof.userId },
    data: {
      passwordHash: newHash,
      tokenVersion: { increment: 1 },
    },
  });

  // Invalidate token (single-use) and revoke all existing ERP sessions; never alter role/permissions
  prof.resetTokenHash = null;
  prof.resetTokenExpiresAt = null;
  await saveProfile(prof, prof.email);
  await revokeAllActorSessions('ERP_STAFF', prof.userId, 'PASSWORD_RESET');

  await sendSmtpMail({
    to: prof.email,
    subject: 'Giriraj City Garments ERP — Password Changed Successfully',
    html: renderBrandedEmailHtml({
      title: 'Password Successfully Changed',
      greeting: `Hello ${prof.fullName},`,
      bodyHtml: `<p>Your ERP password has been updated and all previous sessions have been signed out.</p>`,
    }),
    eventType: 'WORKER_PASSWORD_CHANGED',
  });

  await writeAudit({
    actorId: prof.userId,
    actorName: prof.fullName,
    actorRole: prof.roleCode,
    entityId: prof.userId,
    action: 'WORKER_PASSWORD_RESET_COMPLETED',
    details: { email: prof.email },
  });

  return { ok: true, message: 'Password updated successfully. Please sign in with your new password.' };
}

export async function activateAdminAccount(tokenRaw: string, newPassword: string) {
  const prisma = getPrisma();
  const clean = String(tokenRaw || '').trim();
  if (!clean) throw new WorkerAuthError(400, 'Activation token is required.');
  const pwCheck = validateStrongPassword(newPassword);
  if (!pwCheck.valid) {
    throw new WorkerAuthError(400, `Password policy failed: ${pwCheck.errors.join(' ')}`);
  }

  const hash = sha256(clean);
  const rows = await prisma.siteContent.findMany({ where: { section: 'WORKER_AUTH_PROFILE' } });
  const match = rows.find((r) => (r.dataJson as any)?.activationTokenHash === hash);
  if (!match) {
    throw new WorkerAuthError(400, 'Invalid or already used activation token.');
  }

  const prof = match.dataJson as unknown as WorkerProfileData;
  if (prof.activationTokenExpiresAt && Date.now() > Date.parse(prof.activationTokenExpiresAt)) {
    throw new WorkerAuthError(400, 'Activation token has expired.');
  }

  const newHash = await hashPassword(newPassword);
  await prisma.staffUser.update({
    where: { userId: prof.userId },
    data: { passwordHash: newHash, isActive: true, tokenVersion: { increment: 1 } },
  });
  prof.activationTokenHash = null;
  prof.activationTokenExpiresAt = null;
  prof.accountStatus = 'ACTIVE';
  prof.emailVerified = true;
  await saveProfile(prof, prof.email);

  await writeAudit({
    actorId: prof.userId,
    actorName: prof.fullName,
    actorRole: prof.roleCode,
    entityId: prof.userId,
    action: 'ADMIN_ACCOUNT_ACTIVATED',
    details: { email: prof.email },
  });

  return { ok: true, email: prof.email, message: 'Administrator account activated. You may now sign in.' };
}

// ── SUPER ADMIN WORKER & ROLE GOVERNANCE ─────────────────────────────────────

export async function listWorkers() {
  const prisma = getPrisma();
  const [users, profiles] = await Promise.all([
    prisma.staffUser.findMany({
      where: { roleCode: { not: 'CUSTOMER' } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.siteContent.findMany({ where: { section: 'WORKER_AUTH_PROFILE' } }),
  ]);

  const profMap = new Map<string, WorkerProfileData>();
  for (const r of profiles) {
    const p = r.dataJson as unknown as WorkerProfileData;
    if (p?.userId) profMap.set(p.userId, p);
  }

  return users.map((u) => {
    const p = profMap.get(u.userId);
    const roleCode = u.roleCode;
    return {
      userId: u.userId,
      fullName: u.fullName,
      email: u.email || u.username,
      phone: u.phone || p?.phone || '',
      employeeId: p?.employeeId || u.userId,
      department: p?.department || 'General',
      roleCode,
      accountStatus: p?.accountStatus || (u.isActive ? 'ACTIVE' : 'DEACTIVATED'),
      emailVerified: p?.emailVerified ?? true,
      isBootstrapSuperAdmin: Boolean(p?.isBootstrapSuperAdmin),
      lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
      createdAt: u.createdAt.toISOString(),
      tabPermissions: p?.tabPermissions || buildDefaultMatrixForRole(roleCode),
    };
  });
}

export async function getWorkerProfile(userId: string) {
  const prisma = getPrisma();
  const u = await prisma.staffUser.findUnique({ where: { userId } });
  if (!u || u.roleCode === 'CUSTOMER') throw new WorkerAuthError(404, 'Worker not found.');
  const p = await loadProfile(userId);
  const logs = await prisma.activityLog.findMany({
    where: { entityId: userId, entityType: 'WORKER_AUTH' },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });
  return {
    userId: u.userId,
    fullName: u.fullName,
    email: u.email || u.username,
    phone: u.phone || p?.phone || '',
    employeeId: p?.employeeId || u.userId,
    department: p?.department || 'General',
    roleCode: u.roleCode,
    accountStatus: p?.accountStatus || (u.isActive ? 'ACTIVE' : 'DEACTIVATED'),
    emailVerified: p?.emailVerified ?? true,
    emailVerifiedAt: p?.emailVerifiedAt || null,
    approvedBy: p?.approvedBy || null,
    approvedAt: p?.approvedAt || null,
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    createdAt: u.createdAt.toISOString(),
    tabPermissions: p?.tabPermissions || buildDefaultMatrixForRole(u.roleCode),
    permissionHistory: p?.permissionHistory || [],
    activityHistory: logs.map((l) => ({
      id: String(l.id),
      action: l.action,
      actorName: l.actorName,
      timestamp: l.createdAt.toISOString(),
      details: l.detailsJson,
    })),
  };
}

async function assertNotLastSuperAdminChange(targetUserId: string, nextRoleCode?: string, nextActive?: boolean) {
  const prisma = getPrisma();
  const target = await prisma.staffUser.findUnique({ where: { userId: targetUserId } });
  if (!target) throw new WorkerAuthError(404, 'Worker not found.');
  if (target.roleCode === 'SUPER_ADMIN') {
    const removingSuperAdmin =
      (nextRoleCode && nextRoleCode !== 'SUPER_ADMIN') || nextActive === false;
    if (removingSuperAdmin) {
      const activeSuperCount = await prisma.staffUser.count({
        where: { roleCode: 'SUPER_ADMIN', isActive: true, userId: { not: targetUserId } },
      });
      if (activeSuperCount < 1) {
        throw new WorkerAuthError(
          409,
          'Cannot downgrade or deactivate the last active Super Admin.',
          'LAST_SUPER_ADMIN_PROTECTED'
        );
      }
    }
  }
  return target;
}

export async function approveWorker(
  targetUserId: string,
  input: { roleCode?: string; tabPermissions?: TabPermissionMatrix },
  actor: { userId: string; fullName: string; role: string }
) {
  const prisma = getPrisma();
  const target = await prisma.staffUser.findUnique({ where: { userId: targetUserId } });
  if (!target) throw new WorkerAuthError(404, 'Worker not found.');
  const prof = await loadProfile(targetUserId);
  if (prof && !prof.emailVerified) {
    throw new WorkerAuthError(400, 'Worker must verify their email address before approval.');
  }

  const nextRole = String(input.roleCode || target.roleCode || 'FRONT_DESK').toUpperCase();
  if (nextRole === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
    throw new WorkerAuthError(403, 'Only Super Admin can assign the SUPER_ADMIN role.');
  }
  await ensureRoleRow(nextRole);

  const nextPerms = input.tabPermissions || buildDefaultMatrixForRole(nextRole);
  const now = new Date().toISOString();

  await prisma.staffUser.update({
    where: { userId: targetUserId },
    data: { roleCode: nextRole, isActive: true },
  });

  const updatedProf: WorkerProfileData = {
    ...(prof || {
      userId: target.userId,
      email: target.email || target.username,
      fullName: target.fullName,
      phone: target.phone || '',
      department: 'General',
      employeeId: target.userId,
      emailVerified: true,
      emailVerifiedAt: now,
      rejectionReason: null,
      suspendedReason: null,
      isBootstrapSuperAdmin: false,
      permissionHistory: [],
    }),
    roleCode: nextRole,
    accountStatus: 'ACTIVE',
    approvedBy: actor.fullName,
    approvedAt: now,
    rejectionReason: null,
    suspendedReason: null,
    tabPermissions: nextPerms,
    permissionHistory: [
      ...(prof?.permissionHistory || []),
      {
        id: `PH-${Date.now()}`,
        actor: actor.fullName,
        timestamp: now,
        action: 'APPROVED_AND_ROLE_ASSIGNED',
        previousRole: target.roleCode,
        newRole: nextRole,
        details: `Approved account with role ${nextRole}.`,
      },
    ],
  };
  await saveProfile(updatedProf, actor.fullName);

  await sendSmtpMail({
    to: updatedProf.email,
    subject: 'Giriraj City Garments ERP — Account Approved',
    html: renderBrandedEmailHtml({
      title: 'Your Worker Account Is Approved',
      greeting: `Hello ${updatedProf.fullName},`,
      bodyHtml: `<p>Your ERP worker account has been approved with the role <strong>${nextRole}</strong>. You may now sign in using your email address and password.</p>`,
    }),
    eventType: 'WORKER_APPROVED',
  });

  await writeAudit({
    actorId: actor.userId,
    actorName: actor.fullName,
    actorRole: actor.role,
    entityId: targetUserId,
    action: 'WORKER_APPROVED',
    details: { email: updatedProf.email, roleCode: nextRole },
  });

  return getWorkerProfile(targetUserId);
}

export async function rejectWorker(
  targetUserId: string,
  reason: string,
  actor: { userId: string; fullName: string; role: string }
) {
  const prisma = getPrisma();
  await assertNotLastSuperAdminChange(targetUserId, undefined, false);
  const target = await prisma.staffUser.findUnique({ where: { userId: targetUserId } });
  if (!target) throw new WorkerAuthError(404, 'Worker not found.');

  await prisma.staffUser.update({
    where: { userId: targetUserId },
    data: { isActive: false, tokenVersion: { increment: 1 } },
  });
  await revokeAllActorSessions('ERP_STAFF', targetUserId, 'WORKER_REJECTED');

  const prof = await loadProfile(targetUserId);
  if (prof) {
    prof.accountStatus = 'REJECTED';
    prof.rejectionReason = reason || 'Rejected by Super Admin';
    await saveProfile(prof, actor.fullName);
    await sendSmtpMail({
      to: prof.email,
      subject: 'Giriraj City Garments ERP — Registration Status Update',
      html: renderBrandedEmailHtml({
        title: 'Registration Not Approved',
        greeting: `Hello ${prof.fullName},`,
        bodyHtml: `<p>Your worker registration was not approved.${reason ? ` Reason: ${reason}` : ''}</p>`,
      }),
      eventType: 'WORKER_REJECTED',
    });
  }

  await writeAudit({
    actorId: actor.userId,
    actorName: actor.fullName,
    actorRole: actor.role,
    entityId: targetUserId,
    action: 'WORKER_REJECTED',
    details: { reason },
  });

  return getWorkerProfile(targetUserId);
}

export async function setWorkerLifecycleStatus(
  targetUserId: string,
  status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED',
  reason: string,
  actor: { userId: string; fullName: string; role: string }
) {
  const prisma = getPrisma();
  const isActive = status === 'ACTIVE';
  await assertNotLastSuperAdminChange(targetUserId, undefined, isActive);
  const target = await prisma.staffUser.findUnique({ where: { userId: targetUserId } });
  if (!target) throw new WorkerAuthError(404, 'Worker not found.');

  await prisma.staffUser.update({
    where: { userId: targetUserId },
    data: {
      isActive,
      ...(isActive ? {} : { tokenVersion: { increment: 1 } }),
    },
  });
  if (!isActive) {
    await revokeAllActorSessions('ERP_STAFF', targetUserId, `WORKER_${status}`);
  }

  const prof = await loadProfile(targetUserId);
  if (prof) {
    prof.accountStatus = status;
    prof.suspendedReason = status === 'SUSPENDED' ? reason || 'Suspended by Super Admin' : null;
    await saveProfile(prof, actor.fullName);
    if (status === 'SUSPENDED') {
      await sendSmtpMail({
        to: prof.email,
        subject: 'Giriraj City Garments ERP — Account Suspended',
        html: renderBrandedEmailHtml({
          title: 'Account Suspended',
          greeting: `Hello ${prof.fullName},`,
          bodyHtml: `<p>Your ERP account has been suspended.${reason ? ` Reason: ${reason}` : ''}</p>`,
        }),
        eventType: 'WORKER_SUSPENDED',
      });
    }
  }

  await writeAudit({
    actorId: actor.userId,
    actorName: actor.fullName,
    actorRole: actor.role,
    entityId: targetUserId,
    action: `WORKER_${status}`,
    details: { reason },
  });

  return getWorkerProfile(targetUserId);
}

export async function updateWorkerRoleAndPermissions(
  targetUserId: string,
  input: { roleCode?: string; tabPermissions: TabPermissionMatrix },
  actor: { userId: string; fullName: string; role: string }
) {
  const prisma = getPrisma();
  const target = await prisma.staffUser.findUnique({ where: { userId: targetUserId } });
  if (!target) throw new WorkerAuthError(404, 'Worker not found.');

  const nextRole = String(input.roleCode || target.roleCode).toUpperCase();
  if (nextRole === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
    throw new WorkerAuthError(403, 'Only Super Admin can assign SUPER_ADMIN.');
  }
  await assertNotLastSuperAdminChange(targetUserId, nextRole, undefined);
  await ensureRoleRow(nextRole);

  await prisma.staffUser.update({
    where: { userId: targetUserId },
    data: {
      roleCode: nextRole,
      tokenVersion: { increment: 1 },
    },
  });
  await revokeAllActorSessions('ERP_STAFF', targetUserId, 'PERMISSIONS_UPDATED');

  const now = new Date().toISOString();
  const prof = await loadProfile(targetUserId);
  const updatedProf: WorkerProfileData = {
    ...(prof || {
      userId: target.userId,
      email: target.email || target.username,
      fullName: target.fullName,
      phone: target.phone || '',
      department: 'General',
      employeeId: target.userId,
      accountStatus: target.isActive ? 'ACTIVE' : 'DEACTIVATED',
      emailVerified: true,
      emailVerifiedAt: now,
      approvedBy: actor.fullName,
      approvedAt: now,
      rejectionReason: null,
      suspendedReason: null,
      isBootstrapSuperAdmin: false,
      permissionHistory: [],
    }),
    roleCode: nextRole,
    tabPermissions: input.tabPermissions,
    permissionHistory: [
      ...(prof?.permissionHistory || []),
      {
        id: `PH-${Date.now()}`,
        actor: actor.fullName,
        timestamp: now,
        action: 'PERMISSIONS_UPDATED',
        previousRole: target.roleCode,
        newRole: nextRole,
        details: `Updated role (${nextRole}) and tab-level permissions (${extractAllowedModules(input.tabPermissions).length} tabs).`,
      },
    ],
  };
  await saveProfile(updatedProf, actor.fullName);

  await writeAudit({
    actorId: actor.userId,
    actorName: actor.fullName,
    actorRole: actor.role,
    entityId: targetUserId,
    action: 'WORKER_PERMISSIONS_UPDATED',
    details: {
      previousRole: target.roleCode,
      newRole: nextRole,
      allowedTabs: extractAllowedModules(input.tabPermissions),
    },
  });

  return getWorkerProfile(targetUserId);
}

export async function listRoleTemplates() {
  const prisma = getPrisma();
  const [roles, customRows] = await Promise.all([
    prisma.role.findMany({ orderBy: { code: 'asc' } }),
    prisma.siteContent.findMany({ where: { section: 'WORKER_ROLE_TEMPLATE' } }),
  ]);

  const customMap = new Map<string, any>();
  for (const r of customRows) {
    const d = r.dataJson as any;
    if (d?.roleCode) customMap.set(String(d.roleCode).toUpperCase(), d);
  }

  return roles
    .filter((r) => r.code !== 'CUSTOMER')
    .map((r) => {
      const custom = customMap.get(r.code);
      return {
        roleCode: r.code,
        displayName: custom?.displayName || r.displayName,
        description: custom?.description || r.description,
        tabPermissions: custom?.tabPermissions || buildDefaultMatrixForRole(r.code),
        isCustom: Boolean(custom?.isCustom),
      };
    });
}

export async function upsertCustomRoleTemplate(
  input: {
    roleCode: string;
    displayName: string;
    description?: string;
    tabPermissions: TabPermissionMatrix;
  },
  actor: { userId: string; fullName: string; role: string }
) {
  const prisma = getPrisma();
  const code = String(input.roleCode || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '_')
    .slice(0, 32);
  if (!code || code === 'CUSTOMER') {
    throw new WorkerAuthError(400, 'Valid role code is required.');
  }

  await ensureRoleRow(code, input.displayName || code, input.description || '');
  const payload = {
    roleCode: code,
    displayName: String(input.displayName || code).trim(),
    description: String(input.description || '').trim(),
    tabPermissions: input.tabPermissions || buildEmptyPermissionMatrix(),
    isCustom: true,
    updatedBy: actor.fullName,
    updatedAt: new Date().toISOString(),
  };

  await prisma.siteContent.upsert({
    where: { key: roleTemplateKey(code) },
    create: {
      key: roleTemplateKey(code),
      section: 'WORKER_ROLE_TEMPLATE',
      title: `Role Template ${code}`,
      dataJson: payload as any,
      updatedBy: actor.fullName,
    },
    update: {
      title: `Role Template ${code}`,
      dataJson: payload as any,
      updatedBy: actor.fullName,
    },
  });

  await writeAudit({
    actorId: actor.userId,
    actorName: actor.fullName,
    actorRole: actor.role,
    entityId: code,
    action: 'ROLE_TEMPLATE_SAVED',
    details: { roleCode: code, displayName: payload.displayName },
  });

  return payload;
}
