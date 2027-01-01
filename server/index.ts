import express, { Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getPrisma } from './prisma';
import { connectToDatabase, disconnectFromDatabase, isDatabaseConnected } from './db';
import { seedCoreRbacAndDefaults } from '../prisma/seed';
import { toMediaDTO } from './services/mediaStorageService';
import {
  AuthenticatedRequest,
  AuthPayload,
  ROLE_PERMISSIONS,
  assertProductionAuthSafety,
  canAccessBranch,
  createRateLimiter,
  hashPassword,
  requireAuth,
  requireStaff,
  requirePermission,
} from './middleware/auth';
import { createErpRouter } from './routes/erpRoutes';
import { createCmsRouter } from './routes/cmsRoutes';
import { createCommerceRouter } from './routes/commerceRoutes';
import { createCommerceOpsRouter } from './routes/commerceOpsRoutes';
import { createCommerceAuthRouter } from './routes/commerceAuthRoutes';
import { createSeoGrowthRouter } from './routes/seoGrowthRoutes';
import { createReadyToWearRouter } from './routes/readyToWearRoutes';
import { createTailoringWorkflowRouter } from './routes/tailoringWorkflowRoutes';
import shopOrderRoutes from './routes/shopOrderRoutes';
import inventoryRoutes from './routes/inventoryRoutes';
import accountingRoutes from './routes/accountingRoutes';
import { createProductionWorkflowRouter } from './routes/productionWorkflowRoutes';
import { createOrderBillingLifecycleRouter } from './routes/orderBillingLifecycleRoutes';
import { createWorkerAuthRouter } from './routes/workerAuthRoutes';
import { createProductionRegisterRouter } from './routes/productionRegisterRoutes';
import { createPwaPushRouter } from './routes/pwaPushRoutes';
import { createWalkinIntakeRouter } from './routes/walkinIntakeRoutes';
import { createErpAnalyticsRouter } from './routes/erpAnalyticsRoutes';
import { createSessionRouter } from './routes/sessionRoutes';
import { createWhatsAppAutomationRouter } from './routes/whatsappAutomationRoutes';
import { createWhatsAppCampaignRouter } from './routes/whatsappCampaignRoutes';
import { registerCustomerImportRoutes } from './routes/customerImportRoutes';
import { registerTailorWageRoutes } from './routes/tailorWageRoutes';
import { ensureAuthSessionsTable } from './services/authSessionService';
import { validateWhatsAppStartupConfig } from './services/whatsapp/whatsappConfig';
import {
  notifyOrderConfirmed,
  notifyOrderDelivered,
  notifyOrderDispatched,
  notifyProductionProgress,
  notifyReadyForPickup,
  notifyTrialReady,
} from './services/whatsapp/whatsappOutboxService';
import { invalidatePublicCache } from './services/publicCacheService';
import { startSprint3Scheduler } from './services/prioritySchedulerService';
import { createCustomerAuthCheckoutRouter } from './routes/customerAuthCheckoutRoutes';
import { createCommerceAutomationRouter } from './routes/customer/commerceAutomationRoutes';
import { createAiAssistantRouter } from './routes/aiAssistantRoutes';
import { traceIdMiddleware, centralErrorHandler } from './middleware/errorHandler';
import compression from 'compression';
import { createMediaRouter, createLegacyMediaFallbackHandler } from './routes/mediaRoutes';
import { createDelhiveryRouter } from './routes/delhiveryRoutes';
import {
  getPermanentRedirectTarget,
  generateDynamicSitemapXml,
  generateRobotsTxt,
  generateLlmsTxt,
  generateMcpServerCard,
  serveSpaWithSeo,
} from './services/seoService';
import { syncProductionJobsForOrder, syncProductionJobProgressFromOrder } from './services/productionJobService';
import { normalizeCuttingOrderType, validateAndPrepareOrderMutation } from './services/orderMutationService';
import {
  listCustomers,
  findCustomerById,
  upsertCustomerRecord,
  syncCustomerMeasurementsRecord,
  deleteOrArchiveCustomer,
  generateNextCustomerId,
} from './repositories/customerRepository';
import {
  ORDER_INCLUDE,
  toOrderDTO,
  findOrderById,
  findOrderByIdempotencyKey,
  allocateNextBillNumber,
  upsertOrderRecord,
  updateOrderCuttingTypeRecord,
  deleteOrderRecord,
} from './repositories/orderRepository';

dotenv.config();
assertProductionAuthSafety();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT) || 5000;

// Stage 03 F-10: Production Security Headers (Defense-in-Depth)
app.use((req: Request, res: Response, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  res.setHeader('Origin-Agent-Cluster', '?1');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(), payment=(self "https://checkout.razorpay.com")');

  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  if (process.env.NODE_ENV === 'production' && isHttps) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }

  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https://girirajcitygarments.com https://*.backblazeb2.com",
      "connect-src 'self' https://girirajcitygarments.com https://*.backblazeb2.com https://api.razorpay.com https://lumberjack.razorpay.com",
      "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com",
      "form-action 'self' https://api.razorpay.com https://checkout.razorpay.com",
      "frame-ancestors 'self'",
      "object-src 'none'",
      "base-uri 'self'",
    ].join('; ')
  );
  next();
});

// Gzip / Brotli compression for JS, CSS, HTML, JSON, SVG (reduces transfer payload ~75%)
app.use(compression({ threshold: 1024 }));

// Global API abuse / DoS protection (300 requests / minute per IP)
app.use('/api', createRateLimiter(300, 60 * 1000));

const ALLOWED_ORIGINS = (
  process.env.ALLOWED_ORIGINS ||
  'http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://localhost:5173,http://localhost:5000,https://girirajcitygarments.com,https://www.girirajcitygarments.com'
)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
    const selfOrigin = rawHost ? `${rawProto}://${rawHost}` : '';
    if (!origin || ALLOWED_ORIGINS.includes(origin) || (selfOrigin && origin === selfOrigin)) {
      return callback(null, { origin: true, credentials: true });
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS policy`), { origin: false });
  })
);
app.use(cookieParser());
// CSRF Origin validation for cookie-authenticated state-changing API requests (skips external webhooks)
app.use('/api', (req: Request, res: Response, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.path.includes('/webhooks/') || req.path === '/payment/webhook' || req.path === '/public/payments/webhook') {
    return next();
  }
  const hasAuthCookie = Boolean(
    req.cookies?.giriraj_session ||
      req.cookies?.gcg_commerce_session ||
      req.cookies?.gcg_customer_refresh ||
      req.cookies?.gcg_erp_refresh
  );
  const origin = req.headers.origin;
  if (hasAuthCookie && origin) {
    const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
    const selfOrigin = rawHost ? `${rawProto}://${rawHost}` : '';
    if (!ALLOWED_ORIGINS.includes(origin) && (!selfOrigin || origin !== selfOrigin)) {
      return res.status(403).json({ error: 'CSRF check failed: untrusted request origin.' });
    }
  }
  next();
});
app.use(
  express.json({
    limit: '25mb',
    verify: (req: any, _res, buf) => {
      req.rawBody = buf.toString('utf8');
    },
  }),
);

