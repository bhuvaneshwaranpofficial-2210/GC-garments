import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AuthenticatedRequest, verifyAuthToken, SESSION_COOKIE_NAME } from './auth';
import type { UserRole } from '../types/domain';

export const COMMERCE_SESSION_COOKIE_NAME = 'gcg_commerce_session';

export type CommerceAdminRole =
  | 'COMMERCE_SUPER_ADMIN'
  | 'COMMERCE_MANAGER'
  | 'COMMERCE_MERCHANDISER'
  | 'COMMERCE_FULFILLMENT'
  | 'COMMERCE_FINANCE';

export type CommercePermissionKey =
  | 'read'
  | 'catalogue'
  | 'inventory'
  | 'orders'
  | 'fulfillment'
  | 'returns'
  | 'financial'
  | 'website'
  | 'commerce.transfer_to_erp'
  | 'admin';

export const COMMERCE_ROLE_PERMISSIONS: Record<CommerceAdminRole, Record<CommercePermissionKey, boolean>> = {
  COMMERCE_SUPER_ADMIN: {
    read: true,
    catalogue: true,
    inventory: true,
    orders: true,
    fulfillment: true,
    returns: true,
    financial: true,
    website: true,
    'commerce.transfer_to_erp': true,
    admin: true,
  },
  COMMERCE_MANAGER: {
    read: true,
    catalogue: true,
    inventory: true,
    orders: true,
    fulfillment: true,
    returns: true,
    financial: true,
    website: true,
    'commerce.transfer_to_erp': true,
    admin: false,
  },
  COMMERCE_MERCHANDISER: {
    read: true,
    catalogue: true,
    inventory: true,
    orders: false,
    fulfillment: false,
    returns: false,
    financial: false,
    website: true,
    'commerce.transfer_to_erp': false,
    admin: false,
  },
  COMMERCE_FULFILLMENT: {
    read: true,
    catalogue: false,
    inventory: true,
    orders: true,
    fulfillment: true,
    returns: true,
    financial: false,
    website: false,
    'commerce.transfer_to_erp': false,
    admin: false,
  },
  COMMERCE_FINANCE: {
    read: true,
    catalogue: false,
    inventory: false,
    orders: true,
    fulfillment: false,
    returns: true,
    financial: true,
    website: false,
    'commerce.transfer_to_erp': false,
    admin: false,
  },
};

export interface CommerceAuthPayload {
  scope: 'COMMERCE_ADMIN';
  adminId: string;
  username: string;
  email: string;
  fullName: string;
  role: CommerceAdminRole;
  tokenVersion: number;
}

export interface CommerceAuthenticatedRequest extends Request {
  commerceUser?: CommerceAuthPayload;
}

function getCommerceJwtSecret(): string {
  return (
    process.env.COMMERCE_JWT_SECRET ||
    process.env.JWT_SECRET ||
    'giriraj_commerce_jwt_secret_change_in_production'
  );
}

export function signCommerceAuthToken(payload: Omit<CommerceAuthPayload, 'scope'>): string {
  const ttl = (process.env.ACCESS_TOKEN_TTL || '365d') as jwt.SignOptions['expiresIn'];
  return jwt.sign({ ...payload, scope: 'COMMERCE_ADMIN' }, getCommerceJwtSecret(), {
    algorithm: 'HS256',
    expiresIn: ttl,
  });
}

export function verifyCommerceAuthToken(token: string): CommerceAuthPayload | null {
  try {
    const decoded = jwt.verify(token, getCommerceJwtSecret(), { algorithms: ['HS256'] }) as any;
    if (!decoded || decoded.scope !== 'COMMERCE_ADMIN' || !decoded.adminId) return null;
    return decoded as CommerceAuthPayload;
  } catch {
    return null;
  }
}

async function verifyCommerceAdminActiveInDb(decoded: CommerceAuthPayload): Promise<boolean> {
  try {
    const { getPrisma } = await import('../prisma');
    const row = await getPrisma().commerceAdminUser.findUnique({
      where: { adminId: decoded.adminId },
      select: { isActive: true, tokenVersion: true },
    });
    if (!row) return process.env.NODE_ENV !== 'production';
    return Boolean(row.isActive) && Number(row.tokenVersion) === Number(decoded.tokenVersion ?? 0);
  } catch {
    return process.env.NODE_ENV !== 'production';
  }
}

