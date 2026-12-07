import { Request, Response } from 'express';
import { prisma } from '../../prisma';
import {
  AuthenticatedRequest,
  signAuthToken,
  SESSION_COOKIE_NAME,
} from '../../middleware/auth';
import { issuePersistentSession } from '../../services/authSessionService';

export const DEFAULT_PINCODES = [
  { pinCode: '600001', area: 'Parrys / George Town', city: 'Chennai', district: 'Chennai', state: 'Tamil Nadu', active: true },
  { pinCode: '600017', area: 'T. Nagar', city: 'Chennai', district: 'Chennai', state: 'Tamil Nadu', active: true },
  { pinCode: '638001', area: 'Erode Fort', city: 'Erode', district: 'Erode', state: 'Tamil Nadu', active: true },
  { pinCode: '641001', area: 'Town Hall', city: 'Coimbatore', district: 'Coimbatore', state: 'Tamil Nadu', active: true },
  { pinCode: '636001', area: 'Salem Town', city: 'Salem', district: 'Salem', state: 'Tamil Nadu', active: true },
  { pinCode: '625001', area: 'Madurai Main', city: 'Madurai', district: 'Madurai', state: 'Tamil Nadu', active: true },
  { pinCode: '560001', area: 'MG Road', city: 'Bengaluru', district: 'Bengaluru Urban', state: 'Karnataka', active: true },
  { pinCode: '500001', area: 'Abids', city: 'Hyderabad', district: 'Hyderabad', state: 'Telangana', active: true },
  { pinCode: '400001', area: 'Fort', city: 'Mumbai', district: 'Mumbai', state: 'Maharashtra', active: true },
  { pinCode: '110001', area: 'Connaught Place', city: 'New Delhi', district: 'New Delhi', state: 'Delhi', active: true },
];

export const DEFAULT_COD_CONFIG = {
  enabled: false,
  minOrderValue: 500,
  maxOrderValue: 15000,
  allowedPincodes: [] as string[],
  restrictionNote: 'COD is disabled until delivery collection arrangements are activated.',
};

export const noCache = (_req: Request, res: Response, next: () => void) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  next();
};

export async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const row = await prisma.siteContent.findUnique({ where: { key } });
    if (row?.dataJson !== undefined && row?.dataJson !== null) return row.dataJson as T;
  } catch {}
  return fallback;
}

export async function writeJson(key: string, section: string, title: string, data: unknown, actor = 'SYSTEM') {
  try {
    await prisma.siteContent.upsert({
      where: { key },
      update: { dataJson: data as any, updatedBy: actor },
      create: { key, section, title, dataJson: data as any, updatedBy: actor },
    });
  } catch {
    await prisma.siteContent.update({ where: { key }, data: { dataJson: data as any, updatedBy: actor } }).catch(() => {});
  }
}

export function setCustomerCookie(res: Response, customer: any, rememberMe = false) {
  const token = signAuthToken({
    userId: customer.customerId,
    username: customer.email || customer.primaryPhone,
    fullName: customer.customerName,
    role: 'CUSTOMER',
    branchIds: [],
    customerId: customer.customerId,
    tokenVersion: customer.tokenVersion || 1,
  });
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000,
    path: '/',
  });
  return token;
}

export async function issueCustomerPersistentCookie(
  req: Request,
  res: Response,
  customer: any,
  rememberMe = true
) {
  const token = signAuthToken({
    userId: customer.customerId,
    username: customer.email || customer.primaryPhone,
    fullName: customer.customerName,
    role: 'CUSTOMER',
    branchIds: [],
    customerId: customer.customerId,
    tokenVersion: customer.tokenVersion || 1,
  });
  return issuePersistentSession({
    req,
    res,
    domain: 'CUSTOMER',
    actorId: customer.customerId,
    actorName: customer.customerName,
    actorRole: 'CUSTOMER',
    accessToken: token,
    rememberMe,
  });
}

export const sanitizeCustomer = (c: any) => ({
  customerId: c.customerId,
  customerName: c.customerName,
  primaryPhone: c.primaryPhone,
  email: c.email,
  isActive: c.isActive,
  hasPassword: Boolean(c.passwordHash),
  hasVerifiedMobile: /^\d{10}$/.test(String(c.primaryPhone || '')),
});

