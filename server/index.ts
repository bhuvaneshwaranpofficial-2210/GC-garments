import express, { Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import { OrderModel } from './models/Order';
import { CustomerModel } from './models/Customer';
import { UserModel } from './models/User';
import { BranchModel } from './models/Branch';
import {
  AuthenticatedRequest,
  assertProductionAuthSafety,
  canAccessBranch,
  hashPassword,
  requireAuth,
  requireStaff,
  requirePermission,
} from './middleware/auth';
import { createErpRouter } from './routes/erpRoutes';
import { createMediaRouter, createLegacyMediaFallbackHandler } from './routes/mediaRoutes';
import {
  getPermanentRedirectTarget,
  generateDynamicSitemapXml,
  generateRobotsTxt,
  serveSpaWithSeo,
} from './services/seoService';
import { syncProductionJobsForOrder } from './services/productionJobService';
import { validateAndPrepareOrderMutation } from './services/orderMutationService';
import { SAMPLE_ORDERS } from '../src/data/sampleData';

dotenv.config();
assertProductionAuthSafety();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { uri, connectToMongoDB, disconnectFromMongoDB } from './db';

export const app = express();
app.disable('x-powered-by');
const PORT = Number(process.env.PORT) || 5000;

// Stage 03 F-10: Production Security Headers (CSP starts in Report-Only to prevent breaking Checkout/Print/Studio)
app.use((req: Request, res: Response, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');

  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  if (process.env.NODE_ENV === 'production' && isHttps) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  }

  res.setHeader(
    'Content-Security-Policy-Report-Only',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https://girirajcitygarments.com",
      "connect-src 'self' https://girirajcitygarments.com",
      "frame-ancestors 'self'",
      "object-src 'none'",
      "base-uri 'self'",
    ].join('; ')
  );
  next();
});

const ALLOWED_ORIGINS = (
  process.env.ALLOWED_ORIGINS ||
  'http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://localhost:5173,http://localhost:5000,https://girirajcitygarments.com,https://www.girirajcitygarments.com'
)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

