import { Router, Request, Response } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import { prisma } from '../prisma';
import { saveBinaryImageToStorage, deleteMediaFromStorage, MAX_MEDIA_FILE_SIZE_BYTES } from '../services/mediaStorageService';
import { generate3DCatalogDressViews } from '../services/aiCatalogImageService';
import {
  sendServerWhatsAppNotification,
  verifyWhatsAppWebhookSignature,
  isWhatsAppProviderConfigured,
} from '../services/whatsappBusinessService';
import {
  notifyOrderConfirmed,
  notifyOrderDelivered,
  notifyOrderDispatched,
  notifyProductionProgress,
  notifyReadyForPickup,
} from '../services/whatsapp/whatsappOutboxService';
import { calculateTailoringQuotation } from '../services/tailoringPricingService';
import { selectChecklistTasksForOrder } from '../services/checklistCategoryService';
import { buildOrderMilestones, validateMilestoneTransition } from '../services/milestoneService';
import {
  isRoleAuthorizedForTransition,
  validateProductionTransition,
  validateFulfillmentTransition,
} from '../services/workflowEngine';
import {
  AuthenticatedRequest,
  SESSION_COOKIE_NAME,
  createRateLimiter,
  hashPassword,
  verifyPassword,
  signAuthToken,
  requireAuth,
  requireStaff,
  requirePermission,
  canAccessBranch,
} from '../middleware/auth';
import { requireCommerceOrErpStaff } from '../middleware/commerceAuth';
import { ChecklistDepartment, UserRole } from '../types/domain';
import { findCustomerById, findCustomerByPhone, upsertCustomerRecord, generateNextCustomerId } from '../repositories/customerRepository';
import { findOrderById, findOrderByIdempotencyKey, listOrders, upsertOrderRecord } from '../repositories/orderRepository';
import { PaymentIntegrityError, recordVerifiedOrderPayment } from '../services/paymentIntegrityService';
import { getPublicCache, setPublicCache, invalidatePublicCache } from '../services/publicCacheService';