let externalTestDbReadyOverride: boolean | null = null;
export function setTestDatabaseReadyOverride(val: boolean | null) {
  externalTestDbReadyOverride = val;
}

function isDatabaseReady(): boolean {
  if (externalTestDbReadyOverride !== null) return externalTestDbReadyOverride;
  return isDatabaseConnected();
}

function getEffectiveDbName(): string {
  try {
    const raw = process.env.DATABASE_URL || '';
    if (raw) {
      const parsed = new URL(raw);
      const name = parsed.pathname.replace(/^\//, '');
      if (name) return name;
    }
  } catch {
    // ignore parse errors
  }
  return 'u728224207_City_garments';
}

function getSanitizedDeploymentId(): string {
  const raw =
    process.env.DEPLOYMENT_ID ||
    process.env.HOSTINGER_SITE_ID ||
    process.env.NODE_ENV ||
    'local';
  return String(raw).replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 32) || 'production';
}

function getAllowedBranchIds(user: AuthPayload): string[] | null {
  if (ROLE_PERMISSIONS[user.role]?.allBranches) {
    return null;
  }
  return Array.isArray(user.branchIds) && user.branchIds.length > 0 ? user.branchIds : ['BR-001'];
}

async function allocateNextOrderBillNumber(dateRef = new Date()): Promise<string> {
  const dd = String(dateRef.getDate()).padStart(2, '0');
  const mm = String(dateRef.getMonth() + 1).padStart(2, '0');
  const yy = String(dateRef.getFullYear()).slice(-2);
  const datePrefix = `${dd}${mm}${yy}`;
  return allocateNextBillNumber(datePrefix);
}

// Private API no-store cache headers
app.use('/api', (req: Request, res: Response, next) => {
  const isImmutableMediaGet =
    req.method === 'GET' && /^\/media\/[^/]+$/.test(req.path) && !req.path.endsWith('/library');
  if (!isImmutableMediaGet) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
  }
  next();
});

