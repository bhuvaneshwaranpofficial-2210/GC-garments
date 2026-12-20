import { Router, Request, Response } from 'express';
import { getPrisma } from '../prisma';
import { deleteMediaFromStorage } from '../services/mediaStorageService';

const router = Router();

async function allocateNextShopBillNumber(): Promise<string> {
  const prisma = getPrisma();
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yy = String(now.getFullYear()).slice(-2);
  const prefix = `SH${dd}${mm}${yy}`;

  const existing = await prisma.$queryRaw<Array<{ bill_number: string }>>`
    SELECT bill_number FROM shop_orders WHERE LEFT(bill_number, ${prefix.length}) = ${prefix}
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

async function allocateNextShopCustomerId(customerName: string): Promise<string> {
  const prisma = getPrisma();
  const firstLetter = String(customerName || 'S')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 1) || 'S';
  const prefix = `S${firstLetter}`;
  const existing = await prisma.$queryRaw<Array<{ shop_customer_id: string }>>`
    SELECT shop_customer_id FROM shop_customers WHERE LEFT(shop_customer_id, ${prefix.length}) = ${prefix}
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
        include: { addresses: true, masterMeasurements: true },
        orderBy: { customerId: 'asc' },
        take: 5000,
      }),
    ]);

    const shopRows = q
      ? allShopRows.filter(
          (c) =>
            String(c.customerName || '').toLowerCase().includes(q) ||
            String(c.identification || '').toLowerCase().includes(q) ||
            String(c.primaryPhone || '').toLowerCase().includes(q) ||
            String(c.shopCustomerId || '').toLowerCase().includes(q) ||
            String(c.oldRNo || '').toLowerCase().includes(q)
        )
      : allShopRows;

    const legacyRows = q
      ? allLegacyRows.filter(
          (c) =>
            String(c.customerName || '').toLowerCase().includes(q) ||
            String(c.primaryPhone || '').toLowerCase().includes(q) ||
            String(c.secondaryPhone || '').toLowerCase().includes(q) ||
            String(c.customerId || '').toLowerCase().includes(q) ||
            String(c.oldRNo || '').toLowerCase().includes(q)
        )
      : allLegacyRows;

    const seenIds = new Set(shopRows.map((r) => r.shopCustomerId));
    const seenPhones = new Set(shopRows.map((r) => r.primaryPhone).filter(Boolean));

    const mappedLegacy = legacyRows
      .filter((c) => !seenIds.has(c.customerId) && (!c.primaryPhone || !seenPhones.has(c.primaryPhone)))
      .map((c) => {
        const addr = c.addresses?.[0];
        const masterJson =
          c.masterMeasurements?.longDressJson && typeof c.masterMeasurements.longDressJson === 'object'
            ? (c.masterMeasurements.longDressJson as Record<string, string>)
            : null;
        return {
          shopCustomerId: c.customerId,
          oldRNo: c.oldRNo || '',
          customerName: c.customerName,
          identification: '',
          relationshipType: String(c.relationshipType || 'D/O'),
          relationName: c.fatherName || c.husbandName || '',
          primaryPhone: c.primaryPhone || '',
          secondaryPhone: c.secondaryPhone || '',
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

    const combined = [...shopRows, ...mappedLegacy].slice(0, limit);
    res.json({ ok: true, customers: combined });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to load shop customers' });
  }
});

