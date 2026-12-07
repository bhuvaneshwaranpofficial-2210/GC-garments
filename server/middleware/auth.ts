import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserRole } from '../types/domain';

export const SESSION_COOKIE_NAME = 'giriraj_session';

function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'giriraj_dev_jwt_secret_change_in_production';
}

export interface AuthPayload {
  userId: string;
  username: string;
  fullName: string;
  role: UserRole;
  branchIds: string[];
  customerId?: string;
  tokenVersion: number;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthPayload;
}

export type PermissionKey =
  | 'read'
  | 'create'
  | 'update'
  | 'deleteArchive'
  | 'approve'
  | 'export'
  | 'financial'
  | 'allBranches'
  | 'inventory'
  | 'production'
  | 'admin'
  | 'commerce.transfer_to_erp';

export const ROLE_PERMISSIONS: Record<UserRole, Record<PermissionKey, boolean>> = {
  SUPER_ADMIN: {
    read: true, create: true, update: true, deleteArchive: true,
    approve: true, export: true, financial: true, allBranches: true,
    inventory: true, production: true, admin: true, 'commerce.transfer_to_erp': true,
  },
  OWNER: {
    read: true, create: true, update: true, deleteArchive: true,
    approve: true, export: true, financial: true, allBranches: true,
    inventory: true, production: true, admin: true, 'commerce.transfer_to_erp': true,
  },
  BRANCH_MANAGER: {
    read: true, create: true, update: true, deleteArchive: true,
    approve: true, export: true, financial: true, allBranches: false,
    inventory: true, production: true, admin: false, 'commerce.transfer_to_erp': true,
  },
  FRONT_DESK: {
    read: true, create: true, update: true, deleteArchive: false,
    approve: false, export: false, financial: true, allBranches: false,
    inventory: false, production: false, admin: false, 'commerce.transfer_to_erp': false,
  },
  CUTTING: {
    read: true, create: false, update: true, deleteArchive: false,
    approve: false, export: false, financial: false, allBranches: false,
    inventory: false, production: true, admin: false, 'commerce.transfer_to_erp': false,
  },
  STITCHING: {
    read: true, create: false, update: true, deleteArchive: false,
    approve: false, export: false, financial: false, allBranches: false,
    inventory: false, production: true, admin: false, 'commerce.transfer_to_erp': false,
  },
  QC: {
    read: true, create: false, update: true, deleteArchive: false,
    approve: true, export: false, financial: false, allBranches: false,
    inventory: false, production: true, admin: false, 'commerce.transfer_to_erp': false,
  },
  DISPATCH: {
    read: true, create: false, update: true, deleteArchive: false,
    approve: false, export: false, financial: true, allBranches: false,
    inventory: false, production: true, admin: false, 'commerce.transfer_to_erp': false,
  },
  ACCOUNTS: {
    read: true, create: true, update: true, deleteArchive: false,
    approve: true, export: true, financial: true, allBranches: false,
    inventory: false, production: false, admin: false, 'commerce.transfer_to_erp': false,
  },
  INVENTORY: {
    read: true, create: true, update: true, deleteArchive: false,
    approve: false, export: true, financial: false, allBranches: false,
    inventory: true, production: false, admin: false, 'commerce.transfer_to_erp': false,
  },
  CUSTOMER: {
    read: false, create: false, update: false, deleteArchive: false,
    approve: false, export: false, financial: false, allBranches: false,
    inventory: false, production: false, admin: false, 'commerce.transfer_to_erp': false,
  },
};

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signAuthToken(payload: AuthPayload): string {
  const ttl = (process.env.ACCESS_TOKEN_TTL || '20m') as jwt.SignOptions['expiresIn'];
  return jwt.sign(payload, getJwtSecret(), { expiresIn: ttl });
}

export function verifyAuthToken(token: string): AuthPayload | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as any;
    if (!decoded || decoded.scope === 'COMMERCE_ADMIN') return null;
    return decoded as AuthPayload;
  } catch {
    return null;
  }
}

export function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (cookieToken) return cookieToken;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

// Production MUST fail closed. Development auth bypass is strictly opt-in, local-dev only,
// and rejected whenever NODE_ENV === 'production'.
export const TEMPORARY_BYPASS_AUTH = false;

export function isDevAuthBypassEnabled(): boolean {
  if (process.env.NODE_ENV === 'production') {
    return false;
  }
  return (
    process.env.NODE_ENV === 'development' &&
    process.env.ALLOW_DEV_AUTH_BYPASS === 'true'
  );
}