export function createRequireCustomerSession(isDbConnected: () => boolean) {
  return async (req: AuthenticatedRequest, res: Response, next: () => void) => {
    const cid = req.user?.customerId;
    if (!cid) return res.status(403).json({ error: 'Customer session required' });
    if (!isDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
    const cust = await prisma.commerceCustomer.findUnique({
      where: { customerId: cid },
      select: { isActive: true, tokenVersion: true },
    });
    if (!cust || !cust.isActive || cust.tokenVersion !== req.user?.tokenVersion) {
      return res.status(401).json({ error: 'Session invalidated. Please sign in again.' });
    }
    return next();
  };
}

export async function verifyCartAndPin(rawItems: any[], pinCode: string) {
  const pincodes = await readJson<any[]>('COMMERCE_SERVICEABLE_PINCODES', DEFAULT_PINCODES);
  const pinMatch = pincodes.find((p) => String(p.pinCode) === String(pinCode).trim() && p.active !== false);
  if (!pinMatch) {
    return { ok: false, status: 400, error: 'Sorry! We currently do not deliver to this PIN code.' };
  }
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, status: 400, error: 'Your shopping bag is empty.' };
  }
  const ids = Array.from(new Set(rawItems.map((i) => String(i.productId || '')).filter(Boolean)));
  const products = await prisma.catalogProduct.findMany({
    where: { productId: { in: ids }, publicationStatus: 'PUBLISHED', isActive: true },
    include: { variants: true },
  });
  const byId = new Map(products.map((p) => [p.productId, p]));
  let subtotal = 0;
  const verifiedItems: any[] = [];
  for (const r of rawItems) {
    const p = byId.get(String(r.productId));
    const qty = Math.floor(Number(r.quantity || 0));
    if (!p || qty <= 0 || p.availability === 'OUT_OF_STOCK') {
      return { ok: false, status: 409, error: `Item ${r.productId} is unavailable or out of stock.` };
    }
    const reqSku = String(r.variantSku || '').trim();
    const reqSize = String(r.size || '').trim();
    const reqColor = String(r.color || '').trim();
    const variants = Array.isArray(p.variants) ? p.variants : [];
    const matchedVariant = variants.find((v) => {
      if (reqSku && v.sku === reqSku) return true;
      if (reqSize || reqColor) {
        const sOk = reqSize ? v.size.toLowerCase() === reqSize.toLowerCase() : true;
        const cOk = reqColor ? v.color.toLowerCase() === reqColor.toLowerCase() : true;
        return sOk && cOk;
      }
      return false;
    });
    if (reqSku && !matchedVariant) {
      return { ok: false, status: 404, error: `Selected variant ${reqSku} for ${p.name} was not found.` };
    }
    if (
      matchedVariant &&
      (matchedVariant.availability === 'OUT_OF_STOCK' ||
        (p.availability === 'IN_STOCK' && Number(matchedVariant.stock || 0) < qty))
    ) {
      return {
        ok: false,
        status: 409,
        code: 'INSUFFICIENT_STOCK',
        error: `${p.name} (${matchedVariant.size}${matchedVariant.color ? ` / ${matchedVariant.color}` : ''}) has insufficient stock.`,
      };
    }
    const unitPrice = Number(p.price || 0) + Number(matchedVariant?.priceAdjustment || 0);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      return {
        ok: false,
        status: 400,
        code: 'CUSTOM_QUOTE_REQUIRED',
        error: `${p.name} requires a custom quotation and cannot use direct payment checkout.`,
      };
    }
    subtotal += unitPrice * qty;
    verifiedItems.push({
      productId: p.productId,
      sku: matchedVariant?.sku || p.sku,
      variantId: matchedVariant?.id ?? null,
      variantSku: matchedVariant?.sku || null,
      name: p.name,
      category: p.categoryName,
      size: matchedVariant?.size || reqSize || 'Standard',
      color: matchedVariant?.color || reqColor || '',
      availability: matchedVariant?.availability || p.availability,
      quantity: qty,
      unitPrice,
      lineTotal: unitPrice * qty,
    });
  }
  return { ok: true, subtotal, totalAmount: subtotal, verifiedItems, pinMatch };
}

export async function applyOrderInventoryAndLedgerTx(
  tx: any,
  input: {
    orderId: string;
    orderStatus: string;
    paymentStatus: string;
    total: number;
    customerName: string;
    customerPhone: string;
    deliveryAddress: string;
    pinCode: string;
    pinMatch?: any;
    verifiedItems: any[];
    actor?: string;
    statusNote?: string;
  },
) {
  for (const it of input.verifiedItems) {
    if (it.variantId) {
      if (it.availability === 'IN_STOCK') {
        const res = await tx.productVariant.updateMany({
          where: {
            id: it.variantId,
            stock: { gte: it.quantity },
          },
          data: {
            stock: { decrement: it.quantity },
          },
        });
        if (!res || res.count === 0) {
          throw new Error(`CONCURRENT_OUT_OF_STOCK:${it.name}`);
        }
      }
      // Best-effort sync to CommerceInventoryItem if SKU exists in warehouse inventory
      const inv = await tx.commerceInventoryItem
        .findUnique({ where: { sku: it.sku } })
        .catch(() => null);
      if (inv && Number(inv.onHandQty || 0) >= it.quantity) {
        await tx.commerceInventoryItem.update({
          where: { sku: it.sku },
          data: {
            onHandQty: { decrement: it.quantity },
            reservedQty: { increment: it.quantity },
          },
        });
      }
    }
  }

  await tx.commerceOrderAddress.create({
    data: {
      orderId: input.orderId,
      recipient: input.customerName,
      phone: input.customerPhone,
      fullAddress: String(input.deliveryAddress || '').slice(0, 500) || 'Address provided at checkout',
      city: String(input.pinMatch?.city || ''),
      state: String(input.pinMatch?.state || ''),
      pinCode: String(input.pinCode || '').slice(0, 16),
    },
  });

  await tx.commerceOrderStatusHistory.create({
    data: {
      orderId: input.orderId,
      fromState: '',
      toState: input.orderStatus,
      actor: input.actor || 'CHECKOUT',
      note: input.statusNote || `Order created (${input.paymentStatus})`,
    },
  });

  if (input.paymentStatus === 'PAID' && input.total > 0) {
    await tx.commerceRevenueLedger.create({
      data: {
        entryId: `REV-${input.orderId}-${Date.now()}`,
        orderId: input.orderId,
        entryType: 'ONLINE_SALE',
        amount: input.total,
      },
    });
  }
}
