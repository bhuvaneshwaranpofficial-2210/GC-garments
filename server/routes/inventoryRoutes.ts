import { Router, Response, NextFunction } from 'express';
import { getPrisma } from '../prisma';
import {
  AuthenticatedRequest,
  requireAuth,
  requireStaff,
  canAccessBranch,
} from '../middleware/auth';

function getScopedBranchIds(user?: AuthenticatedRequest['user']): string[] | null {
  if (!user) return [];
  if (user.role === 'SUPER_ADMIN' || user.role === 'OWNER') return null;
  return Array.isArray(user.branchIds) && user.branchIds.length > 0 ? user.branchIds : ['BR-001'];
}
import {
  ensureInventoryDefaults,
  serializeInventoryItem,
  recordStockOperation,
  evaluateInventoryAlertTx,
  syncLinkedEcommerceStockTx,
  syncEcommerceProductsToInventory,
  DEFAULT_INVENTORY_UNITS,
  INVENTORY_UNITS_SETTING_KEY,
  INVENTORY_SETTINGS_KEY,
  convertUnitQty,
  roundQty,
  roundMoney,
  StockMovementType,
} from '../services/inventoryService';

const router = Router();

const INVENTORY_VIEW_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'BRANCH_MANAGER',
  'INVENTORY',
  'FRONT_DESK',
  'CUTTING',
  'STITCHING',
  'QC',
  'DISPATCH',
  'ACCOUNTS',
]);

const INVENTORY_MANAGE_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'BRANCH_MANAGER',
  'INVENTORY',
]);

const PRODUCTION_CONSUME_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'BRANCH_MANAGER',
  'INVENTORY',
  'CUTTING',
  'STITCHING',
  'QC',
  'FRONT_DESK',
]);

function requireInventoryView(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const role = String(req.user?.role || '').toUpperCase();
  if (!INVENTORY_VIEW_ROLES.has(role)) {
    return res.status(403).json({ error: `Forbidden: Role ${role || 'UNKNOWN'} cannot view inventory.` });
  }
  return next();
}

function requireInventoryManage(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const role = String(req.user?.role || '').toUpperCase();
  if (!INVENTORY_MANAGE_ROLES.has(role)) {
    return res.status(403).json({ error: `Forbidden: Role ${role || 'UNKNOWN'} cannot modify inventory master or stock adjustments.` });
  }
  return next();
}

function requireProductionConsume(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const role = String(req.user?.role || '').toUpperCase();
  if (!PRODUCTION_CONSUME_ROLES.has(role)) {
    return res.status(403).json({ error: `Forbidden: Role ${role || 'UNKNOWN'} cannot record material issue/consumption.` });
  }
  return next();
}

async function writeInventoryAudit(
  req: AuthenticatedRequest,
  entityId: string,
  action: string,
  details: Record<string, any>
) {
  try {
    const prisma = getPrisma();
    await prisma.erpAuditLog.create({
      data: {
        entityType: 'INVENTORY',
        entityId,
        action,
        branchId: req.user?.branchIds?.[0] || 'BR-001',
        actorUserId: req.user?.userId || null,
        actorUsername: req.user?.username || 'STAFF',
        actorRole: req.user?.role || 'STAFF',
        detailsJson: details,
      },
    });
  } catch {
    // Non-blocking audit write
  }
}

router.use(requireAuth, requireStaff);