export function assertProductionAuthSafety(): void {
  if (process.env.NODE_ENV !== 'production') return;
  if (process.env.ALLOW_DEV_AUTH_BYPASS === 'true') {
    throw new Error(
      'FATAL SECURITY ERROR: ALLOW_DEV_AUTH_BYPASS cannot be enabled when NODE_ENV=production.'
    );
  }
  const jwtSecret = String(process.env.JWT_SECRET || '').trim();
  const commerceSecret = String(process.env.COMMERCE_JWT_SECRET || '').trim();
  if (
    !jwtSecret ||
    jwtSecret === 'giriraj_dev_jwt_secret_change_in_production' ||
    jwtSecret.length < 32
  ) {
    throw new Error(
      'FATAL SECURITY ERROR: Strong non-default JWT_SECRET (min 32 chars) is required in production.'
    );
  }
  if (
    !commerceSecret ||
    commerceSecret === 'giriraj_commerce_jwt_secret_change_in_production' ||
    commerceSecret.length < 32
  ) {
    throw new Error(
      'FATAL SECURITY ERROR: Strong non-default COMMERCE_JWT_SECRET (min 32 chars) is required in production.'
    );
  }
  if (jwtSecret === commerceSecret) {
    throw new Error(
      'FATAL SECURITY ERROR: JWT_SECRET and COMMERCE_JWT_SECRET must be independent distinct secrets in production.'
    );
  }
}

const DEFAULT_BYPASS_ADMIN: AuthPayload = {
  userId: 'USR-ADMIN-01',
  username: 'admin',
  fullName: 'Giriraj Super Admin',
  role: 'SUPER_ADMIN',
  branchIds: ['BR-001'],
  tokenVersion: 1,
};

function resolveRefreshDomainForRequest(req: Request): 'CUSTOMER' | 'ERP_STAFF' {
  const url = String(req.originalUrl || req.path || '');
  const isCustomerPath =
    url.startsWith('/api/customer') ||
    url.startsWith('/api/cart') ||
    url.startsWith('/api/checkout') ||
    url.startsWith('/api/payment');
  if (isCustomerPath && req.cookies?.gcg_customer_refresh) return 'CUSTOMER';
  if (!isCustomerPath && req.cookies?.gcg_erp_refresh) return 'ERP_STAFF';
  if (req.cookies?.gcg_customer_refresh) return 'CUSTOMER';
  return 'ERP_STAFF';
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (token) {
    const payload = verifyAuthToken(token);
    if (payload) {
      if (payload.userId) {
        try {
          const { getPrisma } = await import('../prisma');
          const dbUser = await getPrisma().staffUser.findUnique({
            where: { userId: payload.userId },
            select: { isActive: true, tokenVersion: true },
          });
          if (dbUser) {
            if (!dbUser.isActive || Number(dbUser.tokenVersion) !== Number(payload.tokenVersion ?? 0)) {
              return res.status(401).json({ error: 'Session revoked or expired. Please sign in again.' });
            }
          } else if (process.env.NODE_ENV === 'production') {
            return res.status(401).json({ error: 'Account not found. Please sign in again.' });
          }
        } catch {
          // Allow fallback only if DB lookup itself is unavailable in non-auth check
        }
      }
      req.user = payload;
      return next();
    }
  }

  // Silent persistent session refresh (never trusts IP alone; validates SHA-256 refresh token in DB)
  const refreshDomain = resolveRefreshDomainForRequest(req);
  const refreshCookieName = refreshDomain === 'CUSTOMER' ? 'gcg_customer_refresh' : 'gcg_erp_refresh';
  if (req.cookies?.[refreshCookieName]) {
    try {
      const { rotateRefreshSession } = await import('../services/authSessionService');
      const refreshed = await rotateRefreshSession({ req, res, domain: refreshDomain });
      if (refreshed.ok && refreshed.authUser) {
        req.user = refreshed.authUser;
        return next();
      }
    } catch {}
  }

  if (isDevAuthBypassEnabled()) {
    req.user = DEFAULT_BYPASS_ADMIN;
    return next();
  }
  return res.status(401).json({ error: token ? 'Invalid or expired session' : 'Authentication required' });
}

export function requireStaff(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    if (isDevAuthBypassEnabled()) {
      req.user = DEFAULT_BYPASS_ADMIN;
      return next();
    }
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (req.user.role === 'CUSTOMER') {
    return res.status(403).json({ error: 'Forbidden: Staff access required' });
  }
  next();
}

export function requirePermission(perm: PermissionKey) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const matrix = ROLE_PERMISSIONS[req.user.role];
    if (!matrix || !matrix[perm]) {
      return res.status(403).json({ error: `Forbidden: Missing '${perm}' permission` });
    }
    next();
  };
}

export function canAccessBranch(user: AuthPayload, branchId?: string): boolean {
  if (!branchId) return true;
  if (ROLE_PERMISSIONS[user.role]?.allBranches) return true;
  return user.branchIds.includes(branchId);
}

// Simple in-memory rate limiter for brute-force & spam protection
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

export function createRateLimiter(maxAttempts: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (process.env.NODE_ENV === 'test' && req.headers['x-test-rate-limit'] !== '1') {
      return next();
    }
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const record = rateLimitStore.get(key);

    if (!record || now > record.resetAt) {
      rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (record.count >= maxAttempts) {
      return res.status(429).json({
        error: 'Too many requests. Please wait before trying again.',
      });
    }

    record.count += 1;
    next();
  };
}
