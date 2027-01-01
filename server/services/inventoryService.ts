import { Prisma } from '@prisma/client';
import { getPrisma } from '../prisma';

export type StockMovementType =
  | 'RECEIVED'
  | 'ISSUED'
  | 'ADJUSTMENT'
  | 'TRANSFER_OUT'
  | 'TRANSFER_IN'
  | 'RESERVATION'
  | 'RESERVATION_RELEASE'
  | 'CONSUMPTION'
  | 'RETURN'
  | 'DAMAGED'
  | 'WASTAGE'
  | 'CORRECTION'
  | 'SALE'
  | 'SALE_CANCEL';

export interface InventoryUnitDef {
  name: string;
  symbol: string;
  allowDecimal: boolean;
  baseUnit?: string;
  toBaseFactor?: number;
}

export const DEFAULT_INVENTORY_UNITS: InventoryUnitDef[] = [
  { name: 'Piece', symbol: 'pc', allowDecimal: false, baseUnit: 'Piece', toBaseFactor: 1 },
  { name: 'Metre', symbol: 'm', allowDecimal: true, baseUnit: 'Metre', toBaseFactor: 1 },
  { name: 'Centimetre', symbol: 'cm', allowDecimal: true, baseUnit: 'Metre', toBaseFactor: 0.01 },
  { name: 'Kilogram', symbol: 'kg', allowDecimal: true, baseUnit: 'Kilogram', toBaseFactor: 1 },
  { name: 'Gram', symbol: 'g', allowDecimal: true, baseUnit: 'Kilogram', toBaseFactor: 0.001 },
  { name: 'Litre', symbol: 'L', allowDecimal: true, baseUnit: 'Litre', toBaseFactor: 1 },
  { name: 'Roll', symbol: 'roll', allowDecimal: true, baseUnit: 'Roll', toBaseFactor: 1 },
  { name: 'Bundle', symbol: 'bdl', allowDecimal: false, baseUnit: 'Bundle', toBaseFactor: 1 },
  { name: 'Box', symbol: 'box', allowDecimal: false, baseUnit: 'Box', toBaseFactor: 1 },
  { name: 'Packet', symbol: 'pkt', allowDecimal: false, baseUnit: 'Packet', toBaseFactor: 1 },
  { name: 'Set', symbol: 'set', allowDecimal: false, baseUnit: 'Set', toBaseFactor: 1 },
  { name: 'Dozen', symbol: 'dz', allowDecimal: false, baseUnit: 'Piece', toBaseFactor: 12 },
];

export const DEFAULT_LOCATIONS = [
  { locationId: 'LOC-SHOP', code: 'RETAIL_SHOP', name: 'Retail Shop', locationType: 'SHOP', isDefault: true },
  { locationId: 'LOC-WH', code: 'MAIN_WAREHOUSE', name: 'Main Warehouse', locationType: 'WAREHOUSE', isDefault: false },
  { locationId: 'LOC-TAILOR', code: 'TAILORING_DEPT', name: 'Tailoring Department', locationType: 'PRODUCTION', isDefault: false },
  { locationId: 'LOC-CUT', code: 'CUTTING_DEPT', name: 'Cutting Department', locationType: 'PRODUCTION', isDefault: false },
  { locationId: 'LOC-STITCH', code: 'STITCHING_DEPT', name: 'Stitching Department', locationType: 'PRODUCTION', isDefault: false },
  { locationId: 'LOC-DISPATCH', code: 'DISPATCH_DEPT', name: 'Dispatch', locationType: 'DISPATCH', isDefault: false },
];