// ── 1. DASHBOARD KPIs ────────────────────────────────────────────────────────
router.get('/dashboard', requireInventoryView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const [items, openAlerts, pendingPOs, pendingTransfers, recentMovements, locations, consumptions30d] =
      await Promise.all([
        prisma.inventoryItem.findMany({
          where: { isArchived: false },
          include: { supplier: true, defaultLocation: true, locationStocks: { include: { location: true } } },
        }),
        prisma.inventoryAlert.findMany({
          where: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } },
          include: { item: true },
          orderBy: { updatedAt: 'desc' },
          take: 50,
        }),
        prisma.inventoryPurchaseOrder.count({
          where: { status: { in: ['DRAFT', 'REQUISITION', 'APPROVED', 'PARTIALLY_RECEIVED'] } },
        }),
        prisma.inventoryTransfer.count({
          where: { status: { in: ['PENDING', 'APPROVED', 'IN_TRANSIT'] } },
        }),
        prisma.stockMovement.findMany({
          orderBy: { createdAt: 'desc' },
          take: 25,
          include: { location: true },
        }),
        prisma.inventoryLocation.findMany({ where: { isActive: true }, orderBy: { createdAt: 'asc' } }),
        prisma.inventoryConsumption.findMany({
          where: { createdAt: { gte: new Date(Date.now() - 30 * 86400 * 1000) } },
          select: { netConsumedQty: true, wastageQty: true },
        }),
      ]);

    const serialized = items.map(serializeInventoryItem);
    let totalStockValue = 0;
    let totalRetailValue = 0;
    let fabricMeters = 0;
    let accessoryQty = 0;
    let readyMadeQty = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let reservedTotal = 0;

    for (const it of serialized) {
      totalStockValue += it.stockValue;
      totalRetailValue += it.retailValue;
      reservedTotal += it.reservedQty;
      if (it.stockStatus === 'OUT_OF_STOCK') outOfStockCount++;
      else if (it.stockStatus === 'CRITICAL' || it.stockStatus === 'LOW_STOCK') lowStockCount++;

      if (it.itemType === 'FABRIC' || ['Fabrics', 'Silk', 'Cotton', 'Georgette', 'Chiffon', 'Satin', 'Lining'].includes(it.category)) {
        fabricMeters += it.quantity;
      } else if (it.itemType === 'READY_MADE' || it.category === 'Ready-made garments') {
        readyMadeQty += it.quantity;
      } else {
        accessoryQty += it.quantity;
      }
    }

    const totalConsumed30d = roundQty(consumptions30d.reduce((s, c) => s + Number(c.netConsumedQty || 0), 0));
    const totalWastage30d = roundQty(consumptions30d.reduce((s, c) => s + Number(c.wastageQty || 0), 0));

    res.json({
      kpis: {
        totalItems: serialized.length,
        totalStockValue: roundMoney(totalStockValue),
        totalRetailValue: roundMoney(totalRetailValue),
        lowStockCount,
        outOfStockCount,
        fabricMeters: roundQty(fabricMeters),
        accessoryQty: roundQty(accessoryQty),
        readyMadeQty: roundQty(readyMadeQty),
        reservedTotal: roundQty(reservedTotal),
        pendingPurchaseOrders: pendingPOs,
        pendingTransfers,
        openAlertsCount: openAlerts.length,
        totalConsumed30d,
        totalWastage30d,
        activeLocations: locations.length,
      },
      alerts: openAlerts.map((a) => ({
        ...a,
        availableQty: Number(a.availableQty),
        thresholdQty: Number(a.thresholdQty),
        suggestedReorderQty: Number(a.suggestedReorderQty),
        itemName: a.item?.name || a.itemId,
        itemSku: a.item?.sku || '',
        itemUnit: a.item?.unit || '',
      })),
      recentMovements: recentMovements.map((m) => ({
        ...m,
        quantity: Number(m.quantity),
        previousQuantity: Number(m.previousQuantity),
        newQuantity: Number(m.newQuantity),
        unitCost: m.unitCost !== null ? Number(m.unitCost) : null,
        locationName: m.location?.name || m.locationId || 'Retail Shop',
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ── 2. INVENTORY MASTER CRUD (100% backward compatible with /api/inventory) ──
router.get('/', requireInventoryView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
    const limit = Math.min(200, Math.max(1, parseInt(String(req.query.limit || '50'), 10)));
    const q = String(req.query.q || '').trim();
    const category = String(req.query.category || '').trim();
    const itemType = String(req.query.itemType || '').trim();
    const locationId = String(req.query.locationId || '').trim();
    const statusFilter = String(req.query.stockStatus || '').trim();
    const includeInactive = String(req.query.includeInactive || '') === 'true';

    const where: any = { isArchived: false };
    if (!includeInactive) where.isActive = true;

    const scopedBranches = getScopedBranchIds(req.user);
    if (scopedBranches !== null) {
      where.branchId = { in: scopedBranches };
    } else if (req.query.branchId && req.query.branchId !== 'ALL') {
      where.branchId = String(req.query.branchId);
    }

    if (category && category !== 'ALL') where.category = category;
    if (itemType && itemType !== 'ALL') where.itemType = itemType;
    if (locationId && locationId !== 'ALL') {
      where.locationStocks = { some: { locationId, onHandQty: { gt: 0 } } };
    }

    if (q) {
      where.OR = [
        { itemId: { contains: q } },
        { sku: { contains: q } },
        { barcode: { contains: q } },
        { name: { contains: q } },
        { category: { contains: q } },
        { subcategory: { contains: q } },
        { color: { contains: q } },
        { brand: { contains: q } },
      ];
    }

    const [rows, total] = await Promise.all([
      prisma.inventoryItem.findMany({
        where,
        include: {
          supplier: true,
          defaultLocation: true,
          locationStocks: { include: { location: true } },
        },
        orderBy: { updatedAt: 'desc' },
        skip: statusFilter ? 0 : (page - 1) * limit,
        take: statusFilter ? 500 : limit,
      }),
      prisma.inventoryItem.count({ where }),
    ]);

    let serialized = rows.map(serializeInventoryItem);
    let effectiveTotal = total;
    if (statusFilter && statusFilter !== 'ALL') {
      serialized = serialized.filter((it) => it.stockStatus === statusFilter);
      effectiveTotal = serialized.length;
      serialized = serialized.slice((page - 1) * limit, page * limit);
    }

    res.json({
      data: serialized,
      page,
      limit,
      total: effectiveTotal,
      totalPages: Math.max(1, Math.ceil(effectiveTotal / limit)),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/lookup', requireInventoryView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const code = String(req.query.code || '').trim();
    if (!code) return res.status(400).json({ error: 'code query parameter is required' });
    const cleanCode = code.replace(/^GCG-INV:/i, '').trim();
    const item = await prisma.inventoryItem.findFirst({
      where: {
        isArchived: false,
        OR: [{ barcode: cleanCode }, { sku: cleanCode }, { itemId: cleanCode }, { qrCode: code }],
      },
      include: { supplier: true, defaultLocation: true, locationStocks: { include: { location: true } } },
    });
    if (!item) return res.status(404).json({ error: `No inventory item matches "${code}"` });
    res.json({ item: serializeInventoryItem(item) });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const category = String(b.category || '').trim();
    const unit = String(b.unit || 'Piece').trim();
    if (!name || !category || !unit) {
      return res.status(400).json({ error: 'name, category, and unit are required' });
    }

    const targetBranchId = String(b.branchId || req.user?.branchIds?.[0] || 'BR-001');
    if (!canAccessBranch(req.user!, targetBranchId)) {
      return res.status(403).json({ error: 'Forbidden: Branch access denied' });
    }

    const qty = Math.max(0, roundQty(Number(b.quantity) || 0));
    const minStock = Math.max(0, roundQty(Number(b.minStock ?? 10)));
    const reorderLevel = Math.max(0, roundQty(Number(b.reorderLevel ?? minStock)));
    const reorderQty = Math.max(0, roundQty(Number(b.reorderQty ?? 20)));
    const maxStock = b.maxStock !== undefined && b.maxStock !== null && b.maxStock !== '' ? Math.max(0, roundQty(Number(b.maxStock))) : null;
    const purchasePrice = Math.max(0, roundMoney(Number(b.purchasePrice) || 0));
    const sellingPrice = Math.max(0, roundMoney(Number(b.sellingPrice) || 0));
    const defaultLocationId = String(b.defaultLocationId || 'LOC-SHOP').trim();

    const rawSku = String(b.sku || '').trim();
    const rawBarcode = String(b.barcode || '').trim();

    // Enforce unique SKU & Barcode across active items
    if (rawSku) {
      const dupSku = await prisma.inventoryItem.findFirst({ where: { sku: rawSku, isArchived: false } });
      if (dupSku) return res.status(409).json({ error: `SKU "${rawSku}" already exists on item ${dupSku.itemId}` });
    }
    if (rawBarcode) {
      const dupBc = await prisma.inventoryItem.findFirst({ where: { barcode: rawBarcode, isArchived: false } });
      if (dupBc) return res.status(409).json({ error: `Barcode "${rawBarcode}" already exists on item ${dupBc.itemId}` });
    }

    const count = await prisma.inventoryItem.count();
    const itemId = String(b.itemId || '').trim() || `INV-${String(count + 1).padStart(4, '0')}-${Date.now().toString(36).slice(-3).toUpperCase()}`;
    const sku = rawSku || itemId;
    const barcode = rawBarcode || sku;
    const qrCode = String(b.qrCode || '').trim() || `GCG-INV:${sku}`;

    const images: string[] = Array.isArray(b.images)
      ? b.images.filter((u: any) => typeof u === 'string' && u.trim())
      : [];
    const primaryImageUrl = String(b.primaryImageUrl || images[0] || '').trim() || null;
    if (primaryImageUrl && !images.includes(primaryImageUrl)) images.unshift(primaryImageUrl);

    const inferredType =
      b.itemType ||
      (['Fabrics', 'Silk', 'Cotton', 'Georgette', 'Chiffon', 'Satin', 'Lining'].includes(category)
        ? 'FABRIC'
        : category === 'Ready-made garments'
          ? 'READY_MADE'
          : ['Thread', 'Buttons', 'Hooks', 'Zippers', 'Lace', 'Borders', 'Stones', 'Beads', 'Embroidery Materials'].includes(category)
            ? 'ACCESSORY'
            : 'MATERIAL');

    const created = await prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.create({
        data: {
          itemId,
          sku,
          barcode,
          qrCode,
          name,
          category,
          subcategory: b.subcategory ? String(b.subcategory).trim() : null,
          description: String(b.description || '').trim(),
          brand: b.brand ? String(b.brand).trim() : null,
          materialComposition: b.materialComposition ? String(b.materialComposition).trim() : null,
          color: b.color ? String(b.color).trim() : null,
          size: b.size ? String(b.size).trim() : null,
          pattern: b.pattern ? String(b.pattern).trim() : null,
          supplierId: b.supplierId ? String(b.supplierId).trim() : null,
          purchasePrice,
          sellingPrice,
          unit,
          quantity: qty,
          reservedQty: 0,
          minStock,
          maxStock,
          reorderLevel,
          reorderQty,
          defaultLocationId,
          primaryImageUrl,
          imagesJson: images,
          attributesJson: b.attributes && typeof b.attributes === 'object' ? b.attributes : {},
          linkedProductId: b.linkedProductId ? String(b.linkedProductId).trim() : null,
          linkedVariantSku: b.linkedVariantSku ? String(b.linkedVariantSku).trim() : null,
          itemType: inferredType,
          isActive: b.isActive !== false,
          branchId: targetBranchId,
        },
        include: { supplier: true, defaultLocation: true, locationStocks: { include: { location: true } } },
      });

      await tx.inventoryLocationStock.create({
        data: {
          id: `LS-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
          itemId: item.itemId,
          locationId: defaultLocationId,
          onHandQty: qty,
          reservedQty: 0,
          inTransitQty: 0,
        },
      });

      if (qty > 0) {
        await tx.stockMovement.create({
          data: {
            movementId: `MOV-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
            itemId: item.itemId,
            itemName: item.name,
            type: 'RECEIVED',
            quantity: qty,
            previousQuantity: 0,
            newQuantity: qty,
            unitCost: purchasePrice,
            locationId: defaultLocationId,
            sourceDepartment: 'SHOP_INVENTORY',
            reason: 'Initial stock registration',
            branchId: targetBranchId,
            recordedBy: req.user?.username || 'STAFF',
            note: 'Initial stock registration',
          },
        });
      }

      await evaluateInventoryAlertTx(tx, item.itemId);
      await syncLinkedEcommerceStockTx(tx, item);

      return tx.inventoryItem.findUnique({
        where: { itemId: item.itemId },
        include: { supplier: true, defaultLocation: true, locationStocks: { include: { location: true } } },
      });
    });

    await writeInventoryAudit(req, created!.itemId, 'INVENTORY_CREATED', {
      sku: created!.sku,
      name: created!.name,
      category: created!.category,
      quantity: qty,
      unit: created!.unit,
    });

    res.status(201).json(serializeInventoryItem(created));
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// ── 3. CATEGORIES & SUBCATEGORIES ────────────────────────────────────────────
router.get('/categories', requireInventoryView, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const rows = await prisma.inventoryCategory.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    res.json({ data: rows });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/categories', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Category name is required' });
    const parentId = req.body?.parentId ? String(req.body.parentId).trim() : null;
    const itemType = String(req.body?.itemType || 'MATERIAL').trim();
    const description = String(req.body?.description || '').trim();
    const categoryId = `CAT-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 1000)}`;
    const created = await prisma.inventoryCategory.create({
      data: { categoryId, name, parentId, itemType, description, isActive: true },
    });
    res.status(201).json({ data: created });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.put('/categories/:categoryId', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const categoryId = String(req.params.categoryId);
    const updated = await prisma.inventoryCategory.update({
      where: { categoryId },
      data: {
        ...(req.body?.name ? { name: String(req.body.name).trim() } : {}),
        ...(req.body?.itemType ? { itemType: String(req.body.itemType).trim() } : {}),
        ...(req.body?.description !== undefined ? { description: String(req.body.description) } : {}),
        ...(req.body?.isActive !== undefined ? { isActive: Boolean(req.body.isActive) } : {}),
      },
    });
    res.json({ data: updated });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// ── 4. LOCATIONS ─────────────────────────────────────────────────────────────
router.get('/locations', requireInventoryView, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const locations = await prisma.inventoryLocation.findMany({
      where: { isActive: true },
      include: {
        stocks: {
          include: { item: { select: { itemId: true, name: true, sku: true, unit: true, purchasePrice: true } } },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    res.json({
      data: locations.map((loc) => ({
        ...loc,
        totalItems: loc.stocks.filter((s) => Number(s.onHandQty) > 0).length,
        totalOnHand: roundQty(loc.stocks.reduce((s, r) => s + Number(r.onHandQty || 0), 0)),
        totalReserved: roundQty(loc.stocks.reduce((s, r) => s + Number(r.reservedQty || 0), 0)),
        totalInTransit: roundQty(loc.stocks.reduce((s, r) => s + Number(r.inTransitQty || 0), 0)),
        totalValue: roundMoney(
          loc.stocks.reduce((s, r) => s + Number(r.onHandQty || 0) * Number(r.item?.purchasePrice || 0), 0)
        ),
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/locations', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const name = String(req.body?.name || '').trim();
    const code = String(req.body?.code || name.toUpperCase().replace(/[^A-Z0-9]+/g, '_')).trim();
    if (!name || !code) return res.status(400).json({ error: 'Location name is required' });
    const locationId = `LOC-${Date.now().toString(36).toUpperCase()}`;
    const created = await prisma.inventoryLocation.create({
      data: {
        locationId,
        code,
        name,
        locationType: String(req.body?.locationType || 'SHOP'),
        branchId: String(req.body?.branchId || 'BR-001'),
        address: String(req.body?.address || ''),
        isActive: true,
      },
    });
    res.status(201).json({ data: created });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// ── 5. STOCK MOVEMENTS LEDGER ────────────────────────────────────────────────
router.get('/movements', requireInventoryView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const limit = Math.min(200, Math.max(1, parseInt(String(req.query.limit || '100'), 10)));
    const itemId = String(req.query.itemId || '').trim();
    const type = String(req.query.type || '').trim();
    const locationId = String(req.query.locationId || '').trim();
    const orderId = String(req.query.orderId || '').trim();

    const where: any = {};
    if (itemId) where.itemId = itemId;
    if (type && type !== 'ALL') where.type = type;
    if (locationId && locationId !== 'ALL') where.locationId = locationId;
    if (orderId) where.referenceOrderId = orderId;

    const rows = await prisma.stockMovement.findMany({
      where,
      include: { location: true, item: { select: { sku: true, unit: true, category: true } } },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    res.json({
      data: rows.map((m) => ({
        ...m,
        quantity: Number(m.quantity),
        previousQuantity: Number(m.previousQuantity),
        newQuantity: Number(m.newQuantity),
        unitCost: m.unitCost !== null ? Number(m.unitCost) : null,
        locationName: m.location?.name || m.locationId || 'Retail Shop',
        sku: m.item?.sku || '',
        unit: m.item?.unit || '',
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ── 6. STOCK RESERVATIONS ────────────────────────────────────────────────────
router.get('/reservations', requireInventoryView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const status = String(req.query.status || '').trim();
    const orderId = String(req.query.orderId || '').trim();
    const where: any = {};
    if (status && status !== 'ALL') where.status = status;
    if (orderId) where.orderId = orderId;

    const rows = await prisma.inventoryReservation.findMany({
      where,
      include: { item: true, location: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json({
      data: rows.map((r) => ({
        ...r,
        quantity: Number(r.quantity),
        itemName: r.item?.name || r.itemId,
        itemSku: r.item?.sku || '',
        unit: r.item?.unit || '',
        locationName: r.location?.name || 'Retail Shop',
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/reservations', requireProductionConsume, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const { itemId, orderId, orderType, quantity, locationId, note, idempotencyKey, expiresAt } = req.body || {};
    const qty = roundQty(Number(quantity));
    if (!itemId || !orderId || !Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ error: 'itemId, orderId, and positive quantity are required' });
    }

    const result = await prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const dup = await tx.inventoryReservation.findUnique({ where: { idempotencyKey } });
        if (dup) return { deduplicated: true, reservation: dup };
      }

      await tx.$queryRaw`SELECT item_id FROM inventory_items WHERE item_id = ${String(itemId)} AND is_archived = 0 FOR UPDATE`;
      const item = await tx.inventoryItem.findUnique({ where: { itemId: String(itemId) } });
      if (!item) {
        const e: any = new Error('Inventory item not found');
        e.status = 404;
        throw e;
      }

      const available = roundQty(Number(item.quantity) - Number(item.reservedQty));
      if (available < qty) {
        const e: any = new Error(`Insufficient available stock to reserve (available: ${available} ${item.unit}, requested: ${qty})`);
        e.status = 400;
        throw e;
      }

      const locId = String(locationId || item.defaultLocationId || 'LOC-SHOP');
      const reservation = await tx.inventoryReservation.create({
        data: {
          reservationId: `RES-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          itemId: item.itemId,
          locationId: locId,
          orderId: String(orderId),
          orderType: String(orderType || 'SHOP'),
          quantity: qty,
          status: 'ACTIVE',
          idempotencyKey: idempotencyKey || null,
          reservedBy: req.user?.username || 'STAFF',
          note: String(note || ''),
          expiresAt: expiresAt ? new Date(expiresAt) : null,
        },
      });

      const updatedItem = await tx.inventoryItem.update({
        where: { itemId: item.itemId },
        data: { reservedQty: roundQty(Number(item.reservedQty) + qty) },
      });

      const locStock = await tx.inventoryLocationStock.findUnique({
        where: { itemId_locationId: { itemId: item.itemId, locationId: locId } },
      });
      if (locStock) {
        await tx.inventoryLocationStock.update({
          where: { id: locStock.id },
          data: { reservedQty: roundQty(Number(locStock.reservedQty) + qty) },
        });
      }

      await tx.stockMovement.create({
        data: {
          movementId: `MOV-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
          itemId: item.itemId,
          itemName: item.name,
          type: 'RESERVATION',
          quantity: qty,
          previousQuantity: Number(item.quantity),
          newQuantity: Number(item.quantity),
          locationId: locId,
          sourceDepartment: String(orderType || 'TAILORING'),
          referenceOrderId: String(orderId),
          referenceType: 'RESERVATION',
          reason: `Reserved for order ${orderId}`,
          branchId: item.branchId,
          recordedBy: req.user?.username || 'STAFF',
          note: String(note || `Reserved ${qty} ${item.unit} for ${orderId}`),
        },
      });

      await evaluateInventoryAlertTx(tx, item.itemId);
      await syncLinkedEcommerceStockTx(tx, updatedItem);
      return { deduplicated: false, reservation };
    });

    res.status(201).json({
      deduplicated: result.deduplicated,
      data: { ...result.reservation, quantity: Number(result.reservation.quantity) },
    });
  } catch (error: any) {
    res.status(error?.status || 400).json({ error: error.message });
  }
});

router.post('/reservations/:reservationId/release', requireProductionConsume, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const reservationId = String(req.params.reservationId);
    const updated = await prisma.$transaction(async (tx) => {
      const resv = await tx.inventoryReservation.findUnique({ where: { reservationId } });
      if (!resv) {
        const e: any = new Error('Reservation not found');
        e.status = 404;
        throw e;
      }
      if (resv.status !== 'ACTIVE') return resv;

      await tx.$queryRaw`SELECT item_id FROM inventory_items WHERE item_id = ${resv.itemId} FOR UPDATE`;
      const item = await tx.inventoryItem.findUnique({ where: { itemId: resv.itemId } });
      const qty = Number(resv.quantity);

      const released = await tx.inventoryReservation.update({
        where: { reservationId },
        data: { status: 'RELEASED', releasedAt: new Date() },
      });

      if (item) {
        const updatedItem = await tx.inventoryItem.update({
          where: { itemId: item.itemId },
          data: { reservedQty: roundQty(Math.max(0, Number(item.reservedQty) - qty)) },
        });
        if (resv.locationId) {
          const locStock = await tx.inventoryLocationStock.findUnique({
            where: { itemId_locationId: { itemId: item.itemId, locationId: resv.locationId } },
          });
          if (locStock) {
            await tx.inventoryLocationStock.update({
              where: { id: locStock.id },
              data: { reservedQty: roundQty(Math.max(0, Number(locStock.reservedQty) - qty)) },
            });
          }
        }
        await tx.stockMovement.create({
          data: {
            movementId: `MOV-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
            itemId: item.itemId,
            itemName: item.name,
            type: 'RESERVATION_RELEASE',
            quantity: qty,
            previousQuantity: Number(item.quantity),
            newQuantity: Number(item.quantity),
            locationId: resv.locationId || 'LOC-SHOP',
            sourceDepartment: resv.orderType,
            referenceOrderId: resv.orderId,
            referenceType: 'RESERVATION_RELEASE',
            reason: `Released reservation ${reservationId}`,
            branchId: item.branchId,
            recordedBy: req.user?.username || 'STAFF',
            note: String(req.body?.note || `Released reservation for order ${resv.orderId}`),
          },
        });
        await evaluateInventoryAlertTx(tx, item.itemId);
        await syncLinkedEcommerceStockTx(tx, updatedItem);
      }
      return released;
    });

    res.json({ data: { ...updated, quantity: Number(updated.quantity) } });
  } catch (error: any) {
    res.status(error?.status || 400).json({ error: error.message });
  }
});

// ── 7. MULTI-LOCATION STOCK TRANSFERS ────────────────────────────────────────
router.get('/transfers', requireInventoryView, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const rows = await prisma.inventoryTransfer.findMany({
      include: {
        fromLocation: true,
        toLocation: true,
        items: { include: { item: { select: { name: true, sku: true, unit: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({
      data: rows.map((t) => ({
        ...t,
        fromLocationName: t.fromLocation?.name || t.fromLocationId,
        toLocationName: t.toLocation?.name || t.toLocationId,
        items: t.items.map((ti) => ({
          ...ti,
          quantity: Number(ti.quantity),
          receivedQty: Number(ti.receivedQty),
          itemName: ti.item?.name || ti.itemId,
          sku: ti.item?.sku || '',
          unit: ti.item?.unit || '',
        })),
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/transfers', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const { fromLocationId, toLocationId, items, notes } = req.body || {};
    if (!fromLocationId || !toLocationId || fromLocationId === toLocationId) {
      return res.status(400).json({ error: 'Valid distinct fromLocationId and toLocationId are required' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'At least one transfer item is required' });
    }

    const transferId = `TRF-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const transferNumber = `TR-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;

    const created = await prisma.inventoryTransfer.create({
      data: {
        transferId,
        transferNumber,
        fromLocationId: String(fromLocationId),
        toLocationId: String(toLocationId),
        status: 'PENDING',
        requestedBy: req.user?.username || 'STAFF',
        notes: String(notes || ''),
        items: {
          create: items.map((it: any, idx: number) => ({
            id: `TRFI-${Date.now()}-${idx}`,
            itemId: String(it.itemId),
            quantity: roundQty(Math.max(0.001, Number(it.quantity))),
          })),
        },
      },
      include: { fromLocation: true, toLocation: true, items: { include: { item: true } } },
    });

    res.status(201).json({ data: created });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/transfers/:transferId/approve', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const transferId = String(req.params.transferId);

    const updated = await prisma.$transaction(async (tx) => {
      const trf = await tx.inventoryTransfer.findUnique({
        where: { transferId },
        include: { items: { include: { item: true } } },
      });
      if (!trf) {
        const e: any = new Error('Transfer not found');
        e.status = 404;
        throw e;
      }
      if (trf.status !== 'PENDING') {
        const e: any = new Error(`Transfer cannot be approved from status ${trf.status}`);
        e.status = 400;
        throw e;
      }

      for (const line of trf.items) {
        const qty = Number(line.quantity);
        const fromStock = await tx.inventoryLocationStock.findUnique({
          where: { itemId_locationId: { itemId: line.itemId, locationId: trf.fromLocationId } },
        });
        const availableAtSource = fromStock ? Number(fromStock.onHandQty) - Number(fromStock.reservedQty) : 0;
        if (availableAtSource < qty) {
          const e: any = new Error(
            `Insufficient stock at source location for ${line.item.name} (available: ${availableAtSource}, requested: ${qty})`
          );
          e.status = 400;
          throw e;
        }

        // Deduct from source location and place into destination inTransitQty (no duplicate total stock!)
        await tx.inventoryLocationStock.update({
          where: { id: fromStock!.id },
          data: { onHandQty: roundQty(Number(fromStock!.onHandQty) - qty) },
        });

        const toStock = await tx.inventoryLocationStock.findUnique({
          where: { itemId_locationId: { itemId: line.itemId, locationId: trf.toLocationId } },
        });
        if (toStock) {
          await tx.inventoryLocationStock.update({
            where: { id: toStock.id },
            data: { inTransitQty: roundQty(Number(toStock.inTransitQty) + qty) },
          });
        } else {
          await tx.inventoryLocationStock.create({
            data: {
              id: `LS-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
              itemId: line.itemId,
              locationId: trf.toLocationId,
              onHandQty: 0,
              reservedQty: 0,
              inTransitQty: qty,
            },
          });
        }

        await tx.stockMovement.create({
          data: {
            movementId: `MOV-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
            itemId: line.itemId,
            itemName: line.item.name,
            type: 'TRANSFER_OUT',
            quantity: qty,
            previousQuantity: Number(line.item.quantity),
            newQuantity: Number(line.item.quantity),
            locationId: trf.fromLocationId,
            sourceDepartment: 'TRANSFER',
            referenceOrderId: trf.transferNumber,
            referenceType: 'TRANSFER',
            reason: `Transfer ${trf.transferNumber} dispatched to ${trf.toLocationId}`,
            branchId: line.item.branchId,
            recordedBy: req.user?.username || 'STAFF',
            note: `In-transit transfer ${trf.transferNumber}`,
          },
        });
      }

      return tx.inventoryTransfer.update({
        where: { transferId },
        data: { status: 'IN_TRANSIT', approvedBy: req.user?.username || 'STAFF', approvedAt: new Date() },
      });
    });

    res.json({ data: updated });
  } catch (error: any) {
    res.status(error?.status || 400).json({ error: error.message });
  }
});

router.post('/transfers/:transferId/receive', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const transferId = String(req.params.transferId);

    const updated = await prisma.$transaction(async (tx) => {
      const trf = await tx.inventoryTransfer.findUnique({
        where: { transferId },
        include: { items: { include: { item: true } } },
      });
      if (!trf) {
        const e: any = new Error('Transfer not found');
        e.status = 404;
        throw e;
      }
      if (trf.status !== 'IN_TRANSIT') {
        const e: any = new Error(`Transfer must be IN_TRANSIT before receiving (current: ${trf.status})`);
        e.status = 400;
        throw e;
      }

      for (const line of trf.items) {
        const qty = Number(line.quantity);
        const toStock = await tx.inventoryLocationStock.findUnique({
          where: { itemId_locationId: { itemId: line.itemId, locationId: trf.toLocationId } },
        });
        if (toStock) {
          await tx.inventoryLocationStock.update({
            where: { id: toStock.id },
            data: {
              onHandQty: roundQty(Number(toStock.onHandQty) + qty),
              inTransitQty: roundQty(Math.max(0, Number(toStock.inTransitQty) - qty)),
            },
          });
        }
        await tx.inventoryTransferItem.update({
          where: { id: line.id },
          data: { receivedQty: qty },
        });
        await tx.stockMovement.create({
          data: {
            movementId: `MOV-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
            itemId: line.itemId,
            itemName: line.item.name,
            type: 'TRANSFER_IN',
            quantity: qty,
            previousQuantity: Number(line.item.quantity),
            newQuantity: Number(line.item.quantity),
            locationId: trf.toLocationId,
            sourceDepartment: 'TRANSFER',
            referenceOrderId: trf.transferNumber,
            referenceType: 'TRANSFER',
            reason: `Transfer ${trf.transferNumber} received at ${trf.toLocationId}`,
            branchId: line.item.branchId,
            recordedBy: req.user?.username || 'STAFF',
            note: `Received transfer ${trf.transferNumber}`,
          },
        });
      }

      return tx.inventoryTransfer.update({
        where: { transferId },
        data: { status: 'RECEIVED', receivedBy: req.user?.username || 'STAFF', receivedAt: new Date() },
      });
    });

    res.json({ data: updated });
  } catch (error: any) {
    res.status(error?.status || 400).json({ error: error.message });
  }
});

// ── 8. MATERIAL REQUIREMENTS (BOM) ───────────────────────────────────────────
router.get('/bom', requireInventoryView, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const boms = await prisma.inventoryBom.findMany({
      where: { isActive: true },
      include: { items: { include: { item: { select: { itemId: true, name: true, sku: true, quantity: true, reservedQty: true, unit: true } } } } },
      orderBy: { garmentType: 'asc' },
    });
    res.json({
      data: boms.map((b) => ({
        ...b,
        items: b.items.map((bi) => ({
          ...bi,
          defaultQty: Number(bi.defaultQty),
          availableStock: bi.item ? roundQty(Math.max(0, Number(bi.item.quantity) - Number(bi.item.reservedQty))) : null,
        })),
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/bom', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const { garmentType, name, designTag, sizeHint, notes, items } = req.body || {};
    if (!garmentType || !name || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'garmentType, name, and at least one BOM item are required' });
    }
    const bomId = `BOM-${String(garmentType).toUpperCase().slice(0, 10)}-${Date.now().toString(36).toUpperCase()}`;
    const created = await prisma.inventoryBom.create({
      data: {
        bomId,
        garmentType: String(garmentType).toUpperCase().trim(),
        name: String(name).trim(),
        designTag: String(designTag || 'STANDARD').trim(),
        sizeHint: String(sizeHint || 'STANDARD').trim(),
        notes: String(notes || ''),
        isActive: true,
        items: {
          create: items.map((it: any, idx: number) => ({
            id: `BOMI-${Date.now()}-${idx}`,
            itemId: it.itemId ? String(it.itemId) : null,
            materialLabel: String(it.materialLabel || 'Material').trim(),
            materialCategory: String(it.materialCategory || 'Fabrics').trim(),
            defaultQty: roundQty(Math.max(0.01, Number(it.defaultQty || 1))),
            unit: String(it.unit || 'Metre').trim(),
            isOptional: Boolean(it.isOptional),
            notes: String(it.notes || ''),
          })),
        },
      },
      include: { items: true },
    });
    res.status(201).json({ data: created });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/bom/calculate', requireInventoryView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const garmentType = String(req.body?.garmentType || 'BLOUSE').toUpperCase().trim();
    const quantity = Math.max(1, Number(req.body?.quantity) || 1);
    const hasLining = req.body?.hasLining !== false;
    const sizeMultiplier = Number(req.body?.sizeMultiplier) || 1;

    const bom = await prisma.inventoryBom.findFirst({
      where: { garmentType, isActive: true },
      include: { items: { include: { item: true } } },
    });
    if (!bom) {
      return res.json({ garmentType, quantity, estimatedOnly: true, requirements: [], shortages: [] });
    }

    const requirements = [];
    const shortages = [];

    for (const bi of bom.items) {
      if (!hasLining && bi.materialCategory.toLowerCase() === 'lining') continue;
      const estimatedQty = roundQty(Number(bi.defaultQty) * quantity * (bi.unit === 'Metre' ? sizeMultiplier : 1));

      // Check linked item or best matching active item in category
      let matchedItem = bi.item;
      if (!matchedItem) {
        matchedItem = await prisma.inventoryItem.findFirst({
          where: { category: bi.materialCategory, isArchived: false, isActive: true },
          orderBy: { quantity: 'desc' },
        });
      }

      const availableStock = matchedItem
        ? roundQty(Math.max(0, Number(matchedItem.quantity) - Number(matchedItem.reservedQty)))
        : 0;
      const shortageQty = roundQty(Math.max(0, estimatedQty - availableStock));

      const row = {
        materialLabel: bi.materialLabel,
        materialCategory: bi.materialCategory,
        unit: bi.unit,
        estimatedQty,
        matchedItemId: matchedItem?.itemId || null,
        matchedItemName: matchedItem?.name || null,
        availableStock,
        shortageQty,
        status: shortageQty > 0 ? 'SHORTAGE' : 'AVAILABLE',
      };
      requirements.push(row);
      if (shortageQty > 0) shortages.push(row);
    }

    res.json({
      bomId: bom.bomId,
      bomName: bom.name,
      garmentType,
      quantity,
      estimatedOnly: true, // Strictly read-only estimate; never deducts stock automatically
      requirements,
      shortages,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ── 9. ACTUAL MATERIAL CONSUMPTION, ISSUE, RETURN & WASTAGE ──────────────────
router.get('/consumption', requireInventoryView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const orderId = String(req.query.orderId || '').trim();
    const department = String(req.query.department || '').trim();
    const where: any = {};
    if (orderId) where.orderId = orderId;
    if (department && department !== 'ALL') where.department = department;

    const rows = await prisma.inventoryConsumption.findMany({
      where,
      include: { item: { select: { name: true, sku: true, unit: true, category: true } }, location: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json({
      data: rows.map((c) => ({
        ...c,
        issuedQty: Number(c.issuedQty),
        returnedQty: Number(c.returnedQty),
        wastageQty: Number(c.wastageQty),
        netConsumedQty: Number(c.netConsumedQty),
        itemName: c.item?.name || c.itemId,
        sku: c.item?.sku || '',
        unit: c.item?.unit || '',
        locationName: c.location?.name || 'Retail Shop',
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/consumption', requireProductionConsume, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const {
      orderId,
      orderType,
      department,
      itemId,
      locationId,
      issuedQty,
      returnedQty,
      wastageQty,
      note,
      idempotencyKey,
    } = req.body || {};

    if (!orderId || !itemId) {
      return res.status(400).json({ error: 'orderId and itemId are required' });
    }
    const issued = Math.max(0, roundQty(Number(issuedQty) || 0));
    const returned = Math.max(0, roundQty(Number(returnedQty) || 0));
    const wastage = Math.max(0, roundQty(Number(wastageQty) || 0));
    if (issued === 0 && returned === 0 && wastage === 0) {
      return res.status(400).json({ error: 'At least one of issuedQty, returnedQty, or wastageQty must be > 0' });
    }
    const netConsumed = roundQty(Math.max(0, issued - returned));

    if (idempotencyKey) {
      const existing = await prisma.inventoryConsumption.findUnique({ where: { idempotencyKey } });
      if (existing) {
        return res.json({
          deduplicated: true,
          data: {
            ...existing,
            issuedQty: Number(existing.issuedQty),
            returnedQty: Number(existing.returnedQty),
            wastageQty: Number(existing.wastageQty),
            netConsumedQty: Number(existing.netConsumedQty),
          },
        });
      }
    }

    const recordedBy = req.user?.username || 'STAFF';
    const dept = String(department || 'CUTTING').toUpperCase();

    // Record actual ledger movements: issued deducts, returned restores, wastage recorded separately
    if (issued > 0) {
      await recordStockOperation({
        itemId: String(itemId),
        type: 'CONSUMPTION',
        quantity: issued,
        locationId: locationId ? String(locationId) : undefined,
        sourceDepartment: dept,
        referenceOrderId: String(orderId),
        referenceType: String(orderType || 'TAILORING_ORDER'),
        idempotencyKey: idempotencyKey ? `${idempotencyKey}:ISSUE` : undefined,
        reason: `Issued to ${dept} for Order ${orderId}`,
        note: String(note || ''),
        recordedBy,
      });
    }
    if (returned > 0) {
      await recordStockOperation({
        itemId: String(itemId),
        type: 'RETURN',
        quantity: returned,
        locationId: locationId ? String(locationId) : undefined,
        sourceDepartment: dept,
        referenceOrderId: String(orderId),
        referenceType: String(orderType || 'TAILORING_ORDER'),
        idempotencyKey: idempotencyKey ? `${idempotencyKey}:RETURN` : undefined,
        reason: `Unused material returned from ${dept} for Order ${orderId}`,
        note: String(note || ''),
        recordedBy,
      });
    }
    if (wastage > 0 && issued === 0) {
      // Standalone wastage deduction (when not already included inside issuedQty)
      await recordStockOperation({
        itemId: String(itemId),
        type: 'WASTAGE',
        quantity: wastage,
        locationId: locationId ? String(locationId) : undefined,
        sourceDepartment: dept,
        referenceOrderId: String(orderId),
        referenceType: String(orderType || 'TAILORING_ORDER'),
        idempotencyKey: idempotencyKey ? `${idempotencyKey}:WASTE` : undefined,
        reason: `Wastage logged in ${dept} for Order ${orderId}`,
        note: String(note || ''),
        recordedBy,
      });
    }

    const record = await prisma.inventoryConsumption.create({
      data: {
        consumptionId: `CON-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        orderId: String(orderId),
        orderType: String(orderType || 'SHOP'),
        department: dept,
        itemId: String(itemId),
        locationId: locationId ? String(locationId) : 'LOC-SHOP',
        issuedQty: issued,
        returnedQty: returned,
        wastageQty: wastage,
        netConsumedQty: netConsumed,
        staffName: recordedBy,
        idempotencyKey: idempotencyKey || null,
        note: String(note || ''),
      },
    });

    res.status(201).json({
      deduplicated: false,
      data: {
        ...record,
        issuedQty: Number(record.issuedQty),
        returnedQty: Number(record.returnedQty),
        wastageQty: Number(record.wastageQty),
        netConsumedQty: Number(record.netConsumedQty),
      },
    });
  } catch (error: any) {
    res.status(error?.status || 400).json({ error: error.message });
  }
});

// ── 10. SUPPLIERS & PURCHASE ORDERS ──────────────────────────────────────────
router.get('/suppliers', requireInventoryView, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const suppliers = await prisma.inventorySupplier.findMany({
      include: {
        _count: { select: { items: true, purchaseOrders: true } },
      },
      orderBy: { name: 'asc' },
    });
    res.json({
      data: suppliers.map((s) => ({
        ...s,
        rating: Number(s.rating),
        itemCount: s._count.items,
        poCount: s._count.purchaseOrders,
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/suppliers', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const b = req.body || {};
    const name = String(b.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Supplier name is required' });
    const supplierId = `SUP-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 100)}`;
    const created = await prisma.inventorySupplier.create({
      data: {
        supplierId,
        name,
        contactName: String(b.contactName || ''),
        phone: String(b.phone || ''),
        email: String(b.email || ''),
        gstNumber: String(b.gstNumber || ''),
        address: String(b.address || ''),
        paymentTerms: String(b.paymentTerms || ''),
        leadTimeDays: Math.max(0, Number(b.leadTimeDays) || 3),
        rating: Math.min(5, Math.max(1, Number(b.rating) || 5)),
        notes: String(b.notes || ''),
        isActive: true,
      },
    });
    res.status(201).json({ data: { ...created, rating: Number(created.rating) } });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.get('/purchase-orders', requireInventoryView, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const pos = await prisma.inventoryPurchaseOrder.findMany({
      include: {
        supplier: true,
        items: { include: { item: { select: { name: true, sku: true, unit: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({
      data: pos.map((po) => ({
        ...po,
        supplierName: po.supplier?.name || po.supplierId,
        subtotal: Number(po.subtotal),
        taxAmount: Number(po.taxAmount),
        totalAmount: Number(po.totalAmount),
        items: po.items.map((it) => ({
          ...it,
          itemName: it.item?.name || it.itemId,
          sku: it.item?.sku || '',
          unit: it.item?.unit || '',
          orderedQty: Number(it.orderedQty),
          receivedQty: Number(it.receivedQty),
          acceptedQty: Number(it.acceptedQty),
          rejectedQty: Number(it.rejectedQty),
          unitCost: Number(it.unitCost),
          lineTotal: Number(it.lineTotal),
        })),
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/purchase-orders', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const { supplierId, destinationLocId, status, expectedDate, supplierInvoiceRef, taxAmount, notes, items } = req.body || {};
    if (!supplierId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'supplierId and at least one line item are required' });
    }
    let subtotal = 0;
    const prepared = items.map((it: any, idx: number) => {
      const orderedQty = roundQty(Math.max(0.001, Number(it.orderedQty)));
      const unitCost = roundMoney(Math.max(0, Number(it.unitCost) || 0));
      const lineTotal = roundMoney(orderedQty * unitCost);
      subtotal += lineTotal;
      return {
        id: `POI-${Date.now()}-${idx}`,
        itemId: String(it.itemId),
        orderedQty,
        unitCost,
        lineTotal,
      };
    });
    const tax = roundMoney(Math.max(0, Number(taxAmount) || 0));
    const totalAmount = roundMoney(subtotal + tax);
    const poId = `PO-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const poNumber = `GCG-PO-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;

    const created = await prisma.inventoryPurchaseOrder.create({
      data: {
        poId,
        poNumber,
        supplierId: String(supplierId),
        destinationLocId: String(destinationLocId || 'LOC-SHOP'),
        status: status === 'APPROVED' ? 'APPROVED' : 'REQUISITION',
        supplierInvoiceRef: String(supplierInvoiceRef || ''),
        subtotal: roundMoney(subtotal),
        taxAmount: tax,
        totalAmount,
        expectedDate: String(expectedDate || ''),
        createdBy: req.user?.username || 'STAFF',
        approvedBy: status === 'APPROVED' ? req.user?.username || 'STAFF' : null,
        approvedAt: status === 'APPROVED' ? new Date() : null,
        notes: String(notes || ''),
        items: { create: prepared },
      },
      include: { supplier: true, items: { include: { item: true } } },
    });

    res.status(201).json({
      data: {
        ...created,
        subtotal: Number(created.subtotal),
        taxAmount: Number(created.taxAmount),
        totalAmount: Number(created.totalAmount),
      },
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/purchase-orders/:poId/approve', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const poId = String(req.params.poId);
    const updated = await prisma.inventoryPurchaseOrder.update({
      where: { poId },
      data: { status: 'APPROVED', approvedBy: req.user?.username || 'STAFF', approvedAt: new Date() },
    });
    res.json({ data: updated });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/purchase-orders/:poId/receive', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const poId = String(req.params.poId);
    const { supplierInvoiceRef, locationId, lines, note } = req.body || {};

    const po = await prisma.inventoryPurchaseOrder.findUnique({
      where: { poId },
      include: { items: true },
    });
    if (!po) return res.status(404).json({ error: 'Purchase order not found' });
    if (po.status === 'CANCELLED' || po.status === 'RECEIVED') {
      return res.status(400).json({ error: `Cannot receive PO in status ${po.status}` });
    }

    const receiveLines = Array.isArray(lines) && lines.length > 0
      ? lines
      : po.items.map((it) => ({
          lineId: it.id,
          itemId: it.itemId,
          acceptedQty: Math.max(0, Number(it.orderedQty) - Number(it.receivedQty)),
          rejectedQty: 0,
        }));

    const targetLoc = String(locationId || po.destinationLocId || 'LOC-SHOP');
    const recordedBy = req.user?.username || 'STAFF';

    for (const rl of receiveLines) {
      const poItem = po.items.find((i) => i.id === rl.lineId || i.itemId === rl.itemId);
      if (!poItem) continue;
      const accepted = Math.max(0, roundQty(Number(rl.acceptedQty) || 0));
      const rejected = Math.max(0, roundQty(Number(rl.rejectedQty) || 0));
      if (accepted === 0 && rejected === 0) continue;

      await prisma.inventoryPurchaseOrderItem.update({
        where: { id: poItem.id },
        data: {
          receivedQty: roundQty(Number(poItem.receivedQty) + accepted + rejected),
          acceptedQty: roundQty(Number(poItem.acceptedQty) + accepted),
          rejectedQty: roundQty(Number(poItem.rejectedQty) + rejected),
        },
      });

      if (accepted > 0) {
        await recordStockOperation({
          itemId: poItem.itemId,
          type: 'RECEIVED',
          quantity: accepted,
          locationId: targetLoc,
          sourceDepartment: 'PURCHASING',
          referenceOrderId: po.poNumber,
          referenceType: 'PURCHASE_ORDER',
          unitCost: Number(poItem.unitCost || 0),
          reason: `PO ${po.poNumber} Receipt${supplierInvoiceRef ? ` (Inv: ${supplierInvoiceRef})` : ''}`,
          note: String(note || `Received ${accepted} accepted, ${rejected} rejected from ${po.poNumber}`),
          recordedBy,
        });
      }
    }

    const refreshedItems = await prisma.inventoryPurchaseOrderItem.findMany({ where: { poId } });
    const allReceived = refreshedItems.every((i) => Number(i.receivedQty) >= Number(i.orderedQty));
    const anyReceived = refreshedItems.some((i) => Number(i.receivedQty) > 0);
    const nextStatus = allReceived ? 'RECEIVED' : anyReceived ? 'PARTIALLY_RECEIVED' : po.status;

    const updatedPo = await prisma.inventoryPurchaseOrder.update({
      where: { poId },
      data: {
        status: nextStatus,
        ...(supplierInvoiceRef ? { supplierInvoiceRef: String(supplierInvoiceRef) } : {}),
        ...(allReceived ? { receivedAt: new Date() } : {}),
      },
      include: { supplier: true, items: { include: { item: true } } },
    });

    res.json({
      data: {
        ...updatedPo,
        subtotal: Number(updatedPo.subtotal),
        taxAmount: Number(updatedPo.taxAmount),
        totalAmount: Number(updatedPo.totalAmount),
      },
    });
  } catch (error: any) {
    res.status(error?.status || 400).json({ error: error.message });
  }
});

// ── 11. LOW STOCK ALERTS ─────────────────────────────────────────────────────
router.get('/alerts', requireInventoryView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const status = String(req.query.status || 'OPEN').trim();
    const where: any = status === 'ALL' ? {} : { status: status === 'ACTIVE' ? { in: ['OPEN', 'ACKNOWLEDGED'] } : status };
    const alerts = await prisma.inventoryAlert.findMany({
      where,
      include: { item: { include: { supplier: true } } },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });
    res.json({
      data: alerts.map((a) => ({
        ...a,
        availableQty: Number(a.availableQty),
        thresholdQty: Number(a.thresholdQty),
        suggestedReorderQty: Number(a.suggestedReorderQty),
        itemName: a.item?.name || a.itemId,
        sku: a.item?.sku || '',
        unit: a.item?.unit || '',
        category: a.item?.category || '',
        supplierId: a.item?.supplierId || null,
        supplierName: a.item?.supplier?.name || null,
        purchasePrice: Number(a.item?.purchasePrice || 0),
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/alerts/:alertId/acknowledge', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const updated = await prisma.inventoryAlert.update({
      where: { alertId: String(req.params.alertId) },
      data: { status: 'ACKNOWLEDGED', acknowledgedBy: req.user?.username || 'STAFF', acknowledgedAt: new Date() },
    });
    res.json({ data: updated });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// ── 12. INVENTORY REPORTS (All 13 reports from real DB records) ──────────────
router.get('/reports/:type', requireInventoryView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const type = String(req.params.type || 'stock-summary').toLowerCase();

    if (type === 'stock-summary' || type === 'valuation' || type === 'low-stock') {
      const items = await prisma.inventoryItem.findMany({
        where: { isArchived: false },
        include: { supplier: true, defaultLocation: true, locationStocks: { include: { location: true } } },
        orderBy: { name: 'asc' },
      });
      let rows = items.map(serializeInventoryItem);
      if (type === 'low-stock') {
        rows = rows.filter((r) => ['OUT_OF_STOCK', 'CRITICAL', 'LOW_STOCK'].includes(r.stockStatus));
      }
      const totalPurchaseValue = roundMoney(rows.reduce((s, r) => s + r.stockValue, 0));
      const totalRetailValue = roundMoney(rows.reduce((s, r) => s + r.retailValue, 0));
      return res.json({ type, count: rows.length, totalPurchaseValue, totalRetailValue, data: rows });
    }

    if (type === 'movements') {
      const rows = await prisma.stockMovement.findMany({
        include: { location: true },
        orderBy: { createdAt: 'desc' },
        take: 300,
      });
      return res.json({
        type,
        count: rows.length,
        data: rows.map((m) => ({
          ...m,
          quantity: Number(m.quantity),
          previousQuantity: Number(m.previousQuantity),
          newQuantity: Number(m.newQuantity),
          locationName: m.location?.name || m.locationId || 'Retail Shop',
        })),
      });
    }

    if (type === 'location-wise') {
      const locs = await prisma.inventoryLocation.findMany({
        where: { isActive: true },
        include: { stocks: { include: { item: true } } },
      });
      const data = locs.map((l) => ({
        locationId: l.locationId,
        code: l.code,
        name: l.name,
        skuCount: l.stocks.filter((s) => Number(s.onHandQty) > 0).length,
        totalOnHand: roundQty(l.stocks.reduce((s, r) => s + Number(r.onHandQty), 0)),
        totalReserved: roundQty(l.stocks.reduce((s, r) => s + Number(r.reservedQty), 0)),
        totalInTransit: roundQty(l.stocks.reduce((s, r) => s + Number(r.inTransitQty), 0)),
        valuation: roundMoney(l.stocks.reduce((s, r) => s + Number(r.onHandQty) * Number(r.item?.purchasePrice || 0), 0)),
      }));
      return res.json({ type, count: data.length, data });
    }

    if (type === 'consumption' || type === 'wastage') {
      const rows = await prisma.inventoryConsumption.findMany({
        where: type === 'wastage' ? { wastageQty: { gt: 0 } } : {},
        include: { item: { select: { name: true, sku: true, unit: true, purchasePrice: true } } },
        orderBy: { createdAt: 'desc' },
        take: 300,
      });
      const data = rows.map((c) => ({
        ...c,
        itemName: c.item?.name || c.itemId,
        sku: c.item?.sku || '',
        unit: c.item?.unit || '',
        issuedQty: Number(c.issuedQty),
        returnedQty: Number(c.returnedQty),
        wastageQty: Number(c.wastageQty),
        netConsumedQty: Number(c.netConsumedQty),
        wastageCost: roundMoney(Number(c.wastageQty) * Number(c.item?.purchasePrice || 0)),
      }));
      return res.json({ type, count: data.length, data });
    }

    if (type === 'purchases' || type === 'supplier-performance') {
      const pos = await prisma.inventoryPurchaseOrder.findMany({
        include: { supplier: true, items: true },
        orderBy: { createdAt: 'desc' },
        take: 200,
      });
      if (type === 'purchases') {
        return res.json({
          type,
          count: pos.length,
          totalSpend: roundMoney(pos.reduce((s, p) => s + Number(p.totalAmount), 0)),
          data: pos.map((p) => ({
            poNumber: p.poNumber,
            supplierName: p.supplier?.name || p.supplierId,
            status: p.status,
            totalAmount: Number(p.totalAmount),
            supplierInvoiceRef: p.supplierInvoiceRef,
            createdAt: p.createdAt,
          })),
        });
      }
      const bySup = new Map<string, any>();
      for (const po of pos) {
        const key = po.supplierId;
        const cur = bySup.get(key) || {
          supplierId: key,
          supplierName: po.supplier?.name || key,
          poCount: 0,
          receivedCount: 0,
          totalSpend: 0,
          acceptedQty: 0,
          rejectedQty: 0,
        };
        cur.poCount++;
        if (po.status === 'RECEIVED') cur.receivedCount++;
        cur.totalSpend = roundMoney(cur.totalSpend + Number(po.totalAmount));
        for (const it of po.items) {
          cur.acceptedQty = roundQty(cur.acceptedQty + Number(it.acceptedQty));
          cur.rejectedQty = roundQty(cur.rejectedQty + Number(it.rejectedQty));
        }
        bySup.set(key, cur);
      }
      const data = Array.from(bySup.values());
      return res.json({ type, count: data.length, data });
    }

    if (type === 'fast-moving' || type === 'slow-moving' || type === 'dead-stock') {
      const since = new Date(Date.now() - 60 * 86400 * 1000);
      const [items, movs] = await Promise.all([
        prisma.inventoryItem.findMany({ where: { isArchived: false } }),
        prisma.stockMovement.findMany({
          where: { createdAt: { gte: since }, type: { in: ['ISSUED', 'CONSUMPTION', 'SALE'] } },
        }),
      ]);
      const usageMap = new Map<string, number>();
      for (const m of movs) {
        usageMap.set(m.itemId, roundQty((usageMap.get(m.itemId) || 0) + Number(m.quantity)));
      }
      let rows = items.map((it) => ({
        itemId: it.itemId,
        sku: it.sku || '',
        name: it.name,
        category: it.category,
        unit: it.unit,
        onHand: Number(it.quantity),
        outflow60d: usageMap.get(it.itemId) || 0,
        stockValue: roundMoney(Number(it.quantity) * Number(it.purchasePrice || 0)),
      }));
      if (type === 'dead-stock') rows = rows.filter((r) => r.onHand > 0 && r.outflow60d === 0);
      else if (type === 'fast-moving') rows = rows.filter((r) => r.outflow60d > 0).sort((a, b) => b.outflow60d - a.outflow60d);
      else rows = rows.sort((a, b) => a.outflow60d - b.outflow60d);
      return res.json({ type, count: rows.length, data: rows });
    }

    res.status(400).json({ error: `Unknown report type: ${type}` });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ── 13. SETTINGS (UNITS, CONVERSIONS & DEFAULTS) ─────────────────────────────
router.get('/settings', requireInventoryView, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const [unitsRow, cfgRow] = await Promise.all([
      prisma.siteContent.findUnique({ where: { key: INVENTORY_UNITS_SETTING_KEY } }),
      prisma.siteContent.findUnique({ where: { key: INVENTORY_SETTINGS_KEY } }),
    ]);
    const units = Array.isArray(unitsRow?.dataJson) && unitsRow!.dataJson.length > 0
      ? unitsRow!.dataJson
      : DEFAULT_INVENTORY_UNITS;
    const settings = cfgRow?.dataJson && typeof cfgRow.dataJson === 'object'
      ? cfgRow.dataJson
      : { defaultLocationId: 'LOC-SHOP', autoCreateAlerts: true, preventNegativeStock: true, autoSyncEcommerce: true };
    res.json({ units, settings });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/settings', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const { units, settings } = req.body || {};
    if (Array.isArray(units)) {
      await prisma.siteContent.upsert({
        where: { key: INVENTORY_UNITS_SETTING_KEY },
        update: { dataJson: units as any, updatedBy: req.user?.username || 'STAFF' },
        create: { key: INVENTORY_UNITS_SETTING_KEY, section: 'INVENTORY_SETTINGS', title: 'Inventory Units', dataJson: units as any, updatedBy: req.user?.username || 'STAFF' },
      });
    }
    if (settings && typeof settings === 'object') {
      await prisma.siteContent.upsert({
        where: { key: INVENTORY_SETTINGS_KEY },
        update: { dataJson: settings as any, updatedBy: req.user?.username || 'STAFF' },
        create: { key: INVENTORY_SETTINGS_KEY, section: 'INVENTORY_SETTINGS', title: 'Inventory Settings', dataJson: settings as any, updatedBy: req.user?.username || 'STAFF' },
      });
    }
    res.json({ ok: true });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/convert-unit', requireInventoryView, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const { quantity, fromUnit, toUnit } = req.body || {};
    const unitsRow = await prisma.siteContent.findUnique({ where: { key: INVENTORY_UNITS_SETTING_KEY } });
    const units = Array.isArray(unitsRow?.dataJson) ? (unitsRow!.dataJson as any) : DEFAULT_INVENTORY_UNITS;
    const converted = convertUnitQty(Number(quantity), String(fromUnit || ''), String(toUnit || ''), units);
    if (converted === null) {
      return res.status(400).json({ error: `Cannot convert between ${fromUnit} and ${toUnit}` });
    }
    res.json({ quantity: Number(quantity), fromUnit, toUnit, converted });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// ── 14. E-COMMERCE READY-MADE SYNC ───────────────────────────────────────────
router.post('/sync-ecommerce', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await syncEcommerceProductsToInventory(req.user?.username || 'STAFF');
    await writeInventoryAudit(req, 'ECOMMERCE_SYNC', 'INVENTORY_ECOMMERCE_SYNC', result);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ── 15. LEGACY MIGRATE ENDPOINT (Preserved) ──────────────────────────────────
router.post('/migrate', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ensureInventoryDefaults();
    const prisma = getPrisma();
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    let imported = 0;
    let skipped = 0;
    for (const raw of items) {
      const itemId = String(raw.id || raw.itemId || '').trim();
      if (!itemId || !raw.name) {
        skipped++;
        continue;
      }
      const exists = await prisma.inventoryItem.findUnique({ where: { itemId }, select: { itemId: true } });
      if (exists) {
        skipped++;
        continue;
      }
      await prisma.inventoryItem.create({
        data: {
          itemId,
          sku: itemId,
          barcode: itemId,
          qrCode: `GCG-INV:${itemId}`,
          name: String(raw.name),
          category: String(raw.category || 'Custom materials'),
          unit: String(raw.unit || 'Piece'),
          quantity: Math.max(0, Number(raw.quantity) || 0),
          minStock: Math.max(0, Number(raw.minStock) || 10),
          defaultLocationId: 'LOC-SHOP',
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

// ── 16. ITEM-SPECIFIC ROUTES (Must come AFTER static sub-paths) ──────────────
router.post('/:itemId/movement', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const b = req.body || {};
    const validTypes: StockMovementType[] = [
      'RECEIVED',
      'ISSUED',
      'ADJUSTMENT',
      'CONSUMPTION',
      'RETURN',
      'DAMAGED',
      'WASTAGE',
      'CORRECTION',
      'SALE',
      'SALE_CANCEL',
    ];
    const type = String(b.type || '').toUpperCase() as StockMovementType;
    if (!validTypes.includes(type)) {
      return res.status(400).json({ error: `Invalid movement type "${b.type}"` });
    }
    const result = await recordStockOperation({
      itemId: String(req.params.itemId),
      type,
      quantity: Number(b.quantity),
      direction: b.direction,
      locationId: b.locationId ? String(b.locationId) : undefined,
      sourceDepartment: b.sourceDepartment ? String(b.sourceDepartment) : 'SHOP_INVENTORY',
      referenceOrderId: b.referenceOrderId ? String(b.referenceOrderId) : undefined,
      referenceType: b.referenceType ? String(b.referenceType) : undefined,
      idempotencyKey: b.idempotencyKey ? String(b.idempotencyKey) : undefined,
      unitCost: b.unitCost !== undefined ? Number(b.unitCost) : undefined,
      reason: b.reason ? String(b.reason) : undefined,
      note: b.note ? String(b.note) : undefined,
      recordedBy: req.user?.username || 'STAFF',
    });

    await writeInventoryAudit(req, String(req.params.itemId), 'INVENTORY_MOVEMENT', {
      type,
      quantity: Number(b.quantity),
      deduplicated: result.deduplicated,
      previousQuantity: result.movement.previousQuantity,
      newQuantity: result.movement.newQuantity,
    });

    res.json(result);
  } catch (error: any) {
    res.status(error?.status || 400).json({ error: error.message });
  }
});

router.put('/:itemId', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const itemId = String(req.params.itemId);
    const existing = await prisma.inventoryItem.findFirst({ where: { itemId, isArchived: false } });
    if (!existing) return res.status(404).json({ error: 'Inventory item not found' });

    const b = req.body || {};
    if (b.sku && b.sku !== existing.sku) {
      const dup = await prisma.inventoryItem.findFirst({ where: { sku: String(b.sku).trim(), isArchived: false, NOT: { itemId } } });
      if (dup) return res.status(409).json({ error: `SKU "${b.sku}" is already used by ${dup.itemId}` });
    }
    if (b.barcode && b.barcode !== existing.barcode) {
      const dup = await prisma.inventoryItem.findFirst({ where: { barcode: String(b.barcode).trim(), isArchived: false, NOT: { itemId } } });
      if (dup) return res.status(409).json({ error: `Barcode "${b.barcode}" is already used by ${dup.itemId}` });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.update({
        where: { itemId },
        data: {
          ...(b.name !== undefined && { name: String(b.name).trim() }),
          ...(b.sku !== undefined && { sku: String(b.sku).trim() || null }),
          ...(b.barcode !== undefined && { barcode: String(b.barcode).trim() || null }),
          ...(b.qrCode !== undefined && { qrCode: String(b.qrCode).trim() || null }),
          ...(b.category !== undefined && { category: String(b.category).trim() }),
          ...(b.subcategory !== undefined && { subcategory: b.subcategory ? String(b.subcategory).trim() : null }),
          ...(b.description !== undefined && { description: String(b.description) }),
          ...(b.brand !== undefined && { brand: b.brand ? String(b.brand).trim() : null }),
          ...(b.materialComposition !== undefined && { materialComposition: b.materialComposition ? String(b.materialComposition).trim() : null }),
          ...(b.color !== undefined && { color: b.color ? String(b.color).trim() : null }),
          ...(b.size !== undefined && { size: b.size ? String(b.size).trim() : null }),
          ...(b.pattern !== undefined && { pattern: b.pattern ? String(b.pattern).trim() : null }),
          ...(b.supplierId !== undefined && { supplierId: b.supplierId ? String(b.supplierId).trim() : null }),
          ...(b.purchasePrice !== undefined && { purchasePrice: roundMoney(Math.max(0, Number(b.purchasePrice) || 0)) }),
          ...(b.sellingPrice !== undefined && { sellingPrice: roundMoney(Math.max(0, Number(b.sellingPrice) || 0)) }),
          ...(b.unit !== undefined && { unit: String(b.unit).trim() }),
          ...(b.minStock !== undefined && { minStock: roundQty(Math.max(0, Number(b.minStock) || 0)) }),
          ...(b.maxStock !== undefined && { maxStock: b.maxStock === null || b.maxStock === '' ? null : roundQty(Math.max(0, Number(b.maxStock))) }),
          ...(b.reorderLevel !== undefined && { reorderLevel: roundQty(Math.max(0, Number(b.reorderLevel) || 0)) }),
          ...(b.reorderQty !== undefined && { reorderQty: roundQty(Math.max(0, Number(b.reorderQty) || 0)) }),
          ...(b.defaultLocationId !== undefined && { defaultLocationId: String(b.defaultLocationId).trim() || 'LOC-SHOP' }),
          ...(b.primaryImageUrl !== undefined && { primaryImageUrl: b.primaryImageUrl ? String(b.primaryImageUrl).trim() : null }),
          ...(Array.isArray(b.images) && { imagesJson: b.images.filter((u: any) => typeof u === 'string' && u.trim()) }),
          ...(b.attributes !== undefined && typeof b.attributes === 'object' && { attributesJson: b.attributes }),
          ...(b.itemType !== undefined && { itemType: String(b.itemType).trim() }),
          ...(b.isActive !== undefined && { isActive: Boolean(b.isActive) }),
        },
        include: { supplier: true, defaultLocation: true, locationStocks: { include: { location: true } } },
      });
      await evaluateInventoryAlertTx(tx, item.itemId);
      await syncLinkedEcommerceStockTx(tx, item);
      return item;
    });

    await writeInventoryAudit(req, itemId, 'INVENTORY_UPDATED', { name: updated.name, sku: updated.sku });
    res.json(serializeInventoryItem(updated));
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.delete('/:itemId', requireInventoryManage, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prisma = getPrisma();
    const existing = await prisma.inventoryItem.findUnique({ where: { itemId: String(req.params.itemId) } });
    if (!existing) return res.status(404).json({ error: 'Inventory item not found' });
    const archived = await prisma.inventoryItem.update({
      where: { itemId: existing.itemId },
      data: { isArchived: true, isActive: false },
    });
    await writeInventoryAudit(req, archived.itemId, 'INVENTORY_ARCHIVED', { name: archived.name });
    res.json({ archived: true, itemId: archived.itemId });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