// Middlewares
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || ALLOWED_ORIGINS.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS policy`));
    },
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '25mb' })); // Support base64 image uploads

let isDbConnected = false;
let dbHost = '';
let dbName = '';

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

app.use('/api/media', createMediaRouter(() => isDbConnected));
app.use('/api', createErpRouter(() => isDbConnected));
app.get(/^\/(assets\/fashion|images)\/.+/, createLegacyMediaFallbackHandler(() => isDbConnected));

// MongoDB Connection
async function initMongo() {
  if (uri.includes('<db_password>')) {
    console.warn('================================================================');
    console.warn('! NOTE: MongoDB Atlas URI contains placeholder <db_password>');
    console.warn('! Please add your password to .env: DB_PASSWORD=your_password');
    console.warn('! Until connected, Giriraj Garments ERP will run with LocalStorage');
    console.warn('================================================================');
    return;
  }

  try {
    const maskedUri = uri.replace(/:([^:@]{3,})@/, ':****@');
    console.log(`Connecting to MongoDB Atlas at: ${maskedUri}...`);
    
    // Also test native MongoClient
    await connectToMongoDB().catch(e => console.warn('MongoClient initial check warning:', e.message));

    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    isDbConnected = true;
    dbHost = mongoose.connection.host;
    dbName = mongoose.connection.name;
    console.log(`✓ Mongoose Connected to MongoDB Atlas (${dbHost}/${dbName})`);

    // Cleanup legacy placeholder orders A001-A210 if any exist from earlier import
    const purgedPlaceholders = await OrderModel.deleteMany({ id: /^[A-Z]\d{3,4}$/i });
    if (purgedPlaceholders.deletedCount > 0) {
      console.log(`✓ Removed ${purgedPlaceholders.deletedCount} legacy duplicate placeholder orders (A001–A210) from MongoDB OrderModel.`);
    }

    // Customer master records are managed directly in MongoDB Atlas (reconcile via scripts/importInitialCustomersToMongo.ts)

    // Seed default Main Studio Branch if empty
    const branchCount = await BranchModel.countDocuments();
    if (branchCount === 0) {
      await BranchModel.create({
        branchId: 'BR-001',
        name: 'Giriraj City Garments — Main Studio',
        address: 'Primary Workshop & Front Desk',
        managerName: 'Store Admin',
        status: 'ACTIVE',
      });
    }

    // Seed default Super Admin if no users exist
    const userCount = await UserModel.countDocuments();
    if (userCount === 0) {
      const defaultPass = process.env.ADMIN_PASSWORD || 'Giriraj@Admin2025';
      const passwordHash = await hashPassword(defaultPass);
      await UserModel.create({
        userId: 'USR-ADMIN-01',
        username: 'admin',
        fullName: 'Giriraj Super Admin',
        passwordHash,
        role: 'SUPER_ADMIN',
        branchIds: ['BR-001'],
        isActive: true,
      });
      console.log('✓ Default Super Admin seeded (username: admin)');
    }
  } catch (error: any) {
    isDbConnected = false;
    console.warn(`! MongoDB Connection Warning: ${error.message}`);
    console.warn('! The server will continue running with LocalStorage fallback.');
  }
}

if (process.env.NODE_ENV !== 'test') {
  initMongo();
}

// ==========================================
// REST API ENDPOINTS
// ==========================================

// Public Health Check (minimal, zero infrastructure or credential disclosure)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// Authenticated Admin-Only Diagnostics (redacted: no URI, username, password, or shard hostnames)
app.get(
  '/api/health/diagnostics',
  requireAuth,
  requireStaff,
  requirePermission('admin'),
  (_req: AuthenticatedRequest, res: Response) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: {
        connected: isDbConnected && mongoose.connection.readyState === 1,
        readyState: mongoose.connection.readyState,
        name: dbName || 'giriraj_garments',
      },
    });
  }
);

// GET all orders
app.get('/api/orders', requireAuth, requireStaff, requirePermission('read'), async (req: Request, res: Response) => {
  if (!isDbConnected) {
    return res.status(503).json({ error: 'Database disconnected. Using client fallback.' });
  }

  try {
    const { q, status } = req.query;
    const filter: any = {};

    if (status && status !== 'ALL') {
      filter.status = status;
    }

    if (q && typeof q === 'string' && q.trim()) {
      const regex = new RegExp(escapeRegex(q.trim()), 'i');
      filter.$or = [
        { id: regex },
        { serialNumber: regex },
        { 'customer.customerName': regex },
        { 'customer.primaryPhone': regex },
        { 'customer.customerId': regex },
      ];
    }

    if (req.query.page) {
      const page = Math.max(1, parseInt(String(req.query.page), 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '25'), 10) || 25));
      const [data, total] = await Promise.all([
        OrderModel.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        OrderModel.countDocuments(filter),
      ]);
      return res.json({ data, page, limit, total, totalPages: Math.ceil(total / limit) });
    }

    const orders = await OrderModel.find({
      ...filter,
      id: { $not: /^[A-Z]\d{3,4}$/i },
    })
      .sort({ updatedAt: -1 })
      .lean();
    res.json(orders);
  } catch (error: any) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET single order by ID
app.get('/api/orders/:id', requireAuth, requireStaff, requirePermission('read'), async (req: Request, res: Response) => {
  if (!isDbConnected) {
    return res.status(503).json({ error: 'Database disconnected' });
  }

  try {
    const order = await OrderModel.findOne({ id: req.params.id }).lean();
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    res.json(order);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST create or upsert order (for Drafts and Confirmations)
app.post('/api/orders', requireAuth, requireStaff, requirePermission('create'), async (req: Request, res: Response) => {
  if (!isDbConnected) {
    return res.status(503).json({ error: 'Database disconnected' });
  }

  try {
    const orderData = req.body;
    const existing = orderData?.id ? await OrderModel.findOne({ id: orderData.id }).lean() : null;
    const actor = (req as any).user?.username || 'STAFF';
    const check = validateAndPrepareOrderMutation(orderData, existing as any, actor);
    if (!check.valid || !check.sanitizedOrder) {
      return res.status(400).json({ error: check.error || 'Invalid order payload' });
    }

    const updated = await OrderModel.findOneAndUpdate(
      { id: check.sanitizedOrder.id },
      { ...check.sanitizedOrder, updatedAt: new Date() },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const isDraft = updated.status === 'Draft' || (updated as any).orderStatus === 'DRAFT';
    let productionJobs: any[] = [];
    if (!isDraft) {
      productionJobs = await syncProductionJobsForOrder({
        orderId: updated.id,
        customerId: (updated as any).customerId || check.sanitizedOrder.customerId || '',
        customerName: (updated as any).customerName || check.sanitizedOrder.customerName || '',
        dueDate: (updated as any).dueDate || check.sanitizedOrder.dueDate || '',
        priority: (updated as any).priority || check.sanitizedOrder.priority || 'Normal',
        measurements: updated.measurements || check.sanitizedOrder.measurements || {},
        garmentQuantities: updated.garmentQuantities || check.sanitizedOrder.garmentQuantities || [],
        conversionRecords: updated.conversionRecords || check.sanitizedOrder.conversionRecords || {},
        bottomWearRecords: updated.bottomWearRecords || check.sanitizedOrder.bottomWearRecords || [],
      });
    }

    res.status(201).json({
      ...updated.toObject(),
      productionJobs,
    });
  } catch (error: any) {
    console.error('Error saving order:', error);
    res.status(500).json({ error: error.message });
  }
});

// PUT update order
app.put('/api/orders/:id', requireAuth, requireStaff, requirePermission('update'), async (req: Request, res: Response) => {
  if (!isDbConnected) {
    return res.status(503).json({ error: 'Database disconnected' });
  }

  try {
    const existing = await OrderModel.findOne({ id: req.params.id }).lean();
    if (!existing) {
      return res.status(404).json({ error: 'Order not found' });
    }
    const actor = (req as any).user?.username || 'STAFF';
    const check = validateAndPrepareOrderMutation({ ...req.body, id: req.params.id }, existing as any, actor);
    if (!check.valid || !check.sanitizedOrder) {
      return res.status(400).json({ error: check.error || 'Invalid order update' });
    }

    const updated = await OrderModel.findOneAndUpdate(
      { id: req.params.id },
      { ...check.sanitizedOrder, updatedAt: new Date() },
      { new: true }
    );
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE order
app.delete('/api/orders/:id', requireAuth, requireStaff, requirePermission('deleteArchive'), async (req: Request, res: Response) => {
  if (!isDbConnected) {
    return res.status(503).json({ error: 'Database disconnected' });
  }

  try {
    const deleted = await OrderModel.findOneAndDelete({ id: req.params.id });
    if (!deleted) {
      return res.status(404).json({ error: 'Order not found' });
    }
    res.json({ message: `Order #${req.params.id} successfully deleted from MongoDB`, id: req.params.id });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Customer search endpoint