export const DEFAULT_CATEGORIES: Array<{ id: string; name: string; itemType: string; sortOrder: number }> = [
  { id: 'CAT-FABRICS', name: 'Fabrics', itemType: 'FABRIC', sortOrder: 1 },
  { id: 'CAT-SILK', name: 'Silk', itemType: 'FABRIC', sortOrder: 2 },
  { id: 'CAT-COTTON', name: 'Cotton', itemType: 'FABRIC', sortOrder: 3 },
  { id: 'CAT-GEORGETTE', name: 'Georgette', itemType: 'FABRIC', sortOrder: 4 },
  { id: 'CAT-CHIFFON', name: 'Chiffon', itemType: 'FABRIC', sortOrder: 5 },
  { id: 'CAT-SATIN', name: 'Satin', itemType: 'FABRIC', sortOrder: 6 },
  { id: 'CAT-LINING', name: 'Lining', itemType: 'FABRIC', sortOrder: 7 },
  { id: 'CAT-INTERLINING', name: 'Interlining', itemType: 'MATERIAL', sortOrder: 8 },
  { id: 'CAT-THREAD', name: 'Thread', itemType: 'ACCESSORY', sortOrder: 9 },
  { id: 'CAT-BUTTONS', name: 'Buttons', itemType: 'ACCESSORY', sortOrder: 10 },
  { id: 'CAT-HOOKS', name: 'Hooks', itemType: 'ACCESSORY', sortOrder: 11 },
  { id: 'CAT-ZIPPERS', name: 'Zippers', itemType: 'ACCESSORY', sortOrder: 12 },
  { id: 'CAT-LACE', name: 'Lace', itemType: 'ACCESSORY', sortOrder: 13 },
  { id: 'CAT-BORDERS', name: 'Borders', itemType: 'ACCESSORY', sortOrder: 14 },
  { id: 'CAT-STONES', name: 'Stones', itemType: 'ACCESSORY', sortOrder: 15 },
  { id: 'CAT-BEADS', name: 'Beads', itemType: 'ACCESSORY', sortOrder: 16 },
  { id: 'CAT-EMBROIDERY', name: 'Embroidery Materials', itemType: 'ACCESSORY', sortOrder: 17 },
  { id: 'CAT-PACKAGING', name: 'Packaging', itemType: 'MATERIAL', sortOrder: 18 },
  { id: 'CAT-READYMADE', name: 'Ready-made garments', itemType: 'READY_MADE', sortOrder: 19 },
  { id: 'CAT-CUSTOM', name: 'Custom materials', itemType: 'MATERIAL', sortOrder: 20 },
];

export const INVENTORY_UNITS_SETTING_KEY = 'INVENTORY_UNITS_CONFIG';
export const INVENTORY_SETTINGS_KEY = 'INVENTORY_SYSTEM_SETTINGS';

let defaultsSeeded = false;

export function roundQty(val: number): number {
  return Math.round((Number(val) + Number.EPSILON) * 1000) / 1000;
}