app.use(traceIdMiddleware);
app.use('/api', (req: Request, res: Response, next) => {
  if (
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) &&
    /\/(cms|site-content|storefront|catalog|catalogue|products|media|categories|collections|editorial|editorials|homepage|banners|faqs|policies|tailoring)/.test(
      req.path
    )
  ) {
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 400) invalidatePublicCache();
    });
  }
  next();
});
app.use('/api/media', createMediaRouter(() => isDatabaseReady()));
app.use('/api/shop', requireAuth, requireStaff, shopOrderRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/accounting', accountingRoutes);
app.use('/api', createCustomerAuthCheckoutRouter(() => isDatabaseReady()));
app.use('/api', createErpRouter(() => isDatabaseReady()));
app.use('/api/shipping/delhivery', createDelhiveryRouter());
app.use('/api', createCmsRouter(() => isDatabaseReady()));
app.use('/api', createCommerceAuthRouter(() => isDatabaseReady()));
app.use('/api', createCommerceRouter(() => isDatabaseReady()));
app.use('/api', createCommerceOpsRouter(() => isDatabaseReady()));
app.use('/api', createSeoGrowthRouter(() => isDatabaseReady()));
app.use('/api', createReadyToWearRouter(() => isDatabaseReady()));
app.use('/api', createTailoringWorkflowRouter(() => isDatabaseReady()));
app.use('/api', createProductionWorkflowRouter(() => isDatabaseReady()));
app.use('/api', createOrderBillingLifecycleRouter(() => isDatabaseReady()));
app.use('/api', createWorkerAuthRouter(() => isDatabaseReady()));
app.use('/api', createProductionRegisterRouter(() => isDatabaseReady()));
app.use('/api', createPwaPushRouter(() => isDatabaseReady()));
app.use('/api', createWalkinIntakeRouter(() => isDatabaseReady()));
app.use('/api', createErpAnalyticsRouter(() => isDatabaseReady()));
app.use('/api', createSessionRouter(() => isDatabaseReady()));
app.use('/api', createWhatsAppAutomationRouter());
app.use('/api', createWhatsAppCampaignRouter(() => isDatabaseReady()));
app.use('/api', createCommerceAutomationRouter(() => isDatabaseReady()));
app.use('/api', createAiAssistantRouter(() => isDatabaseReady()));
registerCustomerImportRoutes(app, () => isDatabaseReady());
registerTailorWageRoutes(app, () => isDatabaseReady());
app.get(/^\/(assets\/fashion|images)\/.+/, createLegacyMediaFallbackHandler(() => isDatabaseReady()));

// Initialize Prisma MariaDB/MySQL connection
async function initDatabase() {
  if (!process.env.DATABASE_URL) {
    console.warn('================================================================');
    console.warn('! NOTE: DATABASE_URL is not set in environment.');
    console.warn('! Server will respond with 503 for DB-backed routes until configured.');
    console.warn('================================================================');
    return;
  }

  try {
    assertProductionAuthSafety();
    const waCfgStatus = validateWhatsAppStartupConfig();
    if (!waCfgStatus.ok && waCfgStatus.provider === 'wati') {
      console.warn(`[WhatsApp Startup] Provider=${waCfgStatus.provider}: ${waCfgStatus.warnings.join(' | ')}`);
    }
    await connectToDatabase();
    await ensureAuthSessionsTable();
    await seedCoreRbacAndDefaults();

    const prisma = getPrisma();
    const userCount = await prisma.staffUser.count();
    if (userCount === 0) {
      const defaultPass = process.env.ADMIN_PASSWORD || 'Giriraj@Admin2025';
      const passwordHash = await hashPassword(defaultPass);
      await prisma.staffUser.create({
        data: {
          userId: 'USR-ADMIN-01',
          username: 'admin',
          fullName: 'Giriraj Super Admin',
          passwordHash,
          roleCode: 'SUPER_ADMIN',
          isActive: true,
          branchAccess: {
            create: [{ branchId: 'BR-001' }],
          },
        },
      });
      console.log('✓ Default Super Admin seeded (username: admin)');
    }
  } catch (error: any) {
    console.warn(`! MariaDB/MySQL Connection Warning: ${error.message}`);
  }
}

if (process.env.NODE_ENV !== 'test') {
  initDatabase();
}

// ==========================================
// REST API ENDPOINTS
// ==========================================

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.get(
  '/api/health/status',
  requireAuth,
  requireStaff,
  (_req: AuthenticatedRequest, res: Response) => {
    const connected = isDatabaseReady();
    res.json({
      status: connected ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      deploymentId: getSanitizedDeploymentId(),
      database: {
        connected,
        engine: 'mariadb-prisma',
        readyState: connected ? 1 : 0,
        name: getEffectiveDbName(),
      },
    });
  }
);

app.get(
  '/api/health/diagnostics',
  requireAuth,
  requireStaff,
  requirePermission('admin'),
  async (_req: AuthenticatedRequest, res: Response) => {
    const connected = isDatabaseReady();
    let counts: Record<string, number> | undefined;
    if (connected) {
      const prisma = getPrisma();
      const [orders, customers, users] = await Promise.all([
        prisma.order.count().catch(() => 0),
        prisma.customer.count().catch(() => 0),
        prisma.staffUser.count().catch(() => 0),
      ]);
      counts = { orders, customers, users };
    }
    res.json({
      status: connected ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      deploymentId: getSanitizedDeploymentId(),
      database: {
        connected,
        engine: 'mariadb-prisma',
        readyState: connected ? 1 : 0,
        name: getEffectiveDbName(),
      },
      ...(counts ? { counts } : {}),
    });
  }
);

app.get(
  '/api/orders/next-number',
  requireAuth,
  requireStaff,
  requirePermission('read'),
  async (_req: AuthenticatedRequest, res: Response) => {
    if (!isDatabaseReady()) {
      return res.status(503).json({ error: 'Database disconnected' });
    }
    try {
      const nextOrderId = await allocateNextOrderBillNumber();
      res.json({ orderId: nextOrderId, billNumber: nextOrderId });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.post(
  '/api/orders/reconcile',
  requireAuth,
  requireStaff,
  requirePermission('read'),
  async (req: AuthenticatedRequest, res: Response) => {
    if (!isDatabaseReady()) {
      return res.status(503).json({ error: 'Database disconnected' });
    }
    try {
      const prisma = getPrisma();
      const rawIds = Array.isArray(req.body?.orderIds) ? req.body.orderIds : [];
      const orderIds = Array.from(
        new Set(rawIds.map((v: any) => String(v || '').trim()).filter(Boolean))
      ).slice(0, 500) as string[];

      if (orderIds.length === 0) {
        return res.json({ existingIds: [], missingIds: [], existingCount: 0, missingCount: 0 });
      }

      const allowedBranches = getAllowedBranchIds(req.user!);
      const where: any = { id: { in: orderIds } };
      if (allowedBranches) where.branchId = { in: allowedBranches };

      const found = await prisma.order.findMany({
        where,
        select: { id: true, updatedAt: true, status: true },
      });

      const existingSet = new Set(found.map((o) => String(o.id)));
      const existingIds = orderIds.filter((id) => existingSet.has(id));
      const missingIds = orderIds.filter((id) => !existingSet.has(id));

      res.json({
        existingIds,
        missingIds,
        existingCount: existingIds.length,
        missingCount: missingIds.length,
        serverRecords: found.map((o) => ({
          id: o.id,
          status: o.status,
          updatedAt: o.updatedAt,
        })),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.get('/api/orders', requireAuth, requireStaff, requirePermission('read'), async (req: AuthenticatedRequest, res: Response) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: 'Database disconnected. Cannot retrieve authoritative orders.' });
  }

  try {
    const prisma = getPrisma();
    const { q, status, branchId, orderSource, cuttingOrderType, fromDate, toDate } = req.query;
    const where: any = {};
    const allowedBranches = getAllowedBranchIds(req.user!);
    if (allowedBranches) {
      where.branchId = { in: allowedBranches };
    }

    if (branchId && typeof branchId === 'string' && branchId.trim() && branchId !== 'ALL') {
      const requestedBranch = branchId.trim();
      if (!canAccessBranch(req.user!, requestedBranch)) {
        return res.status(403).json({ error: 'Forbidden: Branch access denied' });
      }
      where.branchId = requestedBranch;
    }

    if (status && status !== 'ALL') {
      where.status = String(status);
    }

    if (orderSource && (orderSource === 'ONLINE' || orderSource === 'OFFLINE')) {
      where.orderSource = orderSource;
    }

    if (cuttingOrderType && typeof cuttingOrderType === 'string') {
      const normalizedFilter = cuttingOrderType.trim().toUpperCase();
      if (normalizedFilter === 'BLOUSE' || normalizedFilter === 'KURTHI') {
        where.cuttingOrderType = normalizedFilter;
      } else if (normalizedFilter === 'UNCLASSIFIED') {
        where.cuttingOrderType = null;
      }
    }

    if (fromDate && typeof fromDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
      where.orderDateStr = { ...(where.orderDateStr || {}), gte: fromDate };
    }
    if (toDate && typeof toDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
      where.orderDateStr = { ...(where.orderDateStr || {}), lte: toDate };
    }

    if (q && typeof q === 'string' && q.trim()) {
      const pattern = `%${q.trim()}%`;
      const matched = await prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM orders
        WHERE id COLLATE utf8mb4_unicode_ci LIKE ${pattern}
           OR serial_number COLLATE utf8mb4_unicode_ci LIKE ${pattern}
           OR bill_number COLLATE utf8mb4_unicode_ci LIKE ${pattern}
           OR customer_name_snap COLLATE utf8mb4_unicode_ci LIKE ${pattern}
           OR customer_phone_snap COLLATE utf8mb4_unicode_ci LIKE ${pattern}
           OR raw_customer_id COLLATE utf8mb4_unicode_ci LIKE ${pattern}
           OR old_r_no COLLATE utf8mb4_unicode_ci LIKE ${pattern}
           OR COALESCE(CAST(cutting_order_type AS CHAR), '') COLLATE utf8mb4_unicode_ci LIKE ${pattern}
      `;
      if (matched.length === 0) {
        if (req.query.page) {
          const page = Math.max(1, parseInt(String(req.query.page), 10) || 1);
          const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '25'), 10) || 25));
          return res.json({ data: [], page, limit, total: 0, totalPages: 0 });
        }
        return res.json([]);
      }
      where.id = { in: matched.map((r) => r.id) };
    }

    if (req.query.page) {
      const page = Math.max(1, parseInt(String(req.query.page), 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '25'), 10) || 25));
      const [rows, total] = await Promise.all([
        prisma.order.findMany({
          where,
          include: ORDER_INCLUDE,
          orderBy: { updatedAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.order.count({ where }),
      ]);
      return res.json({ data: rows.map(toOrderDTO), page, limit, total, totalPages: Math.ceil(total / limit) });
    }

    const rows = await prisma.order.findMany({
      where,
      include: ORDER_INCLUDE,
      orderBy: { updatedAt: 'desc' },
    });
    res.json(rows.map(toOrderDTO));
  } catch (error: any) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/orders/:id', requireAuth, requireStaff, requirePermission('read'), async (req: AuthenticatedRequest, res: Response) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: 'Database disconnected' });
  }

  try {
    const prisma = getPrisma();
    const order = await findOrderById(String(req.params.id));
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    const orderBranch = order.branchId || 'BR-001';
    if (!canAccessBranch(req.user!, orderBranch)) {
      return res.status(403).json({ error: 'Forbidden: Order belongs to another branch' });
    }

    const mediaDocs = await prisma.mediaAsset.findMany({
      where: { legacyOrderId: order.id, isDeleted: false },
      orderBy: { uploadedAt: 'asc' },
    });
    if (mediaDocs.length > 0) {
      const existingRefs: any[] = Array.isArray(order.referenceImages) ? [...order.referenceImages] : [];
      const seenIds = new Set(existingRefs.map((r) => r.mediaId || r.id || r.url));
      for (const doc of mediaDocs) {
        const dto = toMediaDTO(doc);
        if (!seenIds.has(dto.fileId) && !seenIds.has(dto.url)) {
          existingRefs.push({
            id: dto.fileId,
            mediaId: dto.fileId,
            url: dto.url,
            title: dto.title,
            notes: dto.notes,
            garmentItemId: dto.garmentItemId,
            garmentType: dto.garmentType,
            originalFilename: dto.originalFilename,
            mimeType: dto.mimeType,
            fileSize: dto.fileSize,
            checksum: dto.checksum,
            uploadedAt: dto.uploadedAt,
            uploadedBy: dto.uploadedBy,
          });
        }
      }
      order.referenceImages = existingRefs;
    }

    res.json(order);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/orders', requireAuth, requireStaff, requirePermission('create'), async (req: AuthenticatedRequest, res: Response) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: 'Database disconnected. Order could not be saved.' });
  }

  try {
    const prisma = getPrisma();
    const orderData = { ...(req.body || {}) };
    const reqIdempotencyKey = String(
      orderData.idempotencyKey || req.headers['idempotency-key'] || ''
    ).trim();

    if (reqIdempotencyKey) {
      const dupByKey = await findOrderByIdempotencyKey(reqIdempotencyKey);
      if (dupByKey) {
        if (!canAccessBranch(req.user!, dupByKey.branchId || 'BR-001')) {
          return res.status(403).json({ error: 'Forbidden: Branch access denied' });
        }
        return res.status(200).json({ ...dupByKey, deduplicated: true });
      }
    }

    const targetBranchId = String(orderData.branchId || req.user?.branchIds?.[0] || 'BR-001').trim() || 'BR-001';
    if (!canAccessBranch(req.user!, targetBranchId)) {
      return res.status(403).json({ error: 'Forbidden: Cannot create order in an unauthorized branch' });
    }
    orderData.branchId = targetBranchId;
    if (reqIdempotencyKey) {
      orderData.idempotencyKey = reqIdempotencyKey;
    }

    if (!orderData.id || !String(orderData.id).trim()) {
      const nextId = await allocateNextOrderBillNumber();
      orderData.id = nextId;
      if (orderData.customer && typeof orderData.customer === 'object') {
        orderData.customer = { ...orderData.customer, billNumber: nextId };
      }
    }

    let existing = await findOrderById(String(orderData.id));
    let reassignedFromId: string | undefined;

    if (existing) {
      if (!canAccessBranch(req.user!, existing.branchId || 'BR-001')) {
        return res.status(403).json({ error: 'Forbidden: Order belongs to another branch' });
      }
      const existingCustId = String(existing.customer?.customerId || '').trim().toUpperCase();
      const incomingCustId = String(orderData.customer?.customerId || '').trim().toUpperCase();
      const isDifferentCustomer = Boolean(existingCustId && incomingCustId && existingCustId !== incomingCustId);
      const isExplicitNew = Boolean(orderData.isNewOrder);

      if (isDifferentCustomer || (isExplicitNew && existing.idempotencyKey && reqIdempotencyKey && existing.idempotencyKey !== reqIdempotencyKey)) {
        if (orderData.strictUniqueId) {
          return res.status(409).json({ error: `Order ID #${orderData.id} already exists for another order.` });
        }
        reassignedFromId = String(orderData.id);
        const allocatedId = await allocateNextOrderBillNumber();
        orderData.id = allocatedId;
        if (orderData.customer && typeof orderData.customer === 'object') {
          orderData.customer = { ...orderData.customer, billNumber: allocatedId };
        }
        existing = null;
      }
    }

    delete orderData.isNewOrder;
    delete orderData.strictUniqueId;

    const actor = req.user?.username || 'STAFF';
    const check = validateAndPrepareOrderMutation(orderData, existing as any, actor);
    if (!check.valid || !check.sanitizedOrder) {
      return res.status(400).json({ error: check.error || 'Invalid order payload' });
    }

    let updated: any;
    try {
      updated = await upsertOrderRecord({
        ...check.sanitizedOrder,
        branchId: targetBranchId,
      });
    } catch (upsertErr: any) {
      if (upsertErr?.code === 'P2002' && reqIdempotencyKey) {
        const dupByKey = await findOrderByIdempotencyKey(reqIdempotencyKey);
        if (dupByKey) {
          if (!canAccessBranch(req.user!, dupByKey.branchId || 'BR-001')) {
            return res.status(403).json({ error: 'Forbidden: Branch access denied' });
          }
          return res.status(200).json({ ...dupByKey, deduplicated: true });
        }
      }
      throw upsertErr;
    }

    if (!updated) {
      return res.status(500).json({ error: 'Database write acknowledgement failed for order' });
    }

    if (reassignedFromId && reassignedFromId !== updated.id) {
      const incomingRefIds = Array.isArray(orderData.referenceImages)
        ? orderData.referenceImages
            .map((r: any) => String(r?.mediaId || r?.id || '').trim())
            .filter(Boolean)
        : [];
      if (incomingRefIds.length > 0) {
        await prisma.mediaAsset.updateMany({
          where: {
            legacyOrderId: reassignedFromId,
            fileId: { in: incomingRefIds },
          },
          data: { legacyOrderId: updated.id },
        }).catch(() => {});
      }
    }

    const isDraft = updated.status === 'Draft' || updated.orderStatus === 'DRAFT';
    let productionJobs: any[] = [];
    if (!isDraft) {
      productionJobs = await syncProductionJobsForOrder({
        orderId: updated.id,
        customerId: updated.customer?.customerId || '',
        customerName: updated.customer?.customerName || '',
        dueDate: updated.billing?.dueDate || '',
        priority: updated.billing?.priority || 'Normal',
        measurements: updated.measurements || {},
        garmentQuantities: updated.garmentQuantities || [],
        conversionRecords: updated.conversionRecords || {},
        bottomWearRecords: updated.bottomWearRecords || [],
      });

      if (!existing) {
        const garmentLabel = (updated.garmentQuantities || [])
          .map((g: any) => `${g.label || g.category} (${g.quantity})`)
          .join(', ') || updated.cuttingOrderType || 'Tailoring Order';
        void notifyOrderConfirmed({
          orderId: updated.id,
          orderNumber: updated.customer?.billNumber || updated.id,
          customerId: updated.customer?.customerId || '',
          customerName: updated.customer?.customerName || 'Valued Guest',
          customerPhone: updated.customer?.primaryPhone || '',
          garmentSummary: garmentLabel,
          sourceTag: 'ERP_CREATE',
        }).catch(() => {});
      }
    }

    res.status(existing ? 200 : 201).json({
      ...updated,
      ...(reassignedFromId ? { reassignedFromId } : {}),
      productionJobs,
    });
  } catch (error: any) {
    console.error('Error saving order:', error);
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/orders/:id', requireAuth, requireStaff, requirePermission('update'), async (req: AuthenticatedRequest, res: Response) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: 'Database disconnected. Order update failed.' });
  }

  try {
    const existing = await findOrderById(String(req.params.id));
    if (!existing) {
      return res.status(404).json({ error: 'Order not found' });
    }
    const existingBranch = existing.branchId || 'BR-001';
    if (!canAccessBranch(req.user!, existingBranch)) {
      return res.status(403).json({ error: 'Forbidden: Order belongs to another branch' });
    }

    const expectedUpdatedAt = String(
      req.body?.expectedUpdatedAt || req.headers['x-expected-updated-at'] || ''
    ).trim();
    if (expectedUpdatedAt && existing.updatedAt) {
      const expectedMs = Date.parse(expectedUpdatedAt);
      const actualMs = new Date(existing.updatedAt).getTime();
      if (Number.isFinite(expectedMs) && Number.isFinite(actualMs) && Math.abs(actualMs - expectedMs) > 1000) {
        return res.status(409).json({
          error: 'Order was updated by another user or device. Please refresh to load the latest data before saving.',
          code: 'ORDER_CONFLICT',
          latestUpdatedAt: existing.updatedAt,
          latestOrder: existing,
        });
      }
    }

    const payloadBody = { ...(req.body || {}) };
    delete payloadBody.expectedUpdatedAt;

    const actor = req.user?.username || 'STAFF';
    const check = validateAndPrepareOrderMutation({ ...payloadBody, id: req.params.id }, existing as any, actor);
    if (!check.valid || !check.sanitizedOrder) {
      return res.status(400).json({ error: check.error || 'Invalid order update' });
    }

    // Stage 6 QC Gate: block direct transition to DELIVERED unless QC has already cleared the order in DB
    // (or an authorized QC/Manager/Admin explicitly submits all PASSED specs)
    const requestedStatus = String(check.sanitizedOrder.status || '').toUpperCase();
    const prevStatus = String(existing.status || '').toUpperCase();
    const canApproveQc = ['SUPER_ADMIN', 'OWNER', 'BRANCH_MANAGER', 'QC'].includes(req.user?.role || '');
    const existingSpecs: any[] = Array.isArray((existing as any).garmentSpecs)
      ? (existing as any).garmentSpecs
      : [];
    const incomingSpecs: any[] = Array.isArray(check.sanitizedOrder.garmentSpecs)
      ? check.sanitizedOrder.garmentSpecs
      : [];
    const dbSpecsQcPassed =
      existingSpecs.length > 0 && existingSpecs.every((s: any) => s?.qcDetails?.status === 'PASSED');
    const incomingSpecsQcPassed =
      canApproveQc &&
      incomingSpecs.length > 0 &&
      incomingSpecs.every((s: any) => s?.qcDetails?.status === 'PASSED');
    const qcClearedPrior =
      ['READY_FOR_DISPATCH', 'READY_FOR_TRIAL', 'COMPLETED', 'DELIVERED'].includes(prevStatus) ||
      String((existing as any).productionStatus || '').toUpperCase() === 'QC_APPROVED' ||
      dbSpecsQcPassed ||
      incomingSpecsQcPassed;
    if (requestedStatus === 'DELIVERED' && !qcClearedPrior) {
      return res.status(400).json({
        error: 'QC approval is required before an order can be marked DELIVERED.',
        code: 'QC_GATE_REQUIRED',
      });
    }

    // Phase 2.2 Authoritative Dispatch Payment Gate: block DELIVERED when unpaid balance exists without an authorized credit exception
    if (requestedStatus === 'DELIVERED' && prevStatus !== 'DELIVERED') {
      const dbBalance = Math.max(0, Number((existing as any).balanceAmount || 0));
      const nextBalance = Math.max(
        0,
        Number(check.sanitizedOrder.billing?.balanceAmount ?? dbBalance)
      );
      if (nextBalance > 0.01) {
        const { assertDispatchPaymentGate } = await import('./services/orderBillingLifecycleService');
        const gate = await assertDispatchPaymentGate(String(req.params.id));
        if (!gate.allowed) {
          return res.status(400).json({
            error:
              gate.reason ||
              `Outstanding balance ₹${nextBalance.toFixed(2)} must be settled or have an authorized credit exception before marking DELIVERED.`,
            code: 'DISPATCH_PAYMENT_REQUIRED',
          });
        }
      }
    }

    const targetBranch =
      check.sanitizedOrder.branchId && canAccessBranch(req.user!, check.sanitizedOrder.branchId)
        ? check.sanitizedOrder.branchId
        : existingBranch;

    const updated = await upsertOrderRecord({
      ...check.sanitizedOrder,
      branchId: targetBranch,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Order not found' });
    }
    await syncProductionJobProgressFromOrder(updated as any).catch((err) => {
      console.error('[PUT /api/orders/:id] ProductionJob sync warning:', err);
    });

    if (existing.status !== updated.status && updated.status !== 'Draft') {
      const custName = updated.customer?.customerName || 'Valued Guest';
      const custPhone = updated.customer?.primaryPhone || '';
      const custId = updated.customer?.customerId || '';
      const orderNo = updated.customer?.billNumber || updated.id;
      const trackingStr = updated.dispatchDetails?.dispatchNotes || updated.dispatchDetails?.handedOverTo || '';
      const deliveryMode: 'STORE_PICKUP' | 'COURIER' =
        updated.orderSource === 'ONLINE' || Boolean(updated.dispatchDetails?.dispatchNotes?.includes('AWB'))
          ? 'COURIER'
          : 'STORE_PICKUP';
      const garmentLabel = (updated.garmentQuantities || [])
        .map((g: any) => `${g.label || g.category} (${g.quantity})`)
        .join(', ') || updated.cuttingOrderType || 'Garments';

      if (updated.status === 'IN_CUTTING') {
        void notifyProductionProgress({
          orderId: updated.id,
          orderNumber: orderNo,
          customerId: custId,
          customerName: custName,
          customerPhone: custPhone,
          garmentSummary: garmentLabel,
          milestoneKey: 'PRODUCTION_STARTED',
          milestoneLabel: 'Cutting Started',
          isInternalRework: existing.status === 'READY_FOR_QC',
        }).catch(() => {});
      } else if (updated.status === 'IN_STITCHING') {
        void notifyProductionProgress({
          orderId: updated.id,
          orderNumber: orderNo,
          customerId: custId,
          customerName: custName,
          customerPhone: custPhone,
          garmentSummary: garmentLabel,
          milestoneKey: 'STITCHING_UNDERWAY',
          milestoneLabel: 'Cutting Completed & Stitching Underway',
          isInternalRework: existing.status === 'READY_FOR_QC',
        }).catch(() => {});
      } else if (updated.status === 'READY_FOR_TRIAL') {
        void notifyTrialReady({
          orderId: updated.id,
          orderNumber: orderNo,
          customerId: custId,
          customerName: custName,
          customerPhone: custPhone,
          trialRequired: true,
        }).catch(() => {});
      } else if (updated.status === 'READY_FOR_DISPATCH') {
        void notifyReadyForPickup({ ...(updated as any), deliveryMode }).catch(() => {});
      } else if (updated.status === 'DISPATCHED') {
        void notifyOrderDispatched({
          orderId: updated.id,
          orderNumber: orderNo,
          customerId: custId,
          customerName: custName,
          customerPhone: custPhone,
          dispatchDate: new Date().toISOString().slice(0, 10),
          deliveryMode,
          trackingDetails: trackingStr,
        }).catch(() => {});
      } else if (updated.status === 'DELIVERED') {
        void notifyOrderDelivered({
          orderId: updated.id,
          orderNumber: orderNo,
          customerId: custId,
          customerName: custName,
          customerPhone: custPhone,
        }).catch(() => {});
      }
    }

    res.json(updated);
  } catch (error: any) {
    console.error('[PUT /api/orders/:id] ERROR:', error);
    res.status(500).json({ error: error.message });
  }
});

app.patch('/api/orders/:id/cutting-type', requireAuth, requireStaff, requirePermission('update'), async (req: AuthenticatedRequest, res: Response) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: 'Database disconnected. Classification update failed.' });
  }

  try {
    const id = String(req.params.id || '').trim();
    const typeCheck = normalizeCuttingOrderType(req.body?.cuttingOrderType);
    if (!typeCheck.ok || !typeCheck.value) {
      return res.status(400).json({ error: 'cuttingOrderType must be BLOUSE or KURTHI.' });
    }

    const existing = await findOrderById(id);
    if (!existing) {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (!canAccessBranch(req.user!, existing.branchId || 'BR-001')) {
      return res.status(403).json({ error: 'Forbidden: Order belongs to another branch' });
    }

    const existingType = existing.cuttingOrderType === 'BLOUSE' || existing.cuttingOrderType === 'KURTHI'
      ? existing.cuttingOrderType
      : null;
    const reason = String(req.body?.reason || '').trim();
    const confirmed = req.body?.confirmed === true;

    if (existingType && existingType !== typeCheck.value) {
      if (!confirmed || !reason) {
        return res.status(400).json({
          error: 'Changing an already classified order requires explicit confirmation and a reason.',
        });
      }
    }

    const actor = req.user?.username || 'STAFF';
    const role = req.user?.role || 'STAFF';
    const updated = await updateOrderCuttingTypeRecord(id, typeCheck.value, actor, role, reason);
    if (!updated) {
      return res.status(404).json({ error: 'Order not found' });
    }
    return res.json(updated);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

app.delete('/api/orders/:id', requireAuth, requireStaff, requirePermission('deleteArchive'), async (req: AuthenticatedRequest, res: Response) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: 'Database disconnected' });
  }

  try {
    const existing = await findOrderById(String(req.params.id));
    if (!existing) {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (!canAccessBranch(req.user!, existing.branchId || 'BR-001')) {
      return res.status(403).json({ error: 'Forbidden: Order belongs to another branch' });
    }
    await deleteOrderRecord(String(req.params.id));
    res.json({ message: `Order #${req.params.id} successfully deleted`, id: req.params.id });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/customers/search', requireAuth, requireStaff, requirePermission('read'), async (req: AuthenticatedRequest, res: Response) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: 'Database disconnected' });
  }

  try {
    const prisma = getPrisma();
    const query = String(req.query.q || '').trim();
    const allowedBranches = getAllowedBranchIds(req.user!);
    const where: any = {};
    if (allowedBranches) where.branchId = { in: allowedBranches };

    if (!query) {
      const recent = await prisma.order.findMany({
        where,
        include: ORDER_INCLUDE,
        orderBy: { updatedAt: 'desc' },
        take: 10,
      });
      return res.json(recent.map(toOrderDTO));
    }

    const pattern = `%${query}%`;
    const matchedOrderRows = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT o.id
      FROM orders o
      WHERE o.customer_name_snap COLLATE utf8mb4_unicode_ci LIKE ${pattern}
        OR o.customer_phone_snap COLLATE utf8mb4_unicode_ci LIKE ${pattern}
        OR o.raw_customer_id COLLATE utf8mb4_unicode_ci LIKE ${pattern}
        OR o.old_r_no COLLATE utf8mb4_unicode_ci LIKE ${pattern}
        OR o.id COLLATE utf8mb4_unicode_ci LIKE ${pattern}
      ORDER BY o.updated_at DESC
      LIMIT 250
    `;
    const orderIds = matchedOrderRows.map((r) => r.id);
    if (orderIds.length === 0) return res.json([]);
    const matches = await prisma.order.findMany({
      where: {
        id: { in: orderIds },
        ...(allowedBranches ? { branchId: { in: allowedBranches } } : {}),
      },
      include: ORDER_INCLUDE,
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
    res.json(matches.map(toOrderDTO));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// DEDICATED CUSTOMER MASTER CRUD ENDPOINTS
// ==========================================

app.get('/api/customers', requireAuth, requireStaff, requirePermission('read'), async (req: Request, res: Response) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: 'Database disconnected' });
  }
  try {
    const q = (req.query.q as string || '').trim();
    const includeArchived = req.query.includeArchived === 'true';

    if (req.query.page) {
      const page = Math.max(1, parseInt(String(req.query.page), 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '25'), 10) || 25));
      const { customers, total } = await listCustomers({
        q,
        includeArchived,
        limit,
        offset: (page - 1) * limit,
      });
      return res.json({ data: customers, page, limit, total, totalPages: Math.ceil(total / limit) });
    }

    const { customers } = await listCustomers({ q, includeArchived, limit: 10000 });
    res.json(customers);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/customers/:customerId', requireAuth, requireStaff, requirePermission('read'), async (req: AuthenticatedRequest, res: Response) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: 'Database disconnected' });
  }
  try {
    const prisma = getPrisma();
    const customer = await findCustomerById(String(req.params.customerId));
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    const orderRows = await prisma.order.findMany({
      where: {
        OR: [
          { customerId: String(req.params.customerId) },
          { rawCustomerId: String(req.params.customerId) },
        ],
      },
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    const scopedOrders = req.user ? orderRows.filter((o) => canAccessBranch(req.user!, o.branchId)) : orderRows;
    res.json({ customer, orders: scopedOrders.map(toOrderDTO) });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/customers', requireAuth, requireStaff, requirePermission('create'), async (req: Request, res: Response) => {
  if (!isDatabaseReady()) {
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
      customerId = await generateNextCustomerId(String(data.customerName));
    } else {
      const dup = await findCustomerById(customerId);
      if (dup) {
        return res.status(409).json({
          error: `Customer ID ${customerId} is already assigned to ${dup.customerName}.`,
          existingCustomer: dup,
        });
      }
    }

    const saved = await upsertCustomerRecord(
      customerId,
      { ...data, historyNote: 'Registered in Customer Details' },
      true
    );
    res.status(201).json(saved);
  } catch (error: any) {
    res.status(error?.status || 400).json({ error: error.message });
  }
});

app.put('/api/customers/:customerId', requireAuth, requireStaff, requirePermission('update'), async (req: Request, res: Response) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: 'Database disconnected' });
  }
  try {
    const prisma = getPrisma();
    const targetId = String(req.params.customerId);
    const existing = await findCustomerById(targetId);
    if (!existing) {
      return res.status(404).json({ error: `Customer ${targetId} not found.` });
    }

    const { customerId: _ignoredId, _id: _ignoredMongoId, history: _ignoredHistory, ...updateFields } = req.body;
    const updated = await upsertCustomerRecord(
      targetId,
      { ...updateFields, historyNote: 'Customer profile updated' },
      false
    );

    if (updated) {
      await prisma.order.updateMany({
        where: { OR: [{ customerId: targetId }, { rawCustomerId: targetId }] },
        data: {
          customerNameSnap: updated.customerName,
          customerPhoneSnap: updated.primaryPhone,
          customerAddressSnap: updated.fullAddress,
        },
      });
    }

    res.json(updated);
  } catch (error: any) {
    console.error('[PUT /api/customers/:customerId] ERROR:', error);
    res.status(500).json({ error: error.message });
  }
});

// Dedicated Customer Measurement DB Sync (used by Order Intake Page 2, Customer Details, and Cutting Panel)
app.patch('/api/customers/:customerId/measurements', requireAuth, requireStaff, requirePermission('update'), async (req: Request, res: Response) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: 'Database disconnected' });
  }
  try {
    const targetId = String(req.params.customerId || '').trim();
    const measurements =
      req.body?.measurements && typeof req.body.measurements === 'object'
        ? req.body.measurements
        : req.body?.longDressMeasurements && typeof req.body.longDressMeasurements === 'object'
          ? req.body.longDressMeasurements
          : {};
    const unit = req.body?.unit === 'cm' ? 'cm' : 'in';
    const orderId = req.body?.orderId ? String(req.body.orderId).trim() : undefined;
    const actor = req.user?.username || 'STAFF';

    const updated = await syncCustomerMeasurementsRecord(targetId, {
      measurements,
      unit,
      actor,
      orderId,
    });
    if (!updated) {
      return res.status(404).json({ error: `Customer ${targetId} not found.` });
    }
    res.json(updated);
  } catch (error: any) {
    console.error('[PATCH /api/customers/:customerId/measurements] ERROR:', error);
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/customers/:customerId', requireAuth, requireStaff, requirePermission('deleteArchive'), async (req: Request, res: Response) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: 'Database disconnected' });
  }
  try {
    const targetId = String(req.params.customerId);
    const existing = await findCustomerById(targetId);
    if (!existing) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    const result = await deleteOrArchiveCustomer(targetId);
    if (result.archived) {
      const refreshed = await findCustomerById(targetId);
      return res.json({
        archived: true,
        message: `Customer ${targetId} has linked orders and was safely archived instead of deleted.`,
        customer: refreshed,
      });
    }
    res.json({ archived: false, message: `Customer ${targetId} deleted.`, customerId: targetId });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/sync', requireAuth, requireStaff, requirePermission('create'), async (req: AuthenticatedRequest, res: Response) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: 'Database disconnected' });
  }

  try {
    const { orders } = req.body;
    if (!Array.isArray(orders) || orders.length === 0) {
      return res.status(400).json({ error: 'No orders provided for sync' });
    }

    const importedIds: string[] = [];
    const skippedIds: string[] = [];
    const failed: { id: string; error: string }[] = [];
    const actor = req.user?.username || 'STAFF';

    for (const rawOrd of orders) {
      const ordId = String(rawOrd?.id || '').trim();
      if (!ordId || /^[A-Z]\d{3,4}$/i.test(ordId)) continue;

      const targetBranch = String(rawOrd.branchId || req.user?.branchIds?.[0] || 'BR-001').trim() || 'BR-001';
      if (!canAccessBranch(req.user!, targetBranch)) {
        failed.push({ id: ordId, error: 'Forbidden: Branch access denied' });
        continue;
      }

      const alreadyExists = await findOrderById(ordId);
      if (alreadyExists) {
        skippedIds.push(ordId);
        continue;
      }

      const check = validateAndPrepareOrderMutation(
        { ...rawOrd, id: ordId, branchId: targetBranch },
        null,
        actor
      );
      if (!check.valid || !check.sanitizedOrder) {
        failed.push({ id: ordId, error: check.error || 'Invalid order payload' });
        continue;
      }

      try {
        await upsertOrderRecord({
          ...check.sanitizedOrder,
          branchId: targetBranch,
        });
        importedIds.push(ordId);
      } catch (insertErr: any) {
        failed.push({ id: ordId, error: insertErr?.message || 'Insert failed' });
      }
    }

    res.json({
      message: `Recovered ${importedIds.length} unsynced order(s) (${skippedIds.length} already persisted, skipped)`,
      count: importedIds.length,
      imported: importedIds.length,
      skippedExisting: skippedIds.length,
      importedIds,
      skippedIds,
      failed,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// TAILOR MANAGEMENT ENDPOINTS
// ==========================================

app.get('/api/tailors', requireAuth, requireStaff, requirePermission('read'), async (req: AuthenticatedRequest, res: Response) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: 'Database disconnected' });
  }
  try {
    const prisma = getPrisma();
    const tailors = await prisma.tailor.findMany({ orderBy: { createdAt: 'asc' } });
    const scoped = req.user ? tailors.filter((t) => canAccessBranch(req.user!, t.branchId)) : tailors;
    res.json(scoped.map((t) => ({ ...t, defaultPieceRate: Number(t.defaultPieceRate) })));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/tailors', requireAuth, requireStaff, requirePermission('production'), async (req: AuthenticatedRequest, res: Response) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: 'Database disconnected' });
  }
  try {
    const prisma = getPrisma();
    const tailor = req.body;
    const targetBranch = String(tailor?.branchId || 'BR-001');
    if (req.user && !canAccessBranch(req.user, targetBranch)) {
      return res.status(403).json({ error: 'Forbidden: Branch access denied for tailor assignment.' });
    }
    const upserted = await prisma.tailor.upsert({
      where: { id: tailor.id },
      update: {
        name: tailor.name,
        phone: tailor.phone || '',
        specialization: tailor.specialization || '',
        experienceYears: Number(tailor.experienceYears ?? 5),
        defaultPieceRate: Number(tailor.defaultPieceRate ?? 250),
        availability: tailor.availability || 'Available',
        active: tailor.active !== false,
        branchId: tailor.branchId || 'BR-001',
        notes: tailor.notes || '',
      },
      create: {
        id: tailor.id,
        name: tailor.name,
        phone: tailor.phone || '',
        specialization: tailor.specialization || '',
        experienceYears: Number(tailor.experienceYears ?? 5),
        defaultPieceRate: Number(tailor.defaultPieceRate ?? 250),
        availability: tailor.availability || 'Available',
        active: tailor.active !== false,
        branchId: tailor.branchId || 'BR-001',
        notes: tailor.notes || '',
      },
    });
    res.status(201).json({ ...upserted, defaultPieceRate: Number(upserted.defaultPieceRate) });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.put(
  '/api/tailors/:id',
  requireAuth,
  requireStaff,
  requirePermission('production'),
  async (req: AuthenticatedRequest, res: Response) => {
    if (!isDatabaseReady()) {
      return res.status(503).json({ error: 'Database disconnected' });
    }
    try {
      const prisma = getPrisma();
      const tailorId = String(req.params.id || '').trim();
      if (!tailorId || tailorId.length > 64 || !/^[a-zA-Z0-9_-]+$/.test(tailorId)) {
        return res.status(400).json({ error: 'Invalid tailor ID' });
      }
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        return res.status(400).json({ error: 'Invalid tailor payload' });
      }

      const existing = await prisma.tailor.findUnique({ where: { id: tailorId } });
      if (!existing) {
        return res.status(404).json({ error: 'Tailor not found' });
      }

      const currentBranchId = existing.branchId || 'BR-001';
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

      const updated = await prisma.tailor.update({
        where: { id: tailorId },
        data: updatePayload,
      });
      res.json({ ...updated, defaultPieceRate: Number(updated.defaultPieceRate) });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

app.delete(
  '/api/tailors/:id',
  requireAuth,
  requireStaff,
  requirePermission('deleteArchive'),
  async (req: AuthenticatedRequest, res: Response) => {
    if (!isDatabaseReady()) {
      return res.status(503).json({ error: 'Database disconnected' });
    }
    try {
      const prisma = getPrisma();
      const tailorId = String(req.params.id || '').trim();
      if (!tailorId || tailorId.length > 64 || !/^[a-zA-Z0-9_-]+$/.test(tailorId)) {
        return res.status(400).json({ error: 'Invalid tailor ID' });
      }

      const existing = await prisma.tailor.findUnique({ where: { id: tailorId } });
      if (!existing) {
        return res.status(404).json({ error: 'Tailor not found' });
      }

      const currentBranchId = existing.branchId || 'BR-001';
      if (!canAccessBranch(req.user, currentBranchId)) {
        return res.status(403).json({ error: 'Forbidden: Branch access denied' });
      }

      const linkedOrders = await prisma.productionJob.count({
        where: {
          OR: [
            { assignedEmployee: existing.name },
            { assignedEmployee: tailorId },
          ],
        },
      });

      if (linkedOrders > 0) {
        const archived = await prisma.tailor.update({
          where: { id: tailorId },
          data: { active: false, availability: 'On Leave' },
        });
        return res.json({
          archived: true,
          message: `Tailor #${tailorId} has ${linkedOrders} linked production jobs and was safely deactivated.`,
          tailor: { ...archived, defaultPieceRate: Number(archived.defaultPieceRate) },
        });
      }

      await prisma.tailor.delete({ where: { id: tailorId } });
      res.json({ archived: false, message: `Tailor #${tailorId} removed` });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

// Canonical domain & legacy public URL 301 permanent redirects
app.use((req: Request, res: Response, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    const target = getPermanentRedirectTarget(req);
    if (target) {
      return res.redirect(301, target);
    }
  }
  next();
});