// POST /api/shop/customers (create or update by shopCustomerId / primaryPhone)
router.post('/customers', async (req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const body = req.body || {};
    const primaryPhone = String(body.primaryPhone || '').replace(/\D/g, '').slice(-10);
    const customerName = String(body.customerName || '').trim();
    if (!customerName || primaryPhone.length < 10) {
      return res.status(400).json({ ok: false, error: 'Customer name and 10-digit phone are required.' });
    }

    let targetId = String(body.shopCustomerId || '').trim();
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

    const saved = await prisma.shopCustomer.upsert({
      where: { shopCustomerId: targetId },
      update: {
        customerName,
        identification: String(body.identification || ''),
        oldRNo: String(body.oldRNo || ''),
        relationshipType: String(body.relationshipType || 'D/O'),
        relationName: String(body.relationName || ''),
        primaryPhone,
        secondaryPhone: String(body.secondaryPhone || ''),
        doorNo: String(body.doorNo || ''),
        street: String(body.street || ''),
        areaLocation: String(body.areaLocation || ''),
        city: String(body.city || ''),
        district: String(body.district || ''),
        pinCode: String(body.pinCode || ''),
        fullAddress: String(body.fullAddress || ''),
      },
      create: {
        shopCustomerId: targetId,
        oldRNo: String(body.oldRNo || ''),
        customerName,
        identification: String(body.identification || ''),
        relationshipType: String(body.relationshipType || 'D/O'),
        relationName: String(body.relationName || ''),
        primaryPhone,
        secondaryPhone: String(body.secondaryPhone || ''),
        doorNo: String(body.doorNo || ''),
        street: String(body.street || ''),
        areaLocation: String(body.areaLocation || ''),
        city: String(body.city || ''),
        district: String(body.district || ''),
        pinCode: String(body.pinCode || ''),
        fullAddress: String(body.fullAddress || ''),
      },
      include: { measurements: true },
    });

    res.json({ ok: true, customer: saved });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to save shop customer' });
  }
});

// PUT /api/shop/customers/:id/measurements
router.put('/customers/:id/measurements', async (req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const shopCustomerId = String(req.params.id || '').trim();
    const measurementsJson = req.body?.measurements && typeof req.body.measurements === 'object'
      ? req.body.measurements
      : {};
    const unit = req.body?.unit === 'cm' ? 'cm' : 'in';

    const saved = await prisma.shopCustomerMeasurement.upsert({
      where: { shopCustomerId },
      update: { unit, measurementsJson },
      create: { shopCustomerId, unit, measurementsJson },
    });

    res.json({ ok: true, measurements: saved });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to save shop measurements' });
  }
});

// GET /api/shop/orders
router.get('/orders', async (_req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const orders = await prisma.shopOrder.findMany({
      include: {
        customer: {
          include: { measurements: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    res.json({ ok: true, orders });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to load shop orders' });
  }
});

// POST /api/shop/orders
router.post('/orders', async (req: Request, res: Response) => {
  try {
    const prisma = getPrisma();
    const body = req.body || {};
    const shopCustomerId = String(body.shopCustomerId || '').trim();
    if (!shopCustomerId) {
      return res.status(400).json({ ok: false, error: 'shopCustomerId is required.' });
    }

    const billNumber = await allocateNextShopBillNumber();
    const orderId = billNumber;

    const created = await prisma.shopOrder.create({
      data: {
        id: orderId,
        billNumber,
        shopCustomerId,
        customerIntakeType: body.customerIntakeType === 'EXISTING' ? 'EXISTING' : 'NEW',
        section: body.section === 'CHUDIDAR' ? 'CHUDIDAR' : 'BLOUSE',
        status: String(body.status || 'NEW'),
        priority: body.priority === 'Urgent' ? 'Urgent' : 'Normal',
        dueDate: String(body.dueDate || ''),
        itemsJson: Array.isArray(body.items) ? body.items : [],
        photosJson: Array.isArray(body.photos) ? body.photos : [],
        measurementsJson: body.measurements && typeof body.measurements === 'object' ? body.measurements : undefined,
        notes: String(body.notes || ''),
      },
      include: {
        customer: {
          include: { measurements: true },
        },
      },
    });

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
        ...(body.dueDate !== undefined ? { dueDate: String(body.dueDate) } : {}),
        ...(body.notes !== undefined ? { notes: String(body.notes) } : {}),
        ...(body.measurements !== undefined ? { measurementsJson: body.measurements } : {}),
      },
      include: {
        customer: {
          include: { measurements: true },
        },
      },
    });

    res.json({ ok: true, order: updated });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Failed to update shop order' });
  }
});

// DELETE /api/shop/orders/:id (allowed ONLY before production starts, i.e. status === 'NEW')
router.delete('/orders/:id', async (req: Request, res: Response) => {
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