export function roundMoney(val: number): number {
  return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

export function computeStockStatus(onHand: number, reserved: number, minStock: number, reorderLevel: number): {
  availableQty: number;
  status: 'OUT_OF_STOCK' | 'CRITICAL' | 'LOW_STOCK' | 'NORMAL' | 'HEALTHY';
} {
  const availableQty = roundQty(Math.max(0, onHand - reserved));
  const threshold = Math.max(minStock, reorderLevel);
  if (availableQty <= 0) return { availableQty, status: 'OUT_OF_STOCK' };
  if (availableQty <= Math.max(0.001, minStock * 0.5)) return { availableQty, status: 'CRITICAL' };
  if (availableQty <= threshold) return { availableQty, status: 'LOW_STOCK' };
  if (availableQty <= threshold * 1.5) return { availableQty, status: 'NORMAL' };
  return { availableQty, status: 'HEALTHY' };
}

export function convertUnitQty(
  qty: number,
  fromUnit: string,
  toUnit: string,
  units: InventoryUnitDef[] = DEFAULT_INVENTORY_UNITS
): number | null {
  const f = units.find((u) => u.name.toLowerCase() === fromUnit.toLowerCase() || u.symbol.toLowerCase() === fromUnit.toLowerCase());
  const t = units.find((u) => u.name.toLowerCase() === toUnit.toLowerCase() || u.symbol.toLowerCase() === toUnit.toLowerCase());
  if (!f || !t) return null;
  if (f.name === t.name) return roundQty(qty);
  if (!f.baseUnit || !t.baseUnit || f.baseUnit !== t.baseUnit) return null;
  const inBase = qty * (f.toBaseFactor || 1);
  return roundQty(inBase / (t.toBaseFactor || 1));
}

export async function ensureInventoryDefaults(): Promise<void> {
  if (defaultsSeeded) return;
  const prisma = getPrisma();

  // Seed default locations idempotently
  for (const loc of DEFAULT_LOCATIONS) {
    await prisma.inventoryLocation.upsert({
      where: { locationId: loc.locationId },
      update: {},
      create: {
        locationId: loc.locationId,
        code: loc.code,
        name: loc.name,
        locationType: loc.locationType,
        branchId: 'BR-001',
        isDefault: loc.isDefault,
        isActive: true,
      },
    });
  }

  // Seed default categories idempotently
  for (const cat of DEFAULT_CATEGORIES) {
    await prisma.inventoryCategory.upsert({
      where: { categoryId: cat.id },
      update: {},
      create: {
        categoryId: cat.id,
        name: cat.name,
        itemType: cat.itemType,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
    });
  }

  // Seed editable default BOM templates (Blouse & Kurthi) if none exist
  const bomCount = await prisma.inventoryBom.count();
  if (bomCount === 0) {
    await prisma.inventoryBom.create({
      data: {
        bomId: 'BOM-BLOUSE-STD',
        garmentType: 'BLOUSE',
        name: 'Standard Blouse BOM (Editable)',
        designTag: 'STANDARD',
        sizeHint: 'STANDARD',
        notes: 'Editable sample default BOM for standard lined blouse.',
        isActive: true,
        items: {
          create: [
            { id: 'BOMI-BL-1', materialLabel: 'Main Fabric', materialCategory: 'Fabrics', defaultQty: 0.8, unit: 'Metre' },
            { id: 'BOMI-BL-2', materialLabel: 'Lining Fabric', materialCategory: 'Lining', defaultQty: 0.5, unit: 'Metre' },
            { id: 'BOMI-BL-3', materialLabel: 'Matching Thread', materialCategory: 'Thread', defaultQty: 1, unit: 'Piece' },
            { id: 'BOMI-BL-4', materialLabel: 'Blouse Hooks', materialCategory: 'Hooks', defaultQty: 4, unit: 'Piece' },
          ],
        },
      },
    });
    await prisma.inventoryBom.create({
      data: {
        bomId: 'BOM-KURTHI-STD',
        garmentType: 'KURTHI',
        name: 'Standard Kurthi BOM (Editable)',
        designTag: 'STANDARD',
        sizeHint: 'STANDARD',
        notes: 'Editable sample default BOM for standard lined kurthi.',
        isActive: true,
        items: {
          create: [
            { id: 'BOMI-KU-1', materialLabel: 'Main Fabric', materialCategory: 'Fabrics', defaultQty: 2.5, unit: 'Metre' },
            { id: 'BOMI-KU-2', materialLabel: 'Lining Fabric', materialCategory: 'Lining', defaultQty: 1.5, unit: 'Metre' },
            { id: 'BOMI-KU-3', materialLabel: 'Matching Thread', materialCategory: 'Thread', defaultQty: 1, unit: 'Piece' },
            { id: 'BOMI-KU-4', materialLabel: 'Kurthi Buttons', materialCategory: 'Buttons', defaultQty: 5, unit: 'Piece' },
          ],
        },
      },
    });
  }

  defaultsSeeded = true;
}

export function serializeInventoryItem(item: any) {
  const onHand = roundQty(Number(item.quantity || 0));
  const reserved = roundQty(Number(item.reservedQty || 0));
  const minStock = roundQty(Number(item.minStock || 0));
  const reorderLevel = roundQty(Number(item.reorderLevel ?? item.minStock ?? 10));
  const { availableQty, status } = computeStockStatus(onHand, reserved, minStock, reorderLevel);

  const images: string[] = Array.isArray(item.imagesJson)
    ? item.imagesJson.filter((u: any) => typeof u === 'string' && u.trim())
    : [];
  const primaryImageUrl = item.primaryImageUrl || images[0] || '';

  return {
    // Legacy ERP InventoryItem fields (100% backward compatible)
    id: item.itemId,
    itemId: item.itemId,
    name: item.name,
    category: item.category,
    unit: item.unit,
    quantity: onHand,
    minStock,
    branchId: item.branchId,
    lastUpdated: item.updatedAt ? new Date(item.updatedAt).toISOString() : new Date().toISOString(),
    // Extended Enterprise Inventory Master fields
    sku: item.sku || '',
    barcode: item.barcode || '',
    qrCode: item.qrCode || `GCG-INV:${item.sku || item.itemId}`,
    subcategory: item.subcategory || '',
    description: item.description || '',
    brand: item.brand || '',
    materialComposition: item.materialComposition || '',
    color: item.color || '',
    size: item.size || '',
    pattern: item.pattern || '',
    supplierId: item.supplierId || null,
    supplierName: item.supplier?.name || null,
    purchasePrice: roundMoney(Number(item.purchasePrice || 0)),
    sellingPrice: roundMoney(Number(item.sellingPrice || 0)),
    reservedQty: reserved,
    availableQty,
    maxStock: item.maxStock !== null && item.maxStock !== undefined ? roundQty(Number(item.maxStock)) : null,
    reorderLevel,
    reorderQty: roundQty(Number(item.reorderQty || 20)),
    defaultLocationId: item.defaultLocationId || 'LOC-SHOP',
    defaultLocationName: item.defaultLocation?.name || 'Retail Shop',
    primaryImageUrl,
    images,
    attributes: item.attributesJson && typeof item.attributesJson === 'object' ? item.attributesJson : {},
    linkedProductId: item.linkedProductId || null,
    linkedVariantSku: item.linkedVariantSku || null,
    itemType: item.itemType || 'MATERIAL',
    isActive: item.isActive !== false,
    isArchived: Boolean(item.isArchived),
    stockStatus: status,
    stockValue: roundMoney(onHand * Number(item.purchasePrice || 0)),
    retailValue: roundMoney(onHand * Number(item.sellingPrice || 0)),
    locationStocks: Array.isArray(item.locationStocks)
      ? item.locationStocks.map((ls: any) => ({
          id: ls.id,
          locationId: ls.locationId,
          locationName: ls.location?.name || ls.locationId,
          locationCode: ls.location?.code || '',
          onHandQty: roundQty(Number(ls.onHandQty || 0)),
          reservedQty: roundQty(Number(ls.reservedQty || 0)),
          inTransitQty: roundQty(Number(ls.inTransitQty || 0)),
          availableQty: roundQty(Math.max(0, Number(ls.onHandQty || 0) - Number(ls.reservedQty || 0))),
        }))
      : [],
    createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : undefined,
    updatedAt: item.updatedAt ? new Date(item.updatedAt).toISOString() : undefined,
  };
}

export async function evaluateInventoryAlertTx(tx: Prisma.TransactionClient, itemId: string) {
  const item = await tx.inventoryItem.findUnique({ where: { itemId } });
  if (!item || item.isArchived || !item.isActive) return null;

  const onHand = Number(item.quantity || 0);
  const reserved = Number(item.reservedQty || 0);
  const minStock = Number(item.minStock || 0);
  const reorderLevel = Number(item.reorderLevel ?? minStock);
  const reorderQty = Number(item.reorderQty || 20);
  const { availableQty, status } = computeStockStatus(onHand, reserved, minStock, reorderLevel);

  const existingOpen = await tx.inventoryAlert.findFirst({
    where: { itemId, status: { in: ['OPEN', 'ACKNOWLEDGED'] } },
    orderBy: { createdAt: 'desc' },
  });

  if (status === 'OUT_OF_STOCK' || status === 'CRITICAL' || status === 'LOW_STOCK') {
    const threshold = Math.max(minStock, reorderLevel);
    const suggested = roundQty(Math.max(reorderQty, threshold - availableQty));
    if (existingOpen) {
      return tx.inventoryAlert.update({
        where: { alertId: existingOpen.alertId },
        data: {
          alertType: status,
          availableQty,
          thresholdQty: threshold,
          suggestedReorderQty: suggested,
        },
      });
    }
    return tx.inventoryAlert.create({
      data: {
        alertId: `ALR-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        itemId,
        alertType: status,
        status: 'OPEN',
        availableQty,
        thresholdQty: threshold,
        suggestedReorderQty: suggested,
      },
    });
  } else if (existingOpen) {
    return tx.inventoryAlert.update({
      where: { alertId: existingOpen.alertId },
      data: {
        status: 'RESOLVED',
        availableQty,
        resolvedAt: new Date(),
      },
    });
  }
  return null;
}

export async function syncLinkedEcommerceStockTx(tx: Prisma.TransactionClient, item: any) {
  const onHandInt = Math.max(0, Math.floor(Number(item.quantity || 0)));
  const reservedInt = Math.max(0, Math.floor(Number(item.reservedQty || 0)));
  const availableInt = Math.max(0, onHandInt - reservedInt);

  if (item.linkedVariantSku) {
    await tx.productVariant.updateMany({
      where: { sku: item.linkedVariantSku },
      data: { stock: availableInt },
    });
    await tx.commerceInventoryItem.updateMany({
      where: { sku: item.linkedVariantSku },
      data: {
        onHandQty: onHandInt,
        reservedQty: reservedInt,
      },
    });
  } else if (item.sku) {
    await tx.commerceInventoryItem.updateMany({
      where: { sku: item.sku },
      data: {
        onHandQty: onHandInt,
        reservedQty: reservedInt,
      },
    });
  }
}

export interface StockOperationInput {
  itemId: string;
  type: StockMovementType;
  quantity: number;
  direction?: 'IN' | 'OUT';
  locationId?: string;
  sourceDepartment?: string;
  referenceOrderId?: string;
  referenceType?: string;
  idempotencyKey?: string;
  unitCost?: number;
  reason?: string;
  note?: string;
  recordedBy: string;
  allowNegative?: boolean;
}

export async function recordStockOperation(input: StockOperationInput) {
  await ensureInventoryDefaults();
  const prisma = getPrisma();

  const rawQty = Number(input.quantity);
  if (!Number.isFinite(rawQty) || rawQty === 0) {
    const err: any = new Error('Quantity must be a non-zero number');
    err.status = 400;
    throw err;
  }

  return prisma.$transaction(async (tx) => {
    // 1. Idempotency check BEFORE modifying balances
    if (input.idempotencyKey) {
      const existingMov = await tx.stockMovement.findFirst({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existingMov) {
        const currentItem = await tx.inventoryItem.findUnique({
          where: { itemId: input.itemId },
          include: { supplier: true, defaultLocation: true, locationStocks: { include: { location: true } } },
        });
        return {
          deduplicated: true,
          item: currentItem ? serializeInventoryItem(currentItem) : null,
          movement: {
            ...existingMov,
            quantity: Number(existingMov.quantity),
            previousQuantity: Number(existingMov.previousQuantity),
            newQuantity: Number(existingMov.newQuantity),
            unitCost: existingMov.unitCost !== null ? Number(existingMov.unitCost) : null,
          },
        };
      }
    }

    // 2. Row-level lock on inventory_items to guarantee concurrency safety
    const locked = await tx.$queryRaw<Array<{ item_id: string }>>`
      SELECT item_id FROM inventory_items WHERE item_id = ${input.itemId} AND is_archived = 0 FOR UPDATE
    `;
    if (!locked || locked.length === 0) {
      const err: any = new Error('Inventory item not found');
      err.status = 404;
      throw err;
    }

    const item = await tx.inventoryItem.findUnique({ where: { itemId: input.itemId } });
    if (!item) {
      const err: any = new Error('Inventory item not found');
      err.status = 404;
      throw err;
    }

    const targetLocId = input.locationId || item.defaultLocationId || 'LOC-SHOP';
    const locExists = await tx.inventoryLocation.findUnique({ where: { locationId: targetLocId } });
    const resolvedLocId = locExists ? targetLocId : 'LOC-SHOP';

    // Determine signed delta on on-hand stock
    let delta = 0;
    const absQty = Math.abs(rawQty);
    switch (input.type) {
      case 'RECEIVED':
      case 'TRANSFER_IN':
      case 'RETURN':
      case 'SALE_CANCEL':
        delta = absQty;
        break;
      case 'ISSUED':
      case 'TRANSFER_OUT':
      case 'CONSUMPTION':
      case 'DAMAGED':
      case 'WASTAGE':
      case 'SALE':
        delta = -absQty;
        break;
      case 'ADJUSTMENT':
      case 'CORRECTION': {
        const dir = String(input.direction || '').toUpperCase();
        delta = dir === 'IN' ? absQty : dir === 'OUT' ? -absQty : rawQty;
        break;
      }
      case 'RESERVATION':
      case 'RESERVATION_RELEASE':
        delta = 0;
        break;
    }

    const prevOnHand = roundQty(Number(item.quantity || 0));
    const nextOnHand = roundQty(prevOnHand + delta);
    if (!input.allowNegative && nextOnHand < 0) {
      const err: any = new Error(`Insufficient stock for ${item.name} (available: ${prevOnHand} ${item.unit}, requested: ${absQty})`);
      err.status = 400;
      throw err;
    }

    // Update location stock row
    const existingLocStock = await tx.inventoryLocationStock.findUnique({
      where: { itemId_locationId: { itemId: item.itemId, locationId: resolvedLocId } },
    });
    const prevLocQty = existingLocStock ? Number(existingLocStock.onHandQty) : 0;
    const nextLocQty = roundQty(Math.max(0, prevLocQty + delta));

    if (existingLocStock) {
      await tx.inventoryLocationStock.update({
        where: { id: existingLocStock.id },
        data: { onHandQty: nextLocQty },
      });
    } else {
      await tx.inventoryLocationStock.create({
        data: {
          id: `LS-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
          itemId: item.itemId,
          locationId: resolvedLocId,
          onHandQty: nextLocQty,
          reservedQty: 0,
          inTransitQty: 0,
        },
      });
    }

    // Update master item aggregate quantity
    const updated = await tx.inventoryItem.update({
      where: { itemId: item.itemId },
      data: {
        quantity: nextOnHand,
        ...(input.unitCost !== undefined && input.unitCost > 0 && input.type === 'RECEIVED'
          ? { purchasePrice: roundMoney(input.unitCost) }
          : {}),
      },
      include: {
        supplier: true,
        defaultLocation: true,
        locationStocks: { include: { location: true } },
      },
    });

    // Write permanent stock ledger entry
    const movement = await tx.stockMovement.create({
      data: {
        movementId: `MOV-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
        itemId: item.itemId,
        itemName: item.name,
        type: input.type,
        quantity: absQty,
        previousQuantity: prevOnHand,
        newQuantity: nextOnHand,
        unitCost: input.unitCost !== undefined ? roundMoney(input.unitCost) : Number(item.purchasePrice || 0),
        locationId: resolvedLocId,
        sourceDepartment: input.sourceDepartment || 'SHOP',
        referenceOrderId: input.referenceOrderId || null,
        referenceType: input.referenceType || null,
        idempotencyKey: input.idempotencyKey || null,
        reason: String(input.reason || input.note || '').slice(0, 255),
        branchId: item.branchId,
        recordedBy: input.recordedBy || 'STAFF',
        note: String(input.note || input.reason || ''),
      },
    });

    await evaluateInventoryAlertTx(tx, item.itemId);
    await syncLinkedEcommerceStockTx(tx, updated);

    return {
      deduplicated: false,
      item: serializeInventoryItem(updated),
      movement: {
        ...movement,
        quantity: Number(movement.quantity),
        previousQuantity: Number(movement.previousQuantity),
        newQuantity: Number(movement.newQuantity),
        unitCost: movement.unitCost !== null ? Number(movement.unitCost) : null,
      },
    };
  });
}

export async function deductStockForShopBill(params: {
  orderId: string;
  billNumber?: string;
  items: Array<{ itemId?: string; sku?: string; barcode?: string; name?: string; quantity: number; unit?: string }>;
  recordedBy: string;
}) {
  await ensureInventoryDefaults();
  const prisma = getPrisma();
  const results: Array<{ itemId: string; name: string; deducted: number; deduplicated: boolean }> = [];

  for (const line of params.items) {
    const qty = Number(line.quantity || 0);
    if (!Number.isFinite(qty) || qty <= 0) continue;

    // Resolve inventory item by itemId, sku, barcode, or exact name
    let inv = line.itemId
      ? await prisma.inventoryItem.findFirst({ where: { itemId: line.itemId, isArchived: false } })
      : null;
    if (!inv && line.sku) {
      inv = await prisma.inventoryItem.findFirst({ where: { sku: line.sku, isArchived: false } });
    }
    if (!inv && line.barcode) {
      inv = await prisma.inventoryItem.findFirst({ where: { barcode: line.barcode, isArchived: false } });
    }
    if (!inv && line.name) {
      inv = await prisma.inventoryItem.findFirst({ where: { name: line.name.trim(), isArchived: false } });
    }
    if (!inv) continue;

    const idempotencyKey = `SHOP-BILL-${params.orderId}-${inv.itemId}`;
    const op = await recordStockOperation({
      itemId: inv.itemId,
      type: 'SALE',
      quantity: qty,
      locationId: inv.defaultLocationId || 'LOC-SHOP',
      sourceDepartment: 'SHOP_BILLING',
      referenceOrderId: params.orderId,
      referenceType: 'SHOP_BILL',
      idempotencyKey,
      reason: `Shop Bill ${params.billNumber || params.orderId}`,
      note: `Deducted via Shop Billing (${params.billNumber || params.orderId})`,
      recordedBy: params.recordedBy,
    });
    results.push({
      itemId: inv.itemId,
      name: inv.name,
      deducted: qty,
      deduplicated: op.deduplicated,
    });
  }
  return results;
}

export async function restoreStockForShopBillCancel(params: {
  orderId: string;
  billNumber?: string;
  recordedBy: string;
}) {
  await ensureInventoryDefaults();
  const prisma = getPrisma();
  const saleMovements = await prisma.stockMovement.findMany({
    where: {
      referenceOrderId: params.orderId,
      referenceType: 'SHOP_BILL',
      type: 'SALE',
    },
  });
  const restored: Array<{ itemId: string; name: string; restored: number; deduplicated: boolean }> = [];
  for (const mov of saleMovements) {
    const idempotencyKey = `SHOP-CANCEL-${params.orderId}-${mov.itemId}`;
    const op = await recordStockOperation({
      itemId: mov.itemId,
      type: 'SALE_CANCEL',
      quantity: Number(mov.quantity),
      locationId: mov.locationId || 'LOC-SHOP',
      sourceDepartment: 'SHOP_BILLING',
      referenceOrderId: params.orderId,
      referenceType: 'SHOP_BILL_CANCEL',
      idempotencyKey,
      reason: `Cancelled Shop Bill ${params.billNumber || params.orderId}`,
      note: `Restored stock after Shop Bill cancellation (${params.billNumber || params.orderId})`,
      recordedBy: params.recordedBy,
    });
    restored.push({
      itemId: mov.itemId,
      name: mov.itemName,
      restored: Number(mov.quantity),
      deduplicated: op.deduplicated,
    });
  }
  return restored;
}

export async function syncEcommerceProductsToInventory(recordedBy: string) {
  await ensureInventoryDefaults();
  const prisma = getPrisma();

  const products = await prisma.catalogProduct.findMany({
    where: { publicationStatus: { not: 'ARCHIVED' } },
    include: { variants: true },
    take: 200,
  });

  let createdCount = 0;
  let updatedCount = 0;

  for (const prod of products) {
    const variants = prod.variants && prod.variants.length > 0 ? prod.variants : [null];
    for (const variant of variants) {
      const sku = variant?.sku || prod.sku || `SKU-${prod.productId}`;
      const existing = await prisma.inventoryItem.findFirst({
        where: {
          OR: [
            { linkedVariantSku: sku },
            { sku },
          ],
          isArchived: false,
        },
      });

      const variantStock = variant ? Number(variant.stock || 0) : 0;
      const basePrice = Number(prod.price || 0);
      const price = variant ? roundMoney(basePrice + Number(variant.priceAdjustment || 0)) : roundMoney(basePrice);
      const costPrice = Number(prod.costPrice || 0) > 0 ? roundMoney(Number(prod.costPrice)) : roundMoney(price * 0.6);
      const itemName = variant ? `${prod.name} (${variant.size || variant.color || variant.sku})` : prod.name;
      const images: string[] = [];
      if (prod.mainImage) images.push(prod.mainImage);
      if (Array.isArray(prod.imagesJson)) {
        for (const img of prod.imagesJson as any[]) {
          if (typeof img === 'string' && img && !images.includes(img)) images.push(img);
        }
      }

      if (existing) {
        await prisma.inventoryItem.update({
          where: { itemId: existing.itemId },
          data: {
            linkedProductId: prod.productId,
            linkedVariantSku: sku,
            sellingPrice: price,
            primaryImageUrl: existing.primaryImageUrl || images[0] || null,
            imagesJson: existing.imagesJson || images,
          },
        });
        updatedCount++;
      } else {
        const itemId = `RM-${prod.productId.slice(-8)}-${Date.now().toString(36).slice(-3).toUpperCase()}-${Math.floor(Math.random() * 100)}`;
        await prisma.$transaction(async (tx) => {
          const created = await tx.inventoryItem.create({
            data: {
              itemId,
              sku,
              barcode: sku,
              qrCode: `GCG-INV:${sku}`,
              name: itemName.slice(0, 160),
              category: 'Ready-made garments',
              subcategory: prod.categoryName || '',
              description: (prod.description || '').slice(0, 1000),
              materialComposition: prod.fabric || '',
              color: variant?.color || '',
              size: variant?.size || '',
              unit: 'Piece',
              quantity: variantStock,
              reservedQty: 0,
              minStock: 2,
              reorderLevel: 3,
              reorderQty: 5,
              purchasePrice: costPrice,
              sellingPrice: price,
              defaultLocationId: 'LOC-SHOP',
              primaryImageUrl: images[0] || null,
              imagesJson: images,
              linkedProductId: prod.productId,
              linkedVariantSku: sku,
              itemType: 'READY_MADE',
              isActive: prod.isActive !== false,
              branchId: 'BR-001',
            },
          });
          await tx.inventoryLocationStock.create({
            data: {
              id: `LS-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
              itemId: created.itemId,
              locationId: 'LOC-SHOP',
              onHandQty: variantStock,
              reservedQty: 0,
              inTransitQty: 0,
            },
          });
          if (variantStock > 0) {
            await tx.stockMovement.create({
              data: {
                movementId: `MOV-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
                itemId: created.itemId,
                itemName: created.name,
                type: 'RECEIVED',
                quantity: variantStock,
                previousQuantity: 0,
                newQuantity: variantStock,
                unitCost: costPrice,
                locationId: 'LOC-SHOP',
                sourceDepartment: 'ECOMMERCE_SYNC',
                referenceOrderId: prod.productId,
                referenceType: 'CATALOG_SYNC',
                reason: 'Initial sync from E-Commerce Ready-Made Catalogue',
                branchId: 'BR-001',
                recordedBy,
                note: `Synced SKU ${sku} from CatalogProduct ${prod.productId}`,
              },
            });
          }
          await evaluateInventoryAlertTx(tx, created.itemId);
        });
        createdCount++;
      }
    }
  }

  return { createdCount, updatedCount, scannedProducts: products.length };
}
