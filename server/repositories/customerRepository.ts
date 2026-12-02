import { getPrisma } from '../prisma';
import { normalizePhone10 } from '../../scripts/migration/validateSource';

function mapRelFromSql(v: unknown): 'W/O' | 'D/O' | 'S/O' | 'None' {
  if (v === 'W_O' || v === 'W/O') return 'W/O';
  if (v === 'D_O' || v === 'D/O') return 'D/O';
  if (v === 'S_O' || v === 'S/O') return 'S/O';
  return 'None';
}

function mapRelToSql(v: unknown): 'W_O' | 'D_O' | 'S_O' | 'None' {
  if (v === 'W/O' || v === 'W_O') return 'W_O';
  if (v === 'D/O' || v === 'D_O') return 'D_O';
  if (v === 'S/O' || v === 'S_O') return 'S_O';
  return 'None';
}

export function toCustomerDTO(row: any) {
  const addr = Array.isArray(row.addresses) && row.addresses.length > 0 ? row.addresses[0] : null;
  const meas = row.masterMeasurements || null;
  const additionalPhones = Array.isArray(row.additionalPhonesJson)
    ? row.additionalPhonesJson
    : Array.isArray(row.phones)
      ? row.phones.filter((p: any) => p.slotType === 'ADDITIONAL').map((p: any) => p.rawPhone)
      : [];

  return {
    customerId: row.customerId,
    oldRNo: row.oldRNo || '',
    customerName: row.customerName,
    relationshipType: mapRelFromSql(row.relationshipType),
    husbandName: row.husbandName || '',
    fatherName: row.fatherName || '',
    primaryPhone: row.primaryPhone || '',
    secondaryPhone: row.secondaryPhone || '',
    additionalPhones,
    doorNo: addr?.doorNo || '',
    street: addr?.street || '',
    areaLocation: addr?.areaLocation || '',
    city: addr?.city || '',
    state: addr?.state || '',
    pinCode: addr?.pinCode || '',
    fullAddress: addr?.fullAddress || '',
    longDressMeasurements: meas?.longDressJson || {},
    conversionWorksheet: meas?.conversionTemplateJson || {},
    measurementUnit: row.measurementUnit === 'cm' ? 'cm' : 'in',
    isArchived: Boolean(row.isArchived),
    history: Array.isArray(row.history)
      ? row.history.map((h: any) => ({
          action: h.action,
          timestamp: h.createdAt,
          note: h.note || '',
        }))
      : [],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const CUSTOMER_INCLUDE = {
  phones: { orderBy: { slotOrder: 'asc' as const } },
  addresses: { where: { isDefault: true }, take: 1 },
  masterMeasurements: true,
  history: { orderBy: { createdAt: 'desc' as const }, take: 25 },
};

export async function listCustomers(opts: {
  q?: string;
  includeArchived?: boolean;
  limit?: number;
  offset?: number;
}) {
  const prisma = getPrisma();
  const q = String(opts.q || '').trim();
  const where: any = {};
  if (!opts.includeArchived) {
    where.isArchived = false;
  }
  if (q) {
    const digits = q.replace(/\D/g, '');
    where.OR = [
      { customerId: { contains: q } },
      { oldRNo: { contains: q } },
      { customerName: { contains: q } },
      { primaryPhone: { contains: q } },
      { secondaryPhone: { contains: q } },
      ...(digits.length >= 4 ? [{ phones: { some: { normalized10: { contains: digits } } } }] : []),
    ];
  }

  const [rows, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      include: CUSTOMER_INCLUDE,
      orderBy: { customerId: 'asc' },
      take: opts.limit ?? 5000,
      skip: opts.offset ?? 0,
    }),
    prisma.customer.count({ where }),
  ]);

  return { customers: rows.map(toCustomerDTO), total };
}

export async function findCustomerById(customerId: string) {
  const prisma = getPrisma();
  const row = await prisma.customer.findUnique({
    where: { customerId },
    include: CUSTOMER_INCLUDE,
  });
  return row ? toCustomerDTO(row) : null;
}

export async function findCustomerByPhone(phone: string) {
  const prisma = getPrisma();
  const norm = normalizePhone10(phone);
  if (!norm) return null;
  const phoneRow = await prisma.customerPhone.findFirst({
    where: { normalized10: norm },
    include: { customer: { include: CUSTOMER_INCLUDE } },
  });
  return phoneRow?.customer ? toCustomerDTO(phoneRow.customer) : null;
}