app.get('/sitemap.xml', async (_req: Request, res: Response) => {
  const xml = await generateDynamicSitemapXml(isDatabaseReady());
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(xml);
});

app.get('/robots.txt', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(generateRobotsTxt());
});

app.get('/llms.txt', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(generateLlmsTxt());
});

app.get('/.well-known/mcp/server-card.json', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.json(generateMcpServerCard());
});

const distPath = path.resolve(__dirname, '../dist');
app.get('/favicon.ico', (_req: Request, res: Response) => {
  const iconDist = path.join(distPath, 'brand', 'giriraj-primary-logo.png');
  const iconPub = path.resolve(__dirname, '../public/brand/giriraj-primary-logo.png');
  const target = fs.existsSync(iconDist) ? iconDist : iconPub;
  if (fs.existsSync(target)) {
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.sendFile(target);
  }
  return res.status(204).end();
});
app.use(
  '/assets',
  express.static(path.join(distPath, 'assets'), {
    maxAge: '1y',
    immutable: true,
    etag: true,
  })
);
app.use(express.static(distPath, { index: false, maxAge: '1d', etag: true }));

app.use(async (req: Request, res: Response, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    await serveSpaWithSeo(req, res, distPath, isDatabaseReady());
    return;
  }
  next();
});

app.use(centralErrorHandler);

if (process.env.NODE_ENV !== 'test') {
  const server = app.listen(PORT, '0.0.0.0', () => {
    startSprint3Scheduler();
    console.log(`====================================================`);
    console.log(`GIRIRAJ GARMENTS ERP BACKEND SERVER (PRISMA + MARIADB)`);
    console.log(`Listening on http://0.0.0.0:${PORT}`);
    console.log(`API Health: http://localhost:${PORT}/api/health`);
    console.log(`====================================================`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectFromDatabase();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
