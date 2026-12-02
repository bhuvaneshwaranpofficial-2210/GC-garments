import { Router, Request, Response } from 'express';
import multer from 'multer';
import { UserModel } from '../models/User';
import { saveBinaryImageToMongo, MAX_MEDIA_FILE_SIZE_BYTES } from '../services/mediaStorageService';
import { CustomerModel } from '../models/Customer';
import { OrderModel } from '../models/Order';
import { InventoryItemModel, StockMovementModel } from '../models/Inventory';
import { BranchModel } from '../models/Branch';
import { PaymentModel } from '../models/Payment';
import { ProductionJobModel } from '../models/ProductionJob';
import { CatalogProductModel } from '../models/CatalogProduct';
import { OrderChecklistTaskModel, ChecklistDepartment } from '../models/OrderChecklistTask';
import { ChecklistTemplateModel } from '../models/ChecklistTemplate';
import { OperationalAlertModel } from '../models/OperationalAlert';
import { EnquiryModel } from '../models/Enquiry';
import { SavedDesignModel } from '../models/SavedDesign';
import { ProductReviewModel } from '../models/ProductReview';
import { NotificationLogModel } from '../models/NotificationLog';
import { SareeConversionModel } from '../models/SareeConversion';
import { KurthiConversionModel } from '../models/KurthiConversion';
import {
  sendServerWhatsAppNotification,
  verifyWhatsAppWebhookSignature,
  isWhatsAppProviderConfigured,
} from '../services/whatsappBusinessService';
import {
  TailoringGarmentModel,
  TailoringFabricModel,
  TailoringDesignModel,
  TailoringWorkModel,
  TailoringSettingsModel,
} from '../models/TailoringCatalogue';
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

