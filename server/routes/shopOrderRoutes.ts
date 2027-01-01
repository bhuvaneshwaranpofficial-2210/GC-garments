import { Router, Request, Response } from 'express';
import { getPrisma } from '../prisma';
import { deleteMediaFromStorage } from '../services/mediaStorageService';
import { requirePermission } from '../middleware/auth';
import { deductStockForShopBill, restoreStockForShopBillCancel } from '../services/inventoryService';

const router = Router();

async function allocateNextShopBillNumber(tx?: any): Promise<string> {
  const client = tx || getPrisma();
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yy = String(now.getFullYear()).slice(-2);
  const prefix = `SH${dd}${mm}${yy}`;

  const existing = await client.$queryRaw<Array<{ bill_number: string }>>`
    SELECT bill_number FROM shop_orders WHERE LEFT(bill_number, ${prefix.length}) = ${prefix} FOR UPDATE
  `;
  let maxSeq = 0;
  for (const row of existing) {
    const suffix = String(row.bill_number || '').slice(prefix.length);
    if (/^\d+$/.test(suffix)) {
      const n = Number(suffix);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

async function allocateNextShopCustomerId(customerName: string, tx?: any): Promise<string> {
  const client = tx || getPrisma();
  const firstLetter = String(customerName || 'S')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 1) || 'S';
  const prefix = `S${firstLetter}`;
  const existing = await client.$queryRaw<Array<{ shop_customer_id: string }>>`
    SELECT shop_customer_id FROM shop_customers WHERE LEFT(shop_customer_id, ${prefix.length}) = ${prefix} FOR UPDATE
  `;
  let maxNum = 0;
  for (const row of existing) {
    const suffix = String(row.shop_customer_id || '').slice(prefix.length);
    if (/^\d+$/.test(suffix)) {
      const n = Number(suffix);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

function fromPrismaRelationship(val: unknown): string {
  const s = String(val || '').trim();
  if (s === 'W_O' || s === 'W/O') return 'W/O';
  if (s === 'S_O' || s === 'S/O') return 'S/O';
  if (s === 'C/O') return 'C/O';
  if (s === 'D_O' || s === 'D/O') return 'D/O';
  return 'D/O';
}

function toPrismaRelationship(val: unknown): 'W_O' | 'D_O' | 'S_O' | 'None' {
  const s = String(val || '').trim().toUpperCase();
  if (s === 'W/O' || s === 'W_O') return 'W_O';
  if (s === 'D/O' || s === 'D_O') return 'D_O';
  if (s === 'S/O' || s === 'S_O') return 'S_O';
  return 'None';
}

function extractUpTo5Phones(
  primary?: unknown,
  secondary?: unknown,
  additionalJson?: unknown,
  phonesTable?: Array<{ rawPhone?: string | null }>
): { primaryPhone: string; secondaryPhone: string; additionalPhones: string[]; allPhones: string[] } {
  const seen = new Set<string>();
  const ordered: string[] = [];
  const push = (val: unknown) => {
    const cleaned = String(val || '').trim();
    if (!cleaned) return;
    const norm = cleaned.replace(/\D/g, '') || cleaned.toLowerCase();
    if (seen.has(norm)) return;
    seen.add(norm);
    if (ordered.length < 5) ordered.push(cleaned);
  };

  push(primary);
  push(secondary);
  if (Array.isArray(additionalJson)) {
    for (const p of additionalJson) push(p);
  }
  if (Array.isArray(phonesTable)) {
    for (const row of phonesTable) push(row?.rawPhone);
  }

  return {
    primaryPhone: ordered[0] || '',
    secondaryPhone: ordered[1] || '',
    additionalPhones: ordered.slice(2, 5),
    allPhones: ordered.slice(0, 5),
  };
}

// GET /api/shop/customers (searches shop_customers AND existing 4,000+ legacy shop customers)
router.get('/customers', async (req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const q = String(req.query.q || '').trim().toLowerCase();
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));

    const [allShopRows, allLegacyRows] = await Promise.all([
      prisma.shopCustomer.findMany({
        include: { measurements: true },
        orderBy: { updatedAt: 'desc' },
        take: 1000,
      }),
      prisma.customer.findMany({
        where: { isArchived: false },
        include: {
          addresses: true,
          masterMeasurements: true,
          phones: { orderBy: { slotOrder: 'asc' } },
        },
        orderBy: { customerId: 'asc' },
        take: 5000,
      }),
    ]);

    const legacyById = new Map(allLegacyRows.map((c) => [c.customerId, c]));

    const normalizedShopRows = allShopRows.map((c) => {
      const legacyMatch = legacyById.get(c.shopCustomerId);
      const mergedPhones = extractUpTo5Phones(
        c.primaryPhone,
        c.secondaryPhone,
        c.additionalPhonesJson ?? legacyMatch?.additionalPhonesJson,
        legacyMatch?.phones
      );
      return {
        ...c,
        primaryPhone: mergedPhones.primaryPhone,
        secondaryPhone: mergedPhones.secondaryPhone,
        additionalPhones: mergedPhones.additionalPhones,
        allPhones: mergedPhones.allPhones,
      };
    });

    const shopRows = q
      ? normalizedShopRows.filter(
          (c) =>
            String(c.customerName || '').toLowerCase().includes(q) ||
            String(c.identification || '').toLowerCase().includes(q) ||
            c.allPhones.some((ph) => ph.toLowerCase().includes(q)) ||
            String(c.shopCustomerId || '').toLowerCase().includes(q) ||
            String(c.oldRNo || '').toLowerCase().includes(q)
        )
      : normalizedShopRows;

    const mappedAllLegacy = allLegacyRows.map((c) => {
      const addr = c.addresses?.[0];
      const masterJson =
        c.masterMeasurements?.longDressJson && typeof c.masterMeasurements.longDressJson === 'object'
          ? (c.masterMeasurements.longDressJson as Record<string, string>)
          : null;
      const phoneSet = extractUpTo5Phones(
        c.primaryPhone,
        c.secondaryPhone,
        c.additionalPhonesJson,
        c.phones
      );
      return {
        shopCustomerId: c.customerId,
        oldRNo: c.oldRNo || '',
        customerName: c.customerName,
        identification: '',
        relationshipType: fromPrismaRelationship(c.relationshipType),
        relationName: c.husbandName || c.fatherName || '',
        primaryPhone: phoneSet.primaryPhone,
        secondaryPhone: phoneSet.secondaryPhone,
        additionalPhones: phoneSet.additionalPhones,
        allPhones: phoneSet.allPhones,
        doorNo: addr?.doorNo || '',
        street: addr?.street || '',
        areaLocation: addr?.areaLocation || '',
        city: addr?.city || '',
        district: addr?.district || addr?.state || '',
        pinCode: addr?.pinCode || '',
        fullAddress: addr?.fullAddress || '',
        measurements: masterJson
          ? {
              shopCustomerId: c.customerId,
              unit: String(c.measurementUnit || 'in'),
              measurementsJson: masterJson,
              updatedAt: c.updatedAt,
            }
          : null,
      };
    });

    const legacyRows = q
      ? mappedAllLegacy.filter(
          (c) =>
            String(c.customerName || '').toLowerCase().includes(q) ||
            c.allPhones.some((ph) => ph.toLowerCase().includes(q)) ||
            String(c.shopCustomerId || '').toLowerCase().includes(q) ||
            String(c.oldRNo || '').toLowerCase().includes(q)
        )
      : mappedAllLegacy;

    // Deduplicate against ALL shop_customers rows (not just filtered) so edited legacy records never duplicate
    const seenIds = new Set(normalizedShopRows.map((r) => r.shopCustomerId));
    const seenPhones = new Set(normalizedShopRows.map((r) => r.primaryPhone).filter(Boolean));

    const mappedLegacy = legacyRows.filter(
      (c) => !seenIds.has(c.shopCustomerId) && (!c.primaryPhone || !seenPhones.has(c.primaryPhone))
    );

    const combined = [...shopRows, ...mappedLegacy].slice(0, limit);
    res.json({ ok: true, customers: combined });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to load shop customers' });
  }
});

// POST /api/shop/customers (create or update by shopCustomerId / primaryPhone + sync legacy DB row if present)
router.post('/customers', async (req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const body = req.body || {};
    const phoneInput = Array.isArray(body.allPhones)
      ? extractUpTo5Phones(body.allPhones[0], body.allPhones[1], body.allPhones.slice(2))
      : extractUpTo5Phones(body.primaryPhone, body.secondaryPhone, body.additionalPhones ?? body.additionalPhonesJson);

    const rawPhoneDigits = String(phoneInput.primaryPhone || '').replace(/\D/g, '');
    const primaryPhone = rawPhoneDigits.length > 10 ? rawPhoneDigits.slice(-10) : rawPhoneDigits;
    const customerName = String(body.customerName || '').trim();
    let targetId = String(body.shopCustomerId || '').trim();

    if (!customerName || (!targetId && primaryPhone.length < 10) || (targetId && primaryPhone.length < 6)) {
      return res.status(400).json({
        ok: false,
        error: targetId
          ? 'Customer name and a valid phone number are required.'
          : 'Customer name and 10-digit phone are required.',
      });
    }

    if (!targetId) {
      const byPhone = await prisma.shopCustomer.findFirst({
        where: { primaryPhone },
        include: { measurements: true },
      });
      if (byPhone) {
        targetId = byPhone.shopCustomerId;
      } else {
        targetId = await allocateNextShopCustomerId(customerName);
      }
    }

    const relTypeDisplay = fromPrismaRelationship(body.relationshipType);
    const relationName = String(body.relationName || '').trim();
    const oldRNo = String(body.oldRNo || '').trim();
    const secondaryPhone = phoneInput.secondaryPhone;
    const additionalPhones = phoneInput.additionalPhones;
    const doorNo = String(body.doorNo || '').trim();
    const street = String(body.street || '').trim();
    const areaLocation = String(body.areaLocation || '').trim();
    const city = String(body.city || '').trim();
    const district = String(body.district || '').trim();
    const pinCode = String(body.pinCode || '').trim();
    const fullAddress = String(body.fullAddress || '').trim();

    const saved = await prisma.shopCustomer.upsert({
      where: { shopCustomerId: targetId },
      update: {
        customerName,
        identification: String(body.identification || '').trim(),
        oldRNo,
        relationshipType: relTypeDisplay,
        relationName,
        primaryPhone,
        secondaryPhone,
        additionalPhonesJson: additionalPhones,
        doorNo,
        street,
        areaLocation,
        city,
        district,
        pinCode,
        fullAddress,
      },
      create: {
        shopCustomerId: targetId,
        oldRNo,
        customerName,
        identification: String(body.identification || '').trim(),
        relationshipType: relTypeDisplay,
        relationName,
        primaryPhone,
        secondaryPhone,
        additionalPhonesJson: additionalPhones,
        doorNo,
        street,
        areaLocation,
        city,
        district,
        pinCode,
        fullAddress,
      },
      include: { measurements: true },
    });

    // If this customer also exists in the master MariaDB `customers` table (e.g. A001, T033), sync updates there too
    const legacyExisting = await prisma.customer.findUnique({
      where: { customerId: targetId },
      include: { addresses: true },
    });
    if (legacyExisting) {
      const prismaRel = toPrismaRelationship(relTypeDisplay);
      await prisma.customer.update({
        where: { customerId: targetId },
        data: {
          customerName,
          oldRNo,
          relationshipType: prismaRel,
          husbandName: prismaRel === 'W_O' ? relationName : legacyExisting.husbandName,
          fatherName: prismaRel !== 'W_O' ? relationName : legacyExisting.fatherName,
          primaryPhone,
          secondaryPhone,
          additionalPhonesJson: additionalPhones,
        },
      });

      // Sync customer_phones table (up to 5 unique numbers)
      const all5 = extractUpTo5Phones(primaryPhone, secondaryPhone, additionalPhones).allPhones;
      await prisma.customerPhone.deleteMany({ where: { customerId: targetId } });
      for (let i = 0; i < all5.length; i++) {
        const rawPh = all5[i];
        const norm10 = rawPh.replace(/\D/g, '').slice(-10) || rawPh.slice(0, 16);
        const slotType = i === 0 ? 'PRIMARY' : i === 1 ? 'SECONDARY' : 'ADDITIONAL';
        await prisma.customerPhone.upsert({
          where: { customerId_normalized10: { customerId: targetId, normalized10: norm10 } },
          update: { slotType, slotOrder: i + 1, rawPhone: rawPh },
          create: { customerId: targetId, slotType, slotOrder: i + 1, rawPhone: rawPh, normalized10: norm10 },
        });
      }

      const defaultAddr = legacyExisting.addresses?.[0];
      if (defaultAddr) {
        await prisma.customerAddress.update({
          where: { id: defaultAddr.id },
          data: {
            doorNo,
            street,
            areaLocation,
            city,
            district,
            pinCode,
            fullAddress,
          },
        });
      } else if (fullAddress || doorNo || street || areaLocation || city || district || pinCode) {
        await prisma.customerAddress.create({
          data: {
            customerId: targetId,
            label: 'DEFAULT',
            doorNo,
            street,
            areaLocation,
            city,
            district,
            pinCode,
            fullAddress,
            isDefault: true,
          },
        });
      }
    }

    const savedWithPhones = {
      ...saved,
      additionalPhones,
      allPhones: extractUpTo5Phones(saved.primaryPhone, saved.secondaryPhone, additionalPhones).allPhones,
    };

    res.json({ ok: true, customer: savedWithPhones });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to save shop customer' });
  }
});

// PUT /api/shop/customers/:id/measurements (saves to shop_customer_measurements + syncs legacy customer_measurements)
router.put('/customers/:id/measurements', async (req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const shopCustomerId = String(req.params.id || '').trim();
    if (!shopCustomerId) {
      return res.status(400).json({ ok: false, error: 'shopCustomerId is required.' });
    }

    const measurementsJson = req.body?.measurements && typeof req.body.measurements === 'object'
      ? req.body.measurements
      : {};
    const unit = req.body?.unit === 'cm' ? 'cm' : 'in';

    // Ensure parent row exists in shop_customers (auto-provision from legacy customers if needed so FK never fails)
    const existingShopCust = await prisma.shopCustomer.findUnique({ where: { shopCustomerId } });
    const legacyCust = await prisma.customer.findUnique({
      where: { customerId: shopCustomerId },
      include: { addresses: true, phones: { orderBy: { slotOrder: 'asc' } } },
    });

    if (!existingShopCust) {
      if (!legacyCust) {
        return res.status(404).json({ ok: false, error: `Customer ${shopCustomerId} not found in database.` });
      }
      const addr = legacyCust.addresses?.[0];
      const legacyPhones = extractUpTo5Phones(
        legacyCust.primaryPhone,
        legacyCust.secondaryPhone,
        legacyCust.additionalPhonesJson,
        legacyCust.phones
      );
      await prisma.shopCustomer.create({
        data: {
          shopCustomerId: legacyCust.customerId,
          oldRNo: legacyCust.oldRNo || '',
          customerName: legacyCust.customerName,
          identification: '',
          relationshipType: fromPrismaRelationship(legacyCust.relationshipType),
          relationName: legacyCust.husbandName || legacyCust.fatherName || '',
          primaryPhone: legacyPhones.primaryPhone,
          secondaryPhone: legacyPhones.secondaryPhone,
          additionalPhonesJson: legacyPhones.additionalPhones,
          doorNo: addr?.doorNo || '',
          street: addr?.street || '',
          areaLocation: addr?.areaLocation || '',
          city: addr?.city || '',
          district: addr?.district || addr?.state || '',
          pinCode: addr?.pinCode || '',
          fullAddress: addr?.fullAddress || '',
        },
      });
    }

    const saved = await prisma.shopCustomerMeasurement.upsert({
      where: { shopCustomerId },
      update: { unit, measurementsJson },
      create: { shopCustomerId, unit, measurementsJson },
    });

    // Also sync to legacy master `customer_measurements` table if this customer exists there
    if (legacyCust) {
      await prisma.customerMeasurement.upsert({
        where: { customerId: shopCustomerId },
        update: { unit, longDressJson: measurementsJson },
        create: { customerId: shopCustomerId, unit, longDressJson: measurementsJson },
      });
    }

    res.json({ ok: true, measurements: saved });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to save shop measurements' });
  }
});

