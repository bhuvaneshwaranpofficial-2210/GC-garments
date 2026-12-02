import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { getPrisma, disconnectPrisma } from '../../server/prisma';
import { seedCoreRbacAndDefaults } from '../../prisma/seed';
import { normalizePhone10 } from './validateSource';

const DEFAULT_SNAPSHOT_DIR = path.resolve(process.cwd(), 'scripts/migration/snapshots/latest');

function readJsonArray(dir: string, filename: string): any[] {
  const fname = filename.endsWith('.json') ? filename : `${filename}.json`;
  const full = path.join(dir, fname);
  if (!fs.existsSync(full)) return [];
  const raw = fs.readFileSync(full, 'utf8');
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : [];
}

function toDecOrNull(v: unknown): number | null {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function toDec(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function mapRelType(v: unknown): 'W_O' | 'D_O' | 'S_O' | 'None' {
  if (v === 'W/O' || v === 'W_O') return 'W_O';
  if (v === 'D/O' || v === 'D_O') return 'D_O';
  if (v === 'S/O' || v === 'S_O') return 'S_O';
  return 'None';
}

function mapMeasureUnit(v: unknown): 'in' | 'cm' {
  return v === 'cm' ? 'cm' : 'in';
}

function mapPriority(v: unknown): 'Normal' | 'Urgent' | 'Express' {
  if (v === 'Urgent' || v === 'Express') return v;
  return 'Normal';
}

function mapPayStatus(v: unknown): 'PAID' | 'PARTIAL' | 'UNPAID' {
  const s = String(v || '').toUpperCase();
  if (s === 'PAID' || s === 'PARTIAL' || s === 'UNPAID') return s;
  return 'UNPAID';
}

function mapPubStatus(v: unknown): 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'UNPUBLISHED' | 'ARCHIVED' {
  const s = String(v || '').toUpperCase();
  if (s === 'DRAFT' || s === 'PENDING_REVIEW' || s === 'PUBLISHED' || s === 'UNPUBLISHED' || s === 'ARCHIVED') return s;
  return 'DRAFT';
}

function mapAvailStatus(v: unknown): 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'MADE_TO_ORDER' {
  const s = String(v || '').toUpperCase();
  if (s === 'IN_STOCK' || s === 'LOW_STOCK' || s === 'OUT_OF_STOCK' || s === 'MADE_TO_ORDER') return s;
  return 'MADE_TO_ORDER';
}

function mapMediaCategory(v: unknown): any {
  const allowed = new Set([
    'ORDER_REFERENCE', 'CATALOG_PRODUCT', 'DESIGN_STUDIO', 'ATTACHMENT',
    'HERO_BANNER', 'CATEGORY_BANNER', 'COLLECTION_COVER', 'PROMO_BANNER',
    'EDITORIAL', 'BRAND_ASSET', 'INVENTORY_REFERENCE',
  ]);
  const s = String(v || 'ORDER_REFERENCE').toUpperCase();
  return allowed.has(s) ? s : 'ORDER_REFERENCE';
}

function mapMediaFileKey(doc: any): string {
  const cat = mapMediaCategory(doc.category);
  const folderMap: Record<string, string> = {
    CATALOG_PRODUCT: 'products',
    CATEGORY_BANNER: 'categories',
    HERO_BANNER: 'hero',
    COLLECTION_COVER: 'collections',
    PROMO_BANNER: 'promotions',
    EDITORIAL: 'editorial',
    BRAND_ASSET: 'brand',
    ORDER_REFERENCE: 'customer_references',
    DESIGN_STUDIO: 'design_studio',
    ATTACHMENT: 'attachments',
    INVENTORY_REFERENCE: 'inventory_references',
  };
  const folder = folderMap[cat] || 'attachments';
  const dt = doc.uploadedAt ? new Date(doc.uploadedAt) : new Date();
  const yyyy = String(dt.getUTCFullYear());
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const ext = doc.mimeType === 'image/png' ? 'png' : doc.mimeType === 'image/webp' ? 'webp' : 'jpg';
  return `${folder}/${yyyy}/${mm}/${doc.fileId}.${ext}`;
}

export async function runMySQLImport(snapshotDir = DEFAULT_SNAPSHOT_DIR) {
  const prisma = getPrisma();
  const runId = `ETL-${Date.now()}`;

  await seedCoreRbacAndDefaults();

  const recordBatch = async (
    entity: string,
    batchIndex: number,
    sourceCount: number,
    fn: () => Promise<{ migrated: number; skipped: number; errors: Array<{ id: string; error: string }> }>
  ) => {
    await prisma.migrationLedger.upsert({
      where: { runId_entity_batchIndex: { runId, entity, batchIndex } },
      update: { status: 'STARTED', sourceCount },
      create: { runId, entity, batchIndex, sourceCount, status: 'STARTED' },
    });
    const res = await fn();
    await prisma.migrationLedger.update({
      where: { runId_entity_batchIndex: { runId, entity, batchIndex } },
      data: {
        migratedCount: res.migrated,
        skippedCount: res.skipped,
        errorCount: res.errors.length,
        status: res.errors.length > 0 ? 'COMPLETED_WITH_ERRORS' : 'COMPLETED',
        detailsJson: res.errors.length > 0 ? { errors: res.errors.slice(0, 20) } : undefined,
        completedAt: new Date(),
      },
    });
    return res;
  };

  // 1. Branches
  const branches = readJsonArray(snapshotDir, 'branches');
  await recordBatch('branches', 0, branches.length, async () => {
    let migrated = 0;
    for (const b of branches) {
      await prisma.branch.upsert({
        where: { branchId: b.branchId },
        update: {
          name: b.name || 'Branch',
          address: b.address || '',
          phone: b.phone || '',
          managerName: b.managerName || '',
          status: b.status === 'INACTIVE' || b.status === 'PLANNED' ? b.status : 'ACTIVE',
        },
        create: {
          branchId: b.branchId,
          name: b.name || 'Branch',
          address: b.address || '',
          phone: b.phone || '',
          managerName: b.managerName || '',
          status: b.status === 'INACTIVE' || b.status === 'PLANNED' ? b.status : 'ACTIVE',
        },
      });
      migrated++;
    }
    return { migrated, skipped: 0, errors: [] };
  });

  // 2. Customers (fast batch-capable transaction of createMany per 250 records)
  const customers = readJsonArray(snapshotDir, 'customers');
  const validCustomerIds = new Set<string>(
    customers.map((c) => String(c.customerId || '').trim()).filter(Boolean)
  );
  const existingCustomerCount = await prisma.customer.count();
  const BATCH_SIZE = 250;
  if (existingCustomerCount >= customers.length && customers.length > 0) {
    await recordBatch('customers', 0, customers.length, async () => ({
      migrated: customers.length,
      skipped: 0,
      errors: [],
    }));
  } else {
    for (let i = 0; i < customers.length; i += BATCH_SIZE) {
      const slice = customers.slice(i, i + BATCH_SIZE);
      await recordBatch('customers', Math.floor(i / BATCH_SIZE), slice.length, async () => {
        const custRows: any[] = [];
        const phoneRows: any[] = [];
        const addrRows: any[] = [];
        const measRows: any[] = [];
        const histRows: any[] = [];

        for (const c of slice) {
          const cid = String(c.customerId || '').trim();
          if (!cid) continue;
          const unit = mapMeasureUnit(c.measurementUnit);
          const additionalPhones = Array.isArray(c.additionalPhones) ? c.additionalPhones : [];

          custRows.push({
            customerId: cid,
            oldRNo: String(c.oldRNo || ''),
            customerName: String(c.customerName || ''),
            relationshipType: mapRelType(c.relationshipType),
            husbandName: String(c.husbandName || ''),
            fatherName: String(c.fatherName || ''),
            primaryPhone: String(c.primaryPhone || ''),
            secondaryPhone: String(c.secondaryPhone || ''),
            additionalPhonesJson: additionalPhones,
            measurementUnit: unit,
            isArchived: Boolean(c.isArchived),
            createdAt: c.createdAt ? new Date(c.createdAt) : new Date(),
          });

          const phoneSlots: Array<{ slotType: 'PRIMARY' | 'SECONDARY' | 'ADDITIONAL'; slotOrder: number; raw: string }> = [
            { slotType: 'PRIMARY', slotOrder: 1, raw: String(c.primaryPhone || '') },
            { slotType: 'SECONDARY', slotOrder: 2, raw: String(c.secondaryPhone || '') },
            ...additionalPhones.slice(0, 3).map((p: string, idx: number) => ({
              slotType: 'ADDITIONAL' as const,
              slotOrder: 3 + idx,
              raw: String(p || ''),
            })),
          ];
          const seenNorm = new Set<string>();
          for (const slot of phoneSlots) {
            const norm = normalizePhone10(slot.raw);
            if (!norm || seenNorm.has(norm)) continue;
            seenNorm.add(norm);
            phoneRows.push({
              customerId: cid,
              slotType: slot.slotType,
              slotOrder: slot.slotOrder,
              rawPhone: slot.raw.slice(0, 32),
              normalized10: norm.slice(0, 16),
            });
          }

          addrRows.push({
            customerId: cid,
            label: 'DEFAULT',
            doorNo: String(c.doorNo || ''),
            street: String(c.street || ''),
            areaLocation: String(c.areaLocation || ''),
            city: String(c.city || ''),
            district: '',
            state: String(c.state || ''),
            pinCode: String(c.pinCode || ''),
            fullAddress: String(c.fullAddress || ''),
            isDefault: true,
          });

          if (c.longDressMeasurements || c.conversionWorksheet) {
            measRows.push({
              customerId: cid,
              unit,
              longDressJson: c.longDressMeasurements || {},
              conversionTemplateJson: c.conversionWorksheet || undefined,
            });
          }

          if (Array.isArray(c.history)) {
            for (const h of c.history) {
              histRows.push({
                customerId: cid,
                action: String(h.action || 'UPDATED').slice(0, 24),
                note: String(h.note || ''),
                createdAt: h.timestamp ? new Date(h.timestamp) : new Date(),
              });
            }
          }
        }

        await prisma.$transaction(async (tx) => {
          if (custRows.length > 0) await tx.customer.createMany({ data: custRows, skipDuplicates: true });
          if (phoneRows.length > 0) await tx.customerPhone.createMany({ data: phoneRows, skipDuplicates: true });
          if (addrRows.length > 0) await tx.customerAddress.createMany({ data: addrRows, skipDuplicates: true });
          if (measRows.length > 0) await tx.customerMeasurement.createMany({ data: measRows, skipDuplicates: true });
          if (histRows.length > 0) await tx.customerHistory.createMany({ data: histRows, skipDuplicates: true });
        });

        return { migrated: custRows.length, skipped: 0, errors: [] };
      });
    }
  }

  // 3. Staff Users
  const users = readJsonArray(snapshotDir, 'users');
  await recordBatch('users', 0, users.length, async () => {
    let migrated = 0;
    for (const u of users) {
      const branchIds: string[] = Array.isArray(u.branchIds) && u.branchIds.length > 0 ? u.branchIds : ['BR-001'];
      const linkedCustomerId = u.customerId && validCustomerIds.has(u.customerId) ? u.customerId : null;
      await prisma.$transaction(async (tx) => {
        await tx.staffUser.upsert({
          where: { userId: u.userId },
          update: {
            username: u.username,
            fullName: u.fullName || u.username,
            email: u.email || '',
            phone: u.phone || '',
            passwordHash: u.passwordHash,
            roleCode: u.role || 'FRONT_DESK',
            customerId: linkedCustomerId,
            isActive: u.isActive !== false,
            tokenVersion: Number(u.tokenVersion || 0),
            lastLoginAt: u.lastLoginAt ? new Date(u.lastLoginAt) : null,
          },
          create: {
            userId: u.userId,
            username: u.username,
            fullName: u.fullName || u.username,
            email: u.email || '',
            phone: u.phone || '',
            passwordHash: u.passwordHash,
            roleCode: u.role || 'FRONT_DESK',
            customerId: linkedCustomerId,
            isActive: u.isActive !== false,
            tokenVersion: Number(u.tokenVersion || 0),
            lastLoginAt: u.lastLoginAt ? new Date(u.lastLoginAt) : null,
          },
        });
        await tx.userBranchAccess.deleteMany({ where: { userId: u.userId } });
        for (const bid of branchIds) {
          await tx.userBranchAccess.create({ data: { userId: u.userId, branchId: bid } });
        }
      });
      migrated++;
    }
    return { migrated, skipped: 0, errors: [] };
  });

  // 4. Tailors
  const tailors = readJsonArray(snapshotDir, 'tailors');
  await recordBatch('tailors', 0, tailors.length, async () => {
    let migrated = 0;
    for (const t of tailors) {
      await prisma.tailor.upsert({
        where: { id: t.id },
        update: {
          name: t.name,
          phone: t.phone || '',
          specialization: t.specialization || '',
          experienceYears: Number(t.experienceYears ?? 5),
          defaultPieceRate: toDec(t.defaultPieceRate, 250),
          availability: t.availability || 'Available',
          active: t.active !== false,
          branchId: t.branchId || 'BR-001',
          notes: t.notes || '',
        },
        create: {
          id: t.id,
          name: t.name,
          phone: t.phone || '',
          specialization: t.specialization || '',
          experienceYears: Number(t.experienceYears ?? 5),
          defaultPieceRate: toDec(t.defaultPieceRate, 250),
          availability: t.availability || 'Available',
          active: t.active !== false,
          branchId: t.branchId || 'BR-001',
          notes: t.notes || '',
        },
      });
      migrated++;
    }
    return { migrated, skipped: 0, errors: [] };
  });

  // 5. Catalog Products
  const products = readJsonArray(snapshotDir, 'catalogproducts');
  await recordBatch('catalogproducts', 0, products.length, async () => {
    let migrated = 0;
    for (const p of products) {
      await prisma.$transaction(async (tx) => {
        await tx.catalogProduct.upsert({
          where: { productId: p.productId },
          update: {
            sku: p.sku,
            name: p.name,
            categoryName: p.category || 'Uncategorized',
            price: toDec(p.price, 0),
            mrp: toDecOrNull(p.mrp),
            costPrice: toDec(p.costPrice, 0),
            publicationStatus: mapPubStatus(p.publicationStatus),
            isActive: p.isActive !== false,
            availability: mapAvailStatus(p.availability),
            customizable: p.customizable !== false,
            mainImage: String(p.mainImage || ''),
            imagesJson: Array.isArray(p.images) ? p.images : [],
            description: String(p.description || ''),
            fabricNote: String(p.fabricNote || ''),
            fabric: String(p.fabric || ''),
            occasion: String(p.occasion || ''),
            embellishment: String(p.embellishment || ''),
          },
          create: {
            productId: p.productId,
            sku: p.sku,
            name: p.name,
            categoryName: p.category || 'Uncategorized',
            price: toDec(p.price, 0),
            mrp: toDecOrNull(p.mrp),
            costPrice: toDec(p.costPrice, 0),
            publicationStatus: mapPubStatus(p.publicationStatus),
            isActive: p.isActive !== false,
            availability: mapAvailStatus(p.availability),
            customizable: p.customizable !== false,
            mainImage: String(p.mainImage || ''),
            imagesJson: Array.isArray(p.images) ? p.images : [],
            description: String(p.description || ''),
            fabricNote: String(p.fabricNote || ''),
            fabric: String(p.fabric || ''),
            occasion: String(p.occasion || ''),
            embellishment: String(p.embellishment || ''),
          },
        });

        await tx.productVariant.deleteMany({ where: { productId: p.productId } });
        if (Array.isArray(p.variants)) {
          for (const v of p.variants) {
            await tx.productVariant.create({
              data: {
                productId: p.productId,
                sku: String(v.sku || `${p.sku}-${v.size || 'STD'}`),
                size: String(v.size || 'Free Size'),
                color: String(v.color || 'Standard'),
                stock: Number(v.stock || 0),
                availability: mapAvailStatus(v.availability),
                priceAdjustment: toDec(v.priceAdjustment, 0),
              },
            });
          }
        }

        await tx.productGalleryImage.deleteMany({ where: { productId: p.productId } });
        if (Array.isArray(p.imageGallery)) {
          for (let idx = 0; idx < p.imageGallery.length; idx++) {
            const g = p.imageGallery[idx];
            await tx.productGalleryImage.create({
              data: {
                productId: p.productId,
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
      });
      migrated++;
    }
    return { migrated, skipped: 0, errors: [] };
  });

  // 6. Media Assets Metadata (binaries migrated to Hostinger FS in Phase 5)
  const mediaAssets = readJsonArray(snapshotDir, 'media_assets');
  const validMediaIds = new Set<string>();
  await recordBatch('media_assets', 0, mediaAssets.length, async () => {
    let migrated = 0;
    for (const m of mediaAssets) {
      validMediaIds.add(m.fileId);
      const category = mapMediaCategory(m.category);
      const visibility =
        category === 'ORDER_REFERENCE' || category === 'DESIGN_STUDIO' || category === 'ATTACHMENT' || category === 'INVENTORY_REFERENCE'
          ? 'PRIVATE'
          : 'PUBLIC';
      const fileKey = mapMediaFileKey(m);
      await prisma.mediaAsset.upsert({
        where: { fileId: m.fileId },
        update: {
          fileKey,
          originalFilename: String(m.originalFilename || `${m.fileId}.jpg`).slice(0, 160),
          mimeType: String(m.mimeType || 'image/jpeg').slice(0, 32),
          fileSize: Number(m.fileSize || 0),
          checksum: String(m.checksum || ''.padEnd(64, '0')).slice(0, 64),
          storageType: 'FILESYSTEM',
          width: m.width ? Number(m.width) : null,
          height: m.height ? Number(m.height) : null,
          category,
          title: String(m.title || '').slice(0, 200),
          altText: String(m.altText || '').slice(0, 300),
          notes: String(m.notes || ''),
          tagsJson: Array.isArray(m.tags) ? m.tags : [],
          usageRefsJson: Array.isArray(m.usageRefs) ? m.usageRefs : [],
          visibility,
          branchId: m.branchId || 'BR-001',
          uploadedBy: String(m.uploadedBy || 'SYSTEM').slice(0, 120),
          legacyOrderId: String(m.orderId || ''),
          legacyCustomerId: String(m.customerId || ''),
          legacyProductId: String(m.productId || ''),
          isDeleted: Boolean(m.isDeleted),
        },
        create: {
          fileId: m.fileId,
          fileKey,
          originalFilename: String(m.originalFilename || `${m.fileId}.jpg`).slice(0, 160),
          mimeType: String(m.mimeType || 'image/jpeg').slice(0, 32),
          fileSize: Number(m.fileSize || 0),
          checksum: String(m.checksum || ''.padEnd(64, '0')).slice(0, 64),
          storageType: 'FILESYSTEM',
          width: m.width ? Number(m.width) : null,
          height: m.height ? Number(m.height) : null,
          category,
          title: String(m.title || '').slice(0, 200),
          altText: String(m.altText || '').slice(0, 300),
          notes: String(m.notes || ''),
          tagsJson: Array.isArray(m.tags) ? m.tags : [],
          usageRefsJson: Array.isArray(m.usageRefs) ? m.usageRefs : [],
          visibility,
          branchId: m.branchId || 'BR-001',
          uploadedBy: String(m.uploadedBy || 'SYSTEM').slice(0, 120),
          legacyOrderId: String(m.orderId || ''),
          legacyCustomerId: String(m.customerId || ''),
          legacyProductId: String(m.productId || ''),
          isDeleted: Boolean(m.isDeleted),
          uploadedAt: m.uploadedAt ? new Date(m.uploadedAt) : new Date(),
        },
      });
      migrated++;
    }
    return { migrated, skipped: 0, errors: [] };
  });

  // 7. Orders (with measurements, specs, materials, notes, history, conversions, bottomWear, referenceMediaLinks)
  const orders = readJsonArray(snapshotDir, 'orders');
  await recordBatch('orders', 0, orders.length, async () => {
    let migrated = 0;
    const errors: Array<{ id: string; error: string }> = [];
    for (const o of orders) {
      try {
        const oid = String(o.id);
        const rawCid = String(o.customer?.customerId || '').trim();
        const linkedCid = rawCid && validCustomerIds.has(rawCid) ? rawCid : null;
        const b = o.billing || {};
        const add = b.additionalCharges || {};
        const m = o.measurements || {};

        await prisma.$transaction(async (tx) => {
          await tx.order.upsert({
            where: { id: oid },
            update: {
              serialNumber: String(o.serialNumber || ''),
              branchId: o.branchId || 'BR-001',
              idempotencyKey: o.idempotencyKey || null,
              orderSource: o.orderSource === 'ONLINE' ? 'ONLINE' : 'OFFLINE',
              status: String(o.status || 'NEW'),
              orderStatus: String(o.orderStatus || 'CONFIRMED'),
              productionStatus: String(o.productionStatus || 'AWAITING_CUTTING'),
              fulfillmentStatus: String(o.fulfillmentStatus || 'NOT_READY'),
              currentStep: Number(o.currentStep || 1),
              customerId: linkedCid,
              rawCustomerId: rawCid,
              oldRNo: String(o.customer?.oldRNo || ''),
              billNumber: String(o.customer?.billNumber || oid),
              orderDateStr: String(o.customer?.date || b.orderDate || ''),
              dueDateStr: String(b.dueDate || ''),
              customerNameSnap: String(o.customer?.customerName || 'Walk-in'),
              customerPhoneSnap: String(o.customer?.primaryPhone || ''),
              customerAddressSnap: String(o.customer?.fullAddress || ''),
              customerEmailSnap: String(o.customer?.email || ''),
              customerSnapshotJson: o.customer || {},
              subtotal: toDec(b.subtotal, 0),
              stitchingCharges: toDec(add.stitchingCharges, 0),
              materialCharges: toDec(add.materialCharges, 0),
              designCharges: toDec(add.designCharges, 0),
              otherCharges: toDec(add.otherCharges, 0),
              discount: toDec(add.discount, 0),
              grandTotal: toDec(b.grandTotal, 0),
              advanceAmount: toDec(b.advanceAmount, 0),
              amountPaid: toDec(b.amountPaid, 0),
              balanceAmount: toDec(b.balanceAmount, 0),
              paymentMethod: String(b.paymentMethod || 'Cash'),
              paymentStatus: mapPayStatus(b.paymentStatus),
              priority: mapPriority(b.priority),
              prioritySurcharge: toDec(b.prioritySurcharge, 0),
              prioritySnapshotJson: b.prioritySnapshot || undefined,
              deliveryNotes: String(b.deliveryNotes || ''),
              referralId: String(b.referralId || ''),
              referredBy: String(b.referredBy || ''),
              referralNotes: String(b.referralNotes || ''),
              cuttingIsNoted: Boolean(o.cuttingDetails?.isNoted),
              cuttingDetailsJson: o.cuttingDetails || undefined,
              stitchingDetailsJson: o.stitchingDetails || undefined,
              qcDetailsJson: o.qcDetails || undefined,
              dispatchDetailsJson: o.dispatchDetails || undefined,
              capacityOverrideJson: o.capacityOverride || undefined,
              customizationSnapJson: o.customizationSnapshot || undefined,
              garmentQuantitiesJson: Array.isArray(o.garmentQuantities) ? o.garmentQuantities : [],
              productionMilestonesJson: o.productionMilestones || undefined,
              notificationHistoryJson: Array.isArray(o.notificationHistory) ? o.notificationHistory : [],
              referenceImagesJson: Array.isArray(o.referenceImages) ? o.referenceImages : [],
            },
            create: {
              id: oid,
              serialNumber: String(o.serialNumber || ''),
              branchId: o.branchId || 'BR-001',
              idempotencyKey: o.idempotencyKey || null,
              orderSource: o.orderSource === 'ONLINE' ? 'ONLINE' : 'OFFLINE',
              status: String(o.status || 'NEW'),
              orderStatus: String(o.orderStatus || 'CONFIRMED'),
              productionStatus: String(o.productionStatus || 'AWAITING_CUTTING'),
              fulfillmentStatus: String(o.fulfillmentStatus || 'NOT_READY'),
              currentStep: Number(o.currentStep || 1),
              customerId: linkedCid,
              rawCustomerId: rawCid,
              oldRNo: String(o.customer?.oldRNo || ''),
              billNumber: String(o.customer?.billNumber || oid),
              orderDateStr: String(o.customer?.date || b.orderDate || ''),
              dueDateStr: String(b.dueDate || ''),
              customerNameSnap: String(o.customer?.customerName || 'Walk-in'),
              customerPhoneSnap: String(o.customer?.primaryPhone || ''),
              customerAddressSnap: String(o.customer?.fullAddress || ''),
              customerEmailSnap: String(o.customer?.email || ''),
              customerSnapshotJson: o.customer || {},
              subtotal: toDec(b.subtotal, 0),
              stitchingCharges: toDec(add.stitchingCharges, 0),
              materialCharges: toDec(add.materialCharges, 0),
              designCharges: toDec(add.designCharges, 0),
              otherCharges: toDec(add.otherCharges, 0),
              discount: toDec(add.discount, 0),
              grandTotal: toDec(b.grandTotal, 0),
              advanceAmount: toDec(b.advanceAmount, 0),
              amountPaid: toDec(b.amountPaid, 0),
              balanceAmount: toDec(b.balanceAmount, 0),
              paymentMethod: String(b.paymentMethod || 'Cash'),
              paymentStatus: mapPayStatus(b.paymentStatus),
              priority: mapPriority(b.priority),
              prioritySurcharge: toDec(b.prioritySurcharge, 0),
              prioritySnapshotJson: b.prioritySnapshot || undefined,
              deliveryNotes: String(b.deliveryNotes || ''),
              referralId: String(b.referralId || ''),
              referredBy: String(b.referredBy || ''),
              referralNotes: String(b.referralNotes || ''),
              cuttingIsNoted: Boolean(o.cuttingDetails?.isNoted),
              cuttingDetailsJson: o.cuttingDetails || undefined,
              stitchingDetailsJson: o.stitchingDetails || undefined,
              qcDetailsJson: o.qcDetails || undefined,
              dispatchDetailsJson: o.dispatchDetails || undefined,
              capacityOverrideJson: o.capacityOverride || undefined,
              customizationSnapJson: o.customizationSnapshot || undefined,
              garmentQuantitiesJson: Array.isArray(o.garmentQuantities) ? o.garmentQuantities : [],
              productionMilestonesJson: o.productionMilestones || undefined,
              notificationHistoryJson: Array.isArray(o.notificationHistory) ? o.notificationHistory : [],
              referenceImagesJson: Array.isArray(o.referenceImages) ? o.referenceImages : [],
              createdAt: o.createdAt ? new Date(o.createdAt) : new Date(),
            },
          });

          // Order Items
          await tx.orderItem.deleteMany({ where: { orderId: oid } });
          if (Array.isArray(b.items)) {
            for (let idx = 0; idx < b.items.length; idx++) {
              const it = b.items[idx];
              await tx.orderItem.create({
                data: {
                  id: String(it.id || `${oid}-item-${idx + 1}`).slice(0, 64),
                  orderId: oid,
                  category: String(it.category || ''),
                  itemName: String(it.itemName || 'Garment'),
                  description: String(it.description || ''),
                  quantity: Number(it.quantity || 1),
                  rate: toDec(it.rate, 0),
                  amount: toDec(it.amount, 0),
                },
              });
            }
          }

          // Garment Specs & Materials
          await tx.orderGarmentSpec.deleteMany({ where: { orderId: oid } });
          const specIdMap = new Map<string, string>();
          if (Array.isArray(o.garmentSpecs)) {
            for (let idx = 0; idx < o.garmentSpecs.length; idx++) {
              const s = o.garmentSpecs[idx];
              const sid = String(s.id || `${oid}-spec-${idx + 1}`).slice(0, 64);
              specIdMap.set(String(s.id || ''), sid);
              await tx.orderGarmentSpec.create({
                data: {
                  id: sid,
                  orderId: oid,
                  garmentNumber: Number(s.garmentNumber || idx + 1),
                  category: String(s.category || ''),
                  title: String(s.title || ''),
                  sleeveType: String(s.sleeveType || ''),
                  garmentType: String(s.garmentType || ''),
                  slit: String(s.slit || 'No').slice(0, 32),
                  zip: String(s.zip || 'No').slice(0, 32),
                  lining: String(s.lining || 'Yes').slice(0, 32),
                  neckType: String(s.neckType || 'Standard').slice(0, 64),
                  frontNeckDesign: String(s.frontNeckDesign || '').slice(0, 180),
                  backNeckDesign: String(s.backNeckDesign || '').slice(0, 180),
                  frontHookOrBack: String(s.frontHookOrBack || 'Front Hook').slice(0, 48),
                  neckDepthNotes: String(s.neckDepthNotes || ''),
                  fitting: String(s.fitting || 'M+').slice(0, 48),
                  bottomStyle: String(s.bottomStyle || 'Salwar').slice(0, 64),
                  regionalStyle: String(s.regionalStyle || '').slice(0, 64),
                  cuttingStatus: String(s.cuttingStatus || 'Pending').slice(0, 32),
                  stitchingDetailsJson: s.stitchingDetails || undefined,
                  referenceImagesJson: Array.isArray(s.referenceImages) ? s.referenceImages : [],
                  customerInstructions: String(s.customerInstructions || ''),
                  tailorInstructions: String(s.tailorInstructions || ''),
                  specialDesignNotes: String(s.specialDesignNotes || ''),
                },
              });

              if (Array.isArray(s.materials)) {
                for (let mIdx = 0; mIdx < s.materials.length; mIdx++) {
                  const mat = s.materials[mIdx];
                  await tx.orderGarmentMaterial.create({
                    data: {
                      id: String(mat.id || `${sid}-mat-${mIdx + 1}`).slice(0, 64),
                      garmentSpecId: sid,
                      category: String(mat.category || '').slice(0, 64),
                      name: String(mat.name || '').slice(0, 120),
                      quantity: String(mat.quantity || '').slice(0, 64),
                      source: String(mat.source || '').slice(0, 48),
                      receivedStatus: String(mat.receivedStatus || '').slice(0, 32),
                      notes: String(mat.notes || ''),
                    },
                  });
                }
              }
            }
          }

          // Measurement Snapshot
          await tx.measurementSnapshot.upsert({
            where: { orderId: oid },
            update: {
              sourceId: String(m.id || ''),
              name: String(m.name || ''),
              unit: mapMeasureUnit(m.unit),
              measuredDate: String(m.date || ''),
              shoulder: toDecOrNull(m.shoulder),
              chest: toDecOrNull(m.chest),
              bust: toDecOrNull(m.bust),
              upperBust: toDecOrNull(m.upperBust),
              underBust: toDecOrNull(m.underBust),
              shLowerChest: toDecOrNull(m.shLowerChest),
              shUpperHip: toDecOrNull(m.shUpperHip),
              waist: toDecOrNull(m.waist),
              hip: toDecOrNull(m.hip),
              armhole: toDecOrNull(m.armhole),
              sleeveLength: toDecOrNull(m.sleeveLength),
              sleeveRound: toDecOrNull(m.sleeveRound),
              bicep: toDecOrNull(m.bicep),
              elbow: toDecOrNull(m.elbow),
              wrist: toDecOrNull(m.wrist),
              blouseLength: toDecOrNull(m.blouseLength),
              topLength: toDecOrNull(m.topLength),
              frontLength: toDecOrNull(m.frontLength),
              backLength: toDecOrNull(m.backLength),
              frontNeckDepth: toDecOrNull(m.frontNeckDepth),
              backNeckDepth: toDecOrNull(m.backNeckDepth),
              frontNeckWidth: toDecOrNull(m.frontNeckWidth),
              backNeckWidth: toDecOrNull(m.backNeckWidth),
              lowerWaist: toDecOrNull(m.lowerWaist),
              lowerHip: toDecOrNull(m.lowerHip),
              thigh: toDecOrNull(m.thigh),
              knee: toDecOrNull(m.knee),
              calf: toDecOrNull(m.calf),
              ankle: toDecOrNull(m.ankle),
              bottomLength: toDecOrNull(m.bottomLength),
              inseam: toDecOrNull(m.inseam),
              outseam: toDecOrNull(m.outseam),
              crotch: toDecOrNull(m.crotch),
              notes: String(m.notes || ''),
              rawMeasurementsJson: m,
            },
            create: {
              orderId: oid,
              sourceId: String(m.id || ''),
              name: String(m.name || ''),
              unit: mapMeasureUnit(m.unit),
              measuredDate: String(m.date || ''),
              shoulder: toDecOrNull(m.shoulder),
              chest: toDecOrNull(m.chest),
              bust: toDecOrNull(m.bust),
              upperBust: toDecOrNull(m.upperBust),
              underBust: toDecOrNull(m.underBust),
              shLowerChest: toDecOrNull(m.shLowerChest),
              shUpperHip: toDecOrNull(m.shUpperHip),
              waist: toDecOrNull(m.waist),
              hip: toDecOrNull(m.hip),
              armhole: toDecOrNull(m.armhole),
              sleeveLength: toDecOrNull(m.sleeveLength),
              sleeveRound: toDecOrNull(m.sleeveRound),
              bicep: toDecOrNull(m.bicep),
              elbow: toDecOrNull(m.elbow),
              wrist: toDecOrNull(m.wrist),
              blouseLength: toDecOrNull(m.blouseLength),
              topLength: toDecOrNull(m.topLength),
              frontLength: toDecOrNull(m.frontLength),
              backLength: toDecOrNull(m.backLength),
              frontNeckDepth: toDecOrNull(m.frontNeckDepth),
              backNeckDepth: toDecOrNull(m.backNeckDepth),
              frontNeckWidth: toDecOrNull(m.frontNeckWidth),
              backNeckWidth: toDecOrNull(m.backNeckWidth),
              lowerWaist: toDecOrNull(m.lowerWaist),
              lowerHip: toDecOrNull(m.lowerHip),
              thigh: toDecOrNull(m.thigh),
              knee: toDecOrNull(m.knee),
              calf: toDecOrNull(m.calf),
              ankle: toDecOrNull(m.ankle),
              bottomLength: toDecOrNull(m.bottomLength),
              inseam: toDecOrNull(m.inseam),
              outseam: toDecOrNull(m.outseam),
              crotch: toDecOrNull(m.crotch),
              notes: String(m.notes || ''),
              rawMeasurementsJson: m,
            },
          });

          await tx.measurementCustomField.deleteMany({ where: { orderId: oid } });
          if (Array.isArray(m.customFields) && m.customFields.length > 0) {
            await tx.measurementCustomField.createMany({
              data: m.customFields.map((cf: any, idx: number) => ({
                orderId: oid,
                fieldKey: String(cf.id || `cf-${idx + 1}`).slice(0, 48),
                code: String(cf.code || '').slice(0, 24),
                label: String(cf.label || '').slice(0, 120),
                valueStr: String(cf.value ?? '').slice(0, 48),
                note: String(cf.note || '').slice(0, 255),
              })),
            });
          }

          // Workflow History
          await tx.orderStatusHistory.deleteMany({ where: { orderId: oid } });
          if (Array.isArray(o.workflowHistory) && o.workflowHistory.length > 0) {
            await tx.orderStatusHistory.createMany({
              data: o.workflowHistory.map((wh: any) => ({
                orderId: oid,
                fromStatus: String(wh.fromStatus || '').slice(0, 40),
                toStatus: String(wh.toStatus || '').slice(0, 40),
                stage: String(wh.stage || 'ORDER').slice(0, 24),
                changedBy: String(wh.changedBy || 'SYSTEM').slice(0, 120),
                role: String(wh.role || '').slice(0, 32),
                note: String(wh.note || ''),
                changedAt: wh.timestamp ? new Date(wh.timestamp) : new Date(),
              })),
            });
          }

          // Bottom Wear Records
          await tx.bottomWearRecord.deleteMany({ where: { orderId: oid } });
          if (Array.isArray(o.bottomWearRecords) && o.bottomWearRecords.length > 0) {
            await tx.bottomWearRecord.createMany({
              data: o.bottomWearRecords.map((bw: any) => ({
                orderId: oid,
                bottomType: String(bw.type || 'Salwar').slice(0, 64),
                quantity: Number(bw.quantity || 1),
                identificationColor: String(bw.identificationColor || '').slice(0, 48),
                measurementsJson: bw.measurements || undefined,
                convertedMeasurementsJson: bw.convertedMeasurements || undefined,
              })),
            });
          }

          // Manual Conversions
          if (o.conversionRecords && typeof o.conversionRecords === 'object') {
            for (const [gKey, ws] of Object.entries(o.conversionRecords)) {
              const cType = gKey === '__WORKSHEET_KURTHI__' ? 'KURTHI' : 'ORDER_WORKSHEET';
              await tx.manualConversion.upsert({
                where: { orderId_conversionType_garmentKey: { orderId: oid, conversionType: cType, garmentKey: gKey.slice(0, 64) } },
                update: { worksheetJson: ws as any },
                create: {
                  orderId: oid,
                  conversionType: cType,
                  garmentKey: gKey.slice(0, 64),
                  customerId: rawCid,
                  customerName: String(o.customer?.customerName || ''),
                  billNumber: String(o.customer?.billNumber || oid),
                  unit: mapMeasureUnit(m.unit),
                  worksheetJson: ws as any,
                },
              });
            }
          }

          // Order Reference Media Links
          await tx.orderReferenceMedia.deleteMany({ where: { orderId: oid } });
          if (Array.isArray(o.referenceImages)) {
            for (const ref of o.referenceImages) {
              const mid = String(ref.mediaId || ref.id || '').trim();
              if (!mid || !validMediaIds.has(mid)) continue;
              await tx.orderReferenceMedia.create({
                data: {
                  orderId: oid,
                  mediaId: mid,
                  garmentType: String(ref.garmentType || '').slice(0, 80),
                  title: String(ref.title || '').slice(0, 200),
                  notes: String(ref.notes || ''),
                },
              });
            }
          }
        });
        migrated++;
      } catch (err: any) {
        errors.push({ id: String(o.id || 'unknown'), error: err?.message || 'Error' });
      }
    }
    return { migrated, skipped: 0, errors };
  });

  // 8. Payments
  const payments = readJsonArray(snapshotDir, 'payments');
  await recordBatch('payments', 0, payments.length, async () => {
    let migrated = 0;
    for (const p of payments) {
      const txRef = p.transactionReference && String(p.transactionReference).trim() !== ''
        ? String(p.transactionReference).trim()
        : null;
      const cid = p.customerId && validCustomerIds.has(p.customerId) ? p.customerId : null;
      await prisma.payment.upsert({
        where: { paymentId: p.paymentId },
        update: {
          orderId: p.orderId,
          customerId: cid,
          amount: toDec(p.amount, 0),
          paymentType: String(p.paymentType || 'PARTIAL'),
          paymentMethod: String(p.paymentMethod || 'CASH'),
          provider: String(p.provider || 'MANUAL'),
          transactionReference: txRef,
          idempotencyKey: p.idempotencyKey || null,
          paymentDate: p.paymentDate ? new Date(p.paymentDate) : new Date(),
          paymentStatus: String(p.paymentStatus || 'VERIFIED'),
          receivedBy: String(p.receivedBy || 'STAFF'),
          branchId: p.branchId || 'BR-001',
          notes: String(p.notes || ''),
        },
        create: {
          paymentId: p.paymentId,
          orderId: p.orderId,
          customerId: cid,
          amount: toDec(p.amount, 0),
          paymentType: String(p.paymentType || 'PARTIAL'),
          paymentMethod: String(p.paymentMethod || 'CASH'),
          provider: String(p.provider || 'MANUAL'),
          transactionReference: txRef,
          idempotencyKey: p.idempotencyKey || null,
          paymentDate: p.paymentDate ? new Date(p.paymentDate) : new Date(),
          paymentStatus: String(p.paymentStatus || 'VERIFIED'),
          receivedBy: String(p.receivedBy || 'STAFF'),
          branchId: p.branchId || 'BR-001',
          notes: String(p.notes || ''),
        },
      });
      migrated++;
    }
    return { migrated, skipped: 0, errors: [] };
  });

  // 9. Production Jobs
  const jobs = readJsonArray(snapshotDir, 'production_jobs');
  await recordBatch('production_jobs', 0, jobs.length, async () => {
    let migrated = 0;
    for (const j of jobs) {
      await prisma.productionJob.upsert({
        where: { jobId: j.jobId },
        update: {
          orderId: j.orderId,
          orderItemId: String(j.orderItemId || ''),
          customerId: String(j.customerId || ''),
          customerName: String(j.customerName || ''),
          garmentType: String(j.garmentType || ''),
          quantity: Number(j.quantity || 1),
          measurementSnapJson: j.measurementSnapshot || {},
          conversionInstJson: j.conversionInstructions || {},
          bottomWearJson: j.bottomWearDetails || undefined,
          assignedDepartment: String(j.assignedDepartment || 'CUTTING'),
          assignedEmployee: String(j.assignedEmployee || ''),
          priority: mapPriority(j.priority),
          dueDate: String(j.dueDate || ''),
          productionStatus: String(j.productionStatus || 'AWAITING_CUTTING'),
          fulfillmentStatus: String(j.fulfillmentStatus || 'NOT_READY'),
          reworkHistoryJson: j.reworkHistory || [],
          transitionHistoryJson: j.transitionHistory || [],
        },
        create: {
          jobId: j.jobId,
          orderId: j.orderId,
          orderItemId: String(j.orderItemId || ''),
          customerId: String(j.customerId || ''),
          customerName: String(j.customerName || ''),
          garmentType: String(j.garmentType || ''),
          quantity: Number(j.quantity || 1),
          measurementSnapJson: j.measurementSnapshot || {},
          conversionInstJson: j.conversionInstructions || {},
          bottomWearJson: j.bottomWearDetails || undefined,
          assignedDepartment: String(j.assignedDepartment || 'CUTTING'),
          assignedEmployee: String(j.assignedEmployee || ''),
          priority: mapPriority(j.priority),
          dueDate: String(j.dueDate || ''),
          productionStatus: String(j.productionStatus || 'AWAITING_CUTTING'),
          fulfillmentStatus: String(j.fulfillmentStatus || 'NOT_READY'),
          reworkHistoryJson: j.reworkHistory || [],
          transitionHistoryJson: j.transitionHistory || [],
        },
      });
      migrated++;
    }
    return { migrated, skipped: 0, errors: [] };
  });

  // 10. Order Checklist Tasks
  const tasks = readJsonArray(snapshotDir, 'orderchecklisttasks');
  await recordBatch('orderchecklisttasks', 0, tasks.length, async () => {
    let migrated = 0;
    for (const t of tasks) {
      await prisma.orderChecklistTask.upsert({
        where: { orderId_taskId: { orderId: t.orderId, taskId: t.taskId } },
        update: {
          department: String(t.department || 'CUTTING'),
          title: String(t.title || ''),
          mandatory: t.mandatory !== false,
          orderIndex: Number(t.orderIndex || 0),
          status: String(t.status || 'PENDING'),
          completedBy: String(t.completedBy || ''),
          completedAt: t.completedAt ? new Date(t.completedAt) : null,
          notes: String(t.notes || ''),
          templateId: String(t.templateId || ''),
          templateVersion: Number(t.templateVersion || 1),
        },
        create: {
          orderId: t.orderId,
          taskId: t.taskId,
          department: String(t.department || 'CUTTING'),
          title: String(t.title || ''),
          mandatory: t.mandatory !== false,
          orderIndex: Number(t.orderIndex || 0),
          status: String(t.status || 'PENDING'),
          completedBy: String(t.completedBy || ''),
          completedAt: t.completedAt ? new Date(t.completedAt) : null,
          notes: String(t.notes || ''),
          templateId: String(t.templateId || ''),
          templateVersion: Number(t.templateVersion || 1),
        },
      });
      migrated++;
    }
    return { migrated, skipped: 0, errors: [] };
  });

  // 11. Operational Alerts
  const alerts = readJsonArray(snapshotDir, 'operationalalerts');
  await recordBatch('operationalalerts', 0, alerts.length, async () => {
    let migrated = 0;
    for (const a of alerts) {
      await prisma.operationalAlert.upsert({
        where: { alertKey: a.alertKey },
        update: {
          orderId: a.orderId,
          department: String(a.department || 'OPERATIONS'),
          type: String(a.type || 'OVERDUE_ORDER'),
          title: String(a.title || ''),
          reason: String(a.reason || ''),
          isRead: Boolean(a.isRead),
        },
        create: {
          alertKey: a.alertKey,
          orderId: a.orderId,
          department: String(a.department || 'OPERATIONS'),
          type: String(a.type || 'OVERDUE_ORDER'),
          title: String(a.title || ''),
          reason: String(a.reason || ''),
          isRead: Boolean(a.isRead),
        },
      });
      migrated++;
    }
    return { migrated, skipped: 0, errors: [] };
  });

  return { runId };
}

if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  runMySQLImport()
    .then(async (res) => {
      console.log('MySQL ETL import finished:', JSON.stringify(res));
      await disconnectPrisma();
    })
    .catch(async (err) => {
      console.error('MySQL ETL import failed:', err);
      await disconnectPrisma();
      process.exit(1);
    });
}