app.get('/api/customers/search', requireAuth, requireStaff, requirePermission('read'), async (req: Request, res: Response) => {
  if (!isDbConnected) {
    return res.status(503).json({ error: 'Database disconnected' });
  }

  try {
    const query = req.query.q as string;
    if (!query || !query.trim()) {
      const recent = await OrderModel.find().sort({ updatedAt: -1 }).limit(10).lean();
      return res.json(recent);
    }

    const regex = new RegExp(escapeRegex(query.trim()), 'i');
    const matches = await OrderModel.find({
      $or: [
        { 'customer.customerName': regex },
        { 'customer.primaryPhone': regex },
        { 'customer.secondaryPhone': regex },
        { 'customer.additionalPhones': regex },
        { 'customer.customerId': regex },
        { id: regex },
        { serialNumber: regex }
      ]
    }).sort({ updatedAt: -1 }).limit(30).lean();

    res.json(matches);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// DEDICATED CUSTOMER MASTER ENDPOINTS
// ==========================================

// GET all registered customers (with optional search ?q= and ?includeArchived=true)
app.get('/api/customers', requireAuth, requireStaff, requirePermission('read'), async (req: Request, res: Response) => {
  if (!isDbConnected) {
    return res.status(503).json({ error: 'Database disconnected' });
  }
  try {
    const q = (req.query.q as string || '').trim();
    const includeArchived = req.query.includeArchived === 'true';
    const filter: any = includeArchived ? {} : { isArchived: { $ne: true } };

    if (q) {
      const regex = new RegExp(escapeRegex(q), 'i');
      filter.$or = [
        { customerName: regex },
        { primaryPhone: regex },
        { secondaryPhone: regex },
        { additionalPhones: regex },
        { customerId: regex },
        { oldRNo: regex },
        { fullAddress: regex },
      ];
    }

    if (req.query.page) {
      const page = Math.max(1, parseInt(String(req.query.page), 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '25'), 10) || 25));
      const [data, total] = await Promise.all([
        CustomerModel.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        CustomerModel.countDocuments(filter),
      ]);
      return res.json({ data, page, limit, total, totalPages: Math.ceil(total / limit) });
    }

    const customers = await CustomerModel.find(filter).sort({ updatedAt: -1 }).lean();
    res.json(customers);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET single customer profile + all associated orders
app.get('/api/customers/:customerId', requireAuth, requireStaff, requirePermission('read'), async (req: Request, res: Response) => {
  if (!isDbConnected) {
    return res.status(503).json({ error: 'Database disconnected' });
  }
  try {
    const customer = await CustomerModel.findOne({ customerId: req.params.customerId }).lean();
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    const orders = await OrderModel.find({ 'customer.customerId': req.params.customerId })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ customer, orders });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST register a new customer (with strict 5-phone & R.NO duplicate validation and initial-based R.NO generation)
app.post('/api/customers', requireAuth, requireStaff, requirePermission('create'), async (req: Request, res: Response) => {
  if (!isDbConnected) {
    return res.status(503).json({ error: 'Database disconnected' });
  }
  try {
    const data = req.body;
    if (!data.customerName || !data.primaryPhone) {
      return res.status(400).json({ error: 'Customer Name and Primary Mobile Number are required.' });
    }

    const normPhone = (ph?: string) => {
      const d = String(ph || '').replace(/\D/g, '');
      if (d.length < 6) return '';
      return d.length >= 10 ? d.slice(-10) : d;
    };

    const incomingPhones = [
      data.primaryPhone,
      data.secondaryPhone,
      ...(Array.isArray(data.additionalPhones) ? data.additionalPhones : []),
    ]
      .map((p) => String(p || '').trim())
      .filter(Boolean)
      .slice(0, 5);

    const seenInSelf = new Set<string>();
    for (const raw of incomingPhones) {
      const k = normPhone(raw);
      if (!k) continue;
      if (seenInSelf.has(k)) {
        return res.status(409).json({
          error: `Duplicate mobile number (${raw}) entered more than once for this customer. Each mobile number slot must be unique.`,
        });
      }
      seenInSelf.add(k);
    }

    let customerId = (data.customerId || '').trim();
    if (!customerId) {
      const letterMatch = String(data.customerName).trim().match(/[A-Za-z]/);
      const initial = letterMatch ? letterMatch[0].toUpperCase() : 'A';
      const idRegex = new RegExp(`^${initial}(\\d+)$`, 'i');
      const sameInitialCustomers = await CustomerModel.find({ customerId: idRegex }).select('customerId').lean();
      let maxNum = 0;
      for (const c of sameInitialCustomers) {
        const m = String(c.customerId || '').match(idRegex);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n > maxNum) maxNum = n;
        }
      }
      customerId = `${initial}${String(maxNum + 1).padStart(3, '0')}`;
      let nextN = maxNum + 1;
      while (await CustomerModel.exists({ customerId })) {
        nextN++;
        customerId = `${initial}${String(nextN).padStart(3, '0')}`;
      }
    } else {
      const dupId = await CustomerModel.findOne({
        customerId: new RegExp(`^${escapeRegex(customerId)}$`, 'i'),
      }).lean();
      if (dupId) {
        return res.status(409).json({
          error: `Customer ID ${customerId} is already assigned to ${dupId.customerName}.`,
          existingCustomer: dupId,
        });
      }
    }

    const newCustomer = new CustomerModel({
      ...data,
      customerId,
      isArchived: false,
      history: [{ action: 'CREATED', timestamp: new Date(), note: 'Registered in Customer Details' }],
    });
    const saved = await newCustomer.save();
    res.status(201).json(saved);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// PUT update an existing customer (strictly UPDATE, never CREATE, customerId immutable)
app.put('/api/customers/:customerId', requireAuth, requireStaff, requirePermission('update'), async (req: Request, res: Response) => {
  if (!isDbConnected) {
    return res.status(503).json({ error: 'Database disconnected' });
  }
  try {
    const targetId = req.params.customerId;
    const { customerId: _ignoredId, _id: _ignoredMongoId, history: _ignoredHistory, ...updateFields } = req.body;

    const updated = await CustomerModel.findOneAndUpdate(
      { customerId: targetId },
      {
        $set: { ...updateFields, updatedAt: new Date() },
        $push: {
          history: {
            action: 'UPDATED',
            timestamp: new Date(),
            note: 'Customer profile updated',
          },
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    await OrderModel.updateMany(
      { 'customer.customerId': targetId },
      {
        $set: {
          'customer.customerName': updated.customerName,
          'customer.relationshipType': updated.relationshipType,
          'customer.husbandName': updated.husbandName,
          'customer.fatherName': updated.fatherName,
          'customer.primaryPhone': updated.primaryPhone,
          'customer.secondaryPhone': updated.secondaryPhone,
          'customer.additionalPhones': updated.additionalPhones,
          'customer.doorNo': updated.doorNo,
          'customer.street': updated.street,
          'customer.areaLocation': updated.areaLocation,
          'customer.city': updated.city,
          'customer.state': updated.state,
          'customer.pinCode': updated.pinCode,
          'customer.fullAddress': updated.fullAddress,
        },
      }
    );

    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE or safely archive a customer
app.delete('/api/customers/:customerId', requireAuth, requireStaff, requirePermission('deleteArchive'), async (req: Request, res: Response) => {
  if (!isDbConnected) {
    return res.status(503).json({ error: 'Database disconnected' });
  }
  try {
    const targetId = req.params.customerId;
    const orderCount = await OrderModel.countDocuments({ 'customer.customerId': targetId });
    if (orderCount > 0) {
      const archived = await CustomerModel.findOneAndUpdate(
        { customerId: targetId },
        {
          $set: { isArchived: true, updatedAt: new Date() },
          $push: {
            history: {
              action: 'ARCHIVED',
              timestamp: new Date(),
              note: `Safely archived (${orderCount} linked orders preserved)`,
            },
          },
        },
        { new: true }
      );
      if (!archived) {
        return res.status(404).json({ error: 'Customer not found' });
      }
      return res.json({
        archived: true,
        message: `Customer ${targetId} has ${orderCount} linked orders and was safely archived instead of deleted.`,
        customer: archived,
      });
    }

    const deleted = await CustomerModel.findOneAndDelete({ customerId: targetId });
    if (!deleted) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    res.json({ archived: false, message: `Customer ${targetId} deleted.`, customerId: targetId });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Batch Sync endpoint (uploads LocalStorage orders to MongoDB)
app.post('/api/sync', requireAuth, requireStaff, requirePermission('create'), async (req: Request, res: Response) => {
  if (!isDbConnected) {
    return res.status(503).json({ error: 'Database disconnected' });
  }

  try {
    const { orders } = req.body;
    if (!Array.isArray(orders) || orders.length === 0) {
      return res.status(400).json({ error: 'No orders provided for sync' });
    }

    let upsertedCount = 0;
    for (const ord of orders) {
      if (ord.id) {
        await OrderModel.findOneAndUpdate(
          { id: ord.id },
          { ...ord, updatedAt: new Date() },
          { upsert: true }
        );
        upsertedCount++;
      }
    }

    res.json({ message: `Successfully synced ${upsertedCount} orders to MongoDB`, count: upsertedCount });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// TAILOR MANAGEMENT ENDPOINTS
// ==========================================
import { TailorModel } from './models/Tailor';

// GET all tailors
app.get('/api/tailors', requireAuth, requireStaff, requirePermission('read'), async (req: Request, res: Response) => {
  if (!isDbConnected) {
    return res.status(503).json({ error: 'Database disconnected' });
  }
  try {
    const tailors = await TailorModel.find().sort({ createdAt: 1 }).lean();
    res.json(tailors);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST create or upsert tailor
app.post('/api/tailors', requireAuth, requireStaff, requirePermission('production'), async (req: Request, res: Response) => {
  if (!isDbConnected) {
    return res.status(503).json({ error: 'Database disconnected' });
  }
  try {
    const tailor = req.body;
    const upserted = await TailorModel.findOneAndUpdate(
      { id: tailor.id },
      { ...tailor, updatedAt: new Date() },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    res.status(201).json(upserted);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// PUT update tailor (protected: auth + staff + production permission + branch isolation + whitelisted fields)
app.put(
  '/api/tailors/:id',
  requireAuth,
  requireStaff,
  requirePermission('production'),
  async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected) {
      return res.status(503).json({ error: 'Database disconnected' });
    }
    try {
      const tailorId = String(req.params.id || '').trim();
      if (!tailorId || tailorId.length > 64 || !/^[a-zA-Z0-9_-]+$/.test(tailorId)) {
        return res.status(400).json({ error: 'Invalid tailor ID' });
      }
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        return res.status(400).json({ error: 'Invalid tailor payload' });
      }

      const existing = await TailorModel.findOne({ id: tailorId }).lean();
      if (!existing) {
        return res.status(404).json({ error: 'Tailor not found' });
      }

      const currentBranchId = (existing as any).branchId || 'BR-001';
      if (!canAccessBranch(req.user, currentBranchId)) {
        return res.status(403).json({ error: 'Forbidden: Branch access denied' });
      }

      const allowedAvailability = ['Available', 'Busy', 'On Leave'];
      const updatePayload: Record<string, any> = {};

      if (req.body.name !== undefined) {
        if (typeof req.body.name !== 'string' || !req.body.name.trim()) {
          return res.status(400).json({ error: 'Tailor name must be a non-empty string' });
        }
        updatePayload.name = req.body.name.trim();
      }
      if (req.body.phone !== undefined) {
        if (typeof req.body.phone !== 'string' || !req.body.phone.trim()) {
          return res.status(400).json({ error: 'Tailor phone must be a non-empty string' });
        }
        updatePayload.phone = req.body.phone.trim();
      }
      if (req.body.specialization !== undefined) {
        if (typeof req.body.specialization !== 'string' || !req.body.specialization.trim()) {
          return res.status(400).json({ error: 'Specialization must be a non-empty string' });
        }
        updatePayload.specialization = req.body.specialization.trim();
      }
      if (req.body.experienceYears !== undefined) {
        const years = Number(req.body.experienceYears);
        if (!Number.isFinite(years) || years < 0 || years > 80) {
          return res.status(400).json({ error: 'experienceYears must be a valid number between 0 and 80' });
        }
        updatePayload.experienceYears = years;
      }
      if (req.body.defaultPieceRate !== undefined) {
        const rate = Number(req.body.defaultPieceRate);
        if (!Number.isFinite(rate) || rate < 0) {
          return res.status(400).json({ error: 'defaultPieceRate must be a valid non-negative number' });
        }
        updatePayload.defaultPieceRate = rate;
      }
      if (req.body.availability !== undefined) {
        if (!allowedAvailability.includes(req.body.availability)) {
          return res.status(400).json({ error: 'availability must be Available, Busy, or On Leave' });
        }
        updatePayload.availability = req.body.availability;
      }
      if (req.body.active !== undefined) {
        if (typeof req.body.active !== 'boolean') {
          return res.status(400).json({ error: 'active must be a boolean' });
        }
        updatePayload.active = req.body.active;
      }
      if (req.body.notes !== undefined) {
        if (typeof req.body.notes !== 'string') {
          return res.status(400).json({ error: 'notes must be a string' });
        }
        updatePayload.notes = req.body.notes.trim().slice(0, 1000);
      }
      if (req.body.branchId !== undefined) {
        const targetBranch = String(req.body.branchId || '').trim();
        if (!targetBranch || !canAccessBranch(req.user, targetBranch)) {
          return res.status(403).json({ error: 'Forbidden: Target branch access denied' });
        }
        updatePayload.branchId = targetBranch;
      }

      if (Object.keys(updatePayload).length === 0) {
        return res.status(400).json({ error: 'No valid updatable fields provided' });
      }

      const updated = await TailorModel.findOneAndUpdate(
        { id: tailorId },
        { $set: { ...updatePayload, updatedAt: new Date() } },
        { new: true }
      );
      if (!updated) return res.status(404).json({ error: 'Tailor not found' });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

// DELETE tailor (protected: auth + staff + deleteArchive permission + branch isolation + safe archive if linked orders exist)
app.delete(
  '/api/tailors/:id',
  requireAuth,
  requireStaff,
  requirePermission('deleteArchive'),
  async (req: AuthenticatedRequest, res: Response) => {
    if (!isDbConnected) {
      return res.status(503).json({ error: 'Database disconnected' });
    }
    try {
      const tailorId = String(req.params.id || '').trim();
      if (!tailorId || tailorId.length > 64 || !/^[a-zA-Z0-9_-]+$/.test(tailorId)) {
        return res.status(400).json({ error: 'Invalid tailor ID' });
      }

      const existing = await TailorModel.findOne({ id: tailorId }).lean();
      if (!existing) {
        return res.status(404).json({ error: 'Tailor not found' });
      }

      const currentBranchId = (existing as any).branchId || 'BR-001';
      if (!canAccessBranch(req.user, currentBranchId)) {
        return res.status(403).json({ error: 'Forbidden: Branch access denied' });
      }

      // Preserve historical production/order references: soft-deactivate if linked orders exist
      const linkedOrders = await OrderModel.countDocuments({
        $or: [
          { 'stitching.tailorId': tailorId },
          { 'stitching.assignedTailorId': tailorId },
          { 'stitching.tailorName': existing.name },
        ],
      });

      if (linkedOrders > 0) {
        const archived = await TailorModel.findOneAndUpdate(
          { id: tailorId },
          { $set: { active: false, availability: 'On Leave', updatedAt: new Date() } },
          { new: true }
        );
        return res.json({
          archived: true,
          message: `Tailor #${tailorId} has ${linkedOrders} linked orders and was safely deactivated to preserve production history.`,
          tailor: archived,
        });
      }

      await TailorModel.findOneAndDelete({ id: tailorId });
      res.json({ archived: false, message: `Tailor #${tailorId} removed from MongoDB` });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

// Canonical domain & legacy public URL 301 permanent redirects (single-hop, no redirect chains)
app.use((req: Request, res: Response, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    const target = getPermanentRedirectTarget(req);
    if (target) {
      return res.redirect(301, target);
    }
  }
  next();
});

// Dynamic Sitemap & Robots.txt
app.get('/sitemap.xml', async (_req: Request, res: Response) => {
  const xml = await generateDynamicSitemapXml(isDbConnected);
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(xml);
});

app.get('/robots.txt', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(generateRobotsTxt());
});

// Serve static frontend files from Vite build in production
const distPath = path.resolve(__dirname, '../dist');
app.use(express.static(distPath, { index: false }));

// Fallback to index.html with server-side route SEO injection & real HTTP 404 for unknown routes
app.use(async (req: Request, res: Response, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    await serveSpaWithSeo(req, res, distPath, isDbConnected);
    return;
  }
  next();
});

// Start Server
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`====================================================`);
    console.log(`GIRIRAJ GARMENTS ERP BACKEND SERVER`);
    console.log(`Listening on http://0.0.0.0:${PORT}`);
    console.log(`API Health: http://localhost:${PORT}/api/health`);
    console.log(`====================================================`);
  });
}