// GET /api/shop/orders (attaches saved rough/final billing from site_contents SHOP_BILL_*)
router.get('/orders', async (_req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const [orders, billingRows] = await Promise.all([
      prisma.shopOrder.findMany({
        include: {
          customer: {
            include: { measurements: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
      prisma.siteContent
        .findMany({
          where: { section: 'SHOP_BILLING' },
          select: { key: true, dataJson: true },
        })
        .catch(() => []),
    ]);

    const billingByOrderId = new Map<string, any>();
    for (const row of billingRows) {
      if (row.key.startsWith('SHOP_BILL_') && row.dataJson && typeof row.dataJson === 'object') {
        billingByOrderId.set(row.key.slice('SHOP_BILL_'.length), row.dataJson);
      }
    }

    const enriched = orders.map((ord) => ({
      ...ord,
      billing: billingByOrderId.get(ord.id) || billingByOrderId.get(ord.billNumber) || null,
    }));

    res.json({ ok: true, orders: enriched });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to load shop orders' });
  }
});

// Recent clientOrderKey idempotency cache (prevents duplicate inserts on double-tap / retry / refresh)
const recentShopOrderKeys = new Map<string, { orderId: string; createdAt: number }>();

// POST /api/shop/orders
router.post('/orders', async (req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const body = req.body || {};
    const shopCustomerId = String(body.shopCustomerId || '').trim();
    if (!shopCustomerId) {
      return res.status(400).json({ ok: false, error: 'shopCustomerId is required.' });
    }

    const clientOrderKey = String(body.clientOrderKey || '').trim();
    const now = Date.now();
    // Prune stale idempotency keys older than 15 minutes
    for (const [k, v] of recentShopOrderKeys.entries()) {
      if (now - v.createdAt > 15 * 60 * 1000) recentShopOrderKeys.delete(k);
    }

    if (clientOrderKey && recentShopOrderKeys.has(clientOrderKey)) {
      const cached = recentShopOrderKeys.get(clientOrderKey)!;
      const existingByKey = await prisma.shopOrder.findUnique({
        where: { id: cached.orderId },
        include: { customer: { include: { measurements: true } } },
      });
      if (existingByKey) {
        return res.status(200).json({ ok: true, order: existingByKey, deduplicated: true });
      }
    }

    const normalizedSection = body.section === 'CHUDIDAR' ? 'CHUDIDAR' : 'BLOUSE';
    const normalizedDueDate = String(body.dueDate || '');
    const normalizedItems = Array.isArray(body.items) ? body.items : [];
    const normalizedNotes = String(body.notes || '');

    // Guard against accidental rapid duplicate submission (same customer + section + dueDate + items + notes within 60s)
    const sixtySecondsAgo = new Date(now - 60 * 1000);
    const recentSameCustomer = await prisma.shopOrder.findMany({
      where: {
        shopCustomerId,
        section: normalizedSection,
        dueDate: normalizedDueDate,
        createdAt: { gte: sixtySecondsAgo },
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { customer: { include: { measurements: true } } },
    });
    const incomingItemsSig = JSON.stringify(normalizedItems);
    const exactRecentMatch = recentSameCustomer.find(
      (ord) =>
        JSON.stringify(Array.isArray(ord.itemsJson) ? ord.itemsJson : []) === incomingItemsSig &&
        String(ord.notes || '') === normalizedNotes
    );
    if (exactRecentMatch) {
      if (clientOrderKey) {
        recentShopOrderKeys.set(clientOrderKey, { orderId: exactRecentMatch.id, createdAt: now });
      }
      return res.status(200).json({ ok: true, order: exactRecentMatch, deduplicated: true });
    }

    const created = await prisma.$transaction(async (tx) => {
      const billNumber = await allocateNextShopBillNumber(tx);
      const orderId = billNumber;

      return tx.shopOrder.create({
        data: {
          id: orderId,
          billNumber,
          shopCustomerId,
          customerIntakeType: body.customerIntakeType === 'EXISTING' ? 'EXISTING' : 'NEW',
          section: normalizedSection,
          status: String(body.status || 'NEW'),
          priority: body.priority === 'Urgent' ? 'Urgent' : 'Normal',
          dueDate: normalizedDueDate,
          itemsJson: normalizedItems,
          photosJson: Array.isArray(body.photos) ? body.photos : [],
          measurementsJson: body.measurements && typeof body.measurements === 'object' ? body.measurements : undefined,
          notes: normalizedNotes,
        },
        include: {
          customer: {
            include: { measurements: true },
          },
        },
      });
    });

    if (clientOrderKey) {
      recentShopOrderKeys.set(clientOrderKey, { orderId: created.id, createdAt: now });
    }

    res.status(201).json({ ok: true, order: created });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to create shop order' });
  }
});

// PATCH /api/shop/orders/:id
router.patch('/orders/:id', async (req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const id = String(req.params.id || '').trim();
    const body = req.body || {};

    const updated = await prisma.shopOrder.update({
      where: { id },
      data: {
        ...(body.status !== undefined ? { status: String(body.status) } : {}),
        ...(body.priority !== undefined ? { priority: body.priority === 'Urgent' ? 'Urgent' : 'Normal' } : {}),
        ...(body.section !== undefined ? { section: body.section === 'CHUDIDAR' ? 'CHUDIDAR' : 'BLOUSE' } : {}),
        ...(body.customerIntakeType !== undefined
          ? { customerIntakeType: body.customerIntakeType === 'EXISTING' ? 'EXISTING' : 'NEW' }
          : {}),
        ...(body.dueDate !== undefined ? { dueDate: String(body.dueDate) } : {}),
        ...(Array.isArray(body.items) ? { itemsJson: body.items } : {}),
        ...(Array.isArray(body.photos) ? { photosJson: body.photos } : {}),
        ...(body.notes !== undefined ? { notes: String(body.notes) } : {}),
        ...(body.measurements !== undefined ? { measurementsJson: body.measurements } : {}),
      },
      include: {
        customer: {
          include: { measurements: true },
        },
      },
    });

    // When a Shop Order is cancelled, restore any previously deducted inventory stock idempotently
    let inventoryRestored: any[] = [];
    if (String(body.status || '').toUpperCase() === 'CANCELLED') {
      try {
        inventoryRestored = await restoreStockForShopBillCancel({
          orderId: id,
          billNumber: updated.billNumber,
          recordedBy: String((req as any).user?.username || 'SHOP_STAFF'),
        });
      } catch {
        // Non-blocking restore
      }
    }

    res.json({ ok: true, order: updated, ...(inventoryRestored.length > 0 ? { inventoryRestored } : {}) });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to update shop order' });
  }
});

// DELETE /api/shop/orders/:id (allowed ONLY before production starts, i.e. status === 'NEW')
router.delete('/orders/:id', requirePermission('delete'), async (req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const id = String(req.params.id || '').trim();
    const existing = await prisma.shopOrder.findUnique({ where: { id }, select: { status: true } });
    if (!existing) {
      return res.status(404).json({ ok: false, error: 'Shop order not found.' });
    }
    if (existing.status !== 'NEW') {
      return res.status(400).json({
        ok: false,
        error: 'Cannot delete order after production has started.',
      });
    }
    await prisma.shopOrder.delete({ where: { id } });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to delete shop order' });
  }
});

// GET /api/shop/orders/:id/billing — retrieve saved rough/final billing for a shop order
router.get('/orders/:id/billing', async (req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const id = String(req.params.id || '').trim();
    if (!id) return res.status(400).json({ ok: false, error: 'Order ID is required.' });
    const row = await prisma.siteContent
      .findUnique({ where: { key: `SHOP_BILL_${id}` } })
      .catch(() => null);
    res.json({ ok: true, billing: row?.dataJson || null });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to load shop billing' });
  }
});

// PUT /api/shop/orders/:id/billing — save/update rough estimate or final delivery billing in MariaDB
router.put('/orders/:id/billing', async (req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const id = String(req.params.id || '').trim();
    if (!id) return res.status(400).json({ ok: false, error: 'Order ID is required.' });
    const body = req.body || {};
    const items = Array.isArray(body.items)
      ? body.items.map((it: any, idx: number) => {
          const category = ['GARMENT', 'DESIGN', 'MATERIAL', 'EMBROIDERY', 'EXTRA'].includes(String(it?.category))
            ? String(it.category)
            : 'EXTRA';
          const isMaterial = category === 'MATERIAL';
          const rawQty = Math.max(0, Number(it?.qty || 0));
          const qty = isMaterial ? Math.round(rawQty * 1000) / 1000 : Math.round(rawQty);
          const unitPrice = Math.max(0, Number(it?.unitPrice || 0));
          return {
            id: String(it?.id || `item-${idx}`),
            label: String(it?.label || '').trim() || 'Item',
            category,
            qty,
            ...(isMaterial && (it?.unit === 'mtr' || it?.unit === 'pc') ? { unit: it.unit } : {}),
            ...(it?.barcode ? { barcode: String(it.barcode).trim().slice(0, 64) } : {}),
            unitPrice,
            total: isMaterial ? Math.round(qty * unitPrice * 100) / 100 : Math.round(qty * unitPrice),
          };
        })
      : [];

    const subtotal = Math.round(items.reduce((s: number, it: any) => s + Number(it.total || 0), 0) * 100) / 100;
    const discount = Math.max(0, Number(body.discount || 0));
    const finalTotal = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
    const advancePaid = Math.max(0, Number(body.advancePaid || 0));
    const deliveryPaid = Math.max(0, Number(body.deliveryPaid || 0));
    const totalPaid = Math.round((advancePaid + deliveryPaid) * 100) / 100;
    const balanceDue = Math.max(0, Math.round((finalTotal - totalPaid) * 100) / 100);
    const roughEstimateTotal =
      body.roughEstimateTotal !== undefined && Number.isFinite(Number(body.roughEstimateTotal))
        ? Math.max(0, Number(body.roughEstimateTotal))
        : finalTotal;

    const payload = {
      orderId: id,
      isFinalized: Boolean(body.isFinalized),
      items,
      roughEstimateTotal,
      subtotal,
      discount,
      finalTotal,
      advancePaid,
      deliveryPaid,
      totalPaid,
      balanceDue,
      paymentMode: ['CASH', 'UPI', 'CARD', 'MIXED'].includes(String(body.paymentMode || '').toUpperCase())
        ? String(body.paymentMode).toUpperCase()
        : 'CASH',
      notes: String(body.notes || '').trim(),
      updatedAt: new Date().toISOString(),
    };

    const key = `SHOP_BILL_${id}`;
    await prisma.siteContent.upsert({
      where: { key },
      update: { dataJson: payload as any, updatedBy: 'SHOP_STAFF' },
      create: {
        key,
        section: 'SHOP_BILLING',
        title: `Shop Billing ${id}`,
        dataJson: payload as any,
        updatedBy: 'SHOP_STAFF',
      },
    });

    // Auto-persist any billed shop materials/products/works into the reusable DB catalogue
    const reusableItems = (payload.items || []).filter(
      (it: any) =>
        String(it?.label || '').trim().length > 0 &&
        (it.category !== 'GARMENT' || !String(it.id || '').startsWith('garment-'))
    );
    if (reusableItems.length > 0) {
      void upsertShopMaterialsCatalog(
        prisma,
        reusableItems.map((it: any) => ({
          name: String(it.label).trim(),
          category: it.category || 'MATERIAL',
          unit: it.unit === 'mtr' || it.unit === 'pc' ? it.unit : (it.category === 'MATERIAL' ? 'mtr' : 'pc'),
          defaultRate: Number(it.unitPrice || 0),
          barcode: it.barcode ? String(it.barcode).trim() : undefined,
        }))
      ).catch(() => {});
    }

    // When a Shop Bill is finalized, deduct linked centralized Shop Inventory stock idempotently (exactly once)
    let inventoryDeductions: any[] = [];
    if (payload.isFinalized && Array.isArray(payload.items) && payload.items.length > 0) {
      const billableStockItems = payload.items
        .filter((it: any) => it.category === 'MATERIAL' || Boolean(it.barcode))
        .map((it: any) => ({
          barcode: it.barcode ? String(it.barcode).trim() : undefined,
          sku: it.barcode ? String(it.barcode).trim() : undefined,
          name: String(it.label || '').trim(),
          quantity: Number(it.qty || 0),
          unit: it.unit,
        }));
      if (billableStockItems.length > 0) {
        try {
          const ordMeta = await prisma.shopOrder.findUnique({ where: { id }, select: { billNumber: true } }).catch(() => null);
          inventoryDeductions = await deductStockForShopBill({
            orderId: id,
            billNumber: ordMeta?.billNumber || id,
            items: billableStockItems,
            recordedBy: String((req as any).user?.username || 'SHOP_STAFF'),
          });
        } catch (invErr: any) {
          return res.status(400).json({ ok: false, error: invErr?.message || 'Insufficient inventory stock for finalized bill' });
        }
      }
    }

    res.json({ ok: true, billing: payload, inventoryDeductions });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to save shop billing' });
  }
});