export async function requireCommerceAuth(
  req: CommerceAuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  // Strictly ignore ERP giriraj_session cookie — ERP login never authenticates E-commerce.
  const cookieToken = req.cookies?.[COMMERCE_SESSION_COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  const rawToken = cookieToken || bearerToken;
  if (rawToken) {
    const decoded = verifyCommerceAuthToken(rawToken);
    if (decoded) {
      const stillValid = await verifyCommerceAdminActiveInDb(decoded);
      if (!stillValid) {
        return res.status(401).json({ error: 'E-commerce session revoked or account deactivated. Please sign in again.' });
      }
      req.commerceUser = decoded;
      return next();
    }
  }
  if (!bearerToken && req.cookies?.gcg_commerce_refresh) {
    try {
      const { rotateRefreshSession } = await import('../services/authSessionService');
      const refreshed = await rotateRefreshSession({ req, res, domain: 'COMMERCE_ADMIN' });
      if (refreshed.ok && refreshed.commerceUser) {
        req.commerceUser = refreshed.commerceUser;
        return next();
      }
    } catch {}
  }
  return res.status(401).json({
    error: rawToken ? 'Invalid or expired E-commerce session' : 'E-commerce authentication required',
  });
}

export function requireCommercePermission(perm: CommercePermissionKey) {
  return (req: CommerceAuthenticatedRequest, res: Response, next: NextFunction) => {
    const role = req.commerceUser?.role;
    if (!role || !COMMERCE_ROLE_PERMISSIONS[role]?.[perm]) {
      return res.status(403).json({ error: `Forbidden: Commerce permission '${perm}' required` });
    }
    return next();
  };
}

function mapCommerceRoleToStaffRole(role: CommerceAdminRole): UserRole {
  if (role === 'COMMERCE_SUPER_ADMIN') return 'SUPER_ADMIN';
  if (role === 'COMMERCE_MANAGER') return 'BRANCH_MANAGER';
  if (role === 'COMMERCE_FINANCE') return 'ACCOUNTS';
  if (role === 'COMMERCE_FULFILLMENT') return 'DISPATCH';
  return 'INVENTORY';
}

/**
 * Middleware for Commerce workspace APIs (`/api/commerce/admin/*`, `/api/commerce/ops/*`).
 * Strictly rejects ERP `giriraj_session` cookies so ERP login never authenticates E-commerce.
 */
export async function requireCommerceWorkspaceAuth(
  req: CommerceAuthenticatedRequest & AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const cookieToken = req.cookies?.[COMMERCE_SESSION_COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

  const commerceToken = cookieToken || bearerToken;
  if (commerceToken) {
    const decoded = verifyCommerceAuthToken(commerceToken);
    if (decoded) {
      const stillValid = await verifyCommerceAdminActiveInDb(decoded);
      if (!stillValid) {
        return res.status(401).json({ error: 'E-commerce session revoked or account deactivated. Please sign in again.' });
      }
      req.commerceUser = decoded;
      req.user = {
        userId: decoded.adminId,
        username: decoded.username,
        fullName: decoded.fullName,
        role: mapCommerceRoleToStaffRole(decoded.role),
        branchIds: ['BR-001'],
        tokenVersion: decoded.tokenVersion,
      };
      return next();
    }
  }

  if (!bearerToken && req.cookies?.gcg_commerce_refresh) {
    try {
      const { rotateRefreshSession } = await import('../services/authSessionService');
      const refreshed = await rotateRefreshSession({ req, res, domain: 'COMMERCE_ADMIN' });
      if (refreshed.ok && refreshed.commerceUser) {
        req.commerceUser = refreshed.commerceUser;
        req.user = {
          userId: refreshed.commerceUser.adminId,
          username: refreshed.commerceUser.username,
          fullName: refreshed.commerceUser.fullName,
          role: mapCommerceRoleToStaffRole(refreshed.commerceUser.role),
          branchIds: ['BR-001'],
          tokenVersion: refreshed.commerceUser.tokenVersion,
        };
        return next();
      }
    } catch {}
  }

  // Allow explicit Bearer tokens in automated Vitest runs only (never cookies)
  if (process.env.NODE_ENV === 'test' && bearerToken) {
    const legacy = verifyAuthToken(bearerToken);
    if (legacy) {
      req.user = legacy;
      return next();
    }
  }

  return res.status(401).json({ error: 'E-commerce authentication required (gcg_commerce_session)' });
}

/**
 * Middleware for shared storefront/CMS/catalogue admin endpoints reachable from
 * either E-Commerce Management (`gcg_commerce_session`) or authorized ERP staff (`giriraj_session`).
 */
export async function requireCommerceOrErpStaff(
  req: CommerceAuthenticatedRequest & AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const commerceCookie = req.cookies?.[COMMERCE_SESSION_COOKIE_NAME];
  const erpCookie = req.cookies?.[SESSION_COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

  const commToken = commerceCookie || bearerToken;
  if (commToken) {
    const decoded = verifyCommerceAuthToken(commToken);
    if (decoded) {
      const stillValid = await verifyCommerceAdminActiveInDb(decoded);
      if (!stillValid) {
        return res.status(401).json({ error: 'E-commerce session revoked or account deactivated. Please sign in again.' });
      }
      req.commerceUser = decoded;
      req.user = {
        userId: decoded.adminId,
        username: decoded.username,
        fullName: decoded.fullName,
        role: mapCommerceRoleToStaffRole(decoded.role),
        branchIds: ['BR-001'],
        tokenVersion: decoded.tokenVersion,
      };
      return next();
    }
  }

  const staffToken = erpCookie || bearerToken;
  if (staffToken) {
    const staff = verifyAuthToken(staffToken);
    if (staff) {
      if (staff.role === 'CUSTOMER') {
        return res.status(403).json({ error: 'Forbidden: Staff role required' });
      }
      req.user = staff;
      return next();
    }
  }

  if (!bearerToken && req.cookies?.gcg_commerce_refresh) {
    try {
      const { rotateRefreshSession } = await import('../services/authSessionService');
      const refreshed = await rotateRefreshSession({ req, res, domain: 'COMMERCE_ADMIN' });
      if (refreshed.ok && refreshed.commerceUser) {
        req.commerceUser = refreshed.commerceUser;
        req.user = {
          userId: refreshed.commerceUser.adminId,
          username: refreshed.commerceUser.username,
          fullName: refreshed.commerceUser.fullName,
          role: mapCommerceRoleToStaffRole(refreshed.commerceUser.role),
          branchIds: ['BR-001'],
          tokenVersion: refreshed.commerceUser.tokenVersion,
        };
        return next();
      }
    } catch {}
  }

  if (!bearerToken && req.cookies?.gcg_erp_refresh) {
    try {
      const { rotateRefreshSession } = await import('../services/authSessionService');
      const refreshed = await rotateRefreshSession({ req, res, domain: 'ERP_STAFF' });
      if (refreshed.ok && refreshed.authUser && refreshed.authUser.role !== 'CUSTOMER') {
        req.user = refreshed.authUser;
        return next();
      }
    } catch {}
  }

  return res.status(401).json({ error: 'Authentication required' });
}