export function createErpRouter(getDbConnected: () => boolean): Router {
  const router = Router();
  const loginLimiter = createRateLimiter(10, 15 * 60 * 1000);
  const enquiryLimiter = createRateLimiter(15, 10 * 60 * 1000);

  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    maxAge: 12 * 60 * 60 * 1000,
  };

  // ── 1. AUTHENTICATION & CUSTOMER PORTAL AUTH ───────────────────────────
  router.post('/auth/login', loginLimiter, async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
      }
      const user = await UserModel.findOne({ username: String(username).trim(), isActive: true });
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      const valid = await verifyPassword(String(password), user.passwordHash);
      if (!valid) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      user.lastLoginAt = new Date();
      await user.save();

      const payload = {
        userId: user.userId,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        branchIds: user.branchIds,
        customerId: user.customerId,
        tokenVersion: user.tokenVersion,
      };
      const token = signAuthToken(payload);
      res.cookie(SESSION_COOKIE_NAME, token, cookieOptions);
      res.json({ user: payload, token });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/auth/logout', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (getDbConnected() && req.user) {
        await UserModel.updateOne({ userId: req.user.userId }, { $inc: { tokenVersion: 1 } });
      }
      res.clearCookie(SESSION_COOKIE_NAME);
      res.json({ message: 'Logged out successfully' });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.user });
  });

  // Customer Portal Logout (does not require staff auth)
  router.post('/auth/customer/logout', (_req: Request, res: Response) => {
    res.clearCookie('giriraj_customer_session');
    res.json({ ok: true, message: 'Customer logged out successfully' });
  });

  // Customer Portal Registration (Password-verified, links to CustomerModel without duplicates)
  router.post('/auth/customer/register', loginLimiter, async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { customerName, primaryPhone, password, fullAddress } = req.body;
      if (!customerName || !primaryPhone || !password || String(password).length < 6) {
        return res.status(400).json({ error: 'Name, mobile number, and password (min 6 chars) are required' });
      }
      const cleanPhone = String(primaryPhone).replace(/\D/g, '').slice(-10);
      const existingUser = await UserModel.findOne({ username: cleanPhone }).lean();
      if (existingUser) {
        return res.status(409).json({ error: 'An account with this mobile number already exists. Please sign in.' });
      }

      let customer = await CustomerModel.findOne({
        isArchived: { $ne: true },
        primaryPhone: new RegExp(cleanPhone + '$'),
      });

      if (!customer) {
        const count = await CustomerModel.countDocuments();
        const customerId = `C${String(count + 101).padStart(4, '0')}`;
        customer = await CustomerModel.create({
          customerId,
          customerName: String(customerName).trim(),
          primaryPhone: String(primaryPhone).trim(),
          fullAddress: String(fullAddress || '').trim(),
          isArchived: false,
          history: [{ action: 'CREATED', timestamp: new Date(), note: 'Registered via Customer Portal' }],
        });
      }

      const passwordHash = await hashPassword(String(password));
      const newUser = await UserModel.create({
        userId: `USR-${Date.now().toString().slice(-6)}`,
        username: cleanPhone,
        fullName: customer.customerName,
        phone: customer.primaryPhone,
        passwordHash,
        role: 'CUSTOMER',
        branchIds: [],
        customerId: customer.customerId,
      });

      const payload = {
        userId: newUser.userId,
        username: newUser.username,
        fullName: newUser.fullName,
        role: newUser.role,
        branchIds: [],
        customerId: customer.customerId,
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
      const user = await UserModel.findOne({ username: cleanPhone, role: 'CUSTOMER', isActive: true });
      if (!user || !(await verifyPassword(String(password), user.passwordHash))) {
        return res.status(401).json({ error: 'Invalid mobile number or password' });
      }
      const customer = await CustomerModel.findOne({ customerId: user.customerId }).lean();
      const payload = {
        userId: user.userId,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        branchIds: [],
        customerId: user.customerId,
        tokenVersion: user.tokenVersion,
      };
      const token = signAuthToken(payload);
      res.cookie(SESSION_COOKIE_NAME, token, cookieOptions);
      res.json({ user: payload, customer, token });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 2. INVENTORY & STOCK MOVEMENTS (MongoDB) ───────────────────────────
  router.get('/inventory', requireAuth, requireStaff, requirePermission('inventory'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
      const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '50'), 10)));
      const q = String(req.query.q || '').trim();
      const filter: any = { isArchived: { $ne: true } };
      if (q) {
        const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escaped, 'i');
        filter.$or = [{ itemId: regex }, { name: regex }, { category: regex }];
      }
      const [data, total] = await Promise.all([
        InventoryItemModel.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        InventoryItemModel.countDocuments(filter),
      ]);
      res.json({ data, page, limit, total, totalPages: Math.ceil(total / limit) });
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
      const count = await InventoryItemModel.countDocuments();
      const itemId = `MAT-${String(count + 1).padStart(3, '0')}`;
      const item = await InventoryItemModel.create({
        itemId,
        name: String(name).trim(),
        category: String(category).trim(),
        unit: String(unit).trim(),
        quantity: qty,
        minStock: Math.max(0, Number(minStock) || 10),
        branchId: branchId || 'BR-001',
      });
      await StockMovementModel.create({
        movementId: `MOV-${Date.now()}`,
        itemId: item.itemId,
        itemName: item.name,
        type: 'RECEIVED',
        quantity: qty,
        previousQuantity: 0,
        newQuantity: qty,
        branchId: item.branchId,
        recordedBy: req.user?.username || 'STAFF',
        note: 'Initial stock registration',
      });
      res.status(201).json(item);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.post('/inventory/:itemId/movement', requireAuth, requireStaff, requirePermission('inventory'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { type, quantity, note } = req.body;
      const qty = Number(quantity);
      if (!['RECEIVED', 'ISSUED', 'ADJUSTMENT'].includes(type) || !Number.isFinite(qty) || qty <= 0) {
        return res.status(400).json({ error: 'Valid movement type and positive quantity are required' });
      }
      const item = await InventoryItemModel.findOne({ itemId: req.params.itemId, isArchived: { $ne: true } });
      if (!item) return res.status(404).json({ error: 'Inventory item not found' });

      const prevQty = item.quantity;
      const nextQty = type === 'RECEIVED' ? prevQty + qty : prevQty - qty;
      if (nextQty < 0) {
        return res.status(400).json({ error: `Insufficient stock (available: ${prevQty} ${item.unit})` });
      }
      item.quantity = nextQty;
      await item.save();

      const movement = await StockMovementModel.create({
        movementId: `MOV-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        itemId: item.itemId,
        itemName: item.name,
        type,
        quantity: qty,
        previousQuantity: prevQty,
        newQuantity: nextQty,
        branchId: item.branchId,
        recordedBy: req.user?.username || 'STAFF',
        note: String(note || ''),
      });
      res.json({ item, movement });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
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
        const exists = await InventoryItemModel.exists({ itemId });
        if (exists) { skipped++; continue; }
        await InventoryItemModel.create({
          itemId,
          name: String(raw.name),
          category: String(raw.category || 'General'),
          unit: String(raw.unit || 'Units'),
          quantity: Math.max(0, Number(raw.quantity) || 0),
          minStock: Math.max(0, Number(raw.minStock) || 10),
          branchId: 'BR-001',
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
      const updated = await InventoryItemModel.findOneAndUpdate(
        { itemId: req.params.itemId, isArchived: { $ne: true } },
        { $set: { ...(name && { name }), ...(category && { category }), ...(unit && { unit }), ...(minStock !== undefined && { minStock: Math.max(0, Number(minStock)) }) } },
        { new: true }
      );
      if (!updated) return res.status(404).json({ error: 'Inventory item not found' });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete('/inventory/:itemId', requireAuth, requireStaff, requirePermission('inventory'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const archived = await InventoryItemModel.findOneAndUpdate(
        { itemId: req.params.itemId },
        { $set: { isArchived: true } },
        { new: true }
      );
      if (!archived) return res.status(404).json({ error: 'Inventory item not found' });
      res.json({ archived: true, itemId: archived.itemId });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 3. BRANCH MANAGEMENT (MongoDB) ─────────────────────────────────────
  router.get('/branches', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const branches = await BranchModel.find().sort({ createdAt: 1 }).lean();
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
      const count = await BranchModel.countDocuments();
      const branchId = `BR-${String(count + 1).padStart(3, '0')}`;
      const branch = await BranchModel.create({
        branchId,
        name: String(name).trim(),
        address: String(address || ''),
        phone: String(phone || ''),
        managerName: String(managerName || ''),
        status: 'ACTIVE',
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
      const updated = await BranchModel.findOneAndUpdate(
        { branchId: req.params.branchId },
        {
          $set: {
            ...(name && { name: String(name).trim() }),
            ...(address !== undefined && { address: String(address) }),
            ...(phone !== undefined && { phone: String(phone) }),
            ...(managerName !== undefined && { managerName: String(managerName) }),
            ...(status && ['ACTIVE', 'INACTIVE', 'PLANNED'].includes(status) && { status }),
          },
        },
        { new: true }
      );
      if (!updated) return res.status(404).json({ error: 'Branch not found' });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 4. PAYMENT TRANSACTIONS (MongoDB) ──────────────────────────────────
  router.get('/payments', requireAuth, requireStaff, requirePermission('financial'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const filter: any = {};
      if (req.query.orderId) filter.orderId = String(req.query.orderId);
      if (req.query.customerId) filter.customerId = String(req.query.customerId);
      const payments = await PaymentModel.find(filter).sort({ paymentDate: -1 }).lean();
      res.json(payments);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/payments', requireAuth, requireStaff, requirePermission('financial'), async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { orderId, amount, paymentType, paymentMethod, provider, transactionReference, notes } = req.body;
      const numericAmount = Number(amount);
      if (!orderId || !Number.isFinite(numericAmount) || numericAmount <= 0) {
        return res.status(400).json({ error: 'Valid orderId and positive payment amount are required' });
      }
      const order = await OrderModel.findOne({ id: orderId });
      if (!order) return res.status(404).json({ error: 'Order not found' });

      const cleanRef = String(transactionReference || '').trim();
      const payProvider = provider || 'MANUAL';
      if (cleanRef) {
        const dup = await PaymentModel.findOne({ provider: payProvider, transactionReference: cleanRef }).lean();
        if (dup) {
          return res.status(409).json({ error: `Duplicate transaction reference "${cleanRef}" for provider ${payProvider}` });
        }
      }

      const payment = await PaymentModel.create({
        paymentId: `PAY-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        orderId: order.id,
        customerId: (order as any).customer?.customerId || 'UNKNOWN',
        amount: Math.round(numericAmount * 100) / 100,
        paymentType: paymentType || 'PARTIAL',
        paymentMethod: paymentMethod || 'CASH',
        provider: payProvider,
        transactionReference: cleanRef,
        paymentStatus: 'VERIFIED',
        receivedBy: req.user?.username || 'STAFF',
        branchId: (order as any).branchId || 'BR-001',
        notes: String(notes || ''),
      });

      // Derive total paid from all verified PaymentModel records
      const allPayments = await PaymentModel.find({ orderId: order.id, paymentStatus: 'VERIFIED' }).lean();
      const totalPaid = allPayments.reduce((sum, p) => sum + p.amount, 0);
      const grandTotal = (order as any).billing?.grandTotal || 0;
      const balance = Math.max(0, grandTotal - totalPaid);

      await OrderModel.updateOne(
        { id: order.id },
        {
          $set: {
            'billing.amountPaid': totalPaid,
            'billing.balanceAmount': balance,
            'billing.paymentStatus': balance === 0 && grandTotal > 0 ? 'PAID' : totalPaid > 0 ? 'PARTIAL' : 'UNPAID',
          },
        }
      );

      res.status(201).json({ payment, totalPaid, balance });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── 5. BUSINESS ENQUIRIES (Public Submit, Protected Admin Read) ────────
  router.post('/enquiries', enquiryLimiter, async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { type, name, organization, phone, email, estimatedQuantity, message } = req.body;
      if (!name || !phone) {
        return res.status(400).json({ error: 'Name and phone number are required' });
      }
      const enquiry = await EnquiryModel.create({
        enquiryId: `ENQ-${Date.now().toString().slice(-6)}`,
        type: ['BULK', 'CONTACT', 'TAILORING'].includes(type) ? type : 'CONTACT',
        name: String(name).trim(),
        organization: String(organization || '').trim(),
        phone: String(phone).trim(),
        email: String(email || '').trim(),
        estimatedQuantity: String(estimatedQuantity || '').trim(),
        message: String(message || '').trim(),
        status: 'NEW',
      });
      res.status(201).json({ enquiryId: enquiry.enquiryId, status: enquiry.status });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.get('/enquiries', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const list = await EnquiryModel.find().sort({ createdAt: -1 }).lean();
      res.json(list);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.patch('/enquiries/:enquiryId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { status } = req.body;
      if (!['NEW', 'IN_REVIEW', 'RESPONDED', 'CLOSED'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
      }
      const updated = await EnquiryModel.findOneAndUpdate(
        { enquiryId: req.params.enquiryId },
        { $set: { status } },
        { new: true }
      );
      if (!updated) return res.status(404).json({ error: 'Enquiry not found' });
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

      const order = await OrderModel.findOne({ id: req.params.id });
      if (!order) return res.status(404).json({ error: 'Order not found' });

      const ordAny = order as any;
      if (!canAccessBranch(req.user, ordAny.branchId)) {
        return res.status(403).json({ error: 'Forbidden: Order belongs to another branch' });
      }

      const currentOrderStatus = ordAny.orderStatus || 'CONFIRMED';
      const currentProdStatus = ordAny.productionStatus || 'AWAITING_CUTTING';
      const currentFulfillStatus = ordAny.fulfillmentStatus || 'NOT_READY';

      if (stage === 'PRODUCTION') {
        const check = validateProductionTransition(currentProdStatus, targetStatus, note);
        if (!check.valid) return res.status(400).json({ error: check.error });
        ordAny.productionStatus = targetStatus;
        if (targetStatus === 'AWAITING_STITCHING') ordAny.status = 'IN_STITCHING';
        else if (targetStatus === 'AWAITING_QC') ordAny.status = 'READY_FOR_QC';
        else if (targetStatus === 'QC_APPROVED') ordAny.status = 'READY_FOR_DISPATCH';
        else if (targetStatus === 'CUTTING') ordAny.status = 'IN_CUTTING';
        else if (targetStatus === 'REWORK') ordAny.status = reworkTarget === 'CUTTING' ? 'IN_CUTTING' : 'IN_STITCHING';
      } else if (stage === 'FULFILLMENT') {
        const check = validateFulfillmentTransition(currentFulfillStatus, targetStatus, currentProdStatus);
        if (!check.valid) return res.status(400).json({ error: check.error });
        ordAny.fulfillmentStatus = targetStatus;
        if (targetStatus === 'DELIVERED') {
          ordAny.orderStatus = 'COMPLETED';
          ordAny.status = 'DELIVERED';
        }
      } else if (stage === 'ORDER') {
        ordAny.orderStatus = targetStatus;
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

      const updated = await OrderModel.findOneAndUpdate(
        { id: order.id },
        {
          $set: {
            status: ordAny.status,
            orderStatus: ordAny.orderStatus,
            productionStatus: ordAny.productionStatus,
            fulfillmentStatus: ordAny.fulfillmentStatus,
            updatedAt: new Date(),
          },
          $push: { workflowHistory: entry },
        },
        { new: true }
      );

      res.json({ order: updated, transition: entry });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ==========================================
  // PUBLIC ORDER TRACKING (NO PII)
  // ==========================================
  // Public Ready-to-Wear Checkout with Atomic Variant Stock Reservation
  router.post('/public/checkout', enquiryLimiter, async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    const reserved: { productId: string; sku?: string; quantity: number }[] = [];
    try {
      const { customerId, customerName, primaryPhone, email, deliveryAddress, items } = req.body;
      if (!customerName || !primaryPhone || !deliveryAddress || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ ok: false, error: 'Customer name, phone, delivery address, and items are required.' });
      }

      let serverSubtotal = 0;
      const verifiedItems: any[] = [];

      for (const reqItem of items) {
        const qty = Math.max(1, Math.floor(Number(reqItem.quantity) || 0));
        const product = await CatalogProductModel.findOne({
          $or: [{ productId: reqItem.productId }, { _id: reqItem.productId }],
          publicationStatus: 'PUBLISHED',
          isActive: true,
        });
        if (!product) {
          throw new Error(`Product "${reqItem.name || reqItem.productId}" is unavailable.`);
        }

        const unitPrice = Number((product as any).price || 0);
        const variants = Array.isArray((product as any).variants) ? (product as any).variants : [];
        if (variants.length > 0 && reqItem.sku) {
          if (updatePayload.publicationStatus === 'PUBLISHED') {
        const existingDoc = await CatalogProductModel.findOne({ productId }).lean() as any;
        const effectivePrice = updatePayload.price !== undefined ? Number(updatePayload.price) : Number(existingDoc?.price || 0);
        const effectiveImage = updatePayload.mainImage || existingDoc?.mainImage || (Array.isArray(updatePayload.images) && updatePayload.images[0]) || (Array.isArray(existingDoc?.images) && existingDoc.images[0]);
        if (!Number.isFinite(effectivePrice) || effectivePrice <= 0) {
          return res.status(400).json({ error: 'Selling price must be greater than zero before publishing.' });
        }
        if (!effectiveImage) {
          return res.status(400).json({ error: 'At least one verified product image is required before publishing.' });
        }
      }

      const updated = await CatalogProductModel.findOneAndUpdate(
            {
              _id: product._id,
              'variants.sku': reqItem.sku,
              'variants.stock': { $gte: qty },
            },
            { $inc: { 'variants.$.stock': -qty } },
            { new: true }
          );
          if (!updated) {
            throw new Error(`Insufficient stock for "${product.name}" (${reqItem.sku}).`);
          }
          reserved.push({ productId: String(product._id), sku: reqItem.sku, quantity: qty });
        }

        serverSubtotal += unitPrice * qty;
        verifiedItems.push({
          productId: (product as any).productId || String(product._id),
          name: product.name,
          quantity: qty,
          unitPrice,
          notes: reqItem.notes || '',
        });
      }

      const orderId = `ONL-${Date.now().toString().slice(-8)}`;
      const billNumber = orderId;
      await OrderModel.create({
        id: orderId,
        orderType: 'ONLINE',
        customerId: customerId || undefined,
        customer: {
          customerId: customerId || '',
          customerName: String(customerName).trim(),
          primaryPhone: String(primaryPhone).trim(),
          email: email ? String(email).trim() : '',
          fullAddress: String(deliveryAddress).trim(),
          billNumber,
          date: new Date().toISOString().slice(0, 10),
        },
        items: verifiedItems,
        billing: {
          totalAmount: serverSubtotal,
          advancePaid: 0,
          balanceDue: serverSubtotal,
          paymentStatus: 'PENDING',
        },
        status: 'ORDER_CONFIRMED',
      });

      await PaymentModel.create({
        orderId,
        amount: serverSubtotal,
        provider: 'ONLINE_CHECKOUT',
        transactionReference: `TXN-${orderId}`,
        idempotencyKey: `chk-${orderId}`,
        status: 'PENDING',
      });

      res.status(201).json({ ok: true, orderId, billNumber, totalAmount: serverSubtotal });
    } catch (error: any) {
      for (const r of reserved) {
        if (r.sku) {
          await CatalogProductModel.updateOne(
            { _id: r.productId, 'variants.sku': r.sku },
            { $inc: { 'variants.$.stock': r.quantity } }
          ).catch(() => {});
        }
      }
      res.status(400).json({ ok: false, error: error.message || 'Checkout failed.' });
    }
  });

  // Stage 03: Public Tailoring Options & Server-Side Pricing Quote
  router.get('/public/tailoring/options', async (_req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const [garments, fabrics, designs, works, settings] = await Promise.all([
        TailoringGarmentModel.find({ isActive: true }).sort({ name: 1 }),
        TailoringFabricModel.find({ isActive: true }).sort({ name: 1 }),
        TailoringDesignModel.find({ isActive: true }).sort({ displayOrder: 1, name: 1 }),
        TailoringWorkModel.find({ isActive: true }).sort({ name: 1 }),
        TailoringSettingsModel.findOne({ key: 'GLOBAL' }),
      ]);
      res.json({
        garments,
        fabrics,
        designs,
        works,
        settings: settings || { advancePercentage: 50, deliveryCharge: 0 },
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

  // --- SAVED DESIGN PROJECTS (CUSTOM DESIGN STUDIO) ---
  const canAccessDesign = (user: AuthenticatedRequest['user'], customerId: string) => {
    if (!user) return false;
    if (user.role === 'CUSTOMER') return Boolean(user.customerId && user.customerId === customerId);
    return true; // Staff roles
  };

  router.get('/designs', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const filter: Record<string, any> = {};
      if (req.user?.role === 'CUSTOMER') {
        if (!req.user.customerId) return res.status(403).json({ error: 'Customer profile required' });
        filter.customerId = req.user.customerId;
      } else if (req.query.customerId) {
        filter.customerId = String(req.query.customerId);
      }
      const list = await SavedDesignModel.find(filter).sort({ updatedAt: -1 }).lean();
      res.json(list);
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
      const actor = req.user?.name || req.user?.username || targetCustomerId;
      const created = await SavedDesignModel.create({
        ...req.body,
        designProjectId,
        customerId: targetCustomerId,
        title: String(req.body.title || `${garmentName} Custom Design`).trim(),
        garmentCategory: String(garmentCategory || 'Custom').trim(),
        status: 'DRAFT',
        version: 1,
        approvalHistory: [
          {
            action: 'CREATED',
            actor,
            note: 'Design created in Custom Design Studio',
            timestamp: new Date().toISOString(),
          },
        ],
      });
      res.status(201).json(created);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.patch('/designs/:designProjectId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const existing: any = await SavedDesignModel.findOne({ designProjectId: req.params.designProjectId });
      if (!existing) return res.status(404).json({ error: 'Design project not found' });
      if (!canAccessDesign(req.user, existing.customerId)) {
        return res.status(403).json({ error: 'Forbidden: You do not own this design project' });
      }
      const rawJson = JSON.stringify(req.body || {});
      if (rawJson.includes('data:image/')) {
        return res.status(400).json({ error: 'Base64 images cannot be stored in design documents.' });
      }
      const { designProjectId: _id, customerId: _cid, ...safeUpdates } = req.body || {};
      const updated = await SavedDesignModel.findOneAndUpdate(
        { designProjectId: req.params.designProjectId },
        { $set: safeUpdates, $inc: { version: 1 } },
        { new: true }
      );
      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.post('/designs/:designProjectId/duplicate', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const existing: any = await SavedDesignModel.findOne({ designProjectId: req.params.designProjectId }).lean();
      if (!existing) return res.status(404).json({ error: 'Design project not found' });
      if (!canAccessDesign(req.user, existing.customerId)) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      const { _id, createdAt, updatedAt, ...rest } = existing;
      const newId = `DSN-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const actor = req.user?.name || req.user?.username || existing.customerId;
      const copy = await SavedDesignModel.create({
        ...rest,
        designProjectId: newId,
        title: `${existing.title} (Copy)`,
        status: 'DRAFT',
        version: 1,
        approvalHistory: [
          { action: 'DUPLICATED', actor, note: `Copied from ${existing.designProjectId}`, timestamp: new Date().toISOString() },
        ],
      });
      res.status(201).json(copy);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.post('/designs/:designProjectId/submit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const existing: any = await SavedDesignModel.findOne({ designProjectId: req.params.designProjectId });
      if (!existing) return res.status(404).json({ error: 'Design project not found' });
      if (!canAccessDesign(req.user, existing.customerId)) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      const requestedAction = String(req.body?.action || 'SUBMITTED').toUpperCase();
      const allowedStatuses = ['SUBMITTED', 'APPROVED', 'MODIFICATION_REQUESTED'];
      const nextStatus = allowedStatuses.includes(requestedAction) ? requestedAction : 'SUBMITTED';
      if (nextStatus === 'APPROVED' && req.user?.role === 'CUSTOMER') {
        // Customer approving their own design review or submitting
      }
      const actor = req.user?.name || req.user?.username || existing.customerId;
      const updated = await SavedDesignModel.findOneAndUpdate(
        { designProjectId: req.params.designProjectId },
        {
          $set: { status: nextStatus },
          $push: {
            approvalHistory: {
              action: nextStatus,
              actor,
              note: String(req.body?.note || '').trim(),
              timestamp: new Date().toISOString(),
            },
          },
        },
        { new: true }
      );
      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.delete('/designs/:designProjectId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const existing: any = await SavedDesignModel.findOne({ designProjectId: req.params.designProjectId }).lean();
      if (!existing) return res.status(404).json({ error: 'Design project not found' });
      if (!canAccessDesign(req.user, existing.customerId)) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      await SavedDesignModel.deleteOne({ designProjectId: req.params.designProjectId });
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
        const existingPayment = await PaymentModel.findOne({ idempotencyKey: reqIdempotencyKey });
        if (existingPayment) {
          const existingOrder = await OrderModel.findOne({ id: existingPayment.orderId });
          if (existingOrder) {
            return res.status(200).json({
              ok: true,
              deduplicated: true,
              orderId: existingOrder.id,
              billNumber: existingOrder.customer?.billNumber || existingOrder.id,
              quote: (existingOrder as any).customizationSnapshot?.quote || null,
            });
          }
        }
      }

      if (!customerName || !primaryPhone || !garmentId) {
        return res.status(400).json({ ok: false, error: 'Customer name, phone, and garment are required.' });
      }

      const quote = await calculateTailoringQuotation({
        garmentId,
        fabricId,
        customerProvidedFabric,
        designIds,
        workIds,
      });

      const orderId = `TLR-${Date.now().toString().slice(-8)}`;
      const billNumber = orderId;
      await OrderModel.create({
        id: orderId,
        orderType: 'ONLINE',
        customerId: customerId || undefined,
        customer: {
          customerId: customerId || '',
          customerName: String(customerName).trim(),
          primaryPhone: String(primaryPhone).trim(),
          email: email ? String(email).trim() : '',
          fullAddress: deliveryAddress ? String(deliveryAddress).trim() : '',
          billNumber,
          date: new Date().toISOString().slice(0, 10),
        },
        items: [
          {
            productId: garmentId,
            name: `Bespoke ${quote.garmentName}`,
            quantity: 1,
            unitPrice: quote.totalAmount,
            notes: specialInstructions || '',
          },
        ],
        measurements: measurements || {},
        billing: {
          totalAmount: quote.totalAmount,
          advancePaid: 0,
          balanceDue: quote.totalAmount,
          paymentStatus: 'PENDING',
        },
        customizationSnapshot: {
          garmentId,
          fabricId: fabricId || null,
          fabricColor: fabricColor || '',
          customerProvidedFabric: Boolean(customerProvidedFabric),
          designIds: Array.isArray(designIds) ? designIds : [],
          workIds: Array.isArray(workIds) ? workIds : [],
          quote,
        },
        status: 'ORDER_CONFIRMED',
      });

      await PaymentModel.create({
        orderId,
        amount: quote.advanceAmount,
        provider: 'TAILORING_ADVANCE',
        transactionReference: `ADV-${orderId}`,
        idempotencyKey: reqIdempotencyKey || `tlr-${orderId}`,
        status: 'PENDING',
      });

      res.status(201).json({ ok: true, orderId, billNumber, quote });
    } catch (error: any) {
      res.status(400).json({ ok: false, error: error.message || 'Unable to create tailoring order.' });
    }
  });

  // Stage 03: Admin Tailoring Catalogue CRUD (Staff RBAC Protected)
  router.get('/admin/tailoring/garments', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    res.json(await TailoringGarmentModel.find({}).sort({ createdAt: -1 }));
  });
  router.post('/admin/tailoring/garments', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const doc = await TailoringGarmentModel.create({
        ...req.body,
        garmentId: req.body.garmentId || `TG-${Date.now()}`,
      });
      res.status(201).json(doc);
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });
  router.patch('/admin/tailoring/garments/:garmentId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    const doc = await TailoringGarmentModel.findOneAndUpdate({ garmentId: req.params.garmentId }, req.body, { new: true });
    if (!doc) return res.status(404).json({ error: 'Garment not found' });
    res.json(doc);
  });

  router.get('/admin/tailoring/fabrics', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    res.json(await TailoringFabricModel.find({}).sort({ createdAt: -1 }));
  });
  router.post('/admin/tailoring/fabrics', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const doc = await TailoringFabricModel.create({
        ...req.body,
        fabricId: req.body.fabricId || `TF-${Date.now()}`,
      });
      res.status(201).json(doc);
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });
  router.patch('/admin/tailoring/fabrics/:fabricId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    const doc = await TailoringFabricModel.findOneAndUpdate({ fabricId: req.params.fabricId }, req.body, { new: true });
    if (!doc) return res.status(404).json({ error: 'Fabric not found' });
    res.json(doc);
  });

  router.get('/admin/tailoring/designs', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    res.json(await TailoringDesignModel.find({}).sort({ displayOrder: 1, createdAt: -1 }));
  });
  router.post('/admin/tailoring/designs', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const doc = await TailoringDesignModel.create({
        ...req.body,
        designId: req.body.designId || `TD-${Date.now()}`,
      });
      res.status(201).json(doc);
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });
  router.patch('/admin/tailoring/designs/:designId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    const doc = await TailoringDesignModel.findOneAndUpdate({ designId: req.params.designId }, req.body, { new: true });
    if (!doc) return res.status(404).json({ error: 'Design not found' });
    res.json(doc);
  });

  router.get('/admin/tailoring/works', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    res.json(await TailoringWorkModel.find({}).sort({ createdAt: -1 }));
  });
  router.post('/admin/tailoring/works', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const doc = await TailoringWorkModel.create({
        ...req.body,
        workId: req.body.workId || `TW-${Date.now()}`,
      });
      res.status(201).json(doc);
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });
  router.patch('/admin/tailoring/works/:workId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    const doc = await TailoringWorkModel.findOneAndUpdate({ workId: req.params.workId }, req.body, { new: true });
    if (!doc) return res.status(404).json({ error: 'Work not found' });
    res.json(doc);
  });

  router.put('/admin/tailoring/settings', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    const doc = await TailoringSettingsModel.findOneAndUpdate(
      { key: 'GLOBAL' },
      { ...req.body, key: 'GLOBAL' },
      { upsert: true, new: true }
    );
    res.json(doc);
  });

  // Stage 03E: Idempotent Payment Webhook Boundary (Signature-Verified)
  router.post('/public/payments/webhook', async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const secret = process.env.PAYMENT_WEBHOOK_SECRET;
      if (!secret) {
        return res.status(503).json({ ok: false, error: 'Payment webhook secret not configured.' });
      }
      const sig = String(req.headers['x-webhook-signature'] || '').trim();
      const crypto = await import('crypto');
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
      const payment = await PaymentModel.findOne({ orderId, transactionReference });
      if (!payment) {
        return res.status(404).json({ ok: false, error: 'Payment record not found.' });
      }
      if (payment.status === 'COMPLETED') {
        return res.json({ ok: true, deduplicated: true, status: payment.status });
      }
      if (amount !== undefined && Number(amount) !== Number(payment.amount)) {
        return res.status(400).json({ ok: false, error: 'Webhook amount mismatch.' });
      }

      const normalizedStatus = String(status || '').toUpperCase() === 'COMPLETED' ? 'COMPLETED' : 'FAILED';
      const updatedPayment = await PaymentModel.findOneAndUpdate(
        { orderId, transactionReference, status: 'PENDING' },
        { $set: { status: normalizedStatus } },
        { new: true }
      );
      if (!updatedPayment) {
        return res.json({ ok: true, deduplicated: true, status: payment.status });
      }

      if (normalizedStatus === 'COMPLETED') {
        const completedPayments = await PaymentModel.find({ orderId, status: 'COMPLETED' });
        const totalPaid = completedPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
        const order = await OrderModel.findOne({ id: orderId });
        if (order) {
          const total = Number(order.billing?.totalAmount || 0);
          const newBalance = Math.max(0, total - totalPaid);
          await OrderModel.updateOne(
            { id: orderId },
            {
              $set: {
                'billing.advancePaid': totalPaid,
                'billing.balanceDue': newBalance,
                'billing.paymentStatus': newBalance === 0 ? 'PAID' : 'PARTIAL',
              },
            }
          );
        }
      }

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
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`^${escaped}$`, 'i');
      const order: any = await OrderModel.findOne({
        $or: [{ id: regex }, { billNumber: regex }],
      })
        .select('id billNumber status productionStatus fulfillmentStatus orderDate dueDate items.length')
        .lean();

      if (!order) {
        return res.status(404).json({ error: 'No order found matching that Order ID or Bill Number.' });
      }

      res.json({
        orderId: order.id,
        billNumber: order.billNumber || order.id,
        status: order.status || 'Confirmed',
        productionStatus: order.productionStatus || null,
        fulfillmentStatus: order.fulfillmentStatus || null,
        orderDate: order.orderDate || null,
        dueDate: order.dueDate || null,
        itemCount: Array.isArray(order.items) ? order.items.length : 0,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ==========================================
  // CUSTOMER SELF-SERVICE (STRICTLY SCOPED)
  // ==========================================
  router.get('/customer/me/orders', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    if (!req.user || req.user.role !== 'CUSTOMER' || !req.user.customerId) {
      return res.status(403).json({ error: 'Customer portal access only.' });
    }
    try {
      const orders = await OrderModel.find({ customerId: req.user.customerId })
        .sort({ createdAt: -1 })
        .lean();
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
      const { name, email, address, city, pincode, savedAddresses } = req.body || {};
      const update: Record<string, any> = { updatedAt: new Date() };
      if (typeof name === 'string' && name.trim()) update.name = name.trim();
      if (typeof email === 'string') update.email = email.trim();
      if (typeof address === 'string') update.address = address.trim();
      if (typeof city === 'string') update.city = city.trim();
      if (typeof pincode === 'string') update.pincode = pincode.trim();
      if (Array.isArray(savedAddresses)) update.savedAddresses = savedAddresses;

      const customer = await CustomerModel.findOneAndUpdate(
        { customerId: req.user.customerId },
        { $set: update },
        { new: true }
      ).lean();

      if (!customer) return res.status(404).json({ error: 'Customer profile not found' });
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
      const customer: any = await CustomerModel.findOne({ customerId: req.user.customerId }).lean();
      if (!customer) return res.status(404).json({ error: 'Customer record not found' });

      const body = req.body || {};
      const orderId = body.id || `WEB-${Date.now()}`;
      const newOrder = await OrderModel.create({
        ...body,
        id: orderId,
        customerId: customer.customerId,
        customerName: customer.name,
        customerMobile: customer.phone,
        status: 'Confirmed',
        orderStatus: 'CONFIRMED',
        productionStatus: 'AWAITING_CUTTING',
        fulfillmentStatus: 'NOT_READY',
        createdBy: req.user.username,
      });
      res.status(201).json(newOrder);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // =========================================================================
  // PRODUCTION JOBS (DEPARTMENT DASHBOARD INTEGRATION)
  // =========================================================================
  router.get('/production-jobs', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const filter: Record<string, any> = {};
      if (req.query.assignedDepartment) filter.assignedDepartment = req.query.assignedDepartment;
      if (req.query.productionStatus) filter.productionStatus = req.query.productionStatus;
      if (req.query.fulfillmentStatus) filter.fulfillmentStatus = req.query.fulfillmentStatus;
      if (req.query.orderId) filter.orderId = req.query.orderId;
      if (req.query.customerId) filter.customerId = req.query.customerId;

      const jobs = await ProductionJobModel.find(filter).sort({ createdAt: -1 });
      res.json(jobs);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.patch('/production-jobs/:jobId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { jobId } = req.params;
      const job = await ProductionJobModel.findOne({ jobId });
      if (!job) {
        return res.status(404).json({ error: `Production job ${jobId} not found` });
      }

      const {
        productionStatus,
        fulfillmentStatus,
        assignedDepartment,
        assignedEmployee,
        note,
        reworkEntry,
      } = req.body;

      const actor = req.user?.username || req.user?.name || 'Staff';
      const prevStatus = job.productionStatus;

      if (productionStatus && productionStatus !== prevStatus) {
        job.productionStatus = productionStatus;
        job.transitionHistory.push({
          fromStatus: prevStatus,
          toStatus: productionStatus,
          department: assignedDepartment || job.assignedDepartment,
          actor,
          timestamp: new Date(),
          note: note || '',
        });
      }

      if (fulfillmentStatus && fulfillmentStatus !== job.fulfillmentStatus) {
        const prevFulfillment = job.fulfillmentStatus;
        job.fulfillmentStatus = fulfillmentStatus;
        job.transitionHistory.push({
          fromStatus: prevFulfillment,
          toStatus: fulfillmentStatus,
          department: assignedDepartment || job.assignedDepartment,
          actor,
          timestamp: new Date(),
          note: note || 'Fulfillment status updated',
        });
      }

      if (assignedDepartment) {
        job.assignedDepartment = assignedDepartment;
      }
      if (assignedEmployee !== undefined) {
        job.assignedEmployee = assignedEmployee;
      }

      if (reworkEntry && reworkEntry.defectReason) {
        job.reworkHistory.push({
          defectReason: reworkEntry.defectReason,
          routedToDepartment: reworkEntry.routedToDepartment || 'STITCHING',
          reportedBy: actor,
          timestamp: new Date(),
          resolved: false,
        });
      }

      await job.save();
      res.json(job);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // =========================================================================
  // E-COMMERCE CATALOGUE MANAGEMENT
  // =========================================================================
  router.get('/catalog', async (req: Request, res: Response) => {
    try {
      const includeAll = req.query.all === 'true';
      if (includeAll) {
        return requireAuth(req as AuthenticatedRequest, res, () =>
          requireStaff(req as AuthenticatedRequest, res, async () => {
            const items = await CatalogProductModel.find({}).sort({ createdAt: -1 });
            res.json(items);
          })
        );
      }

      const items = await CatalogProductModel.find({
        publicationStatus: 'PUBLISHED',
        isActive: true,
      })
        .select('-costPrice')
        .sort({ createdAt: -1 });
      res.json(items);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  const hasBase64Image = (urls: string[] = []): boolean =>
    urls.some((u) => typeof u === 'string' && u.trim().startsWith('data:'));

  // SECURITY & PERSISTENCE (Stage 02 F-07): All catalog images are stored as binaries
  // in MongoDB Atlas (media_assets / media_gridfs) via memoryStorage — never on local disk.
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
    requireAuth,
    requireStaff,
    (req: AuthenticatedRequest, res: Response) => {
      if (!isDbConnected()) {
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
            const saved = await saveBinaryImageToMongo({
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

  router.post('/catalog', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const {
        name,
        sku,
        category,
        price,
        mrp,
        costPrice,
        publicationStatus,
        isActive,
        availability,
        customizable,
        images,
        imageGallery,
        mainImage,
        variants,
        description,
        fabricNote,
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

      const count = await CatalogProductModel.countDocuments();
      const productId = req.body.productId || `EC-${String(count + 1).padStart(3, '0')}`;

      const existingSku = await CatalogProductModel.findOne({ sku: normalizedSku });
      if (existingSku && existingSku.productId !== productId) {
        return res.status(409).json({ error: `Duplicate SKU "${normalizedSku}" already exists.` });
      }

      const doc = await CatalogProductModel.findOneAndUpdate(
        { productId },
        {
          productId,
          sku: normalizedSku,
          name: String(name).trim(),
          category: String(category || 'Blouses').trim(),
          price: Number(price),
          mrp: mrp !== undefined ? Number(mrp) : undefined,
          costPrice: costPrice !== undefined ? Number(costPrice) : 0,
          publicationStatus: publicationStatus || 'DRAFT',
          isActive: isActive !== undefined ? Boolean(isActive) : true,
          availability: availability || 'MADE_TO_ORDER',
          customizable: customizable !== undefined ? Boolean(customizable) : true,
          images: Array.isArray(images) ? images : galleryUrls.length > 0 ? galleryUrls : mainImage ? [mainImage] : [],
          imageGallery: Array.isArray(imageGallery) ? imageGallery : [],
          mainImage: mainImage || (Array.isArray(imageGallery) && imageGallery.find((g: any) => g.isPrimary)?.url) || (Array.isArray(images) && images[0]) || '',
          variants: Array.isArray(variants) ? variants : [],
          description: description || '',
          fabricNote: fabricNote || '',
          ...(req.body.fabric !== undefined ? { fabric: String(req.body.fabric).trim() } : {}),
          ...(req.body.occasion !== undefined ? { occasion: String(req.body.occasion).trim() } : {}),
          ...(req.body.embellishment !== undefined ? { embellishment: String(req.body.embellishment).trim() } : {}),
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      res.status(201).json(doc);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.patch('/catalog/:productId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { productId } = req.params;
      const updatePayload: Record<string, any> = { ...req.body };

      const allUrls = [
        ...(Array.isArray(updatePayload.images) ? updatePayload.images : []),
        updatePayload.mainImage || '',
      ].filter(Boolean);
      if (hasBase64Image(allUrls)) {
        return res.status(400).json({ error: 'Base64 product images are not allowed.' });
      }

      if (updatePayload.sku) {
        const normalizedSku = String(updatePayload.sku).trim().toUpperCase();
        const existingSku = await CatalogProductModel.findOne({ sku: normalizedSku });
        if (existingSku && existingSku.productId !== productId) {
          return res.status(409).json({ error: `Duplicate SKU "${normalizedSku}" already exists.` });
        }
        updatePayload.sku = normalizedSku;
      }

      if (updatePayload.publicationStatus === 'PUBLISHED') {
        const existingDoc = await CatalogProductModel.findOne({ productId }).lean() as any;
        const effectivePrice = updatePayload.price !== undefined ? Number(updatePayload.price) : Number(existingDoc?.price || 0);
        const effectiveImage = updatePayload.mainImage || existingDoc?.mainImage || (Array.isArray(updatePayload.images) && updatePayload.images[0]) || (Array.isArray(existingDoc?.images) && existingDoc.images[0]);
        if (!Number.isFinite(effectivePrice) || effectivePrice <= 0) {
          return res.status(400).json({ error: 'Selling price must be greater than zero before publishing.' });
        }
        if (!effectiveImage) {
          return res.status(400).json({ error: 'At least one verified product image is required before publishing.' });
        }
      }

      const updated = await CatalogProductModel.findOneAndUpdate(
        { productId },
        updatePayload,
        { new: true }
      );
      if (!updated) {
        return res.status(404).json({ error: 'Catalog product not found' });
      }
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete('/catalog/:productId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const archived = await CatalogProductModel.findOneAndUpdate(
        { productId: req.params.productId },
        { publicationStatus: 'ARCHIVED', isActive: false },
        { new: true }
      );
      if (!archived) {
        return res.status(404).json({ error: 'Catalog product not found' });
      }
      res.json(archived);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // --- WORK CHECKLIST & MY WORK TODAY ---
  const DEFAULT_ORDER_CHECKLIST: { taskId: string; department: ChecklistDepartment; title: string; mandatory: boolean; orderIndex: number }[] = [
    { taskId: 'FD-1', department: 'FRONT_DESK', title: 'Customer selected or registered', mandatory: true, orderIndex: 1 },
    { taskId: 'FD-2', department: 'FRONT_DESK', title: 'Garments and quantities entered', mandatory: true, orderIndex: 2 },
    { taskId: 'FD-3', department: 'FRONT_DESK', title: 'Measurements completed', mandatory: true, orderIndex: 3 },
    { taskId: 'FD-4', department: 'FRONT_DESK', title: 'Due date confirmed & submitted', mandatory: true, orderIndex: 4 },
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
      const { orderId } = req.params;
      let tasks = await OrderChecklistTaskModel.find({ orderId }).sort({ orderIndex: 1 }).lean();
      if (tasks.length === 0) {
        const orderDoc: any = await OrderModel.findOne({ id: orderId }).select('garmentQuantities').lean();
        const categories: string[] = Array.isArray(orderDoc?.garmentQuantities)
          ? orderDoc.garmentQuantities.map((g: any) => String(g.category || '')).filter(Boolean)
          : [];

        const activeTemplates = await ChecklistTemplateModel.find({ isActive: true }).lean();
        const { tasks: docs } = selectChecklistTasksForOrder(
          orderId,
          categories,
          activeTemplates as any[],
          DEFAULT_ORDER_CHECKLIST
        );

        await OrderChecklistTaskModel.insertMany(docs, { ordered: false }).catch(() => {});
        tasks = await OrderChecklistTaskModel.find({ orderId }).sort({ orderIndex: 1 }).lean();
      }
      res.json(tasks);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // --- INDEPENDENT PRODUCTION MILESTONES (7-STAGE TICK BAR) ---
  router.get('/orders/:orderId/milestones', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { orderId } = req.params;
      const orderDoc: any = await OrderModel.findOne({ id: orderId }).select('productionMilestones').lean();
      if (!orderDoc) {
        return res.status(404).json({ error: 'Order not found' });
      }
      const legacyTasks = await OrderChecklistTaskModel.find({ orderId })
        .select('taskId status completedBy completedAt notes')
        .lean();
      const milestones = buildOrderMilestones(orderDoc.productionMilestones || {}, legacyTasks as any[]);
      res.json(milestones);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.patch('/orders/:orderId/milestones/:milestoneId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { orderId, milestoneId } = req.params;
      const { status, notes } = req.body as { status?: 'PENDING' | 'COMPLETED'; notes?: string };
      const nextStatus: 'PENDING' | 'COMPLETED' = status === 'PENDING' ? 'PENDING' : 'COMPLETED';
      const staffName = req.user?.name || req.user?.username || 'Staff';
      const userRole = req.user?.role || '';

      const orderDoc: any = await OrderModel.findOne({ id: orderId }).lean();
      if (!orderDoc) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const legacyTasks = await OrderChecklistTaskModel.find({ orderId })
        .select('taskId status completedBy completedAt notes')
        .lean();
      const currentMilestones = buildOrderMilestones(orderDoc.productionMilestones || {}, legacyTasks as any[]);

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
        notes: notes !== undefined ? String(notes).trim() : (orderDoc.productionMilestones?.[milestoneId]?.notes || ''),
      };

      const updateFields: Record<string, any> = {
        [`productionMilestones.${milestoneId}`]: milestoneEntry,
      };
      // Keep OrderModel.status authoritative when advancing milestones
      if (nextStatus === 'COMPLETED' && check.def.targetOrderStatus) {
        updateFields.status = check.def.targetOrderStatus;
      }

      await OrderModel.findOneAndUpdate(
        { id: orderId },
        { $set: updateFields },
        { new: true }
      );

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
      const { orderId, taskId } = req.params;
      const { status, notes } = req.body as { status?: 'PENDING' | 'COMPLETED'; notes?: string };
      const nextStatus = status === 'PENDING' ? 'PENDING' : 'COMPLETED';
      const staffName = req.user?.name || req.user?.username || 'Staff';

      const updated = await OrderChecklistTaskModel.findOneAndUpdate(
        { orderId, taskId },
        {
          $set: {
            status: nextStatus,
            completedBy: nextStatus === 'COMPLETED' ? staffName : '',
            completedAt: nextStatus === 'COMPLETED' ? new Date() : null,
            ...(notes !== undefined ? { notes } : {}),
          },
        },
        { new: true }
      );
      if (!updated) {
        return res.status(404).json({ error: 'Checklist task not found' });
      }
      if (nextStatus === 'COMPLETED') {
        const remainingMandatory = await OrderChecklistTaskModel.countDocuments({
          orderId,
          mandatory: true,
          status: 'PENDING',
        });
        if (remainingMandatory === 0) {
          await OperationalAlertModel.updateMany(
            { orderId, isRead: false },
            { $set: { isRead: true } }
          ).catch(() => {});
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

      const pendingRaw = await OrderChecklistTaskModel.find({ status: 'PENDING' })
        .sort({ orderIndex: 1, createdAt: -1 })
        .limit(40)
        .lean();

      const completedToday = await OrderChecklistTaskModel.find({
        status: 'COMPLETED',
        completedAt: { $gte: startOfDay },
      })
        .sort({ completedAt: -1 })
        .limit(20)
        .lean();

      const orderIds = Array.from(new Set(pendingRaw.map((t) => t.orderId)));
      const orders = await OrderModel.find({ id: { $in: orderIds } })
        .select('id status customer.customerName billing.dueDate billing.priority')
        .lean();
      const orderMap = new Map(orders.map((o: any) => [o.id, o]));

      const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

      const pending = pendingRaw.map((t: any) => {
        const ord: any = orderMap.get(t.orderId);
        const dueDate = ord?.billing?.dueDate || '';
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
          customerName: ord?.customer?.customerName || '',
          dueDate,
          orderStatus,
          priority: ord?.billing?.priority || 'Normal',
          isOverdue,
          isDueToday,
        };
      });

      const overdue = pending.filter((t) => t.isOverdue);
      const dueToday = pending.filter((t) => t.isDueToday);
      const staffRole = req.user?.role || '';
      const staffName = req.user?.name || req.user?.username || '';
      res.json({ pending, completedToday, overdue, dueToday, staffRole, staffName });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // --- CHECKLIST TEMPLATE ADMINISTRATION ---
  router.get('/checklist-templates', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const templates = await ChecklistTemplateModel.find({}).sort({ department: 1, name: 1 }).lean();
      res.json(templates);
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
      const created = await ChecklistTemplateModel.create({
        templateId,
        name: String(name).trim(),
        department,
        garmentCategories: Array.isArray(garmentCategories) ? garmentCategories : [],
        isActive: isActive !== false,
        version: 1,
        tasks: Array.isArray(tasks)
          ? tasks.map((t: any, idx: number) => ({
              taskId: t.taskId || `${department}-${idx + 1}`,
              title: String(t.title || '').trim(),
              mandatory: t.mandatory !== false,
              orderIndex: Number(t.orderIndex ?? idx + 1),
            }))
          : [],
      });
      res.status(201).json(created);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.patch('/checklist-templates/:templateId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { name, department, garmentCategories, isActive, tasks } = req.body;
      const update: any = { $inc: { version: 1 } };
      if (name !== undefined) update.name = String(name).trim();
      if (department !== undefined) update.department = department;
      if (garmentCategories !== undefined) update.garmentCategories = garmentCategories;
      if (isActive !== undefined) update.isActive = Boolean(isActive);
      if (Array.isArray(tasks)) {
        update.tasks = tasks.map((t: any, idx: number) => ({
          taskId: t.taskId || `${department || 'TASK'}-${idx + 1}`,
          title: String(t.title || '').trim(),
          mandatory: t.mandatory !== false,
          orderIndex: Number(t.orderIndex ?? idx + 1),
        }));
      }
      const updated = await ChecklistTemplateModel.findOneAndUpdate(
        { templateId: req.params.templateId },
        update,
        { new: true }
      );
      if (!updated) return res.status(404).json({ error: 'Template not found' });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete('/checklist-templates/:templateId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const deleted = await ChecklistTemplateModel.findOneAndDelete({ templateId: req.params.templateId });
      if (!deleted) return res.status(404).json({ error: 'Template not found' });
      res.json({ ok: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // --- AUTOMATED OVERDUE ALERTS ---
  router.get('/alerts', requireAuth, requireStaff, async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      const overdueOrders = await OrderModel.find({
        'billing.dueDate': { $exists: true, $ne: '', $lt: todayIST },
        status: { $nin: ['COMPLETED', 'DELIVERED'] },
      })
        .select('id status customer.customerName billing.dueDate')
        .limit(30)
        .lean();

      for (const ord of overdueOrders as any[]) {
        const alertKey = `OVERDUE-${ord.id}-${todayIST}`;
        await OperationalAlertModel.updateOne(
          { alertKey },
          {
            $setOnInsert: {
              alertKey,
              orderId: ord.id,
              department: ord.status || 'OPERATIONS',
              type: 'OVERDUE_ORDER',
              title: `Overdue Order #${ord.id}`,
              reason: `${ord.customer?.customerName || 'Customer'} — Due ${ord.billing?.dueDate} (Status: ${ord.status})`,
              isRead: false,
            },
          },
          { upsert: true }
        );
      }

      const alerts = await OperationalAlertModel.find({}).sort({ isRead: 1, createdAt: -1 }).limit(25).lean();
      res.json(alerts);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.patch('/alerts/:alertId/read', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const updated = await OperationalAlertModel.findByIdAndUpdate(
        req.params.alertId,
        { isRead: true },
        { new: true }
      );
      if (!updated) return res.status(404).json({ error: 'Alert not found' });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // --- PHASE 5: PRODUCT REVIEWS & MODERATION ---
  router.get('/catalog/:productId/reviews', async (req: Request, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { productId } = req.params;
      const reviews = await ProductReviewModel.find({
        productId,
        moderationStatus: 'APPROVED',
      })
        .select('reviewId productId customerDisplayName rating title comment verifiedPurchase createdAt')
        .sort({ createdAt: -1 })
        .lean();

      const count = reviews.length;
      const averageRating =
        count > 0
          ? Math.round((reviews.reduce((s: number, r: any) => s + Number(r.rating || 0), 0) / count) * 10) / 10
          : 0;
      res.json({ reviews, count, averageRating });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/catalog/:productId/reviews', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const { productId } = req.params;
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

      const existing = await ProductReviewModel.findOne({ productId, customerId }).lean();
      if (existing) {
        return res.status(409).json({ error: 'You have already submitted a review for this product.' });
      }

      const priorOrder = await OrderModel.findOne({
        'customer.customerId': customerId,
      })
        .select('id')
        .lean();

      const reviewId = `REV-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const created = await ProductReviewModel.create({
        reviewId,
        productId,
        customerId,
        customerDisplayName: req.user?.name || 'Verified Customer',
        rating: numRating,
        title: String(title || '').trim(),
        comment: String(comment).trim(),
        verifiedPurchase: Boolean(priorOrder),
        moderationStatus: 'PENDING',
      });
      res.status(201).json(created);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  router.get('/admin/reviews', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    if (!getDbConnected()) return res.status(503).json({ error: 'Database disconnected' });
    try {
      const statusFilter = req.query.status ? { moderationStatus: String(req.query.status) } : {};
      const list = await ProductReviewModel.find(statusFilter).sort({ createdAt: -1 }).lean();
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
      const updated = await ProductReviewModel.findOneAndUpdate(
        { reviewId: req.params.reviewId },
        {
          $set: {
            moderationStatus: status,
            moderatedBy: req.user?.username || 'STAFF',
            moderatedAt: new Date(),
          },
        },
        { new: true }
      );
      if (!updated) return res.status(404).json({ error: 'Review not found' });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // --- PHASE 5: SERVER-SIDE WHATSAPP BUSINESS NOTIFICATIONS & WEBHOOKS ---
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
      const logs = await NotificationLogModel.find({}).sort({ createdAt: -1 }).limit(100).lean();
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
    if (process.env.WHATSAPP_APP_SECRET) {
      const rawBody = JSON.stringify(req.body || {});
      if (!verifyWhatsAppWebhookSignature(rawBody, sig)) {
        return res.status(401).json({ error: 'Invalid webhook signature' });
      }
    }
    try {
      const entries = Array.isArray(req.body?.entry) ? req.body.entry : [];
      for (const entry of entries) {
        for (const change of entry?.changes || []) {
          for (const st of change?.value?.statuses || []) {
            const msgId = st?.id;
            const statusVal = String(st?.status || '').toUpperCase();
            if (msgId && (statusVal === 'DELIVERED' || statusVal === 'FAILED')) {
              await NotificationLogModel.findOneAndUpdate(
                { providerMessageId: msgId },
                {
                  $set: {
                    status: statusVal,
                    ...(statusVal === 'FAILED' ? { lastError: st?.errors?.[0]?.title || 'Delivery failed' } : {}),
                  },
                }
              );
            }
          }
        }
      }
      res.status(200).json({ ok: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Dedicated Saree/Blouse & Kurthi Conversion DB Routes
  const getConversionModel = (type: string) => {
    if (type === 'saree') return SareeConversionModel;
    if (type === 'kurthi') return KurthiConversionModel;
    return null;
  };

  router.get('/conversions/:type/:orderId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const Model = getConversionModel(String(req.params.type || '').toLowerCase());
      if (!Model) {
        return res.status(400).json({ error: 'Invalid conversion type. Expected "saree" or "kurthi".' });
      }
      const doc = await Model.findOne({ orderId: req.params.orderId }).lean();
      return res.json({ ok: true, conversion: doc || null });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  });

  router.put('/conversions/:type/:orderId', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const Model = getConversionModel(String(req.params.type || '').toLowerCase());
      if (!Model) {
        return res.status(400).json({ error: 'Invalid conversion type. Expected "saree" or "kurthi".' });
      }
      const { customerId, customerName, billNumber, unit, worksheet } = req.body || {};
      const updated = await Model.findOneAndUpdate(
        { orderId: req.params.orderId },
        {
          $set: {
            orderId: req.params.orderId,
            customerId: customerId || '',
            customerName: customerName || '',
            billNumber: billNumber || '',
            unit: unit === 'cm' ? 'cm' : 'in',
            worksheet: worksheet && typeof worksheet === 'object' ? worksheet : {},
            updatedBy: req.user?.username || req.user?.email || '',
          },
        },
        { upsert: true, new: true }
      ).lean();
      return res.json({ ok: true, conversion: updated });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  });

  return router;
}