// ── PERSISTENT SHOP BILLING MATERIALS / PRODUCTS CATALOGUE (BARCODE-READY) ───
const SHOP_MATERIALS_KEY = 'SHOP_BILLING_MATERIALS_CATALOG';

interface ShopMaterialRecord {
  id: string;
  barcode: string;
  name: string;
  category: 'GARMENT' | 'DESIGN' | 'MATERIAL' | 'EMBROIDERY' | 'EXTRA';
  unit: 'pc' | 'mtr';
  defaultRate: number;
  usageCount: number;
  lastUsedAt: string;
}

function normalizeMaterialCategory(raw: unknown): ShopMaterialRecord['category'] {
  const up = String(raw || 'MATERIAL').toUpperCase();
  if (up === 'GARMENT' || up === 'DESIGN' || up === 'MATERIAL' || up === 'EMBROIDERY' || up === 'EXTRA') {
    return up;
  }
  return 'MATERIAL';
}

function nextAutoBarcode(existing: ShopMaterialRecord[]): string {
  let maxNum = 1000;
  for (const it of existing) {
    const m = String(it.barcode || '').match(/^MAT-(\d+)$/i);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  return `MAT-${maxNum + 1}`;
}

async function readShopMaterialsCatalog(prisma: ReturnType<typeof getPrisma>): Promise<ShopMaterialRecord[]> {
  const row = await prisma.siteContent.findUnique({ where: { key: SHOP_MATERIALS_KEY } });
  if (row && Array.isArray(row.dataJson)) {
    return row.dataJson as unknown as ShopMaterialRecord[];
  }
  // Auto-bootstrap once from existing SHOP_BILL_* history so previously billed materials appear immediately
  const billRows = await prisma.siteContent.findMany({
    where: { section: 'SHOP_BILLING' },
    orderBy: { updatedAt: 'desc' },
    take: 200,
  });
  const seededMap = new Map<string, ShopMaterialRecord>();
  let seq = 1001;
  for (const br of billRows) {
    const data = br.dataJson as any;
    const items = Array.isArray(data?.items) ? data.items : [];
    for (const it of items) {
      const name = String(it?.label || '').trim();
      if (!name) continue;
      if (it.category === 'GARMENT' && String(it.id || '').startsWith('garment-')) continue;
      const key = name.toLowerCase();
      const prev = seededMap.get(key);
      const rate = Math.max(0, Number(it.unitPrice || 0));
      if (prev) {
        prev.usageCount += 1;
        if (rate > 0 && prev.defaultRate === 0) prev.defaultRate = rate;
      } else {
        const barcode = `MAT-${seq++}`;
        seededMap.set(key, {
          id: barcode,
          barcode,
          name,
          category: normalizeMaterialCategory(it.category),
          unit: it.unit === 'mtr' ? 'mtr' : normalizeMaterialCategory(it.category) === 'MATERIAL' ? 'mtr' : 'pc',
          defaultRate: rate,
          usageCount: 1,
          lastUsedAt: br.updatedAt?.toISOString() || new Date().toISOString(),
        });
      }
    }
  }
  const seeded = Array.from(seededMap.values());
  if (seeded.length > 0) {
    await prisma.siteContent.upsert({
      where: { key: SHOP_MATERIALS_KEY },
      update: { dataJson: seeded as any, updatedBy: 'SHOP_STAFF' },
      create: {
        key: SHOP_MATERIALS_KEY,
        section: 'SHOP_MATERIALS',
        title: 'Shop Billing Materials & Products Catalogue',
        dataJson: seeded as any,
        updatedBy: 'SHOP_STAFF',
      },
    }).catch(() => {});
  }
  return seeded;
}

async function upsertShopMaterialsCatalog(
  prisma: ReturnType<typeof getPrisma>,
  entries: Array<{ name: string; category?: string; unit?: 'pc' | 'mtr'; defaultRate?: number; barcode?: string }>
): Promise<ShopMaterialRecord[]> {
  const list = await readShopMaterialsCatalog(prisma);
  const now = new Date().toISOString();

  for (const raw of entries) {
    const name = String(raw.name || '').trim().slice(0, 140);
    if (!name) continue;
    const rawBarcode = String(raw.barcode || '').trim().toUpperCase().slice(0, 64);
    const rate = Math.max(0, Number(raw.defaultRate || 0));
    const category = normalizeMaterialCategory(raw.category);
    const unit: 'pc' | 'mtr' = raw.unit === 'mtr' ? 'mtr' : raw.unit === 'pc' ? 'pc' : category === 'MATERIAL' ? 'mtr' : 'pc';

    const idx = list.findIndex(
      (it) =>
        (rawBarcode && it.barcode.toUpperCase() === rawBarcode) ||
        it.name.trim().toLowerCase() === name.toLowerCase()
    );

    if (idx >= 0) {
      const existing = list[idx];
      list[idx] = {
        ...existing,
        name,
        category,
        unit: raw.unit ? unit : existing.unit || unit,
        barcode: rawBarcode || existing.barcode,
        defaultRate: rate > 0 ? rate : existing.defaultRate,
        usageCount: Number(existing.usageCount || 0) + 1,
        lastUsedAt: now,
      };
    } else {
      const barcode = rawBarcode || nextAutoBarcode(list);
      list.unshift({
        id: `MAT-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        barcode,
        name,
        category,
        unit,
        defaultRate: rate,
        usageCount: 1,
        lastUsedAt: now,
      });
    }
  }

  list.sort((a, b) => (b.usageCount - a.usageCount) || String(b.lastUsedAt).localeCompare(String(a.lastUsedAt)));
  const trimmed = list.slice(0, 500);

  await prisma.siteContent.upsert({
    where: { key: SHOP_MATERIALS_KEY },
    update: { dataJson: trimmed as any, updatedBy: 'SHOP_STAFF' },
    create: {
      key: SHOP_MATERIALS_KEY,
      section: 'SHOP_MATERIALS',
      title: 'Shop Billing Materials & Products Catalogue',
      dataJson: trimmed as any,
      updatedBy: 'SHOP_STAFF',
    },
  });
  return trimmed;
}

// GET /api/shop/materials — list saved shop materials/products merged with centralized Shop Inventory
router.get('/materials', async (req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const q = String(req.query.q || '').trim().toLowerCase();
    const [legacyList, invItems] = await Promise.all([
      readShopMaterialsCatalog(prisma),
      prisma.inventoryItem.findMany({
        where: { isArchived: false, isActive: true },
        orderBy: { updatedAt: 'desc' },
        take: 300,
      }).catch(() => []),
    ]);

    const mergedMap = new Map<string, any>();
    for (const inv of invItems) {
      const bc = String(inv.barcode || inv.sku || inv.itemId).trim();
      const isMetre = ['metre', 'meter', 'mtr', 'm'].includes(String(inv.unit || '').toLowerCase());
      const availableQty = Math.max(0, Number(inv.quantity || 0) - Number(inv.reservedQty || 0));
      const key = bc.toLowerCase();
      mergedMap.set(key, {
        id: inv.itemId,
        itemId: inv.itemId,
        barcode: bc,
        sku: inv.sku || bc,
        name: inv.name,
        category: 'MATERIAL' as const,
        unit: isMetre ? ('mtr' as const) : ('pc' as const),
        defaultRate: Number(inv.sellingPrice || inv.purchasePrice || 0),
        availableStock: Math.round(availableQty * 1000) / 1000,
        inventoryBacked: true,
        usageCount: 100,
        lastUsedAt: inv.updatedAt?.toISOString() || new Date().toISOString(),
      });
    }
    for (const m of legacyList) {
      const key = String(m.barcode || m.name).trim().toLowerCase();
      if (!mergedMap.has(key)) {
        mergedMap.set(key, { ...m, inventoryBacked: false });
      }
    }

    const all = Array.from(mergedMap.values());
    const filtered = q
      ? all.filter(
          (m) =>
            String(m.name || '').toLowerCase().includes(q) ||
            String(m.barcode || '').toLowerCase().includes(q) ||
            String(m.sku || '').toLowerCase().includes(q) ||
            String(m.category || '').toLowerCase().includes(q)
        )
      : all;
    res.json({ ok: true, materials: filtered });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to load shop materials' });
  }
});

// POST /api/shop/materials/upsert — save or update a material/product in MariaDB for future billing
router.post('/materials/upsert', async (req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ ok: false, error: 'Material/product name is required.' });
    const updated = await upsertShopMaterialsCatalog(prisma, [
      {
        name,
        category: req.body?.category,
        unit: req.body?.unit === 'mtr' ? 'mtr' : req.body?.unit === 'pc' ? 'pc' : undefined,
        defaultRate: Number(req.body?.defaultRate ?? req.body?.unitPrice ?? 0),
        barcode: req.body?.barcode,
      },
    ]);
    const saved = updated.find((m) => m.name.toLowerCase() === name.toLowerCase()) || updated[0];
    res.status(201).json({ ok: true, material: saved, materials: updated });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to save material' });
  }
});

// DELETE /api/shop/materials/:id — remove a saved material/product from the reusable list
router.delete('/materials/:id', async (req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const id = String(req.params.id || '').trim();
    const list = await readShopMaterialsCatalog(prisma);
    const next = list.filter((m) => m.id !== id && m.barcode !== id);
    await prisma.siteContent.upsert({
      where: { key: SHOP_MATERIALS_KEY },
      update: { dataJson: next as any, updatedBy: 'SHOP_STAFF' },
      create: {
        key: SHOP_MATERIALS_KEY,
        section: 'SHOP_MATERIALS',
        title: 'Shop Billing Materials & Products Catalogue',
        dataJson: next as any,
        updatedBy: 'SHOP_STAFF',
      },
    });
    res.json({ ok: true, materials: next });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to delete material' });
  }
});

// Automatic Backblaze B2 cleanup for DELIVERED / COMPLETED shop orders older than 7 days (1 week)
export async function cleanupDeliveredShopOrderMedia(retentionDays = 7): Promise<{
  ordersCleaned: number;
  filesDeleted: number;
}> {
  const prisma = getPrisma();
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  const candidates = await prisma.shopOrder.findMany({
    where: {
      status: { in: ['DELIVERED', 'COMPLETED'] },
      updatedAt: { lte: cutoff },
    },
    take: 200,
  });

  let ordersCleaned = 0;
  let filesDeleted = 0;

  for (const ord of candidates) {
    const mediaList = Array.isArray(ord.photosJson) ? (ord.photosJson as Array<{ id?: string; url?: string }>) : [];
    if (mediaList.length === 0) continue;

    for (const item of mediaList) {
      const fileId = String(item?.id || '').trim();
      if (!fileId) continue;
      try {
        const res = await deleteMediaFromStorage(fileId);
        if (res.deleted) filesDeleted += 1;
      } catch {
        // Continue deleting remaining files
      }
    }

    await prisma.shopOrder.update({
      where: { id: ord.id },
      data: { photosJson: [] },
    });
    ordersCleaned += 1;
  }

  return { ordersCleaned, filesDeleted };
}

// POST /api/shop/cleanup-media — manual trigger for 7-day post-delivery Backblaze cleanup
router.post('/cleanup-media', async (_req: Request, res: Response) => {
  try {
    const result = await cleanupDeliveredShopOrderMedia(7);
    res.json({ ok: true, retentionDays: 7, ...result });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Cleanup failed' });
  }
});

// Background scheduler: runs 7-day post-delivery Backblaze cleanup every 6 hours (skipped in test mode)
if (process.env.NODE_ENV !== 'test') {
  const runScheduledCleanup = () => {
    cleanupDeliveredShopOrderMedia(7)
      .then((r) => {
        if (r.ordersCleaned > 0 || r.filesDeleted > 0) {
          console.log(`[ShopB2Cleanup] Cleaned ${r.filesDeleted} files from ${r.ordersCleaned} delivered orders (>7 days).`);
        }
      })
      .catch(() => {});
  };
  setTimeout(runScheduledCleanup, 60_000).unref();
  setInterval(runScheduledCleanup, 6 * 60 * 60 * 1000).unref();
}

export default router;