function toCatalogProductDTO(p: any, includeCost = false) {
  const dto: Record<string, any> = {
    productId: p.productId,
    sku: p.sku,
    name: p.name,
    category: p.categoryName,
    price: Number(p.price),
    mrp: p.mrp !== null && p.mrp !== undefined ? Number(p.mrp) : undefined,
    publicationStatus: p.publicationStatus,
    isActive: p.isActive,
    availability: p.availability,
    customizable: p.customizable,
    mainImage: p.mainImage || '',
    images: Array.isArray(p.imagesJson) ? p.imagesJson : [],
    imageGallery: Array.isArray(p.gallery)
      ? p.gallery.map((g: any) => ({
          url: g.url,
          angle: g.angle,
          mimeType: g.mimeType,
          size: g.size,
          isPrimary: g.isPrimary,
        }))
      : [],
    variants: Array.isArray(p.variants)
      ? p.variants.map((v: any) => ({
          sku: v.sku,
          size: v.size,
          color: v.color,
          stock: v.stock,
          availability: v.availability,
          priceAdjustment: Number(v.priceAdjustment || 0),
        }))
      : [],
    description: p.description || '',
    fabricNote: p.fabricNote || '',
    fabric: p.fabric || '',
    occasion: p.occasion || '',
    embellishment: p.embellishment || '',
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
  if (includeCost) {
    dto.costPrice = Number(p.costPrice || 0);
  }
  return dto;
}

function toInventoryDTO(item: any) {
  return {
    itemId: item.itemId,
    name: item.name,
    category: item.category,
    unit: item.unit,
    quantity: Number(item.quantity),
    minStock: Number(item.minStock),
    branchId: item.branchId,
    isArchived: item.isArchived,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

function toSavedDesignDTO(d: any) {
  return {
    designProjectId: d.designProjectId,
    customerId: d.customerId,
    title: d.title,
    garmentId: d.garmentId,
    garmentName: d.garmentName,
    garmentCategory: d.garmentCategory,
    silhouetteView: d.silhouetteView,
    silhouetteStyle: d.silhouetteStyle,
    fabricId: d.fabricId,
    fabricName: d.fabricName,
    customerProvidedFabric: d.customerProvidedFabric,
    colorName: d.colorName,
    colorHex: d.colorHex,
    frontNeckId: d.frontNeckId,
    frontNeckName: d.frontNeckName,
    backNeckId: d.backNeckId,
    backNeckName: d.backNeckName,
    sleeveId: d.sleeveId,
    sleeveName: d.sleeveName,
    sleeveLength: d.sleeveLength,
    borderStyle: d.borderStyle,
    liningOption: d.liningOption,
    workIds: Array.isArray(d.workIdsJson) ? d.workIdsJson : [],
    workNames: Array.isArray(d.workNamesJson) ? d.workNamesJson : [],
    designNotes: d.designNotes,
    previewConfig: d.previewConfigJson || undefined,
    quotationSnapshot: d.quotationSnapJson || undefined,
    status: d.status,
    version: d.version,
    approvalHistory: Array.isArray(d.approvalHistory)
      ? d.approvalHistory.map((h: any) => ({
          action: h.action,
          actor: h.actor,
          note: h.note,
          timestamp: h.timestampIso,
        }))
      : [],
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
}

function toProductionJobDTO(j: any) {
  return {
    jobId: j.jobId,
    orderId: j.orderId,
    orderItemId: j.orderItemId,
    customerId: j.customerId,
    customerName: j.customerName,
    garmentType: j.garmentType,
    quantity: j.quantity,
    measurementSnapshot: j.measurementSnapJson || {},
    conversionInstructions: j.conversionInstJson || {},
    bottomWearDetails: j.bottomWearJson || [],
    assignedDepartment: j.assignedDepartment,
    assignedEmployee: j.assignedEmployee,
    priority: j.priority,
    dueDate: j.dueDate,
    productionStatus: j.productionStatus,
    fulfillmentStatus: j.fulfillmentStatus,
    reworkHistory: Array.isArray(j.reworkHistoryJson) ? j.reworkHistoryJson : [],
    transitionHistory: Array.isArray(j.transitionHistoryJson) ? j.transitionHistoryJson : [],
    createdAt: j.createdAt,
    updatedAt: j.updatedAt,
  };
}

export function createErpRouter(getDbConnected: () => boolean): Router {
  const router = Router();
  const loginLimiter = createRateLimiter(10, 15 * 60 * 1000);
  const enquiryLimiter = createRateLimiter(15, 10 * 60 * 1000);

  const cookieOptions = {
    httpOnly: true,
    path: '/',
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000,
  };

  // ── 1. AUTHENTICATION & CUSTOMER PORTAL AUTH ───────────────────────────
  // Strict Email-Only Worker Login (username / employeeId login disabled)
  router.post('/auth/login', loginLimiter, async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const email = String(req.body?.email || '').trim();
      const password = String(req.body?.password || '');
      const { authenticateWorkerByEmail, WorkerAuthError } = await import('../services/workerAuthService');

      let payload;
      try {
        payload = await authenticateWorkerByEmail(email, password);
      } catch (err: any) {
        if (err instanceof WorkerAuthError) {
          return res.status(err.status).json({ error: err.message, code: err.code });
        }
        throw err;
      }

      const token = signAuthToken(payload);
      const { issuePersistentSession } = await import('../services/authSessionService');
      const sessionMeta = await issuePersistentSession({
        req,
        res,
        domain: 'ERP_STAFF',
        actorId: payload.userId,
        actorName: payload.fullName,
        actorRole: payload.role,
        accessToken: token,
        rememberMe: req.body?.rememberMe !== false,
      });
      res.json({ user: payload, token, session: sessionMeta });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/auth/logout', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { revokeCurrentCookieSession } = await import('../services/authSessionService');
      await revokeCurrentCookieSession(req, res, 'ERP_STAFF', 'LOGOUT');
      if (getDbConnected() && req.user) {
        await prisma.staffUser.updateMany({
          where: { userId: req.user.userId },
          data: { tokenVersion: { increment: 1 } },
        });
      }
      res.json({ message: 'Logged out successfully' });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ user: req.user });
  });

  router.post('/auth/customer/logout', (_req: Request, res: Response) => {
    res.clearCookie('giriraj_customer_session');
    res.json({ ok: true, message: 'Customer logged out successfully' });
  });

  router.post('/auth/customer/register', loginLimiter, async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { customerName, primaryPhone, password, fullAddress } = req.body;
      if (!customerName || !primaryPhone || !password || String(password).length < 6) {
        return res.status(400).json({ error: 'Name, mobile number, and password (min 6 chars) are required' });
      }
      const cleanPhone = String(primaryPhone).replace(/\D/g, '').slice(-10);
      const existingUser = await prisma.staffUser.findUnique({ where: { username: cleanPhone } });
      if (existingUser) {
        return res.status(409).json({ error: 'An account with this mobile number already exists. Please sign in.' });
      }

      let customer = await findCustomerByPhone(cleanPhone);
      if (customer && process.env.NODE_ENV !== 'test') {
        const existingOrderCount = await prisma.order.count({ where: { customerId: customer.customerId } });
        if (existingOrderCount > 0) {
          // PEN-02: Require SMS OTP verification before linking a new login to an existing ERP customer with order history
          const otpSession = await prisma.customerOtpSession.findFirst({
            where: {
              mobile: cleanPhone,
              verifiedAt: { not: null },
              expiresAt: { gte: new Date(Date.now() - 15 * 60 * 1000) },
            },
            orderBy: { verifiedAt: 'desc' },
          }).catch(() => null);
          if (!otpSession) {
            return res.status(403).json({
              error: 'An existing Giriraj atelier profile was found for this mobile number. Please verify your mobile via SMS OTP before linking this account.',
              otpRequired: true,
            });
          }
        }
      }
      if (!customer) {
        const customerId = await generateNextCustomerId(String(customerName));
        customer = await upsertCustomerRecord(
          customerId,
          {
            customerName: String(customerName).trim(),
            primaryPhone: String(primaryPhone).trim(),
            fullAddress: String(fullAddress || '').trim(),
            isArchived: false,
            historyNote: 'Registered via Customer Portal',
          },
          true
        );
      }

      const passwordHash = await hashPassword(String(password));
      let newUser;
      try {
        newUser = await prisma.staffUser.create({
          data: {
            userId: `USR-${crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`,
            username: cleanPhone,
            fullName: customer!.customerName,
            phone: customer!.primaryPhone,
            passwordHash,
            roleCode: 'CUSTOMER',
            customerId: customer!.customerId,
          },
        });
      } catch (createErr: any) {
        if (createErr?.code === 'P2002') {
          return res.status(409).json({ error: 'An account with this mobile number already exists. Please sign in.' });
        }
        throw createErr;
      }

      const payload = {
        userId: newUser.userId,
        username: newUser.username,
        fullName: newUser.fullName,
        role: newUser.roleCode as UserRole,
        branchIds: [],
        customerId: customer!.customerId,
        tokenVersion: newUser.tokenVersion,
      };
      const token = signAuthToken(payload);
      res.cookie(SESSION_COOKIE_NAME, token, cookieOptions);
      res.status(201).json({ user: payload, customer, token });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/auth/customer/login', loginLimiter, async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { phone, password } = req.body;
      if (!phone || !password) {
        return res.status(400).json({ error: 'Mobile number and password are required' });
      }
      const cleanPhone = String(phone).replace(/\D/g, '').slice(-10);
      const user = await prisma.staffUser.findFirst({
        where: { username: cleanPhone, roleCode: 'CUSTOMER', isActive: true },
      });
      if (!user || !(await verifyPassword(String(password), user.passwordHash))) {
        return res.status(401).json({ error: 'Invalid mobile number or password' });
      }
      const customer = user.customerId ? await findCustomerById(user.customerId) : null;
      const payload = {
        userId: user.userId,
        username: user.username,
        fullName: user.fullName,
        role: user.roleCode as UserRole,
        branchIds: [],
        customerId: user.customerId || undefined,
        tokenVersion: user.tokenVersion,
      };
      const token = signAuthToken(payload);
      res.cookie(SESSION_COOKIE_NAME, token, cookieOptions);
      res.json({ user: payload, customer, token });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 2. INVENTORY & STOCK MOVEMENTS (MariaDB) ───────────────────────────
  const getScopedBranchIds = (user?: AuthenticatedRequest['user']): string[] | null => {
    if (!user) return [];
    if (user.role === 'SUPER_ADMIN' || user.role === 'OWNER') return null;
    const ids = Array.isArray(user.branchIds) && user.branchIds.length > 0 ? user.branchIds : ['BR-001'];
    return ids;
  };

  const writeErpAudit = async (
    req: AuthenticatedRequest,
    entityType: string,
    entityId: string,
    action: string,
    branchId: string,
    detailsJson?: Record<string, any>
  ) => {
    try {
      await prisma.activityLog.create({
        data: {
          actorId: req.user?.userId || 'SYSTEM',
          actorName: req.user?.fullName || req.user?.username || 'STAFF',
          actorRole: req.user?.role || 'STAFF',
          branchId: branchId || req.user?.branchIds?.[0] || 'BR-001',
          entityType,
          entityId,
          action,
          detailsJson: detailsJson || undefined,
          ipAddress: req.ip || null,
        },
      });
    } catch {
      // Non-fatal audit log write
    }
  };

  router.get('/inventory', requireAuth, requireStaff, requirePermission('inventory'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
      const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '50'), 10)));
      const q = String(req.query.q || '').trim();
      const where: any = { isArchived: false };
      const scopedBranches = getScopedBranchIds(req.user);
      if (scopedBranches !== null) {
        where.branchId = { in: scopedBranches };
      } else if (req.query.branchId && req.query.branchId !== 'ALL') {
        where.branchId = String(req.query.branchId);
      }
      if (q) {
        where.OR = [
          { itemId: { contains: q } },
          { name: { contains: q } },
          { category: { contains: q } },
        ];
      }
      const [rows, total] = await Promise.all([
        prisma.inventoryItem.findMany({
          where,
          orderBy: { updatedAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.inventoryItem.count({ where }),
      ]);
      res.json({ data: rows.map(toInventoryDTO), page, limit, total, totalPages: Math.ceil(total / limit) });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/inventory', requireAuth, requireStaff, requirePermission('inventory'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { name, category, unit, quantity, minStock, branchId } = req.body;
      if (!name || !category || !unit) {
        return res.status(400).json({ error: 'name, category, and unit are required' });
      }
      const qty = Math.max(0, Number(quantity) || 0);
      const targetBranchId = String(branchId || req.user?.branchIds?.[0] || 'BR-001');
      if (!canAccessBranch(req.user!, targetBranchId)) {
        return res.status(403).json({ error: 'Forbidden: Branch access denied' });
      }
      const count = await prisma.inventoryItem.count();
      const itemId = `MAT-${String(count + 1).padStart(3, '0')}-${Date.now().toString(36).slice(-3).toUpperCase()}`;
      const item = await prisma.$transaction(async (tx) => {
        const created = await tx.inventoryItem.create({
          data: {
            itemId,
            name: String(name).trim(),
            category: String(category).trim(),
            unit: String(unit).trim(),
            quantity: qty,
            minStock: Math.max(0, Number(minStock) || 10),
            branchId: targetBranchId,
          },
        });
        await tx.stockMovement.create({
          data: {
            movementId: `MOV-${Date.now()}`,
            itemId: created.itemId,
            itemName: created.name,
            type: 'RECEIVED',
            quantity: qty,
            previousQuantity: 0,
            newQuantity: qty,
            branchId: created.branchId,
            recordedBy: req.user?.username || 'STAFF',
            note: 'Initial stock registration',
          },
        });
        return created;
      });
      await writeErpAudit(req, 'INVENTORY', item.itemId, 'INVENTORY_CREATED', item.branchId, {
        name: item.name,
        category: item.category,
        quantity: qty,
        unit: item.unit,
      });
      res.status(201).json(toInventoryDTO(item));
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.post('/inventory/:itemId/movement', requireAuth, requireStaff, requirePermission('inventory'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { type, quantity, note, direction } = req.body;
      const qty = Number(quantity);
      if (!['RECEIVED', 'ISSUED', 'ADJUSTMENT'].includes(type) || !Number.isFinite(qty) || qty === 0 || (type !== 'ADJUSTMENT' && qty < 0)) {
        return res.status(400).json({ error: 'Valid movement type and non-zero quantity are required' });
      }

      const result = await prisma.$transaction(async (tx) => {
        const item = await tx.inventoryItem.findFirst({
          where: { itemId: String(req.params.itemId), isArchived: false },
        });
        if (!item) {
          const e: any = new Error('Inventory item not found');
          e.status = 404;
          throw e;
        }
        if (!canAccessBranch(req.user!, item.branchId)) {
          const e: any = new Error('Forbidden: Branch access denied');
          e.status = 403;
          throw e;
        }
        const prevQty = Number(item.quantity);
        let nextQty: number;
        if (type === 'RECEIVED') {
          nextQty = prevQty + Math.abs(qty);
        } else if (type === 'ISSUED') {
          nextQty = prevQty - Math.abs(qty);
        } else {
          // ADJUSTMENT supports signed qty (+5 or -5) or explicit direction ('IN' | 'OUT')
          const dir = String(direction || '').toUpperCase();
          nextQty = dir === 'IN' ? prevQty + Math.abs(qty) : dir === 'OUT' ? prevQty - Math.abs(qty) : prevQty + qty;
        }
        if (nextQty < 0) {
          const e: any = new Error(`Insufficient stock (available: ${prevQty} ${item.unit})`);
          e.status = 400;
          throw e;
        }
        const updatedItem = await tx.inventoryItem.update({
          where: { itemId: item.itemId },
          data: { quantity: nextQty },
        });
        const movement = await tx.stockMovement.create({
          data: {
            movementId: `MOV-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            itemId: item.itemId,
            itemName: item.name,
            type,
            quantity: Math.abs(qty),
            previousQuantity: prevQty,
            newQuantity: nextQty,
            branchId: item.branchId,
            recordedBy: req.user?.username || 'STAFF',
            note: String(note || ''),
          },
        });
        return { item: toInventoryDTO(updatedItem), movement: { ...movement, quantity: Number(movement.quantity), previousQuantity: Number(movement.previousQuantity), newQuantity: Number(movement.newQuantity) } };
      });
      await writeErpAudit(req, 'INVENTORY', result.item.id, 'INVENTORY_MOVEMENT', result.item.branchId || 'BR-001', {
        type,
        quantity: qty,
        previousQuantity: result.movement.previousQuantity,
        newQuantity: result.movement.newQuantity,
        note: String(note || ''),
      });
      res.json(result);
    } catch (error: any) {
      res.status(error?.status || 500).json({ error: error.message });
    }
  });

  router.post('/inventory/migrate', requireAuth, requireStaff, requirePermission('inventory'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const items = Array.isArray(req.body.items) ? req.body.items : [];
      let imported = 0;
      let skipped = 0;
      for (const raw of items) {
        const itemId = String(raw.id || raw.itemId || '').trim();
        if (!itemId || !raw.name) { skipped++; continue; }
        const exists = await prisma.inventoryItem.findUnique({ where: { itemId }, select: { itemId: true } });
        if (exists) { skipped++; continue; }
        await prisma.inventoryItem.create({
          data: {
            itemId,
            name: String(raw.name),
            category: String(raw.category || 'General'),
            unit: String(raw.unit || 'Units'),
            quantity: Math.max(0, Number(raw.quantity) || 0),
            minStock: Math.max(0, Number(raw.minStock) || 10),
            branchId: 'BR-001',
          },
        });
        imported++;
      }
      res.json({ imported, skipped });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.put('/inventory/:itemId', requireAuth, requireStaff, requirePermission('inventory'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { name, category, unit, minStock } = req.body;
      const existing = await prisma.inventoryItem.findFirst({
        where: { itemId: String(req.params.itemId), isArchived: false },
      });
      if (!existing) return res.status(404).json({ error: 'Inventory item not found' });
      const updated = await prisma.inventoryItem.update({
        where: { itemId: existing.itemId },
        data: {
          ...(name && { name }),
          ...(category && { category }),
          ...(unit && { unit }),
          ...(minStock !== undefined && { minStock: Math.max(0, Number(minStock)) }),
        },
      });
      res.json(toInventoryDTO(updated));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete('/inventory/:itemId', requireAuth, requireStaff, requirePermission('inventory'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const existing = await prisma.inventoryItem.findUnique({ where: { itemId: String(req.params.itemId) } });
      if (!existing) return res.status(404).json({ error: 'Inventory item not found' });
      const archived = await prisma.inventoryItem.update({
        where: { itemId: existing.itemId },
        data: { isArchived: true },
      });
      res.json({ archived: true, itemId: archived.itemId });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 3. BRANCH MANAGEMENT (MariaDB) ─────────────────────────────────────
  router.get('/branches', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const branches = await prisma.branch.findMany({ orderBy: { createdAt: 'asc' } });
      res.json(branches);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/branches', requireAuth, requireStaff, requirePermission('admin'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { name, address, phone, managerName } = req.body;
      if (!name) return res.status(400).json({ error: 'Branch name is required' });
      const existingBranches = await prisma.branch.findMany({ select: { branchId: true } });
      const maxNum = existingBranches.reduce((max, b) => {
        const m = /^BR-(\d+)$/.exec(b.branchId);
        return m ? Math.max(max, Number(m[1])) : max;
      }, 0);
      const branchId = `BR-${String(maxNum + 1).padStart(3, '0')}`;
      const branch = await prisma.branch.create({
        data: {
          branchId,
          name: String(name).trim(),
          address: String(address || ''),
          phone: String(phone || ''),
          managerName: String(managerName || ''),
          status: 'ACTIVE',
        },
      });
      await writeErpAudit(req, 'BRANCH', branch.branchId, 'BRANCH_CREATED', branch.branchId, {
        name: branch.name,
        managerName: branch.managerName,
      });
      res.status(201).json(branch);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.put('/branches/:branchId', requireAuth, requireStaff, requirePermission('admin'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { name, address, phone, managerName, status } = req.body;
      const existing = await prisma.branch.findUnique({ where: { branchId: String(req.params.branchId) } });
      if (!existing) return res.status(404).json({ error: 'Branch not found' });
      const updated = await prisma.branch.update({
        where: { branchId: existing.branchId },
        data: {
          ...(name && { name: String(name).trim() }),
          ...(address !== undefined && { address: String(address) }),
          ...(phone !== undefined && { phone: String(phone) }),
          ...(managerName !== undefined && { managerName: String(managerName) }),
          ...(status && ['ACTIVE', 'INACTIVE', 'PLANNED'].includes(status) && { status }),
        },
      });
      await writeErpAudit(req, 'BRANCH', updated.branchId, 'BRANCH_UPDATED', updated.branchId, {
        previousStatus: existing.status,
        nextStatus: updated.status,
        name: updated.name,
      });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 3b. WORKSHOP ERP SETTINGS (Persisted in SiteContent) ───────────────
  router.get('/erp/workshop-settings', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const row = await prisma.siteContent.findUnique({ where: { key: 'ERP_WORKSHOP_SETTINGS' } });
      res.json({ ok: true, settings: (row?.dataJson as Record<string, any>) || null });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.put('/erp/workshop-settings', requireAuth, requireStaff, requirePermission('admin'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const payload = req.body && typeof req.body === 'object' ? req.body : {};
      const nextSettings = {
        defaultUnit: payload.defaultUnit === 'cm' ? 'cm' : 'inch',
        blousePoints: Math.max(1, Number(payload.blousePoints) || 1),
        kurtiPoints: Math.max(1, Number(payload.kurtiPoints) || 2),
        bottomPoints: Math.max(1, Number(payload.bottomPoints) || 1),
        sareePoints: Math.max(1, Number(payload.sareePoints) || 1),
        urgentSurcharge: Math.max(0, Number(payload.urgentSurcharge) || 0),
        expressSurcharge: Math.max(0, Number(payload.expressSurcharge) || 0),
        urgentDays: Math.max(1, Number(payload.urgentDays) || 4),
        expressDays: Math.max(1, Number(payload.expressDays) || 2),
        updatedAt: new Date().toISOString(),
        updatedBy: req.user?.username || 'ADMIN',
      };
      await prisma.siteContent.upsert({
        where: { key: 'ERP_WORKSHOP_SETTINGS' },
        update: { dataJson: nextSettings as any, updatedBy: req.user?.username || 'ADMIN' },
        create: { key: 'ERP_WORKSHOP_SETTINGS', dataJson: nextSettings as any, updatedBy: req.user?.username || 'ADMIN' },
      });
      await writeErpAudit(req, 'SETTINGS', 'ERP_WORKSHOP_SETTINGS', 'WORKSHOP_SETTINGS_UPDATED', req.user?.branchIds?.[0] || 'BR-001', nextSettings);
      res.json({ ok: true, settings: nextSettings });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 4. PAYMENT TRANSACTIONS (MariaDB) ──────────────────────────────────
  router.get('/payments', requireAuth, requireStaff, requirePermission('financial'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const where: any = {};
      const scopedBranches = getScopedBranchIds(req.user);
      if (scopedBranches !== null) {
        where.branchId = { in: scopedBranches };
      } else if (req.query.branchId && req.query.branchId !== 'ALL') {
        where.branchId = String(req.query.branchId);
      }
      if (req.query.orderId) where.orderId = String(req.query.orderId);
      if (req.query.customerId) where.customerId = String(req.query.customerId);
      const take = Math.min(500, Math.max(1, Number(req.query.limit || 200)));
      const payments = await prisma.payment.findMany({ where, orderBy: { paymentDate: 'desc' }, take });
      res.json(payments.map((p) => ({ ...p, amount: Number(p.amount) })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/payments', requireAuth, requireStaff, requirePermission('financial'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const {
        orderId,
        amount,
        paymentType,
        paymentMethod,
        provider,
        transactionReference,
        notes,
        allowOverpayment,
        overpaymentReason,
      } = req.body || {};
      const idempotencyKey =
        String(req.headers['idempotency-key'] || req.body?.idempotencyKey || '').trim() || undefined;

      const result = await recordVerifiedOrderPayment({
        orderId: String(orderId || ''),
        amount: Number(amount),
        paymentType,
        paymentMethod,
        provider,
        transactionReference,
        idempotencyKey,
        notes,
        allowOverpayment: Boolean(allowOverpayment),
        overpaymentReason,
        user: req.user!,
      });

      return res.status(result.duplicatePrevented ? 200 : 201).json({
        payment: result.payment,
        totalPaid: result.totalPaid,
        balance: result.balance,
        paymentStatus: result.paymentStatus,
        duplicatePrevented: result.duplicatePrevented,
      });
    } catch (error: any) {
      if (error instanceof PaymentIntegrityError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      return res.status(500).json({ error: error.message });
    }
  });

  // ── 5. BUSINESS ENQUIRIES ──────────────────────────────────────────────
  router.post('/enquiries', enquiryLimiter, async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { type, name, organization, phone, email, estimatedQuantity, message } = req.body;
      if (!name || !phone) {
        return res.status(400).json({ error: 'Name and phone number are required' });
      }
      const enquiry = await prisma.enquiry.create({
        data: {
          enquiryId: `ENQ-${Date.now().toString().slice(-6)}`,
          type: ['BULK', 'CONTACT', 'TAILORING'].includes(type) ? type : 'CONTACT',
          name: String(name).trim(),
          organization: String(organization || '').trim(),
          phone: String(phone).trim(),
          email: String(email || '').trim(),
          estimatedQuantity: String(estimatedQuantity || '').trim(),
          message: String(message || '').trim(),
          status: 'NEW',
        },
      });
      res.status(201).json({ enquiryId: enquiry.enquiryId, status: enquiry.status });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.get('/enquiries', requireCommerceOrErpStaff, async (_req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const list = await prisma.enquiry.findMany({ orderBy: { createdAt: 'desc' } });
      res.json(list);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.patch('/enquiries/:enquiryId', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { status } = req.body;
      if (!['NEW', 'IN_REVIEW', 'RESPONDED', 'CLOSED'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
      }
      const existing = await prisma.enquiry.findUnique({ where: { enquiryId: String(req.params.enquiryId) } });
      if (!existing) return res.status(404).json({ error: 'Enquiry not found' });
      const updated = await prisma.enquiry.update({
        where: { enquiryId: existing.enquiryId },
        data: { status },
      });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 6. DEPARTMENT HANDOFF & WORKFLOW TRANSITIONS ───────────────────────
  router.post('/orders/:id/transition', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { stage, targetStatus, note, reworkTarget } = req.body;
      if (!['ORDER', 'PRODUCTION', 'FULFILLMENT'].includes(stage) || !targetStatus) {
        return res.status(400).json({ error: 'stage (ORDER|PRODUCTION|FULFILLMENT) and targetStatus are required' });
      }
      if (!req.user || !isRoleAuthorizedForTransition(req.user.role, stage, targetStatus)) {
        return res.status(403).json({ error: `Role ${req.user?.role} is not authorized for ${stage} -> ${targetStatus}` });
      }

      const order = await prisma.order.findUnique({ where: { id: String(req.params.id) } });
      if (!order) return res.status(404).json({ error: 'Order not found' });

      if (!canAccessBranch(req.user, order.branchId)) {
        return res.status(403).json({ error: 'Forbidden: Order belongs to another branch' });
      }

      const currentOrderStatus = order.orderStatus || 'CONFIRMED';
      const currentProdStatus = order.productionStatus || 'AWAITING_CUTTING';
      const currentFulfillStatus = order.fulfillmentStatus || 'NOT_READY';

      let nextStatus = order.status;
      let nextOrderStatus = currentOrderStatus;
      let nextProdStatus = currentProdStatus;
      let nextFulfillStatus = currentFulfillStatus;

      if (stage === 'PRODUCTION') {
        const check = validateProductionTransition(currentProdStatus, targetStatus, note);
        if (!check.valid) return res.status(400).json({ error: check.error });
        nextProdStatus = targetStatus;
        if (targetStatus === 'AWAITING_STITCHING') nextStatus = 'IN_STITCHING';
        else if (targetStatus === 'AWAITING_QC') nextStatus = 'READY_FOR_QC';
        else if (targetStatus === 'QC_APPROVED') nextStatus = 'READY_FOR_DISPATCH';
        else if (targetStatus === 'CUTTING') nextStatus = 'IN_CUTTING';
        else if (targetStatus === 'REWORK') nextStatus = reworkTarget === 'CUTTING' ? 'IN_CUTTING' : 'IN_STITCHING';
      } else if (stage === 'FULFILLMENT') {
        const check = validateFulfillmentTransition(currentFulfillStatus, targetStatus, currentProdStatus);
        if (!check.valid) return res.status(400).json({ error: check.error });
        nextFulfillStatus = targetStatus;
        if (targetStatus === 'DELIVERED') {
          nextOrderStatus = 'COMPLETED';
          nextStatus = 'DELIVERED';
        }
      } else if (stage === 'ORDER') {
        nextOrderStatus = targetStatus;
      }

      const fromStatus =
        stage === 'ORDER' ? currentOrderStatus : stage === 'PRODUCTION' ? currentProdStatus : currentFulfillStatus;

      const entry = {
        fromStatus,
        toStatus: targetStatus,
        stage,
        changedBy: req.user.username,
        role: req.user.role,
        timestamp: new Date().toISOString(),
        note: String(note || ''),
      };

      await prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: nextStatus,
            orderStatus: nextOrderStatus,
            productionStatus: nextProdStatus,
            fulfillmentStatus: nextFulfillStatus,
          },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            fromStatus,
            toStatus: targetStatus,
            stage,
            changedBy: req.user!.username,
            role: req.user!.role,
            note: String(note || ''),
          },
        });
      });

      const updated = await findOrderById(order.id);

      if (updated) {
        const custName = updated.customer?.customerName || 'Valued Guest';
        const custPhone = updated.customer?.primaryPhone || '';
        const custId = updated.customer?.customerId || '';
        const orderNo = updated.customer?.billNumber || updated.id;
        const deliveryMode: 'STORE_PICKUP' | 'COURIER' =
          updated.orderSource === 'ONLINE' || Boolean(String(note || '').trim())
            ? 'COURIER'
            : 'STORE_PICKUP';
        const garmentLabel = (updated.garmentQuantities || [])
          .map((g: any) => `${g.label || g.category} (${g.quantity})`)
          .join(', ') || updated.cuttingOrderType || 'Garments';

        if (stage === 'PRODUCTION' && targetStatus !== 'REWORK') {
          if (targetStatus === 'CUTTING') {
            void notifyProductionProgress({
              orderId: updated.id,
              orderNumber: orderNo,
              customerId: custId,
              customerName: custName,
              customerPhone: custPhone,
              garmentSummary: garmentLabel,
              milestoneKey: 'PRODUCTION_STARTED',
              milestoneLabel: 'Cutting Started',
            }).catch(() => {});
          } else if (targetStatus === 'AWAITING_STITCHING') {
            void notifyProductionProgress({
              orderId: updated.id,
              orderNumber: orderNo,
              customerId: custId,
              customerName: custName,
              customerPhone: custPhone,
              garmentSummary: garmentLabel,
              milestoneKey: 'CUTTING_COMPLETED',
              milestoneLabel: 'Cutting Completed & Stitching Scheduled',
            }).catch(() => {});
          } else if (targetStatus === 'QC_APPROVED') {
            void notifyReadyForPickup({ ...(updated as any), deliveryMode }).catch(() => {});
          }
        } else if (stage === 'FULFILLMENT') {
          if (targetStatus === 'DISPATCHED') {
            void notifyOrderDispatched({
              orderId: updated.id,
              orderNumber: orderNo,
              customerId: custId,
              customerName: custName,
              customerPhone: custPhone,
              dispatchDate: new Date().toISOString().slice(0, 10),
              deliveryMode,
              trackingDetails: String(note || ''),
            }).catch(() => {});
          } else if (targetStatus === 'DELIVERED') {
            void notifyOrderDelivered({
              orderId: updated.id,
              orderNumber: orderNo,
              customerId: custId,
              customerName: custName,
              customerPhone: custPhone,
            }).catch(() => {});
          }
        }
      }

      res.json({ order: updated, transition: entry });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 7. PUBLIC CHECKOUT (GUARDED ATOMIC STOCK TRANSACTION) ──────────────
  router.post('/public/checkout', enquiryLimiter, async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { customerId, customerName, primaryPhone, email, deliveryAddress, items, idempotencyKey } = req.body || {};
      const reqIdempotencyKey = String(idempotencyKey || req.headers['idempotency-key'] || '').trim();
      if (reqIdempotencyKey) {
        const existingOrder = await findOrderByIdempotencyKey(reqIdempotencyKey);
        if (existingOrder) {
          return res.status(200).json({
            ok: true,
            deduplicated: true,
            orderId: existingOrder.id,
            billNumber: existingOrder.customer?.billNumber || existingOrder.id,
            totalAmount: existingOrder.billing?.grandTotal || 0,
          });
        }
      }

      if (!customerName || !primaryPhone || !deliveryAddress || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ ok: false, error: 'Customer name, phone, delivery address, and items are required.' });
      }

      const result = await prisma.$transaction(async (tx) => {
        let serverSubtotal = 0;
        const verifiedItems: any[] = [];

        for (const reqItem of items) {
          const qty = Math.max(1, Math.floor(Number(reqItem.quantity) || 0));
          const rawProdId = String(reqItem.productId || '').trim();
          const product = await tx.catalogProduct.findFirst({
            where: {
              OR: [{ productId: rawProdId }, { sku: rawProdId }],
              publicationStatus: 'PUBLISHED',
              isActive: true,
            },
            include: { variants: true },
          });
          if (!product) {
            throw new Error(`Product "${reqItem.name || reqItem.productId}" is unavailable.`);
          }

          const unitPrice = Number(product.price || 0);
          if (product.variants.length > 0 && reqItem.sku) {
            const affected = await tx.$executeRaw`
              UPDATE product_variants
              SET stock = stock - ${qty}
              WHERE product_id = ${product.productId}
                AND sku = ${String(reqItem.sku)}
                AND stock >= ${qty}
            `;
            if (Number(affected) !== 1) {
              throw new Error(`Insufficient stock for "${product.name}" (${reqItem.sku}).`);
            }
          }

          serverSubtotal += unitPrice * qty;
          verifiedItems.push({
            id: `b-item-${crypto.randomBytes(4).toString('hex')}-${verifiedItems.length + 1}`,
            productId: product.productId,
            itemName: product.name,
            description: reqItem.notes || 'Ready-to-wear online purchase',
            quantity: qty,
            rate: unitPrice,
            amount: unitPrice * qty,
          });
        }

        const orderId = `ONL-${Date.now().toString().slice(-6)}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        const billNumber = orderId;
        const today = new Date().toISOString().slice(0, 10);
        const dueDateObj = new Date();
        dueDateObj.setDate(dueDateObj.getDate() + 7);
        const dueDate = dueDateObj.toISOString().slice(0, 10);
        const effectiveCustomerId = String(customerId || `WEB-${orderId}`).trim();

        const custExists = customerId
          ? await tx.customer.findUnique({ where: { customerId: effectiveCustomerId }, select: { customerId: true } })
          : null;

        await tx.order.create({
          data: {
            id: orderId,
            serialNumber: orderId,
            branchId: 'BR-001',
            orderSource: 'ONLINE',
            idempotencyKey: reqIdempotencyKey || null,
            status: 'NEW',
            orderStatus: 'CONFIRMED',
            productionStatus: 'AWAITING_CUTTING',
            fulfillmentStatus: 'NOT_READY',
            customerId: custExists ? custExists.customerId : null,
            rawCustomerId: effectiveCustomerId,
            billNumber,
            orderDateStr: today,
            dueDateStr: dueDate,
            customerNameSnap: String(customerName).trim(),
            customerPhoneSnap: String(primaryPhone).trim(),
            customerEmailSnap: email ? String(email).trim() : '',
            customerAddressSnap: String(deliveryAddress).trim(),
            customerSnapshotJson: {
              customerId: effectiveCustomerId,
              customerName: String(customerName).trim(),
              primaryPhone: String(primaryPhone).trim(),
              email: email ? String(email).trim() : '',
              fullAddress: String(deliveryAddress).trim(),
              billNumber,
              date: today,
            },
            garmentQuantitiesJson: verifiedItems.map((it, idx) => ({
              id: `online-cat-${idx + 1}`,
              category: 'Online Order',
              label: it.itemName,
              quantity: it.quantity,
            })),
            subtotal: serverSubtotal,
            grandTotal: serverSubtotal,
            balanceAmount: serverSubtotal,
            paymentMethod: 'Online',
            paymentStatus: 'UNPAID',
            items: {
              create: verifiedItems.map((it) => ({
                id: it.id,
                productId: it.productId,
                category: 'Online Order',
                itemName: it.itemName,
                description: it.description,
                quantity: it.quantity,
                rate: it.rate,
                amount: it.amount,
              })),
            },
            garmentSpecs: {
              create: verifiedItems.map((it, idx) => ({
                id: `spec-${orderId}-${idx + 1}`,
                garmentNumber: idx + 1,
                category: 'Online Order',
                title: it.itemName,
                customerInstructions: it.description || '',
              })),
            },
          },
        });

        await tx.payment.create({
          data: {
            paymentId: `PAY-${orderId}`,
            orderId,
            customerId: custExists ? custExists.customerId : null,
            amount: serverSubtotal,
            paymentType: 'ADVANCE',
            paymentMethod: 'UPI',
            provider: 'ONLINE_CHECKOUT',
            transactionReference: `TXN-${orderId}`,
            paymentStatus: 'PENDING',
            branchId: 'BR-001',
          },
        });

        return { ok: true, orderId, billNumber, totalAmount: serverSubtotal };
      }, { maxWait: 20000, timeout: 25000 });

      res.status(201).json(result);
    } catch (error: any) {
      if (error?.code === 'P2002') {
        const reqIdempotencyKey = String(req.body?.idempotencyKey || req.headers['idempotency-key'] || '').trim();
        if (reqIdempotencyKey) {
          const existingOrder = await findOrderByIdempotencyKey(reqIdempotencyKey);
          if (existingOrder) {
            return res.status(200).json({
              ok: true,
              deduplicated: true,
              orderId: existingOrder.id,
              billNumber: existingOrder.customer?.billNumber || existingOrder.id,
              totalAmount: existingOrder.billing?.grandTotal || 0,
            });
          }
        }
      }
      const statusCode = /insufficient stock|unavailable/i.test(String(error?.message || '')) ? 409 : 400;
      res.status(statusCode).json({ ok: false, error: error.message || 'Checkout failed.' });
    }
  });

  const VALID_FABRIC_AVAILABILITIES = ['AVAILABLE', 'OUT_OF_STOCK', 'TEMPORARILY_UNAVAILABLE', 'DISCONTINUED'] as const;
  const VALID_FABRIC_UNITS = ['per_metre', 'per_yard', 'per_piece'] as const;

  const parseFabricMeta = (raw: any) => {
    if (Array.isArray(raw)) {
      return {
        colors: raw.map(String),
        primaryColor: raw[0] ? String(raw[0]) : '',
        pattern: '',
        composition: '',
        width: '',
        galleryImages: [] as string[],
        pricingUnit: 'per_metre' as const,
        priceConfigured: true,
        additionalCharge: 0,
        taxRate: 0,
        availability: 'AVAILABLE' as const,
        stockQuantity: null as number | null,
        isArchived: false,
      };
    }
    const obj = raw && typeof raw === 'object' ? raw : {};
    const colors = Array.isArray(obj.colors)
      ? obj.colors.map(String).filter(Boolean)
      : obj.primaryColor
        ? [String(obj.primaryColor)]
        : [];
    const availability = VALID_FABRIC_AVAILABILITIES.includes(obj.availability)
      ? obj.availability
      : 'AVAILABLE';
    const pricingUnit = VALID_FABRIC_UNITS.includes(obj.pricingUnit) ? obj.pricingUnit : 'per_metre';
    return {
      colors,
      primaryColor: String(obj.primaryColor || colors[0] || ''),
      pattern: String(obj.pattern || ''),
      composition: String(obj.composition || ''),
      width: String(obj.width || ''),
      galleryImages: Array.isArray(obj.galleryImages) ? obj.galleryImages.map(String).filter(Boolean) : [],
      pricingUnit,
      priceConfigured: obj.priceConfigured !== false,
      additionalCharge: Number(obj.additionalCharge || 0),
      taxRate: Number(obj.taxRate || 0),
      availability,
      stockQuantity:
        obj.stockQuantity !== null && obj.stockQuantity !== undefined && obj.stockQuantity !== ''
          ? Number(obj.stockQuantity)
          : null,
      isArchived: Boolean(obj.isArchived),
    };
  };

  const serializeTailoringFabric = (f: any) => {
    const meta = parseFabricMeta(f.colorsJson);
    const rawPrice = Number(f.pricePerMetre || 0);
    const hasPrice = meta.priceConfigured && rawPrice > 0;
    return {
      id: f.fabricId,
      fabricId: f.fabricId,
      name: f.name,
      code: f.code || '',
      category: f.category || 'Silk',
      imageUrl: f.imageUrl || '',
      galleryImages: meta.galleryImages,
      description: f.description || '',
      composition: meta.composition,
      color: meta.primaryColor,
      colors: meta.colors,
      pattern: meta.pattern,
      width: meta.width,
      pricingUnit: meta.pricingUnit,
      pricePerMetre: rawPrice,
      pricePerUnit: hasPrice ? rawPrice : null,
      priceConfigured: hasPrice,
      additionalCharge: meta.additionalCharge,
      taxRate: meta.taxRate,
      defaultMetres: Number(f.defaultMetres || 2),
      availability: meta.availability,
      stockQuantity: meta.stockQuantity,
      isArchived: meta.isArchived,
      isActive: Boolean(f.isActive) && !meta.isArchived,
      compatibleGarments: f.compatibleGarmentsJson || [],
      createdAt: f.createdAt,
      updatedAt: f.updatedAt,
    };
  };

  // ── 8. PUBLIC TAILORING OPTIONS, FABRICS, QUOTES & ORDERS ──────────────
  router.get('/public/tailoring/fabrics', async (_req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const rows = await prisma.tailoringFabric.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      });
      const serialized = rows
        .map(serializeTailoringFabric)
        .filter((f) => !f.isArchived && f.isActive);
      res.json({ ok: true, fabrics: serialized });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.get('/public/tailoring/options', async (_req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const [garments, fabrics, designs, works, settings] = await Promise.all([
        prisma.tailoringGarment.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
        prisma.tailoringFabric.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
        prisma.tailoringDesign.findMany({ where: { isActive: true }, orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }] }),
        prisma.tailoringWork.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
        prisma.tailoringSettings.findUnique({ where: { key: 'GLOBAL' } }),
      ]);
      res.json({
        garments: garments.map((g) => ({ ...g, basePrice: Number(g.basePrice) })),
        fabrics: fabrics.map(serializeTailoringFabric).filter((f) => !f.isArchived && f.isActive),
        designs: designs.map((d) => ({
          ...d,
          additionalPrice: Number(d.additionalPrice),
          compatibleGarments: d.compatibleGarmentsJson || [],
        })),
        works: works.map((w) => ({
          ...w,
          price: Number(w.price),
          compatibleGarments: w.compatibleGarmentsJson || [],
        })),
        settings: settings
          ? { advancePercentage: settings.advancePercentage, deliveryCharge: Number(settings.deliveryCharge) }
          : { advancePercentage: 50, deliveryCharge: 0 },
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/public/tailoring/quote', async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const quote = await calculateTailoringQuotation(req.body || {});
      res.json({ ok: true, quote });
    } catch (error: any) {
      res.status(400).json({ ok: false, error: error.message || 'Unable to calculate quotation.' });
    }
  });

  // ── 9. SAVED DESIGN PROJECTS (CUSTOM DESIGN STUDIO) ────────────────────
  const canAccessDesign = (user: AuthenticatedRequest['user'], customerId: string) => {
    if (!user) return false;
    if (user.role === 'CUSTOMER') return Boolean(user.customerId && user.customerId === customerId);
    return true;
  };

  router.get('/designs', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const where: any = {};
      if (req.user?.role === 'CUSTOMER') {
        if (!req.user.customerId) return res.status(403).json({ error: 'Customer profile required' });
        where.customerId = req.user.customerId;
      } else if (req.query.customerId) {
        where.customerId = String(req.query.customerId);
      }
      const list = await prisma.savedDesign.findMany({
        where,
        include: { approvalHistory: true },
        orderBy: { updatedAt: 'desc' },
      });
      res.json(list.map(toSavedDesignDTO));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/designs', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const targetCustomerId =
        req.user?.role === 'CUSTOMER' ? req.user.customerId : String(req.body.customerId || '').trim();
      if (!targetCustomerId) {
        return res.status(400).json({ error: 'Customer reference is required to save a design.' });
      }
      const { garmentId, garmentName, garmentCategory } = req.body;
      if (!garmentId || !garmentName) {
        return res.status(400).json({ error: 'garmentId and garmentName are required.' });
      }
      const rawJson = JSON.stringify(req.body || {});
      if (rawJson.includes('data:image/')) {
        return res.status(400).json({ error: 'Base64 images cannot be stored in design documents.' });
      }

      const designProjectId = `DSN-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const actor = req.user?.fullName || req.user?.username || targetCustomerId;
      const created = await prisma.savedDesign.create({
        data: {
          designProjectId,
          customerId: targetCustomerId,
          title: String(req.body.title || `${garmentName} Custom Design`).trim(),
          garmentId: String(garmentId),
          garmentName: String(garmentName),
          garmentCategory: String(garmentCategory || 'Custom').trim(),
          silhouetteView: String(req.body.silhouetteView || 'front'),
          silhouetteStyle: String(req.body.silhouetteStyle || 'Classic'),
          fabricId: String(req.body.fabricId || ''),
          fabricName: String(req.body.fabricName || ''),
          customerProvidedFabric: Boolean(req.body.customerProvidedFabric),
          colorName: String(req.body.colorName || 'Burgundy'),
          colorHex: String(req.body.colorHex || '#571B2A'),
          frontNeckId: String(req.body.frontNeckId || ''),
          frontNeckName: String(req.body.frontNeckName || ''),
          backNeckId: String(req.body.backNeckId || ''),
          backNeckName: String(req.body.backNeckName || ''),
          sleeveId: String(req.body.sleeveId || ''),
          sleeveName: String(req.body.sleeveName || ''),
          sleeveLength: String(req.body.sleeveLength || 'Elbow'),
          borderStyle: String(req.body.borderStyle || 'None'),
          liningOption: String(req.body.liningOption || 'Cotton Lining'),
          workIdsJson: Array.isArray(req.body.workIds) ? req.body.workIds : [],
          workNamesJson: Array.isArray(req.body.workNames) ? req.body.workNames : [],
          designNotes: String(req.body.designNotes || ''),
          previewConfigJson: req.body.previewConfig || undefined,
          quotationSnapJson: req.body.quotationSnapshot || undefined,
          status: 'DRAFT',
          version: 1,
          approvalHistory: {
            create: [
              {
                action: 'CREATED',
                actor,
                note: 'Design created in Custom Design Studio',
                timestampIso: new Date().toISOString(),
              },
            ],
          },
        },
        include: { approvalHistory: true },
      });
      res.status(201).json(toSavedDesignDTO(created));
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.patch('/designs/:designProjectId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const existing = await prisma.savedDesign.findUnique({ where: { designProjectId: String(req.params.designProjectId) } });
      if (!existing) return res.status(404).json({ error: 'Design project not found' });
      if (!canAccessDesign(req.user, existing.customerId)) {
        return res.status(403).json({ error: 'Forbidden: You do not own this design project' });
      }
      const rawJson = JSON.stringify(req.body || {});
      if (rawJson.includes('data:image/')) {
        return res.status(400).json({ error: 'Base64 images cannot be stored in design documents.' });
      }
      const b = req.body || {};
      const updated = await prisma.savedDesign.update({
        where: { designProjectId: existing.designProjectId },
        data: {
          ...(b.title !== undefined && { title: String(b.title) }),
          ...(b.silhouetteView !== undefined && { silhouetteView: String(b.silhouetteView) }),
          ...(b.silhouetteStyle !== undefined && { silhouetteStyle: String(b.silhouetteStyle) }),
          ...(b.fabricId !== undefined && { fabricId: String(b.fabricId) }),
          ...(b.fabricName !== undefined && { fabricName: String(b.fabricName) }),
          ...(b.customerProvidedFabric !== undefined && { customerProvidedFabric: Boolean(b.customerProvidedFabric) }),
          ...(b.colorName !== undefined && { colorName: String(b.colorName) }),
          ...(b.colorHex !== undefined && { colorHex: String(b.colorHex) }),
          ...(b.frontNeckId !== undefined && { frontNeckId: String(b.frontNeckId) }),
          ...(b.frontNeckName !== undefined && { frontNeckName: String(b.frontNeckName) }),
          ...(b.backNeckId !== undefined && { backNeckId: String(b.backNeckId) }),
          ...(b.backNeckName !== undefined && { backNeckName: String(b.backNeckName) }),
          ...(b.sleeveId !== undefined && { sleeveId: String(b.sleeveId) }),
          ...(b.sleeveName !== undefined && { sleeveName: String(b.sleeveName) }),
          ...(b.sleeveLength !== undefined && { sleeveLength: String(b.sleeveLength) }),
          ...(b.borderStyle !== undefined && { borderStyle: String(b.borderStyle) }),
          ...(b.liningOption !== undefined && { liningOption: String(b.liningOption) }),
          ...(b.workIds !== undefined && { workIdsJson: b.workIds }),
          ...(b.workNames !== undefined && { workNamesJson: b.workNames }),
          ...(b.designNotes !== undefined && { designNotes: String(b.designNotes) }),
          ...(b.previewConfig !== undefined && { previewConfigJson: b.previewConfig }),
          ...(b.quotationSnapshot !== undefined && { quotationSnapJson: b.quotationSnapshot }),
          version: { increment: 1 },
        },
        include: { approvalHistory: true },
      });
      res.json(toSavedDesignDTO(updated));
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.post('/designs/:designProjectId/duplicate', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const existing = await prisma.savedDesign.findUnique({ where: { designProjectId: String(req.params.designProjectId) } });
      if (!existing) return res.status(404).json({ error: 'Design project not found' });
      if (!canAccessDesign(req.user, existing.customerId)) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      const newId = `DSN-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const actor = req.user?.fullName || req.user?.username || existing.customerId;
      const copy = await prisma.savedDesign.create({
        data: {
          designProjectId: newId,
          customerId: existing.customerId,
          title: `${existing.title} (Copy)`,
          garmentId: existing.garmentId,
          garmentName: existing.garmentName,
          garmentCategory: existing.garmentCategory,
          silhouetteView: existing.silhouetteView,
          silhouetteStyle: existing.silhouetteStyle,
          fabricId: existing.fabricId,
          fabricName: existing.fabricName,
          customerProvidedFabric: existing.customerProvidedFabric,
          colorName: existing.colorName,
          colorHex: existing.colorHex,
          frontNeckId: existing.frontNeckId,
          frontNeckName: existing.frontNeckName,
          backNeckId: existing.backNeckId,
          backNeckName: existing.backNeckName,
          sleeveId: existing.sleeveId,
          sleeveName: existing.sleeveName,
          sleeveLength: existing.sleeveLength,
          borderStyle: existing.borderStyle,
          liningOption: existing.liningOption,
          workIdsJson: existing.workIdsJson ?? [],
          workNamesJson: existing.workNamesJson ?? [],
          designNotes: existing.designNotes,
          previewConfigJson: existing.previewConfigJson ?? undefined,
          quotationSnapJson: existing.quotationSnapJson ?? undefined,
          status: 'DRAFT',
          version: 1,
          approvalHistory: {
            create: [
              { action: 'DUPLICATED', actor, note: `Copied from ${existing.designProjectId}`, timestampIso: new Date().toISOString() },
            ],
          },
        },
        include: { approvalHistory: true },
      });
      res.status(201).json(toSavedDesignDTO(copy));
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.post('/designs/:designProjectId/submit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const existing = await prisma.savedDesign.findUnique({ where: { designProjectId: String(req.params.designProjectId) } });
      if (!existing) return res.status(404).json({ error: 'Design project not found' });
      if (!canAccessDesign(req.user, existing.customerId)) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      const requestedAction = String(req.body?.action || 'SUBMITTED').toUpperCase();
      const allowedStatuses = ['SUBMITTED', 'APPROVED', 'MODIFICATION_REQUESTED'];
      const nextStatus = allowedStatuses.includes(requestedAction) ? requestedAction : 'SUBMITTED';
      const actor = req.user?.fullName || req.user?.username || existing.customerId;
      const updated = await prisma.savedDesign.update({
        where: { designProjectId: existing.designProjectId },
        data: {
          status: nextStatus,
          approvalHistory: {
            create: [
              {
                action: nextStatus,
                actor,
                note: String(req.body?.note || '').trim(),
                timestampIso: new Date().toISOString(),
              },
            ],
          },
        },
        include: { approvalHistory: true },
      });
      res.json(toSavedDesignDTO(updated));
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.delete('/designs/:designProjectId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const existing = await prisma.savedDesign.findUnique({ where: { designProjectId: String(req.params.designProjectId) } });
      if (!existing) return res.status(404).json({ error: 'Design project not found' });
      if (!canAccessDesign(req.user, existing.customerId)) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      await prisma.savedDesign.delete({ where: { designProjectId: existing.designProjectId } });
      res.json({ ok: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/public/tailoring/order', enquiryLimiter, async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const {
        customerId,
        customerName,
        primaryPhone,
        email,
        deliveryAddress,
        garmentId,
        fabricId,
        fabricColor,
        customerProvidedFabric,
        designIds,
        workIds,
        measurements,
        specialInstructions,
        idempotencyKey,
      } = req.body || {};

      const reqIdempotencyKey = String(idempotencyKey || req.headers['idempotency-key'] || '').trim();
      if (reqIdempotencyKey) {
        const existingOrder = await findOrderByIdempotencyKey(reqIdempotencyKey);
        if (existingOrder) {
          return res.status(200).json({
            ok: true,
            deduplicated: true,
            orderId: existingOrder.id,
            billNumber: existingOrder.customer?.billNumber || existingOrder.id,
            quote: existingOrder.customizationSnapshot?.quote || null,
          });
        }
      }

      if (!customerName || !primaryPhone || (!garmentId && !req.body?.garmentName)) {
        return res.status(400).json({ ok: false, error: 'Customer name, phone, and garment are required.' });
      }

      let quote: any = {
        garmentName: String(req.body?.garmentName || garmentId || 'Custom Garment'),
        totalAmount: 0,
        advanceAmount: 0,
      };
      if (garmentId) {
        quote = await calculateTailoringQuotation({
          garmentId,
          fabricId,
          customerProvidedFabric,
          designIds,
          workIds,
        }).catch(() => quote);
      }

      const orderId = `TLR-${Date.now().toString().slice(-8)}`;
      const billNumber = orderId;
      const today = new Date().toISOString().slice(0, 10);
      const dueDateObj = new Date();
      dueDateObj.setDate(dueDateObj.getDate() + 10);
      const dueDate = dueDateObj.toISOString().slice(0, 10);
      const effectiveCustomerId = String(customerId || `WEB-${orderId}`).trim();

      await upsertOrderRecord({
        id: orderId,
        serialNumber: orderId,
        branchId: 'BR-001',
        orderSource: 'ONLINE',
        idempotencyKey: reqIdempotencyKey || undefined,
        status: 'NEW',
        orderStatus: 'CONFIRMED',
        productionStatus: 'AWAITING_CUTTING',
        fulfillmentStatus: 'NOT_READY',
        customer: {
          customerId: effectiveCustomerId,
          customerName: String(customerName).trim(),
          primaryPhone: String(primaryPhone).trim(),
          email: email ? String(email).trim() : '',
          fullAddress: deliveryAddress ? String(deliveryAddress).trim() : '',
          billNumber,
          date: today,
        },
        garmentQuantities: [
          {
            id: `tlr-cat-${Date.now()}`,
            category: quote.garmentName || 'Custom Garment',
            label: quote.garmentName || 'Custom Garment',
            quantity: 1,
          },
        ],
        garmentSpecs: [
          {
            id: `spec-${orderId}-1`,
            garmentNumber: 1,
            category: quote.garmentName || 'Custom Garment',
            title: `Bespoke ${quote.garmentName || 'Custom Garment'}`,
            customerInstructions: specialInstructions || '',
          },
        ],
        measurements: measurements || {},
        billing: {
          items: [
            {
              id: `b-item-${orderId}-1`,
              itemName: `Bespoke ${quote.garmentName || 'Custom Garment'}`,
              description: specialInstructions || 'Guided Custom Tailoring',
              quantity: 1,
              rate: Number(quote.totalAmount || 0),
              amount: Number(quote.totalAmount || 0),
            },
          ],
          subtotal: Number(quote.totalAmount || 0),
          grandTotal: Number(quote.totalAmount || 0),
          advanceAmount: 0,
          amountPaid: 0,
          balanceAmount: Number(quote.totalAmount || 0),
          paymentMethod: 'Online',
          paymentStatus: 'UNPAID',
          orderDate: today,
          dueDate,
          priority: 'Normal',
        },
        customizationSnapshot: {
          garmentId: garmentId || null,
          fabricId: fabricId || null,
          fabricColor: fabricColor || '',
          customerProvidedFabric: Boolean(customerProvidedFabric),
          designIds: Array.isArray(designIds) ? designIds : [],
          workIds: Array.isArray(workIds) ? workIds : [],
          quote,
        },
      });

      if (Number(quote.advanceAmount || 0) > 0) {
        const custExists = customerId
          ? await prisma.customer.findUnique({ where: { customerId: effectiveCustomerId }, select: { customerId: true } })
          : null;
        await prisma.payment.create({
          data: {
            paymentId: `PAY-${orderId}`,
            orderId,
            customerId: custExists ? custExists.customerId : null,
            amount: Number(quote.advanceAmount),
            paymentType: 'ADVANCE',
            paymentMethod: 'UPI',
            provider: 'TAILORING_ADVANCE',
            transactionReference: `ADV-${orderId}`,
            paymentStatus: 'PENDING',
            branchId: 'BR-001',
          },
        }).catch(() => {});
      }

      void notifyOrderConfirmed({
        orderId,
        orderNumber: billNumber,
        customerId: effectiveCustomerId,
        customerName: String(customerName).trim(),
        customerPhone: String(primaryPhone).trim(),
        garmentSummary: quote.garmentName || 'Custom Tailoring',
        sourceTag: 'TAILORING_ONLINE',
      }).catch(() => {});

      res.status(201).json({ ok: true, orderId, billNumber, quote });
    } catch (error: any) {
      res.status(400).json({ ok: false, error: error.message || 'Unable to create tailoring order.' });
    }
  });

  // ── 10. ADMIN TAILORING CATALOGUE CRUD ─────────────────────────────────
  router.get('/admin/tailoring/garments', requireCommerceOrErpStaff, async (_req: AuthenticatedRequest, res: Response) => {
    const rows = await prisma.tailoringGarment.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(rows.map((g) => ({ ...g, basePrice: Number(g.basePrice) })));
  });
  router.post('/admin/tailoring/garments', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const b = req.body;
      const doc = await prisma.tailoringGarment.create({
        data: {
          garmentId: b.garmentId || `TG-${Date.now()}`,
          name: b.name,
          category: b.category || 'Blouse',
          description: b.description || '',
          imageUrl: b.imageUrl || '',
          basePrice: Number(b.basePrice || 0),
          turnaroundDays: Number(b.turnaroundDays || 7),
          isActive: b.isActive !== false,
        },
      });
      res.status(201).json({ ...doc, basePrice: Number(doc.basePrice) });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });
  router.patch('/admin/tailoring/garments/:garmentId', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    const existing = await prisma.tailoringGarment.findUnique({ where: { garmentId: String(req.params.garmentId) } });
    if (!existing) return res.status(404).json({ error: 'Garment not found' });
    const b = req.body;
    const doc = await prisma.tailoringGarment.update({
      where: { garmentId: existing.garmentId },
      data: {
        ...(b.name !== undefined && { name: b.name }),
        ...(b.category !== undefined && { category: b.category }),
        ...(b.description !== undefined && { description: b.description }),
        ...(b.imageUrl !== undefined && { imageUrl: b.imageUrl }),
        ...(b.basePrice !== undefined && { basePrice: Number(b.basePrice) }),
        ...(b.turnaroundDays !== undefined && { turnaroundDays: Number(b.turnaroundDays) }),
        ...(b.isActive !== undefined && { isActive: Boolean(b.isActive) }),
      },
    });
    res.json({ ...doc, basePrice: Number(doc.basePrice) });
  });

  router.get('/admin/tailoring/fabrics', requireCommerceOrErpStaff, async (_req: AuthenticatedRequest, res: Response) => {
    const rows = await prisma.tailoringFabric.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(rows.map(serializeTailoringFabric));
  });
  router.post('/admin/tailoring/fabrics', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const b = req.body || {};
      const name = String(b.name || '').trim();
      if (!name) return res.status(400).json({ error: 'Fabric name is required.' });
      const code = String(b.code || '').trim().toUpperCase();
      if (code) {
        const dup = await prisma.tailoringFabric.findFirst({ where: { code } });
        if (dup) return res.status(409).json({ error: `Fabric code "${code}" already exists.` });
      }
      const priceVal = b.pricePerUnit !== undefined && b.pricePerUnit !== '' && b.pricePerUnit !== null
        ? Number(b.pricePerUnit)
        : b.pricePerMetre !== undefined && b.pricePerMetre !== '' && b.pricePerMetre !== null
          ? Number(b.pricePerMetre)
          : 0;
      if (!Number.isFinite(priceVal) || priceVal < 0) {
        return res.status(400).json({ error: 'Price per unit must be a non-negative number.' });
      }
      const availability = VALID_FABRIC_AVAILABILITIES.includes(b.availability) ? b.availability : 'AVAILABLE';
      const pricingUnit = VALID_FABRIC_UNITS.includes(b.pricingUnit) ? b.pricingUnit : 'per_metre';
      const primaryColor = String(b.color || b.primaryColor || '').trim();
      const colorsArr = Array.isArray(b.colors)
        ? b.colors.map((c: any) => String(c).trim()).filter(Boolean)
        : primaryColor
          ? [primaryColor]
          : [];
      const galleryImages = Array.isArray(b.galleryImages)
        ? b.galleryImages.map((u: any) => String(u).trim()).filter(Boolean)
        : [];
      const metaPayload = {
        colors: colorsArr,
        primaryColor: primaryColor || colorsArr[0] || '',
        pattern: String(b.pattern || '').trim(),
        composition: String(b.composition || '').trim(),
        width: String(b.width || '').trim(),
        galleryImages,
        pricingUnit,
        priceConfigured: priceVal > 0,
        additionalCharge: Math.max(0, Number(b.additionalCharge || 0)),
        taxRate: Math.max(0, Number(b.taxRate || 0)),
        availability,
        stockQuantity:
          b.stockQuantity !== null && b.stockQuantity !== undefined && b.stockQuantity !== ''
            ? Math.max(0, Number(b.stockQuantity))
            : null,
        isArchived: false,
      };
      const doc = await prisma.tailoringFabric.create({
        data: {
          fabricId: b.fabricId || `TF-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          name,
          code: code || `FAB-${Date.now().toString().slice(-6)}`,
          category: String(b.category || 'Silk').trim(),
          imageUrl: String(b.imageUrl || galleryImages[0] || '').trim(),
          description: String(b.description || '').trim(),
          colorsJson: metaPayload as any,
          pricePerMetre: priceVal,
          defaultMetres: Math.max(0.5, Number(b.defaultMetres || 2)),
          compatibleGarmentsJson: Array.isArray(b.compatibleGarments) ? b.compatibleGarments : [],
          isActive: b.isActive !== false,
        },
      });
      await writeErpAudit(req, 'TAILORING_FABRIC', doc.fabricId, 'CREATE', 'ALL', { name: doc.name, code: doc.code, availability });
      res.status(201).json(serializeTailoringFabric(doc));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });
  router.patch('/admin/tailoring/fabrics/:fabricId', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    const existing = await prisma.tailoringFabric.findUnique({ where: { fabricId: String(req.params.fabricId) } });
    if (!existing) return res.status(404).json({ error: 'Fabric not found' });
    const b = req.body || {};
    const nextCode = b.code !== undefined ? String(b.code).trim().toUpperCase() : undefined;
    if (nextCode && nextCode !== existing.code) {
      const dup = await prisma.tailoringFabric.findFirst({ where: { code: nextCode, NOT: { fabricId: existing.fabricId } } });
      if (dup) return res.status(409).json({ error: `Fabric code "${nextCode}" already exists.` });
    }
    const prevMeta = parseFabricMeta(existing.colorsJson);
    const priceInput = b.pricePerUnit !== undefined ? b.pricePerUnit : b.pricePerMetre;
    const nextPrice =
      priceInput !== undefined
        ? priceInput === '' || priceInput === null
          ? 0
          : Number(priceInput)
        : Number(existing.pricePerMetre || 0);
    if (!Number.isFinite(nextPrice) || nextPrice < 0) {
      return res.status(400).json({ error: 'Price per unit must be a non-negative number.' });
    }
    const nextPrimaryColor =
      b.color !== undefined
        ? String(b.color).trim()
        : b.primaryColor !== undefined
          ? String(b.primaryColor).trim()
          : prevMeta.primaryColor;
    const nextColors = Array.isArray(b.colors)
      ? b.colors.map((c: any) => String(c).trim()).filter(Boolean)
      : nextPrimaryColor
        ? Array.from(new Set([nextPrimaryColor, ...prevMeta.colors.filter(Boolean)]))
        : prevMeta.colors;
    const nextIsArchived = b.isArchived !== undefined ? Boolean(b.isArchived) : prevMeta.isArchived;
    const nextMeta = {
      ...prevMeta,
      colors: nextColors,
      primaryColor: nextPrimaryColor,
      pattern: b.pattern !== undefined ? String(b.pattern).trim() : prevMeta.pattern,
      composition: b.composition !== undefined ? String(b.composition).trim() : prevMeta.composition,
      width: b.width !== undefined ? String(b.width).trim() : prevMeta.width,
      galleryImages: Array.isArray(b.galleryImages)
        ? b.galleryImages.map((u: any) => String(u).trim()).filter(Boolean)
        : prevMeta.galleryImages,
      pricingUnit: VALID_FABRIC_UNITS.includes(b.pricingUnit) ? b.pricingUnit : prevMeta.pricingUnit,
      priceConfigured: nextPrice > 0,
      additionalCharge: b.additionalCharge !== undefined ? Math.max(0, Number(b.additionalCharge || 0)) : prevMeta.additionalCharge,
      taxRate: b.taxRate !== undefined ? Math.max(0, Number(b.taxRate || 0)) : prevMeta.taxRate,
      availability: VALID_FABRIC_AVAILABILITIES.includes(b.availability) ? b.availability : prevMeta.availability,
      stockQuantity:
        b.stockQuantity !== undefined
          ? b.stockQuantity === '' || b.stockQuantity === null
            ? null
            : Math.max(0, Number(b.stockQuantity))
          : prevMeta.stockQuantity,
      isArchived: nextIsArchived,
    };
    const doc = await prisma.tailoringFabric.update({
      where: { fabricId: existing.fabricId },
      data: {
        ...(b.name !== undefined && { name: String(b.name).trim() }),
        ...(nextCode !== undefined && { code: nextCode }),
        ...(b.category !== undefined && { category: String(b.category).trim() }),
        ...(b.imageUrl !== undefined && { imageUrl: String(b.imageUrl).trim() }),
        ...(b.description !== undefined && { description: String(b.description).trim() }),
        colorsJson: nextMeta as any,
        pricePerMetre: nextPrice,
        ...(b.defaultMetres !== undefined && { defaultMetres: Math.max(0.5, Number(b.defaultMetres)) }),
        ...(b.compatibleGarments !== undefined && { compatibleGarmentsJson: b.compatibleGarments }),
        isActive: nextIsArchived ? false : b.isActive !== undefined ? Boolean(b.isActive) : existing.isActive,
      },
    });
    await writeErpAudit(req, 'TAILORING_FABRIC', doc.fabricId, nextIsArchived ? 'ARCHIVE' : 'UPDATE', 'ALL', {
      name: doc.name,
      availability: nextMeta.availability,
      isActive: doc.isActive,
    });
    res.json(serializeTailoringFabric(doc));
  });
  router.delete('/admin/tailoring/fabrics/:fabricId', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    const existing = await prisma.tailoringFabric.findUnique({ where: { fabricId: String(req.params.fabricId) } });
    if (!existing) return res.status(404).json({ error: 'Fabric not found' });
    const prevMeta = parseFabricMeta(existing.colorsJson);
    const archivedMeta = { ...prevMeta, isArchived: true, availability: 'DISCONTINUED' };
    const doc = await prisma.tailoringFabric.update({
      where: { fabricId: existing.fabricId },
      data: { isActive: false, colorsJson: archivedMeta as any },
    });
    await writeErpAudit(req, 'TAILORING_FABRIC', doc.fabricId, 'ARCHIVE', 'ALL', { name: doc.name });
    res.json({ ok: true, fabric: serializeTailoringFabric(doc) });
  });

  router.get('/admin/tailoring/designs', requireCommerceOrErpStaff, async (_req: AuthenticatedRequest, res: Response) => {
    const rows = await prisma.tailoringDesign.findMany({ orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }] });
    res.json(rows.map((d) => ({ ...d, additionalPrice: Number(d.additionalPrice), compatibleGarments: d.compatibleGarmentsJson || [] })));
  });
  router.post('/admin/tailoring/designs', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const b = req.body;
      const doc = await prisma.tailoringDesign.create({
        data: {
          designId: b.designId || `TD-${Date.now()}`,
          name: b.name,
          code: b.code || '',
          designCategory: b.designCategory || 'FRONT_NECK',
          imageUrl: b.imageUrl || '',
          description: b.description || '',
          additionalPrice: Number(b.additionalPrice || 0),
          compatibleGarmentsJson: b.compatibleGarments || [],
          displayOrder: Number(b.displayOrder || 0),
          isActive: b.isActive !== false,
        },
      });
      res.status(201).json({ ...doc, additionalPrice: Number(doc.additionalPrice) });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });
  router.patch('/admin/tailoring/designs/:designId', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    const existing = await prisma.tailoringDesign.findUnique({ where: { designId: String(req.params.designId) } });
    if (!existing) return res.status(404).json({ error: 'Design not found' });
    const b = req.body;
    const doc = await prisma.tailoringDesign.update({
      where: { designId: existing.designId },
      data: {
        ...(b.name !== undefined && { name: b.name }),
        ...(b.code !== undefined && { code: b.code }),
        ...(b.designCategory !== undefined && { designCategory: b.designCategory }),
        ...(b.imageUrl !== undefined && { imageUrl: b.imageUrl }),
        ...(b.description !== undefined && { description: b.description }),
        ...(b.additionalPrice !== undefined && { additionalPrice: Number(b.additionalPrice) }),
        ...(b.compatibleGarments !== undefined && { compatibleGarmentsJson: b.compatibleGarments }),
        ...(b.displayOrder !== undefined && { displayOrder: Number(b.displayOrder) }),
        ...(b.isActive !== undefined && { isActive: Boolean(b.isActive) }),
      },
    });
    res.json({ ...doc, additionalPrice: Number(doc.additionalPrice) });
  });

  router.get('/admin/tailoring/works', requireCommerceOrErpStaff, async (_req: AuthenticatedRequest, res: Response) => {
    const rows = await prisma.tailoringWork.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(rows.map((w) => ({ ...w, price: Number(w.price), compatibleGarments: w.compatibleGarmentsJson || [] })));
  });
  router.post('/admin/tailoring/works', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const b = req.body;
      const doc = await prisma.tailoringWork.create({
        data: {
          workId: b.workId || `TW-${Date.now()}`,
          name: b.name,
          description: b.description || '',
          imageUrl: b.imageUrl || '',
          pricingMethod: b.pricingMethod || 'FIXED',
          price: Number(b.price || 0),
          compatibleGarmentsJson: b.compatibleGarments || [],
          isActive: b.isActive !== false,
        },
      });
      res.status(201).json({ ...doc, price: Number(doc.price) });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });
  router.patch('/admin/tailoring/works/:workId', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    const existing = await prisma.tailoringWork.findUnique({ where: { workId: String(req.params.workId) } });
    if (!existing) return res.status(404).json({ error: 'Work not found' });
    const b = req.body;
    const doc = await prisma.tailoringWork.update({
      where: { workId: existing.workId },
      data: {
        ...(b.name !== undefined && { name: b.name }),
        ...(b.description !== undefined && { description: b.description }),
        ...(b.imageUrl !== undefined && { imageUrl: b.imageUrl }),
        ...(b.pricingMethod !== undefined && { pricingMethod: b.pricingMethod }),
        ...(b.price !== undefined && { price: Number(b.price) }),
        ...(b.compatibleGarments !== undefined && { compatibleGarmentsJson: b.compatibleGarments }),
        ...(b.isActive !== undefined && { isActive: Boolean(b.isActive) }),
      },
    });
    res.json({ ...doc, price: Number(doc.price) });
  });

  router.put('/admin/tailoring/settings', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    const b = req.body || {};
    const doc = await prisma.tailoringSettings.upsert({
      where: { key: 'GLOBAL' },
      update: {
        ...(b.advancePercentage !== undefined && { advancePercentage: Number(b.advancePercentage) }),
        ...(b.deliveryCharge !== undefined && { deliveryCharge: Number(b.deliveryCharge) }),
      },
      create: {
        key: 'GLOBAL',
        advancePercentage: Number(b.advancePercentage ?? 50),
        deliveryCharge: Number(b.deliveryCharge ?? 0),
      },
    });
    res.json({ key: doc.key, advancePercentage: doc.advancePercentage, deliveryCharge: Number(doc.deliveryCharge) });
  });

  // ── 11. PAYMENT WEBHOOK & PUBLIC TRACKING ──────────────────────────────
  router.post('/public/payments/webhook', async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const secret = process.env.PAYMENT_WEBHOOK_SECRET;
      if (!secret) {
        return res.status(503).json({ ok: false, error: 'Payment webhook secret not configured.' });
      }
      const sig = String(req.headers['x-webhook-signature'] || '').trim();
      const expected = crypto
        .createHmac('sha256', secret)
        .update(JSON.stringify(req.body || {}))
        .digest('hex');
      const sigBuf = Buffer.from(sig, 'hex');
      const expBuf = Buffer.from(expected, 'hex');
      if (!sig || sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return res.status(401).json({ ok: false, error: 'Invalid webhook signature.' });
      }

      const { orderId, transactionReference, status, amount } = req.body || {};
      const payment = await prisma.payment.findFirst({
        where: { orderId: String(orderId || ''), transactionReference: String(transactionReference || '') },
      });
      if (!payment) {
        return res.status(404).json({ ok: false, error: 'Payment record not found.' });
      }
      if (payment.paymentStatus === 'COMPLETED' || payment.paymentStatus === 'VERIFIED') {
        return res.json({ ok: true, deduplicated: true, status: payment.paymentStatus });
      }
      if (amount !== undefined && Number(amount) !== Number(payment.amount)) {
        return res.status(400).json({ ok: false, error: 'Webhook amount mismatch.' });
      }

      const normalizedStatus = String(status || '').toUpperCase() === 'COMPLETED' ? 'COMPLETED' : 'FAILED';
      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { paymentId: payment.paymentId },
          data: { paymentStatus: normalizedStatus },
        });
        if (normalizedStatus === 'COMPLETED') {
          const completedPayments = await tx.payment.findMany({
            where: { orderId: String(orderId), paymentStatus: { in: ['COMPLETED', 'VERIFIED'] } },
          });
          const totalPaid = completedPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
          const order = await tx.order.findUnique({ where: { id: String(orderId) } });
          if (order) {
            const total = Number(order.grandTotal || 0);
            const newBalance = Math.max(0, total - totalPaid);
            await tx.order.update({
              where: { id: order.id },
              data: {
                amountPaid: totalPaid,
                balanceAmount: newBalance,
                paymentStatus: newBalance === 0 && total > 0 ? 'PAID' : 'PARTIAL',
              },
            });
          }
        }
      });

      res.json({ ok: true, status: normalizedStatus });
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message });
    }
  });

  router.get('/public/track', enquiryLimiter, async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const q = String(req.query.q || '').trim();
      if (!q || q.length < 3) {
        return res.status(400).json({ error: 'Please provide a valid Order ID or Bill Number.' });
      }
      const order = await prisma.order.findFirst({
        where: { OR: [{ id: q }, { billNumber: q }] },
        include: { items: { select: { id: true } } },
      });

      if (order) {
        return res.json({
          source: 'ERP',
          orderId: order.id,
          billNumber: order.billNumber || order.id,
          status: order.status || 'Confirmed',
          productionStatus: order.productionStatus || null,
          fulfillmentStatus: order.fulfillmentStatus || null,
          orderDate: order.orderDateStr || null,
          dueDate: order.dueDateStr || null,
          itemCount: order.items.length,
        });
      }

      const commerceOrder = await prisma.commerceOrder.findFirst({
        where: { OR: [{ orderId: q }, { orderNumber: q }] },
        include: {
          items: { select: { id: true } },
          statusHistory: {
            orderBy: { createdAt: 'desc' },
            take: 8,
            select: { fromState: true, toState: true, actor: true, note: true, createdAt: true },
          },
        },
      });

      if (!commerceOrder) {
        // Check Shop Counter Orders (SH...)
        const shopOrder = await prisma.shopOrder
          .findFirst({
            where: { OR: [{ id: q }, { billNumber: q }] },
            select: { id: true, billNumber: true, status: true, dueDate: true, itemsJson: true, createdAt: true },
          })
          .catch(() => null);
        if (shopOrder) {
          const itemCount = Array.isArray(shopOrder.itemsJson)
            ? (shopOrder.itemsJson as any[]).reduce((s, it) => s + (Number(it?.quantity) || 0), 0)
            : 1;
          return res.json({
            source: 'SHOP',
            orderId: shopOrder.id,
            billNumber: shopOrder.billNumber || shopOrder.id,
            status: shopOrder.status || 'NEW',
            productionStatus: shopOrder.status || 'NEW',
            fulfillmentStatus: shopOrder.status === 'DELIVERED' ? 'DELIVERED' : null,
            orderDate: shopOrder.createdAt ? shopOrder.createdAt.toISOString().slice(0, 10) : null,
            dueDate: shopOrder.dueDate || null,
            itemCount,
          });
        }

        // Check Custom Tailoring Requests (TRQ-...)
        const trqRow = await prisma.siteContent
          .findUnique({ where: { key: 'COMMERCE_TAILORING_REQUESTS' } })
          .catch(() => null);
        const trqList = Array.isArray(trqRow?.dataJson) ? (trqRow!.dataJson as any[]) : [];
        const matchedTrq = trqList.find(
          (r) =>
            String(r?.requestId || '').toLowerCase() === q.toLowerCase() ||
            String(r?.erpReference || '').toLowerCase() === q.toLowerCase()
        );
        if (matchedTrq) {
          return res.json({
            source: 'TAILORING',
            orderId: matchedTrq.erpReference || matchedTrq.requestId,
            billNumber: matchedTrq.requestId,
            status: matchedTrq.status || 'SUBMITTED',
            productionStatus: matchedTrq.erpReference ? 'AWAITING_CUTTING' : matchedTrq.status || 'SUBMITTED',
            fulfillmentStatus: null,
            orderDate: matchedTrq.createdAt ? String(matchedTrq.createdAt).slice(0, 10) : null,
            dueDate: matchedTrq.activeQuotation?.validityDate || null,
            itemCount: 1,
          });
        }

        return res.status(404).json({ error: 'No order found matching that Order ID or Bill Number.' });
      }

      const shipment = await prisma.commerceShipment
        .findFirst({
          where: { orderId: commerceOrder.orderId },
          orderBy: { createdAt: 'desc' },
          select: { fulfillmentStatus: true, carrier: true, trackingNumber: true, updatedAt: true },
        })
        .catch(() => null);

      return res.json({
        source: 'COMMERCE',
        orderType: 'ONLINE_COMMERCE',
        orderId: commerceOrder.orderId,
        orderNumber: commerceOrder.orderNumber,
        billNumber: commerceOrder.orderNumber,
        status: commerceOrder.status,
        paymentStatus: commerceOrder.paymentStatus,
        productionStatus: commerceOrder.productionStatus || null,
        fulfillmentStatus: shipment?.fulfillmentStatus || null,
        orderDate: commerceOrder.createdAt ? commerceOrder.createdAt.toISOString().slice(0, 10) : null,
        dueDate: commerceOrder.deliveryDate ? commerceOrder.deliveryDate.toISOString().slice(0, 10) : null,
        itemCount: commerceOrder.items.length,
        shipment: shipment
          ? {
              status: shipment.fulfillmentStatus,
              carrier: shipment.carrier,
              trackingNumber: shipment.trackingNumber,
            }
          : null,
        milestones: commerceOrder.statusHistory.map((h) => ({
          status: h.toState,
          fromStatus: h.fromState,
          note: h.note,
          createdAt: h.createdAt,
        })),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 12. CUSTOMER SELF-SERVICE ──────────────────────────────────────────
  router.get('/customer/me/orders', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    if (!req.user || req.user.role !== 'CUSTOMER' || !req.user.customerId) {
      return res.status(403).json({ error: 'Customer portal access only.' });
    }
    try {
      const orders = await listOrders({ allBranches: true, customerId: req.user.customerId });
      res.json(orders);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.put('/customer/me/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    if (!req.user || req.user.role !== 'CUSTOMER' || !req.user.customerId) {
      return res.status(403).json({ error: 'Customer portal access only.' });
    }
    try {
      const existing = await findCustomerById(req.user.customerId);
      if (!existing) return res.status(404).json({ error: 'Customer profile not found' });
      const { name, address, city, pincode } = req.body || {};
      const customer = await upsertCustomerRecord(
        req.user.customerId,
        {
          customerName: typeof name === 'string' && name.trim() ? name.trim() : existing.customerName,
          fullAddress: typeof address === 'string' ? address.trim() : existing.fullAddress,
          city: typeof city === 'string' ? city.trim() : existing.city,
          pinCode: typeof pincode === 'string' ? pincode.trim() : existing.pinCode,
          historyNote: 'Customer portal profile update',
        },
        false
      );
      res.json({ customer });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/customer/me/orders', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    if (!req.user || req.user.role !== 'CUSTOMER' || !req.user.customerId) {
      return res.status(403).json({ error: 'Customer portal access only.' });
    }
    try {
      const customer = await findCustomerById(req.user.customerId);
      if (!customer) return res.status(404).json({ error: 'Customer record not found' });

      const body = req.body || {};
      // Prevent IDOR overwrite of existing orders and prevent client-forged payment statuses
      const serverOrderId = `WEB-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const today = new Date().toISOString().slice(0, 10);
      const safeBilling = {
        dueDate: String(body.billing?.dueDate || ''),
        priority: body.billing?.priority === 'Urgent' ? 'Urgent' : 'Normal',
        items: Array.isArray(body.billing?.items) ? body.billing.items : [],
        subtotal: 0,
        discount: 0,
        grandTotal: 0,
        advanceAmount: 0,
        balanceAmount: 0,
        paymentMode: 'Pending',
        paymentStatus: 'Unpaid',
      };
      const newOrder = await upsertOrderRecord({
        garmentQuantities: Array.isArray(body.garmentQuantities) ? body.garmentQuantities : [],
        garmentSpecs: Array.isArray(body.garmentSpecs) ? body.garmentSpecs : [],
        measurements: body.measurements && typeof body.measurements === 'object' ? body.measurements : undefined,
        notes: typeof body.notes === 'string' ? body.notes.slice(0, 2000) : '',
        billing: safeBilling,
        id: serverOrderId,
        serialNumber: serverOrderId,
        branchId: 'BR-001',
        orderSource: 'ONLINE',
        customer: {
          customerId: customer.customerId,
          billNumber: serverOrderId,
          date: today,
          customerName: customer.customerName || 'Customer',
          primaryPhone: customer.primaryPhone || '0000000000',
          fullAddress: customer.fullAddress || '',
        },
        status: 'NEW',
        orderStatus: 'CONFIRMED',
        productionStatus: 'AWAITING_CUTTING',
        fulfillmentStatus: 'NOT_READY',
      });
      res.status(201).json(newOrder);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 13. PRODUCTION JOBS ────────────────────────────────────────────────
  router.get('/production-jobs', requireAuth, requireStaff, requirePermission('production'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const where: any = {};
      const scopedBranches = getScopedBranchIds(req.user);
      if (scopedBranches !== null) {
        where.branchId = { in: scopedBranches };
      } else if (req.query.branchId && req.query.branchId !== 'ALL') {
        where.branchId = String(req.query.branchId);
      }
      if (req.query.assignedDepartment) where.assignedDepartment = String(req.query.assignedDepartment);
      if (req.query.productionStatus) where.productionStatus = String(req.query.productionStatus);
      if (req.query.fulfillmentStatus) where.fulfillmentStatus = String(req.query.fulfillmentStatus);
      if (req.query.orderId) where.orderId = String(req.query.orderId);
      if (req.query.customerId) where.customerId = String(req.query.customerId);

      const jobs = await prisma.productionJob.findMany({ where, orderBy: { createdAt: 'desc' } });
      res.json(jobs.map(toProductionJobDTO));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.patch('/production-jobs/:jobId', requireAuth, requireStaff, requirePermission('production'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const jobId = String(req.params.jobId);
      const job = await prisma.productionJob.findUnique({ where: { jobId } });
      if (!job) {
        return res.status(404).json({ error: `Production job ${jobId} not found` });
      }
      if (!canAccessBranch(req.user!, job.branchId || 'BR-001')) {
        return res.status(403).json({ error: 'Forbidden: Branch access denied' });
      }

      const {
        productionStatus,
        fulfillmentStatus,
        assignedDepartment,
        assignedEmployee,
        note,
        reworkEntry,
      } = req.body;

      const actor = req.user?.username || req.user?.fullName || 'Staff';
      const transitions: any[] = Array.isArray(job.transitionHistoryJson) ? [...(job.transitionHistoryJson as any[])] : [];
      const reworks: any[] = Array.isArray(job.reworkHistoryJson) ? [...(job.reworkHistoryJson as any[])] : [];

      if (productionStatus && productionStatus !== job.productionStatus) {
        transitions.push({
          fromStatus: job.productionStatus,
          toStatus: productionStatus,
          department: assignedDepartment || job.assignedDepartment,
          actor,
          timestamp: new Date().toISOString(),
          note: note || '',
        });
      }

      if (fulfillmentStatus && fulfillmentStatus !== job.fulfillmentStatus) {
        transitions.push({
          fromStatus: job.fulfillmentStatus,
          toStatus: fulfillmentStatus,
          department: assignedDepartment || job.assignedDepartment,
          actor,
          timestamp: new Date().toISOString(),
          note: note || 'Fulfillment status updated',
        });
      }

      if (reworkEntry && reworkEntry.defectReason) {
        reworks.push({
          defectReason: reworkEntry.defectReason,
          routedToDepartment: reworkEntry.routedToDepartment || 'STITCHING',
          reportedBy: actor,
          timestamp: new Date().toISOString(),
          resolved: false,
        });
      }

      const updated = await prisma.productionJob.update({
        where: { jobId },
        data: {
          ...(productionStatus && { productionStatus }),
          ...(fulfillmentStatus && { fulfillmentStatus }),
          ...(assignedDepartment && { assignedDepartment }),
          ...(assignedEmployee !== undefined && { assignedEmployee }),
          transitionHistoryJson: transitions,
          reworkHistoryJson: reworks,
        },
      });
      res.json(toProductionJobDTO(updated));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 14. E-COMMERCE CATALOGUE MANAGEMENT ────────────────────────────────
  router.get('/catalog', async (req: Request, res: Response) => {
    try {
      const includeAll = req.query.all === 'true';
      if (includeAll) {
        return requireCommerceOrErpStaff(req as any, res, async () => {
          const items = await prisma.catalogProduct.findMany({
            include: { variants: true, gallery: { orderBy: { sortOrder: 'asc' } } },
            orderBy: { createdAt: 'desc' },
          });
          res.json(items.map((p) => toCatalogProductDTO(p, true)));
        });
      }

      const cachedCat = getPublicCache<any[]>('public:catalog');
      if (cachedCat) {
        return res.json(cachedCat);
      }

      const items = await prisma.catalogProduct.findMany({
        where: { publicationStatus: 'PUBLISHED', isActive: true },
        include: { variants: true, gallery: { orderBy: { sortOrder: 'asc' } } },
        orderBy: { createdAt: 'desc' },
      });
      const dtoList = items.map((p) => toCatalogProductDTO(p, false));
      setPublicCache('public:catalog', dtoList);
      res.json(dtoList);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  const hasBase64Image = (urls: string[] = []): boolean =>
    urls.some((u) => typeof u === 'string' && u.trim().startsWith('data:'));

  const catalogUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_MEDIA_FILE_SIZE_BYTES, files: 8 },
    fileFilter: (_req, file, cb) => {
      const allowed = ['image/jpeg', 'image/png', 'image/webp'];
      if (allowed.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('Only JPEG, PNG, and WebP images are allowed.'));
      }
    },
  });

  router.post(
    '/catalog/upload',
    requireCommerceOrErpStaff,
    (req: AuthenticatedRequest, res: Response) => {
      if (!getDbConnected()) {
        return res.status(503).json({ error: 'Database unavailable for media upload' });
      }
      catalogUpload.array('images', 8)(req as any, res as any, async (err: any) => {
        if (err) {
          return res.status(400).json({ error: err.message || 'Image upload failed' });
        }
        const files = (req as any).files as Express.Multer.File[] | undefined;
        if (!files || files.length === 0) {
          return res.status(400).json({ error: 'No image files uploaded' });
        }
        const angle = String(req.body?.angle || 'front');
        const branchId = req.user?.branchIds?.[0] || 'BR-001';
        const uploadedBy = req.user?.username || 'STAFF';

        try {
          const uploaded = [];
          for (let idx = 0; idx < files.length; idx++) {
            const f = files[idx];
            const saved = await saveBinaryImageToStorage({
              buffer: f.buffer,
              originalFilename: f.originalname,
              declaredMimeType: f.mimetype,
              uploadedBy,
              branchId,
              category: 'CATALOG_PRODUCT',
              title: String(req.body?.title || f.originalname || 'Catalog Image'),
              notes: `Catalog image (${angle})`,
            });
            uploaded.push({
              fileId: saved.fileId,
              url: saved.url,
              angle,
              isPrimary: idx === 0,
              size: saved.fileSize,
              mimeType: saved.mimeType,
              storageType: saved.storageType,
              checksum: saved.checksum,
            });
          }
          res.status(201).json({ files: uploaded });
        } catch (uploadErr: any) {
          return res.status(400).json({ error: uploadErr?.message || 'Invalid image content' });
        }
      });
    }
  );

  // AI 3D Dress Catalogue Image Studio (Gemini API): removes person & generates 3D Front / Back studio views
  const aiStudioLimiter = createRateLimiter(20, 10 * 60 * 1000);
  router.post(
    '/catalog/ai-edit-image',
    requireCommerceOrErpStaff,
    aiStudioLimiter,
    (req: AuthenticatedRequest, res: Response) => {
      if (!getDbConnected()) {
        return res.status(503).json({ error: 'Database unavailable for AI image studio' });
      }
      catalogUpload.single('image')(req as any, res as any, async (err: any) => {
        if (err) {
          return res.status(400).json({ error: err.message || 'Image upload failed' });
        }
        const file = (req as any).file as Express.Multer.File | undefined;
        if (!file || !file.buffer) {
          return res.status(400).json({ error: 'Please upload a dress image (JPEG, PNG, or WebP).' });
        }
        const rawMode = String(req.body?.mode || 'BOTH').toUpperCase();
        const mode: 'BOTH' | 'FRONT' | 'BACK' =
          rawMode === 'FRONT' ? 'FRONT' : rawMode === 'BACK' ? 'BACK' : 'BOTH';
        const rawStyle = String(req.body?.style || 'GHOST_3D').toUpperCase();
        const style = rawStyle === 'HANGER_3D' ? 'HANGER_3D' : 'GHOST_3D';
        const garmentType = String(req.body?.garmentType || 'Dress').trim();
        const customPrompt = String(req.body?.customPrompt || '').trim();
        const branchId = req.user?.branchIds?.[0] || 'BR-001';
        const uploadedBy = req.user?.username || 'STAFF';

        try {
          const result = await generate3DCatalogDressViews({
            inputBuffer: file.buffer,
            inputMimeType: file.mimetype || 'image/jpeg',
            originalFilename: file.originalname || 'dress.jpg',
            mode,
            style,
            garmentType,
            customPrompt,
            uploadedBy,
            branchId,
          });
          return res.status(201).json({ ok: true, ...result });
        } catch (aiErr: any) {
          return res.status(502).json({
            ok: false,
            error: aiErr?.message || 'AI 3D dress generation failed. Please try again.',
          });
        }
      });
    }
  );

  router.post('/catalog', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const {
        name, sku, category, price, mrp, costPrice, publicationStatus,
        isActive, availability, customizable, images, imageGallery,
        mainImage, variants, description, fabricNote,
      } = req.body;

      if (!name || !String(name).trim()) {
        return res.status(400).json({ error: 'Product name is required' });
      }
      if (price === undefined || Number(price) < 0 || isNaN(Number(price))) {
        return res.status(400).json({ error: 'Valid non-negative price is required' });
      }

      const normalizedSku = String(sku || `SKU-${Date.now()}`).trim().toUpperCase();
      const galleryUrls = Array.isArray(imageGallery) ? imageGallery.map((g: any) => g.url) : [];
      const allUrls = [...(Array.isArray(images) ? images : []), ...galleryUrls, mainImage || ''].filter(Boolean);
      if (hasBase64Image(allUrls)) {
        return res.status(400).json({ error: 'Base64 product images are not allowed; use multipart upload or hosted URLs.' });
      }

      const trimmedName = String(name).trim();
      const trimmedCategory = String(category || 'Blouses').trim();

      // Allocate safe non-colliding EC-XXX productId (max numeric ID + 1, never count + 1)
      let productId = String(req.body.productId || '').trim();
      if (!productId) {
        const existingIds = await prisma.catalogProduct.findMany({ select: { productId: true } });
        let maxNum = 0;
        for (const row of existingIds) {
          const m = String(row.productId || '').match(/^EC-(\d+)$/i);
          if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
        }
        productId = `EC-${String(maxNum + 1).padStart(3, '0')}`;
      }

      // Enforce strict duplicate protection on SKU AND (name + categoryName)
      const [existingSku, allForNameCheck] = await Promise.all([
        prisma.catalogProduct.findUnique({ where: { sku: normalizedSku } }),
        prisma.catalogProduct.findMany({ select: { productId: true, name: true, categoryName: true } }),
      ]);
      if (existingSku && existingSku.productId !== productId) {
        return res.status(409).json({ error: `Duplicate SKU "${normalizedSku}" already exists.` });
      }
      const dupNameMatch = allForNameCheck.find(
        (p) =>
          p.productId !== productId &&
          String(p.name || '').trim().toLowerCase() === trimmedName.toLowerCase() &&
          String(p.categoryName || '').trim().toLowerCase() === trimmedCategory.toLowerCase()
      );
      if (dupNameMatch) {
        return res.status(409).json({
          error: `Duplicate product "${trimmedName}" already exists in category "${trimmedCategory}" (${dupNameMatch.productId}).`,
        });
      }

      const finalImages = Array.isArray(images) ? images : galleryUrls.length > 0 ? galleryUrls : mainImage ? [mainImage] : [];
      const finalMainImage = mainImage || (Array.isArray(imageGallery) && imageGallery.find((g: any) => g.isPrimary)?.url) || finalImages[0] || '';

      const saved = await prisma.$transaction(async (tx) => {
        await tx.catalogProduct.upsert({
          where: { productId },
          update: {
            sku: normalizedSku,
            name: String(name).trim(),
            categoryName: String(category || 'Blouses').trim(),
            price: Number(price),
            mrp: mrp !== undefined ? Number(mrp) : null,
            costPrice: costPrice !== undefined ? Number(costPrice) : 0,
            publicationStatus: publicationStatus || 'DRAFT',
            isActive: isActive !== undefined ? Boolean(isActive) : true,
            availability: availability || 'MADE_TO_ORDER',
            customizable: customizable !== undefined ? Boolean(customizable) : true,
            imagesJson: finalImages,
            mainImage: finalMainImage,
            description: description || '',
            fabricNote: fabricNote || '',
            ...(req.body.fabric !== undefined ? { fabric: String(req.body.fabric).trim() } : {}),
            ...(req.body.occasion !== undefined ? { occasion: String(req.body.occasion).trim() } : {}),
            ...(req.body.embellishment !== undefined ? { embellishment: String(req.body.embellishment).trim() } : {}),
          },
          create: {
            productId,
            sku: normalizedSku,
            name: String(name).trim(),
            categoryName: String(category || 'Blouses').trim(),
            price: Number(price),
            mrp: mrp !== undefined ? Number(mrp) : null,
            costPrice: costPrice !== undefined ? Number(costPrice) : 0,
            publicationStatus: publicationStatus || 'DRAFT',
            isActive: isActive !== undefined ? Boolean(isActive) : true,
            availability: availability || 'MADE_TO_ORDER',
            customizable: customizable !== undefined ? Boolean(customizable) : true,
            imagesJson: finalImages,
            mainImage: finalMainImage,
            description: description || '',
            fabricNote: fabricNote || '',
            fabric: String(req.body.fabric || '').trim(),
            occasion: String(req.body.occasion || '').trim(),
            embellishment: String(req.body.embellishment || '').trim(),
          },
        });

        await tx.productVariant.deleteMany({ where: { productId } });
        if (Array.isArray(variants)) {
          for (const v of variants) {
            await tx.productVariant.create({
              data: {
                productId,
                sku: String(v.sku || `${normalizedSku}-${v.size || 'STD'}`),
                size: String(v.size || 'Free Size'),
                color: String(v.color || 'Standard'),
                stock: Number(v.stock || 0),
                availability: v.availability || 'IN_STOCK',
                priceAdjustment: Number(v.priceAdjustment || 0),
              },
            });
          }
        }

        await tx.productGalleryImage.deleteMany({ where: { productId } });
        if (Array.isArray(imageGallery)) {
          for (let idx = 0; idx < imageGallery.length; idx++) {
            const g = imageGallery[idx];
            await tx.productGalleryImage.create({
              data: {
                productId,
                url: String(g.url || ''),
                angle: String(g.angle || 'front').slice(0, 16),
                mimeType: String(g.mimeType || '').slice(0, 32),
                size: Number(g.size || 0),
                isPrimary: Boolean(g.isPrimary),
                sortOrder: idx,
              },
            });
          }
        }

        return tx.catalogProduct.findUnique({
          where: { productId },
          include: { variants: true, gallery: { orderBy: { sortOrder: 'asc' } } },
        });
      });

      res.status(201).json(toCatalogProductDTO(saved, true));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.patch('/catalog/:productId', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const productId = String(req.params.productId);
      const existingDoc = await prisma.catalogProduct.findUnique({
        where: { productId },
        include: { variants: true, gallery: true },
      });
      if (!existingDoc) {
        return res.status(404).json({ error: 'Catalog product not found' });
      }

      const b = req.body || {};
      const allUrls = [
        ...(Array.isArray(b.images) ? b.images : []),
        b.mainImage || '',
      ].filter(Boolean);
      if (hasBase64Image(allUrls)) {
        return res.status(400).json({ error: 'Base64 product images are not allowed.' });
      }

      if (b.sku) {
        const normalizedSku = String(b.sku).trim().toUpperCase();
        const existingSku = await prisma.catalogProduct.findUnique({ where: { sku: normalizedSku } });
        if (existingSku && existingSku.productId !== productId) {
          return res.status(409).json({ error: `Duplicate SKU "${normalizedSku}" already exists.` });
        }
        b.sku = normalizedSku;
      }

      if (b.publicationStatus === 'PUBLISHED') {
        const effectivePrice = b.price !== undefined ? Number(b.price) : Number(existingDoc.price || 0);
        const existingImgs = Array.isArray(existingDoc.imagesJson) ? (existingDoc.imagesJson as string[]) : [];
        const effectiveImage = b.mainImage || existingDoc.mainImage || (Array.isArray(b.images) && b.images[0]) || existingImgs[0];
        if (!Number.isFinite(effectivePrice) || effectivePrice <= 0) {
          return res.status(400).json({ error: 'Selling price must be greater than zero before publishing.' });
        }
        if (!effectiveImage) {
          return res.status(400).json({ error: 'At least one verified product image is required before publishing.' });
        }
      }

      const updated = await prisma.$transaction(async (tx) => {
        let resolvedCategoryId: number | undefined;
        if (b.category !== undefined) {
          const catName = String(b.category).trim();
          const matchedCat = await tx.category.findFirst({ where: { name: catName }, select: { id: true } });
          if (matchedCat) resolvedCategoryId = matchedCat.id;
        }
        await tx.catalogProduct.update({
          where: { productId },
          data: {
            ...(b.sku !== undefined && { sku: b.sku }),
            ...(b.name !== undefined && { name: String(b.name).trim() }),
            ...(b.category !== undefined && { categoryName: String(b.category).trim() }),
            ...(resolvedCategoryId !== undefined && { categoryId: resolvedCategoryId }),
            ...(b.price !== undefined && { price: Number(b.price) }),
            ...(b.mrp !== undefined && { mrp: b.mrp === null ? null : Number(b.mrp) }),
            ...(b.costPrice !== undefined && { costPrice: Number(b.costPrice) }),
            ...(b.publicationStatus !== undefined && { publicationStatus: b.publicationStatus }),
            ...(b.isActive !== undefined && { isActive: Boolean(b.isActive) }),
            ...(b.availability !== undefined && { availability: b.availability }),
            ...(b.customizable !== undefined && { customizable: Boolean(b.customizable) }),
            ...(b.mainImage !== undefined && { mainImage: String(b.mainImage) }),
            ...(b.images !== undefined && { imagesJson: b.images }),
            ...(b.description !== undefined && { description: String(b.description) }),
            ...(b.fabricNote !== undefined && { fabricNote: String(b.fabricNote) }),
            ...(b.fabric !== undefined && { fabric: String(b.fabric) }),
            ...(b.occasion !== undefined && { occasion: String(b.occasion) }),
            ...(b.embellishment !== undefined && { embellishment: String(b.embellishment) }),
          },
        });

        if (Array.isArray(b.variants)) {
          await tx.productVariant.deleteMany({ where: { productId } });
          const effectiveName = b.name !== undefined ? String(b.name).trim() : existingDoc.name;
          const effectiveCat = b.category !== undefined ? String(b.category).trim() : existingDoc.categoryName;
          for (const v of b.variants) {
            const vSku = String(v.sku || `${b.sku || existingDoc.sku}-${v.size || 'STD'}`).trim().slice(0, 64);
            const vStock = Math.max(0, Number(v.stock || 0));
            const createdVariant = await tx.productVariant.create({
              data: {
                productId,
                sku: vSku,
                size: String(v.size || 'Free Size'),
                color: String(v.color || 'Standard'),
                stock: vStock,
                availability: v.availability || 'IN_STOCK',
                priceAdjustment: Number(v.priceAdjustment || 0),
              },
            });
            await tx.commerceInventoryItem.upsert({
              where: { sku: vSku },
              update: {
                productId,
                variantId: String(createdVariant.id),
                title: `${effectiveName} (${createdVariant.size}/${createdVariant.color})`.slice(0, 200),
                category: effectiveCat.slice(0, 64),
                onHandQty: vStock,
              },
              create: {
                sku: vSku,
                productId,
                variantId: String(createdVariant.id),
                title: `${effectiveName} (${createdVariant.size}/${createdVariant.color})`.slice(0, 200),
                category: effectiveCat.slice(0, 64),
                onHandQty: vStock,
              },
            }).catch(() => {});
          }
        }

        if (Array.isArray(b.imageGallery)) {
          await tx.productGalleryImage.deleteMany({ where: { productId } });
          for (let idx = 0; idx < b.imageGallery.length; idx++) {
            const g = b.imageGallery[idx];
            await tx.productGalleryImage.create({
              data: {
                productId,
                url: String(g.url || ''),
                angle: String(g.angle || 'front').slice(0, 16),
                mimeType: String(g.mimeType || '').slice(0, 32),
                size: Number(g.size || 0),
                isPrimary: Boolean(g.isPrimary),
                sortOrder: idx,
              },
            });
          }
        }

        return tx.catalogProduct.findUnique({
          where: { productId },
          include: { variants: true, gallery: { orderBy: { sortOrder: 'asc' } } },
        });
      });

      res.json(toCatalogProductDTO(updated, true));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete('/catalog/:productId', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const productId = String(req.params.productId);
      const existing = await prisma.catalogProduct.findUnique({ where: { productId } });
      if (!existing) {
        return res.status(404).json({ error: 'Catalog product not found' });
      }
      const archived = await prisma.catalogProduct.update({
        where: { productId },
        data: { publicationStatus: 'ARCHIVED', isActive: false },
        include: { variants: true, gallery: true },
      });
      res.json(toCatalogProductDTO(archived, true));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 15. WORK CHECKLIST, MILESTONES & WORK TODAY ────────────────────────
  const DEFAULT_ORDER_CHECKLIST: { taskId: string; department: ChecklistDepartment; title: string; mandatory: boolean; orderIndex: number }[] = [
    { taskId: 'FD-1', department: 'FRONT_DESK' as any, title: 'Customer selected or registered', mandatory: true, orderIndex: 1 },
    { taskId: 'FD-2', department: 'FRONT_DESK' as any, title: 'Garments and quantities entered', mandatory: true, orderIndex: 2 },
    { taskId: 'FD-3', department: 'FRONT_DESK' as any, title: 'Measurements completed', mandatory: true, orderIndex: 3 },
    { taskId: 'FD-4', department: 'FRONT_DESK' as any, title: 'Due date confirmed & submitted', mandatory: true, orderIndex: 4 },
    { taskId: 'CUT-1', department: 'CUTTING', title: 'Order & measurements reviewed', mandatory: true, orderIndex: 5 },
    { taskId: 'CUT-2', department: 'CUTTING', title: 'Manual conversion completed', mandatory: true, orderIndex: 6 },
    { taskId: 'CUT-3', department: 'CUTTING', title: 'Required printouts prepared', mandatory: false, orderIndex: 7 },
    { taskId: 'CUT-4', department: 'CUTTING', title: 'Cutting completed', mandatory: true, orderIndex: 8 },
    { taskId: 'ST-1', department: 'STITCHING', title: 'Tailor assigned', mandatory: true, orderIndex: 9 },
    { taskId: 'ST-2', department: 'STITCHING', title: 'Stitching completed & submitted for QC', mandatory: true, orderIndex: 10 },
    { taskId: 'QC-1', department: 'QC', title: 'Measurements & stitching quality checked', mandatory: true, orderIndex: 11 },
    { taskId: 'QC-2', department: 'QC', title: 'Final inspection passed', mandatory: true, orderIndex: 12 },
    { taskId: 'DSP-1', department: 'DISPATCH', title: 'Balance payment verified', mandatory: true, orderIndex: 13 },
    { taskId: 'DSP-2', department: 'DISPATCH', title: 'Packing & delivery completed', mandatory: true, orderIndex: 14 },
  ];

  router.get('/orders/:orderId/checklist', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const orderId = String(req.params.orderId);
      let tasks = await prisma.orderChecklistTask.findMany({
        where: { orderId },
        orderBy: { orderIndex: 'asc' },
      });
      if (tasks.length === 0) {
        const orderDoc = await prisma.order.findUnique({
          where: { id: orderId },
          select: { garmentQuantitiesJson: true },
        });
        const gq = Array.isArray(orderDoc?.garmentQuantitiesJson) ? (orderDoc!.garmentQuantitiesJson as any[]) : [];
        const categories = gq.map((g) => String(g.category || '')).filter(Boolean);

        const activeTemplates = await prisma.checklistTemplate.findMany({
          where: { isActive: true },
          include: { tasks: true },
        });
        const formattedTemplates = activeTemplates.map((t) => ({
          ...t,
          garmentCategories: Array.isArray(t.garmentCategoriesJson) ? t.garmentCategoriesJson : [],
        }));
        const { tasks: docs } = selectChecklistTasksForOrder(
          orderId,
          categories,
          formattedTemplates as any[],
          DEFAULT_ORDER_CHECKLIST
        );

        await prisma.orderChecklistTask.createMany({
          data: docs.map((d: any) => ({
            orderId: d.orderId,
            taskId: d.taskId,
            department: d.department,
            title: d.title,
            mandatory: Boolean(d.mandatory),
            orderIndex: Number(d.orderIndex || 0),
            status: d.status || 'PENDING',
            templateId: d.templateId || '',
            templateVersion: Number(d.templateVersion || 1),
          })),
          skipDuplicates: true,
        });
        tasks = await prisma.orderChecklistTask.findMany({
          where: { orderId },
          orderBy: { orderIndex: 'asc' },
        });
      }
      res.json(tasks);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.get('/orders/:orderId/milestones', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const orderId = String(req.params.orderId);
      const orderDoc = await prisma.order.findUnique({
        where: { id: orderId },
        select: { productionMilestonesJson: true },
      });
      if (!orderDoc) {
        return res.status(404).json({ error: 'Order not found' });
      }
      const legacyTasks = await prisma.orderChecklistTask.findMany({
        where: { orderId },
        select: { taskId: true, status: true, completedBy: true, completedAt: true, notes: true },
      });
      const milestones = buildOrderMilestones((orderDoc.productionMilestonesJson as any) || {}, legacyTasks as any[]);
      res.json(milestones);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.patch('/orders/:orderId/milestones/:milestoneId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const orderId = String(req.params.orderId);
      const milestoneId = String(req.params.milestoneId);
      const { status, notes } = req.body as { status?: 'PENDING' | 'COMPLETED'; notes?: string };
      const nextStatus: 'PENDING' | 'COMPLETED' = status === 'PENDING' ? 'PENDING' : 'COMPLETED';
      const staffName = req.user?.fullName || req.user?.username || 'Staff';
      const userRole = req.user?.role || '';

      const orderDoc = await prisma.order.findUnique({ where: { id: orderId } });
      if (!orderDoc) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const legacyTasks = await prisma.orderChecklistTask.findMany({
        where: { orderId },
        select: { taskId: true, status: true, completedBy: true, completedAt: true, notes: true },
      });
      const existingMap = (orderDoc.productionMilestonesJson && typeof orderDoc.productionMilestonesJson === 'object')
        ? { ...(orderDoc.productionMilestonesJson as Record<string, any>) }
        : {};
      const currentMilestones = buildOrderMilestones(existingMap, legacyTasks as any[]);

      const check = validateMilestoneTransition(milestoneId, nextStatus, userRole, currentMilestones);
      if (!check.valid || !check.def) {
        return res.status(check.statusCode || 400).json({ error: check.error });
      }

      const milestoneEntry = {
        milestoneId,
        label: check.def.label,
        status: nextStatus,
        completedBy: nextStatus === 'COMPLETED' ? staffName : '',
        completedAt: nextStatus === 'COMPLETED' ? new Date().toISOString() : null,
        notes: notes !== undefined ? String(notes).trim() : (existingMap[milestoneId]?.notes || ''),
      };
      existingMap[milestoneId] = milestoneEntry;

      await prisma.order.update({
        where: { id: orderId },
        data: {
          productionMilestonesJson: existingMap,
          ...(nextStatus === 'COMPLETED' && check.def.targetOrderStatus ? { status: check.def.targetOrderStatus } : {}),
        },
      });

      res.json({
        ...milestoneEntry,
        hasNote: check.def.hasNote,
        source: 'MILESTONE',
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.patch('/orders/:orderId/checklist/:taskId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const orderId = String(req.params.orderId);
      const taskId = String(req.params.taskId);
      const { status, notes } = req.body as { status?: 'PENDING' | 'COMPLETED'; notes?: string };
      const nextStatus = status === 'PENDING' ? 'PENDING' : 'COMPLETED';
      const staffName = req.user?.fullName || req.user?.username || 'Staff';

      const existing = await prisma.orderChecklistTask.findUnique({
        where: { orderId_taskId: { orderId, taskId } },
      });
      if (!existing) {
        return res.status(404).json({ error: 'Checklist task not found' });
      }

      const updated = await prisma.orderChecklistTask.update({
        where: { orderId_taskId: { orderId, taskId } },
        data: {
          status: nextStatus,
          completedBy: nextStatus === 'COMPLETED' ? staffName : '',
          completedAt: nextStatus === 'COMPLETED' ? new Date() : null,
          ...(notes !== undefined ? { notes } : {}),
        },
      });

      if (nextStatus === 'COMPLETED') {
        const remainingMandatory = await prisma.orderChecklistTask.count({
          where: { orderId, mandatory: true, status: 'PENDING' },
        });
        if (remainingMandatory === 0) {
          await prisma.operationalAlert.updateMany({
            where: { orderId, isRead: false },
            data: { isRead: true },
          }).catch(() => {});
        }
      }
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.get('/work-today', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      const pendingRaw = await prisma.orderChecklistTask.findMany({
        where: { status: 'PENDING' },
        orderBy: [{ orderIndex: 'asc' }, { createdAt: 'desc' }],
        take: 40,
      });

      const completedToday = await prisma.orderChecklistTask.findMany({
        where: { status: 'COMPLETED', completedAt: { gte: startOfDay } },
        orderBy: { completedAt: 'desc' },
        take: 20,
      });

      const orderIds = Array.from(new Set(pendingRaw.map((t) => t.orderId)));
      const orders = orderIds.length > 0
        ? await prisma.order.findMany({
            where: { id: { in: orderIds } },
            select: { id: true, status: true, customerNameSnap: true, dueDateStr: true, priority: true },
          })
        : [];
      const orderMap = new Map(orders.map((o) => [o.id, o]));

      const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

      const pending = pendingRaw.map((t) => {
        const ord = orderMap.get(t.orderId);
        const dueDate = ord?.dueDateStr || '';
        const orderStatus = ord?.status || '';
        const isOverdue =
          Boolean(dueDate) &&
          dueDate < todayIST &&
          orderStatus !== 'COMPLETED' &&
          orderStatus !== 'DELIVERED';
        const isDueToday =
          Boolean(dueDate) &&
          dueDate === todayIST &&
          orderStatus !== 'COMPLETED' &&
          orderStatus !== 'DELIVERED';
        return {
          ...t,
          customerName: ord?.customerNameSnap || '',
          dueDate,
          orderStatus,
          priority: ord?.priority || 'Normal',
          isOverdue,
          isDueToday,
        };
      });

      const overdue = pending.filter((t) => t.isOverdue);
      const dueToday = pending.filter((t) => t.isDueToday);
      const staffRole = req.user?.role || '';
      const staffName = req.user?.fullName || req.user?.username || '';
      res.json({ pending, completedToday, overdue, dueToday, staffRole, staffName });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 16. CHECKLIST TEMPLATES & ALERTS ───────────────────────────────────
  router.get('/checklist-templates', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const templates = await prisma.checklistTemplate.findMany({
        include: { tasks: { orderBy: { orderIndex: 'asc' } } },
        orderBy: [{ department: 'asc' }, { name: 'asc' }],
      });
      res.json(templates.map((t) => ({ ...t, garmentCategories: t.garmentCategoriesJson || [] })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/checklist-templates', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { name, department, garmentCategories, isActive, tasks } = req.body;
      if (!name || !department) {
        return res.status(400).json({ error: 'Template name and department are required' });
      }
      const templateId = `TPL-${department}-${Date.now().toString(36).toUpperCase()}`;
      const created = await prisma.checklistTemplate.create({
        data: {
          templateId,
          name: String(name).trim(),
          department,
          garmentCategoriesJson: Array.isArray(garmentCategories) ? garmentCategories : [],
          isActive: isActive !== false,
          version: 1,
          tasks: {
            create: Array.isArray(tasks)
              ? tasks.map((t: any, idx: number) => ({
                  taskId: t.taskId || `${department}-${idx + 1}`,
                  title: String(t.title || '').trim(),
                  mandatory: t.mandatory !== false,
                  orderIndex: Number(t.orderIndex ?? idx + 1),
                }))
              : [],
          },
        },
        include: { tasks: true },
      });
      res.status(201).json({ ...created, garmentCategories: created.garmentCategoriesJson });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.patch('/checklist-templates/:templateId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const templateId = String(req.params.templateId);
      const existing = await prisma.checklistTemplate.findUnique({ where: { templateId } });
      if (!existing) return res.status(404).json({ error: 'Template not found' });

      const { name, department, garmentCategories, isActive, tasks } = req.body;
      const updated = await prisma.$transaction(async (tx) => {
        if (Array.isArray(tasks)) {
          await tx.checklistTemplateTask.deleteMany({ where: { templateId } });
          for (let idx = 0; idx < tasks.length; idx++) {
            const t = tasks[idx];
            await tx.checklistTemplateTask.create({
              data: {
                templateId,
                taskId: t.taskId || `${department || existing.department}-${idx + 1}`,
                title: String(t.title || '').trim(),
                mandatory: t.mandatory !== false,
                orderIndex: Number(t.orderIndex ?? idx + 1),
              },
            });
          }
        }
        return tx.checklistTemplate.update({
          where: { templateId },
          data: {
            ...(name !== undefined && { name: String(name).trim() }),
            ...(department !== undefined && { department }),
            ...(garmentCategories !== undefined && { garmentCategoriesJson: garmentCategories }),
            ...(isActive !== undefined && { isActive: Boolean(isActive) }),
            version: { increment: 1 },
          },
          include: { tasks: { orderBy: { orderIndex: 'asc' } } },
        });
      });
      res.json({ ...updated, garmentCategories: updated.garmentCategoriesJson });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete('/checklist-templates/:templateId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const templateId = String(req.params.templateId);
      const existing = await prisma.checklistTemplate.findUnique({ where: { templateId } });
      if (!existing) return res.status(404).json({ error: 'Template not found' });
      await prisma.checklistTemplate.delete({ where: { templateId } });
      res.json({ ok: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.get('/alerts', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      const overdueOrders = await prisma.order.findMany({
        where: {
          dueDateStr: { not: '', lt: todayIST },
          status: { notIn: ['COMPLETED', 'DELIVERED'] },
        },
        select: { id: true, status: true, customerNameSnap: true, dueDateStr: true },
        take: 30,
      });

      for (const ord of overdueOrders) {
        const alertKey = `OVERDUE-${ord.id}-${todayIST}`;
        await prisma.operationalAlert.upsert({
          where: { alertKey },
          update: {},
          create: {
            alertKey,
            orderId: ord.id,
            department: ord.status || 'OPERATIONS',
            type: 'OVERDUE_ORDER',
            title: `Overdue Order #${ord.id}`,
            reason: `${ord.customerNameSnap || 'Customer'} — Due ${ord.dueDateStr} (Status: ${ord.status})`,
            isRead: false,
          },
        });
      }

      const alerts = await prisma.operationalAlert.findMany({
        orderBy: [{ isRead: 'asc' }, { createdAt: 'desc' }],
        take: 25,
      });
      res.json(alerts.map((a) => ({ ...a, _id: a.alertKey })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.patch('/alerts/:alertId/read', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const alertKey = String(req.params.alertId);
      const existing = await prisma.operationalAlert.findUnique({ where: { alertKey } });
      if (!existing) return res.status(404).json({ error: 'Alert not found' });
      const updated = await prisma.operationalAlert.update({
        where: { alertKey },
        data: { isRead: true },
      });
      res.json({ ...updated, _id: updated.alertKey });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 17. PRODUCT REVIEWS & MODERATION ───────────────────────────────────
  router.get('/catalog/:productId/reviews', async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const productId = String(req.params.productId);
      const reviews = await prisma.productReview.findMany({
        where: { productId, moderationStatus: 'APPROVED' },
        select: {
          reviewId: true,
          productId: true,
          customerDisplayName: true,
          rating: true,
          title: true,
          comment: true,
          verifiedPurchase: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      const count = reviews.length;
      const averageRating =
        count > 0
          ? Math.round((reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / count) * 10) / 10
          : 0;
      res.json({ reviews, count, averageRating });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/catalog/:productId/reviews', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const productId = String(req.params.productId);
      const { rating, title, comment } = req.body || {};
      const customerId = req.user?.customerId || req.user?.username || '';
      if (!customerId) {
        return res.status(403).json({ error: 'Authenticated customer profile required to submit a review.' });
      }
      const numRating = Number(rating);
      if (!Number.isFinite(numRating) || numRating < 1 || numRating > 5) {
        return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
      }
      if (!String(comment || '').trim()) {
        return res.status(400).json({ error: 'Review comment is required.' });
      }

      const existing = await prisma.productReview.findUnique({
        where: { productId_customerId: { productId, customerId } },
      });
      if (existing) {
        return res.status(409).json({ error: 'You have already submitted a review for this product.' });
      }

      const priorOrder = await prisma.order.findFirst({
        where: { OR: [{ customerId }, { rawCustomerId: customerId }] },
        select: { id: true },
      });

      const reviewId = `REV-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const created = await prisma.productReview.create({
        data: {
          reviewId,
          productId,
          customerId,
          customerDisplayName: req.user?.fullName || 'Verified Customer',
          rating: numRating,
          title: String(title || '').trim(),
          comment: String(comment).trim(),
          verifiedPurchase: Boolean(priorOrder),
          moderationStatus: 'PENDING',
        },
      });
      res.status(201).json(created);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.get('/admin/reviews', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const where = req.query.status ? { moderationStatus: String(req.query.status) } : {};
      const list = await prisma.productReview.findMany({ where, orderBy: { createdAt: 'desc' } });
      res.json(list);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.patch('/admin/reviews/:reviewId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const status = String(req.body?.moderationStatus || '').toUpperCase();
      if (!['PENDING', 'APPROVED', 'REJECTED'].includes(status)) {
        return res.status(400).json({ error: 'Invalid moderationStatus' });
      }
      const existing = await prisma.productReview.findUnique({ where: { reviewId: String(req.params.reviewId) } });
      if (!existing) return res.status(404).json({ error: 'Review not found' });
      const updated = await prisma.productReview.update({
        where: { reviewId: existing.reviewId },
        data: {
          moderationStatus: status,
          moderatedBy: req.user?.username || 'STAFF',
          moderatedAt: new Date(),
        },
      });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 18. WHATSAPP BUSINESS NOTIFICATIONS & WEBHOOKS ─────────────────────
  router.get('/notifications/whatsapp/status', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    res.json({ configured: isWhatsAppProviderConfigured() });
  });

  router.post('/notifications/whatsapp/send', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { recipientPhone, eventType, messageBody, templateName, orderId, customerId, idempotencyKey } = req.body || {};
      if (!recipientPhone || !messageBody) {
        return res.status(400).json({ error: 'recipientPhone and messageBody are required.' });
      }
      const result = await sendServerWhatsAppNotification({
        recipientPhone: String(recipientPhone),
        eventType: String(eventType || 'ORDER_UPDATE'),
        messageBody: String(messageBody),
        templateName: templateName ? String(templateName) : undefined,
        orderId: orderId ? String(orderId) : undefined,
        customerId: customerId ? String(customerId) : undefined,
        idempotencyKey: idempotencyKey ? String(idempotencyKey) : undefined,
      });
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.get('/notifications/logs', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const logs = await prisma.notificationLog.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
      res.json(logs);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.get('/webhooks/whatsapp', (req: Request, res: Response) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    const expected = process.env.WHATSAPP_VERIFY_TOKEN;
    if (mode === 'subscribe' && expected && token === expected) {
      return res.status(200).send(challenge);
    }
    return res.status(403).json({ error: 'Webhook verification failed' });
  });

  router.post('/webhooks/whatsapp', async (req: Request, res: Response) => {
    const sig = req.header('x-hub-signature-256');
    if (!process.env.WHATSAPP_APP_SECRET) {
      return res.status(503).json({ error: 'WhatsApp webhook secret is not configured.' });
    }
    const rawBody =
      typeof (req as any).rawBody === 'string'
        ? (req as any).rawBody
        : JSON.stringify(req.body || {});
    if (!verifyWhatsAppWebhookSignature(rawBody, sig)) {
      return res.status(401).json({ error: 'Invalid webhook signature' });
    }
    try {
      const entries = Array.isArray(req.body?.entry) ? req.body.entry : [];
      for (const entry of entries) {
        for (const change of entry?.changes || []) {
          for (const st of change?.value?.statuses || []) {
            const msgId = st?.id;
            const statusVal = String(st?.status || '').toUpperCase();
            if (msgId && (statusVal === 'DELIVERED' || statusVal === 'FAILED')) {
              await prisma.notificationLog.updateMany({
                where: { providerMessageId: msgId },
                data: {
                  status: statusVal,
                  ...(statusVal === 'FAILED' ? { lastError: st?.errors?.[0]?.title || 'Delivery failed' } : {}),
                },
              });
            }
          }
        }
      }
      res.status(200).json({ ok: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 19. DEDICATED SAREE/BLOUSE & KURTHI MANUAL CONVERSIONS ─────────────
  const mapConvType = (rawType: string): 'SAREE' | 'KURTHI' | null => {
    const t = rawType.toLowerCase();
    if (t === 'saree') return 'SAREE';
    if (t === 'kurthi') return 'KURTHI';
    return null;
  };

  const resolveConversionCustomerId = async (orderId: string, explicitCustomerId?: string): Promise<string> => {
    const direct = String(explicitCustomerId || '').trim();
    if (direct) return direct;
    const shopOrd = await prisma.shopOrder
      .findUnique({ where: { id: orderId }, select: { shopCustomerId: true } })
      .catch(() => null);
    if (shopOrd?.shopCustomerId) return String(shopOrd.shopCustomerId).trim();
    const erpOrd = await prisma.order
      .findUnique({ where: { id: orderId }, select: { customerId: true } })
      .catch(() => null);
    return String(erpOrd?.customerId || '').trim();
  };

  const parseJsonObj = (raw: unknown): Record<string, any> | null => {
    if (!raw) return null;
    if (typeof raw === 'object') return raw as Record<string, any>;
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : null;
      } catch {
        return null;
      }
    }
    return null;
  };

  const hasNonEmptyWorksheet = (ws: unknown): boolean => {
    const obj = parseJsonObj(ws);
    if (!obj) return false;
    return Object.values(obj).some((v) => v !== undefined && v !== null && String(v).trim() !== '');
  };

  router.get(['/conversions/:type/:orderId', '/erp/conversions/:type/:orderId'], requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'private, no-store');
    try {
      const convType = mapConvType(String(req.params.type || ''));
      if (!convType) {
        return res.status(400).json({ error: 'Invalid conversion type. Expected "saree" or "kurthi".' });
      }
      const orderId = String(req.params.orderId);
      const doc = await prisma.manualConversion.findFirst({
        where: { orderId, conversionType: convType },
      });
      if (doc && hasNonEmptyWorksheet(doc.worksheetJson)) {
        return res.json({
          ok: true,
          conversion: { ...doc, worksheet: parseJsonObj(doc.worksheetJson) || {}, fromCustomerProfile: false },
        });
      }
      const shopKey = `SHOP_CONV_${convType}_${orderId}`;
      const shopRow = await prisma.siteContent.findUnique({ where: { key: shopKey } }).catch(() => null);
      const shopData = parseJsonObj(shopRow?.dataJson);
      if (shopData) {
        const ws = parseJsonObj(shopData.worksheet) || parseJsonObj(shopData.worksheetJson) || {};
        if (hasNonEmptyWorksheet(ws)) {
          return res.json({
            ok: true,
            conversion: { ...shopData, worksheet: ws, fromCustomerProfile: false },
          });
        }
      }

      // Fallback for new / next orders: auto-fill from this customer's saved reusable conversion profile
      const resolvedCustomerId = await resolveConversionCustomerId(
        orderId,
        String(req.query.customerId || '').trim()
      );
      if (resolvedCustomerId) {
        const custKey = `CUST_CONV_${convType}_${resolvedCustomerId}`;
        const custRow = await prisma.siteContent.findUnique({ where: { key: custKey } }).catch(() => null);
        const custData = parseJsonObj(custRow?.dataJson);
        if (custData) {
          const ws = parseJsonObj(custData.worksheet) || parseJsonObj(custData.worksheetJson) || {};
          if (hasNonEmptyWorksheet(ws)) {
            return res.json({
              ok: true,
              conversion: { ...custData, worksheet: ws, fromCustomerProfile: true },
            });
          }
        }
        const latestCustDoc = await prisma.manualConversion
          .findFirst({
            where: { customerId: resolvedCustomerId, conversionType: convType },
            orderBy: { updatedAt: 'desc' },
          })
          .catch(() => null);
        if (latestCustDoc && hasNonEmptyWorksheet(latestCustDoc.worksheetJson)) {
          return res.json({
            ok: true,
            conversion: { ...latestCustDoc, worksheet: parseJsonObj(latestCustDoc.worksheetJson) || {}, fromCustomerProfile: true },
          });
        }
      }

      return res.json({ ok: true, conversion: null });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  });

  router.put(['/conversions/:type/:orderId', '/erp/conversions/:type/:orderId'], requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const convType = mapConvType(String(req.params.type || ''));
      if (!convType) {
        return res.status(400).json({ error: 'Invalid conversion type. Expected "saree" or "kurthi".' });
      }
      const orderId = String(req.params.orderId);
      const { customerId, customerName, billNumber, unit, worksheet } = req.body || {};
      const cleanWorksheet = worksheet && typeof worksheet === 'object' ? worksheet : {};
      const resolvedCustomerId = await resolveConversionCustomerId(orderId, customerId);
      const normalizedUnit = unit === 'cm' ? 'cm' : 'in';

      // Always save customer-level reusable conversion profile (never overwrite with an all-empty worksheet)
      if (resolvedCustomerId && hasNonEmptyWorksheet(cleanWorksheet)) {
        const custKey = `CUST_CONV_${convType}_${resolvedCustomerId}`;
        const custPayload = {
          customerId: resolvedCustomerId,
          customerName: customerName || '',
          lastOrderId: orderId,
          lastBillNumber: billNumber || '',
          conversionType: convType,
          unit: normalizedUnit,
          worksheet: cleanWorksheet,
          worksheetJson: cleanWorksheet,
          updatedBy: req.user?.username || '',
          updatedAt: new Date().toISOString(),
        };
        await prisma.siteContent.upsert({
          where: { key: custKey },
          update: { dataJson: custPayload as any, updatedBy: req.user?.username || 'STAFF' },
          create: {
            key: custKey,
            section: 'CUSTOMER_CONVERSION',
            title: `Customer Conversion ${resolvedCustomerId} (${convType})`,
            dataJson: custPayload as any,
            updatedBy: req.user?.username || 'STAFF',
          },
        });
      }

      const orderExists = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true } });

      if (orderExists) {
        const updated = await prisma.manualConversion.upsert({
          where: {
            orderId_conversionType_garmentKey: {
              orderId,
              conversionType: convType,
              garmentKey: 'DEFAULT',
            },
          },
          update: {
            customerId: resolvedCustomerId || '',
            customerName: customerName || '',
            billNumber: billNumber || '',
            unit: normalizedUnit,
            worksheetJson: cleanWorksheet,
            updatedBy: req.user?.username || '',
          },
          create: {
            orderId,
            conversionType: convType,
            garmentKey: 'DEFAULT',
            customerId: resolvedCustomerId || '',
            customerName: customerName || '',
            billNumber: billNumber || '',
            unit: normalizedUnit,
            worksheetJson: cleanWorksheet,
            updatedBy: req.user?.username || '',
          },
        });
        return res.json({
          ok: true,
          conversion: { ...updated, worksheet: updated.worksheetJson },
        });
      }

      // Standalone Shop Order (in shop_orders, not in ERP orders table): persist safely in MariaDB site_contents
      const shopKey = `SHOP_CONV_${convType}_${orderId}`;
      const shopPayload = {
        orderId,
        conversionType: convType,
        garmentKey: 'DEFAULT',
        customerId: resolvedCustomerId || '',
        customerName: customerName || '',
        billNumber: billNumber || '',
        unit: normalizedUnit,
        worksheet: cleanWorksheet,
        worksheetJson: cleanWorksheet,
        updatedBy: req.user?.username || '',
        updatedAt: new Date().toISOString(),
      };
      await prisma.siteContent.upsert({
        where: { key: shopKey },
        update: { dataJson: shopPayload as any, updatedBy: req.user?.username || 'STAFF' },
        create: {
          key: shopKey,
          section: 'SHOP_CONVERSION',
          title: `Shop Conversion ${orderId} (${convType})`,
          dataJson: shopPayload as any,
          updatedBy: req.user?.username || 'STAFF',
        },
      });
      return res.json({
        ok: true,
        conversion: shopPayload,
      });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  });

  // ── STOREFRONT CMS CONFIG (HERO, CATEGORIES, BANNERS, TRUST BAR) ──────────
  const DEFAULT_STOREFRONT_CONFIG = {
    announcementText: 'YOUR STYLE. YOUR FIT. YOUR COMFORT. OUR SATISFACTION.',
    hero: {
      eyebrow: 'Giriraj City Garments',
      titleLine1: 'Elegance in',
      titleAccent: 'Every Stitch',
      imageUrl: '',
      primaryCtaLabel: 'Shop the Collection',
      secondaryCtaLabel: 'Bespoke Tailoring',
    },
    categories: [
      { id: 'cat-gagra-top', title: 'Gagra Top', sub: 'Festive & Bridal Flair', image: '/assets/fashion/categories/cat-gagra-top.webp?v=4', enabled: true },
      { id: 'cat-skirt-top', title: 'Skirt Top', sub: 'Graceful Flared Sets', image: '/assets/fashion/categories/cat-skirt-top.webp?v=4', enabled: true },
      { id: 'cat-jean-top', title: 'Jean Top', sub: 'Modern Chic Fusion', image: '/assets/fashion/categories/cat-jean-top.webp?v=4', enabled: true },
      { id: 'cat-kurthi', title: 'Kurthi', sub: 'Everyday Elegance', image: '/assets/fashion/categories/cat-kurthi.webp?v=4', enabled: true },
      { id: 'cat-short-top', title: 'Short Top', sub: 'Contemporary Fit', image: '/assets/fashion/categories/cat-short-top.webp?v=4', enabled: true },
      { id: 'cat-long-top', title: 'Long Top', sub: 'Flowing Silhouettes', image: '/assets/fashion/categories/cat-long-top.webp?v=4', enabled: true },
      { id: 'cat-anarkali', title: 'Anarkali / Frock', sub: 'Royal Floor-Length', image: '/assets/fashion/categories/cat-anarkali.webp?v=4', enabled: true },
      { id: 'cat-saree', title: 'Saree', sub: 'Classic Silk & Drape', image: '/assets/fashion/categories/cat-saree.webp?v=4', enabled: true },
    ],
    bespokeBanner: {
      enabled: true,
      badge: 'Bespoke Studio',
      heading: 'Your Style. Your Design. Your Perfect Fit.',
      subheading: 'Create garments that reflect your personality. Choose your preferred style, fabric, measurements, and detailing.',
      ctaLabel: 'Create Your Own Look',
    },
    heritageSection: {
      enabled: true,
      eyebrow: 'Heritage Atelier',
      heading: 'Tailoring Craftsmanship Meets Contemporary Design',
      body: 'Every garment at Giriraj City Garments is cut and finished by experienced master tailors—combining traditional Indian silhouettes, precision measurement records, and modern ready-to-wear styling.',
    },
    trustItems: [
      'Premium Quality Fabrics',
      'Custom Tailoring Services',
      'Fast & Reliable Delivery',
      'Secure Payments',
      'Dedicated Customer Support',
    ],
  };

  router.get('/public/storefront-config', async (_req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    try {
      if (!getDbConnected()) {
        return res.json({ config: DEFAULT_STOREFRONT_CONFIG });
      }
      const row = await prisma.siteContent.findUnique({ where: { key: 'STOREFRONT_HOME' } });
      const stored = row?.dataJson && typeof row.dataJson === 'object' ? (row.dataJson as Record<string, any>) : {};
      const config = {
        ...DEFAULT_STOREFRONT_CONFIG,
        ...stored,
        hero: { ...DEFAULT_STOREFRONT_CONFIG.hero, ...(stored.hero || {}) },
        bespokeBanner: { ...DEFAULT_STOREFRONT_CONFIG.bespokeBanner, ...(stored.bespokeBanner || {}) },
        heritageSection: { ...DEFAULT_STOREFRONT_CONFIG.heritageSection, ...(stored.heritageSection || {}) },
        categories: Array.isArray(stored.categories) && stored.categories.length > 0 ? stored.categories : DEFAULT_STOREFRONT_CONFIG.categories,
        trustItems: Array.isArray(stored.trustItems) && stored.trustItems.length > 0 ? stored.trustItems : DEFAULT_STOREFRONT_CONFIG.trustItems,
      };
      return res.json({ config });
    } catch {
      return res.json({ config: DEFAULT_STOREFRONT_CONFIG });
    }
  });

  router.put(
    '/admin/storefront-config',
    requireCommerceOrErpStaff,
    requirePermission('update'),
    async (req: AuthenticatedRequest, res: Response) => {
      if (!getDbConnected()) return res.status(503).json({ error: 'Database unavailable' });
      try {
        const incoming = req.body?.config && typeof req.body.config === 'object' ? req.body.config : req.body;
        if (!incoming || typeof incoming !== 'object') {
          return res.status(400).json({ error: 'Invalid storefront config payload' });
        }
        const merged = {
          ...DEFAULT_STOREFRONT_CONFIG,
          ...incoming,
          hero: { ...DEFAULT_STOREFRONT_CONFIG.hero, ...(incoming.hero || {}) },
          bespokeBanner: { ...DEFAULT_STOREFRONT_CONFIG.bespokeBanner, ...(incoming.bespokeBanner || {}) },
          heritageSection: { ...DEFAULT_STOREFRONT_CONFIG.heritageSection, ...(incoming.heritageSection || {}) },
          categories: Array.isArray(incoming.categories) ? incoming.categories : DEFAULT_STOREFRONT_CONFIG.categories,
          trustItems: Array.isArray(incoming.trustItems) ? incoming.trustItems : DEFAULT_STOREFRONT_CONFIG.trustItems,
        };
        const existingRow = await prisma.siteContent.findUnique({ where: { key: 'STOREFRONT_HOME' } });
        const prevConfig = existingRow?.dataJson && typeof existingRow.dataJson === 'object' ? (existingRow.dataJson as Record<string, any>) : null;
        await prisma.siteContent.upsert({
          where: { key: 'STOREFRONT_HOME' },
          update: {
            section: 'STOREFRONT',
            title: String(merged.hero.titleLine1 || 'Storefront Home').slice(0, 200),
            subtitle: String(merged.announcementText || ''),
            dataJson: merged,
            isPublished: true,
            updatedBy: req.user?.username || 'STAFF',
          },
          create: {
            key: 'STOREFRONT_HOME',
            section: 'STOREFRONT',
            title: String(merged.hero.titleLine1 || 'Storefront Home').slice(0, 200),
            subtitle: String(merged.announcementText || ''),
            dataJson: merged,
            isPublished: true,
            updatedBy: req.user?.username || 'STAFF',
          },
        });
        // Sync Storefront Hero Slide 0 into CMS_HERO_SLIDES so Storefront Control Panel & Website CMS stay consistent
        try {
          const cmsHeroRow = await prisma.siteContent.findUnique({ where: { key: 'CMS_HERO_SLIDES' } });
          const existingSlides = Array.isArray((cmsHeroRow?.dataJson as any)?.items)
            ? ((cmsHeroRow?.dataJson as any).items as any[])
            : [];
          if (merged.hero?.imageUrl && existingSlides.length > 0) {
            const updatedSlides = existingSlides.map((slide, idx) =>
              idx === 0
                ? {
                    ...slide,
                    desktopImage: merged.hero.imageUrl,
                    mobileImage: merged.hero.imageUrl,
                    eyebrow: merged.hero.eyebrow || slide.eyebrow,
                    heading: merged.hero.titleLine1 || slide.heading,
                    titleAccent: merged.hero.titleAccent || slide.titleAccent,
                    buttonText: merged.hero.primaryCtaLabel || slide.buttonText,
                    secondaryButtonText: merged.hero.secondaryCtaLabel || slide.secondaryButtonText,
                  }
                : slide
            );
            await prisma.siteContent.upsert({
              where: { key: 'CMS_HERO_SLIDES' },
              update: {
                dataJson: { items: updatedSlides },
                updatedBy: req.user?.username || 'STAFF',
              },
              create: {
                key: 'CMS_HERO_SLIDES',
                section: 'CMS',
                title: 'CMS_HERO_SLIDES',
                dataJson: { items: updatedSlides },
                isPublished: true,
                updatedBy: req.user?.username || 'STAFF',
              },
            });
          }
        } catch {
          // Non-fatal CMS sync
        }

        // Remove old replaced /api/media/* files when a new image is uploaded in Storefront Control Panel
        try {
          const prevUrls = new Set<string>();
          if (prevConfig?.hero?.imageUrl) prevUrls.add(String(prevConfig.hero.imageUrl));
          if (Array.isArray(prevConfig?.categories)) {
            prevConfig.categories.forEach((c: any) => { if (c?.image) prevUrls.add(String(c.image)); });
          }
          const newUrls = new Set<string>();
          if (merged?.hero?.imageUrl) newUrls.add(String(merged.hero.imageUrl));
          if (Array.isArray(merged?.categories)) {
            merged.categories.forEach((c: any) => { if (c?.image) newUrls.add(String(c.image)); });
          }
          for (const oldUrl of prevUrls) {
            if (!newUrls.has(oldUrl) && oldUrl.startsWith('/api/media/')) {
              const oldFileId = oldUrl.replace('/api/media/', '').split('?')[0].trim();
              if (oldFileId) {
                await deleteMediaFromStorage(oldFileId).catch(() => {});
              }
            }
          }
        } catch {
          // Non-fatal cleanup
        }
        return res.json({ ok: true, config: merged });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to save storefront config' });
      }
    }
  );

  // ── CUSTOM GARMENT TYPES (Order Intake Phase 1) ──────────────────────────
  const CUSTOM_GARMENT_TYPES_KEY = 'ERP_CUSTOM_GARMENT_TYPES';

  router.get('/erp/custom-garment-types', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const row = await prisma.siteContent.findUnique({ where: { key: CUSTOM_GARMENT_TYPES_KEY } });
      const items = Array.isArray(row?.dataJson) ? (row.dataJson as any[]) : [];
      return res.json({ ok: true, items });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load custom garment types' });
    }
  });

  router.post(
    '/erp/custom-garment-types',
    requireAuth,
    requireStaff,
    requirePermission('create'),
    async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { validateCustomGarmentName } = await import('../../src/data/orderIntakeGarments');
      const rawName = String(req.body?.name || '');
      const rawSection = String(req.body?.section || 'TOP_WEAR').toUpperCase();
      const section = (rawSection === 'BOTTOM_WEAR' || rawSection === 'BLOUSE' ? rawSection : 'TOP_WEAR') as
        | 'BLOUSE'
        | 'TOP_WEAR'
        | 'BOTTOM_WEAR';

      const row = await prisma.siteContent.findUnique({ where: { key: CUSTOM_GARMENT_TYPES_KEY } });
      const existing: any[] = Array.isArray(row?.dataJson) ? (row.dataJson as any[]) : [];

      const check = validateCustomGarmentName(rawName, section, existing);
      if (!check.valid || !check.normalizedName) {
        const isDuplicate = (check.error || '').toLowerCase().includes('already');
        return res.status(isDuplicate ? 409 : 400).json({ error: check.error || 'Invalid custom garment type' });
      }

      const rawSubGroup = String(req.body?.subGroup || '').toUpperCase();
      const subGroup: 'BLOUSE' | 'TOP' | 'SKIRT' | 'OTHER_BOTTOM' =
        section === 'BLOUSE'
          ? 'BLOUSE'
          : section === 'BOTTOM_WEAR'
          ? rawSubGroup === 'SKIRT'
            ? 'SKIRT'
            : 'OTHER_BOTTOM'
          : 'TOP';

      const rawTemplate = String(req.body?.measurementTemplate || '').toUpperCase();
      const allowedTemplates = new Set(['BLOUSE', 'TOP_WEAR', 'BOTTOM_WEAR', 'SKIRT', 'NEEDS_CONFIG']);
      const defaultTemplate =
        section === 'BLOUSE'
          ? 'BLOUSE'
          : section === 'TOP_WEAR'
          ? 'TOP_WEAR'
          : subGroup === 'SKIRT'
          ? 'SKIRT'
          : 'BOTTOM_WEAR';
      const measurementTemplate = allowedTemplates.has(rawTemplate) ? rawTemplate : defaultTemplate;

      const newItem = {
        id: `custom_${section.toLowerCase()}_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        name: check.normalizedName,
        section,
        subGroup,
        measurementTemplate,
        createdAt: new Date().toISOString(),
        createdBy: req.user?.fullName || req.user?.username || 'Staff',
      };
      const updated = [...existing, newItem];

      await prisma.siteContent.upsert({
        where: { key: CUSTOM_GARMENT_TYPES_KEY },
        update: { dataJson: updated as any, updatedBy: req.user?.username || 'STAFF' },
        create: {
          key: CUSTOM_GARMENT_TYPES_KEY,
          section: 'ERP_ORDER_INTAKE',
          title: 'Custom Garment Types Registry',
          dataJson: updated as any,
          updatedBy: req.user?.username || 'STAFF',
          isPublished: false,
        },
      });

      return res.status(201).json({ ok: true, item: newItem, items: updated });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to save custom garment type' });
    }
  });

  return router;
}