export async function upsertCustomerRecord(customerId: string, data: Record<string, any>, isCreate = false) {
  const prisma = getPrisma();
  const unit = data.measurementUnit === 'cm' ? 'cm' : 'in';
  const additionalPhones: string[] = Array.isArray(data.additionalPhones) ? data.additionalPhones : [];

  const saved = await prisma.$transaction(async (tx) => {
    const existing = await tx.customer.findUnique({ where: { customerId } });
    if (isCreate && existing) {
      const err: any = new Error(`Customer ID ${customerId} already exists`);
      err.status = 409;
      throw err;
    }

    const row = await tx.customer.upsert({
      where: { customerId },
      update: {
        oldRNo: data.oldRNo !== undefined ? String(data.oldRNo || '') : existing?.oldRNo || '',
        customerName: data.customerName !== undefined ? String(data.customerName) : existing?.customerName || '',
        relationshipType: data.relationshipType !== undefined ? mapRelToSql(data.relationshipType) : existing?.relationshipType || 'None',
        husbandName: data.husbandName !== undefined ? String(data.husbandName || '') : existing?.husbandName || '',
        fatherName: data.fatherName !== undefined ? String(data.fatherName || '') : existing?.fatherName || '',
        primaryPhone: data.primaryPhone !== undefined ? String(data.primaryPhone || '') : existing?.primaryPhone || '',
        secondaryPhone: data.secondaryPhone !== undefined ? String(data.secondaryPhone || '') : existing?.secondaryPhone || '',
        additionalPhonesJson: data.additionalPhones !== undefined ? additionalPhones : (existing?.additionalPhonesJson ?? []),
        measurementUnit: unit,
        isArchived: data.isArchived !== undefined ? Boolean(data.isArchived) : existing?.isArchived ?? false,
      },
      create: {
        customerId,
        oldRNo: String(data.oldRNo || ''),
        customerName: String(data.customerName || ''),
        relationshipType: mapRelToSql(data.relationshipType),
        husbandName: String(data.husbandName || ''),
        fatherName: String(data.fatherName || ''),
        primaryPhone: String(data.primaryPhone || ''),
        secondaryPhone: String(data.secondaryPhone || ''),
        additionalPhonesJson: additionalPhones,
        measurementUnit: unit,
        isArchived: Boolean(data.isArchived),
      },
    });

    // Rebuild phone index
    await tx.customerPhone.deleteMany({ where: { customerId } });
    const slots: Array<{ slotType: 'PRIMARY' | 'SECONDARY' | 'ADDITIONAL'; slotOrder: number; raw: string }> = [
      { slotType: 'PRIMARY', slotOrder: 1, raw: row.primaryPhone },
      { slotType: 'SECONDARY', slotOrder: 2, raw: row.secondaryPhone },
      ...(Array.isArray(row.additionalPhonesJson) ? (row.additionalPhonesJson as string[]) : [])
        .slice(0, 3)
        .map((p, idx) => ({ slotType: 'ADDITIONAL' as const, slotOrder: 3 + idx, raw: String(p || '') })),
    ];
    const seen = new Set<string>();
    for (const s of slots) {
      const norm = normalizePhone10(s.raw);
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);
      await tx.customerPhone.create({
        data: {
          customerId,
          slotType: s.slotType,
          slotOrder: s.slotOrder,
          rawPhone: s.raw.slice(0, 32),
          normalized10: norm.slice(0, 16),
        },
      });
    }

    // Address upsert
    if (
      data.doorNo !== undefined ||
      data.street !== undefined ||
      data.areaLocation !== undefined ||
      data.city !== undefined ||
      data.state !== undefined ||
      data.pinCode !== undefined ||
      data.fullAddress !== undefined ||
      isCreate
    ) {
      await tx.customerAddress.deleteMany({ where: { customerId } });
      await tx.customerAddress.create({
        data: {
          customerId,
          label: 'DEFAULT',
          doorNo: String(data.doorNo || ''),
          street: String(data.street || ''),
          areaLocation: String(data.areaLocation || ''),
          city: String(data.city || ''),
          district: '',
          state: String(data.state || ''),
          pinCode: String(data.pinCode || ''),
          fullAddress: String(data.fullAddress || ''),
          isDefault: true,
        },
      });
    }

    // Master measurements
    if (data.longDressMeasurements !== undefined || data.conversionWorksheet !== undefined) {
      const curMeas = await tx.customerMeasurement.findUnique({ where: { customerId } });
      await tx.customerMeasurement.upsert({
        where: { customerId },
        update: {
          unit,
          longDressJson: data.longDressMeasurements !== undefined ? data.longDressMeasurements : (curMeas?.longDressJson ?? {}),
          conversionTemplateJson:
            data.conversionWorksheet !== undefined ? data.conversionWorksheet : (curMeas?.conversionTemplateJson ?? undefined),
        },
        create: {
          customerId,
          unit,
          longDressJson: data.longDressMeasurements || {},
          conversionTemplateJson: data.conversionWorksheet || undefined,
        },
      });
    }

    await tx.customerHistory.create({
      data: {
        customerId,
        action: isCreate ? 'CREATED' : 'UPDATED',
        note: String(data.historyNote || (isCreate ? 'Customer created' : 'Customer updated')),
      },
    });

    return tx.customer.findUnique({ where: { customerId }, include: CUSTOMER_INCLUDE });
  });

  return saved ? toCustomerDTO(saved) : null;
}

export async function deleteOrArchiveCustomer(customerId: string): Promise<{ deleted: boolean; archived: boolean }> {
  const prisma = getPrisma();
  const orderCount = await prisma.order.count({
    where: { OR: [{ customerId }, { rawCustomerId: customerId }] },
  });
  if (orderCount > 0) {
    await prisma.$transaction(async (tx) => {
      await tx.customer.update({
        where: { customerId },
        data: { isArchived: true },
      });
      await tx.customerHistory.create({
        data: {
          customerId,
          action: 'ARCHIVED',
          note: `Archived instead of deleted (${orderCount} linked order(s))`,
        },
      });
    });
    return { deleted: false, archived: true };
  }
  await prisma.customer.delete({ where: { customerId } });
  return { deleted: true, archived: false };
}

export async function generateNextCustomerId(namePrefix: string): Promise<string> {
  const prisma = getPrisma();
  const letter = (namePrefix.trim().charAt(0) || 'C').toUpperCase().replace(/[^A-Z]/g, '') || 'C';
  const rows = await prisma.$queryRaw<Array<{ customer_id: string }>>`
    SELECT customer_id FROM customers WHERE LEFT(customer_id, 1) = ${letter}
  `;
  let maxNum = 0;
  for (const r of rows) {
    const match = r.customer_id.slice(1).match(/^\d+$/);
    if (match) {
      const n = Number(match[0]);
      if (n > maxNum) maxNum = n;
    }
  }
  const next = maxNum + 1;
  return `${letter}${String(next).padStart(3, '0')}`;
}
