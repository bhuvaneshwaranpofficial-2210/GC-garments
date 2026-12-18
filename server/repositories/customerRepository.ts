import { getPrisma } from '../prisma';
import {
  mergeMeasurementsIntoCustomerProfile,
  type MeasurementHistoryEntry,
} from '../../src/utils/customerMeasurementProfile';

export function normalizePhone10(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const digits = value.replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits.length > 0 ? digits : null;
}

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
    measurementProfileMeta:
      meas?.conversionTemplateJson &&
      typeof meas.conversionTemplateJson === 'object' &&
      (meas.conversionTemplateJson as any).__measurementProfileMeta
        ? (meas.conversionTemplateJson as any).__measurementProfileMeta
        : null,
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
    const pattern = `%${q}%`;
    const digits = q.replace(/\D/g, '');
    const digitPattern = `%${digits}%`;
    const offset = Math.max(0, opts.offset ?? 0);
    const limit = Math.max(1, opts.limit ?? 5000);
    const allMatchedRows = digits.length >= 4
      ? await prisma.$queryRaw<Array<{ customer_id: string }>>`
          SELECT DISTINCT c.customer_id
          FROM customers c
          LEFT JOIN customer_phones cp ON cp.customer_id = c.customer_id
          WHERE (${opts.includeArchived ? 1 : 0} = 1 OR c.is_archived = 0)
            AND (
              c.customer_id COLLATE utf8mb4_unicode_ci LIKE ${pattern}
              OR c.old_r_no COLLATE utf8mb4_unicode_ci LIKE ${pattern}
              OR c.customer_name COLLATE utf8mb4_unicode_ci LIKE ${pattern}
              OR c.primary_phone COLLATE utf8mb4_unicode_ci LIKE ${pattern}
              OR c.secondary_phone COLLATE utf8mb4_unicode_ci LIKE ${pattern}
              OR cp.normalized_10 COLLATE utf8mb4_unicode_ci LIKE ${digitPattern}
            )
          ORDER BY c.customer_id ASC
        `
      : await prisma.$queryRaw<Array<{ customer_id: string }>>`
          SELECT c.customer_id
          FROM customers c
          WHERE (${opts.includeArchived ? 1 : 0} = 1 OR c.is_archived = 0)
            AND (
              c.customer_id COLLATE utf8mb4_unicode_ci LIKE ${pattern}
              OR c.old_r_no COLLATE utf8mb4_unicode_ci LIKE ${pattern}
              OR c.customer_name COLLATE utf8mb4_unicode_ci LIKE ${pattern}
              OR c.primary_phone COLLATE utf8mb4_unicode_ci LIKE ${pattern}
              OR c.secondary_phone COLLATE utf8mb4_unicode_ci LIKE ${pattern}
            )
          ORDER BY c.customer_id ASC
        `;
    const total = allMatchedRows.length;
    if (total === 0) {
      return { customers: [], total: 0 };
    }
    const pageIds = allMatchedRows.slice(offset, offset + limit).map((r) => r.customer_id);
    if (pageIds.length === 0) {
      return { customers: [], total };
    }
    const rows = await prisma.customer.findMany({
      where: { customerId: { in: pageIds } },
      include: CUSTOMER_INCLUDE,
      orderBy: { customerId: 'asc' },
    });
    return { customers: rows.map(toCustomerDTO), total };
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
          district: String(data.district || data.state || ''),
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
      const prevDict =
        curMeas?.longDressJson && typeof curMeas.longDressJson === 'object'
          ? (curMeas.longDressJson as Record<string, string>)
          : {};
      const nextDict =
        data.longDressMeasurements !== undefined
          ? { ...prevDict, ...(data.longDressMeasurements as Record<string, string>) }
          : prevDict;
      await tx.customerMeasurement.upsert({
        where: { customerId },
        update: {
          unit,
          longDressJson: nextDict,
          conversionTemplateJson:
            data.conversionWorksheet !== undefined ? data.conversionWorksheet : (curMeas?.conversionTemplateJson ?? undefined),
        },
        create: {
          customerId,
          unit,
          longDressJson: nextDict,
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

/**
 * Authoritative Customer Measurement DB Sync:
 * Progressively merges incoming measurements into `customer_measurements.longDressJson`,
 * preserves existing keys not present in the patch, records per-field update history in
 * `conversionTemplateJson.__measurementProfileMeta`, and appends a `MEASUREMENT_UPDATED`
 * audit row to `customer_history`.
 */
export async function syncCustomerMeasurementsRecord(
  customerId: string,
  payload: {
    measurements: Record<string, string>;
    unit?: 'in' | 'cm';
    actor?: string;
    orderId?: string;
  }
) {
  const prisma = getPrisma();
  const cid = String(customerId || '').trim();
  if (!cid) return null;

  const existingCustomer = await prisma.customer.findUnique({
    where: { customerId: cid },
    select: { customerId: true, measurementUnit: true },
  });
  if (!existingCustomer) return null;

  const unit: 'in' | 'cm' =
    payload.unit === 'cm' || payload.unit === 'in'
      ? payload.unit
      : existingCustomer.measurementUnit === 'cm'
        ? 'cm'
        : 'in';
  const actor = String(payload.actor || 'STAFF').trim().slice(0, 120) || 'STAFF';
  const orderId = payload.orderId ? String(payload.orderId).trim().slice(0, 48) : undefined;

  const cleanPatch: Record<string, string> = {};
  if (payload.measurements && typeof payload.measurements === 'object') {
    for (const [k, v] of Object.entries(payload.measurements)) {
      const key = String(k || '').trim();
      if (!key) continue;
      const val = v !== undefined && v !== null ? String(v).trim() : '';
      if (val !== '') {
        cleanPatch[key] = val;
      }
    }
  }

  const saved = await prisma.$transaction(async (tx) => {
    const existingMeas = await tx.customerMeasurement.findUnique({
      where: { customerId: cid },
      select: { longDressJson: true, conversionTemplateJson: true },
    });

    const prevDict =
      existingMeas?.longDressJson && typeof existingMeas.longDressJson === 'object'
        ? (existingMeas.longDressJson as Record<string, string>)
        : {};
    const prevConv =
      existingMeas?.conversionTemplateJson && typeof existingMeas.conversionTemplateJson === 'object'
        ? (existingMeas.conversionTemplateJson as Record<string, any>)
        : {};
    const prevMeta =
      prevConv.__measurementProfileMeta && typeof prevConv.__measurementProfileMeta === 'object'
        ? prevConv.__measurementProfileMeta
        : {};
    const prevHistory: MeasurementHistoryEntry[] = Array.isArray(prevMeta.history)
      ? prevMeta.history
      : [];

    const nowIso = new Date().toISOString();
    const mergeRes = mergeMeasurementsIntoCustomerProfile({
      existingProfile: prevDict,
      existingHistory: prevHistory,
      incomingPatch: cleanPatch,
      unit,
      actor,
      orderId,
      timestamp: nowIso,
    });

    const nextConv = {
      ...prevConv,
      __measurementProfileMeta: {
        recordedAt: prevMeta.recordedAt || nowIso,
        lastUpdatedAt: nowIso,
        lastUpdatedBy: actor,
        history: mergeRes.fullHistory,
      },
    };

    await tx.customerMeasurement.upsert({
      where: { customerId: cid },
      update: {
        unit,
        longDressJson: mergeRes.mergedProfile,
        conversionTemplateJson: nextConv,
      },
      create: {
        customerId: cid,
        unit,
        longDressJson: mergeRes.mergedProfile,
        conversionTemplateJson: nextConv,
      },
    });

    await tx.customer.update({
      where: { customerId: cid },
      data: { measurementUnit: unit },
    });

    if (mergeRes.newHistoryEntries.length > 0) {
      const summaryParts = mergeRes.newHistoryEntries
        .slice(0, 8)
        .map((h) =>
          h.previousValue
            ? `${h.label}: ${h.previousValue} -> ${h.newValue} ${h.unit}`
            : `${h.label}: ${h.newValue} ${h.unit} (new)`
        );
      const extraCount = mergeRes.newHistoryEntries.length - summaryParts.length;
      const prefix = orderId ? `Order #${orderId} (${actor})` : `Profile (${actor})`;
      await tx.customerHistory.create({
        data: {
          customerId: cid,
          action: 'MEASUREMENT_UPDATED',
          note: `${prefix}: ${summaryParts.join(', ')}${extraCount > 0 ? ` (+${extraCount} more)` : ''}`.slice(0, 255),
        },
      });
    }

    return tx.customer.findUnique({ where: { customerId: cid }, include: CUSTOMER_INCLUDE });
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
  const seqKey = `CUST_SEQ_${letter}`;

  await prisma.$executeRaw`
    INSERT IGNORE INTO site_contents (\`key\`, section, title, data_json, is_published, updated_by, created_at, updated_at)
    VALUES (${seqKey}, 'SEQUENCE', ${seqKey}, ${JSON.stringify({ seq: 0 })}, 0, 'SYSTEM', NOW(), NOW())
  `;

  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const seqRows = await tx.$queryRaw<Array<{ data_json: any }>>`
          SELECT data_json FROM site_contents WHERE \`key\` = ${seqKey} FOR UPDATE
        `;
        let storedSeq = 0;
        const rawJson = seqRows[0]?.data_json;
        if (rawJson && typeof rawJson === 'object' && Number.isFinite(Number(rawJson.seq))) {
          storedSeq = Number(rawJson.seq);
        } else if (typeof rawJson === 'string') {
          try {
            storedSeq = Number(JSON.parse(rawJson)?.seq || 0);
          } catch {
            storedSeq = 0;
          }
        }

        const rows = storedSeq > 0
          ? []
          : await tx.$queryRaw<Array<{ customer_id: string }>>`
              SELECT customer_id FROM customers WHERE UPPER(LEFT(TRIM(customer_id), 1)) = ${letter}
            `;
        let maxNum = 0;
        for (const r of rows) {
          const match = r.customer_id.trim().slice(1).match(/^\d+$/);
          if (match) {
            const n = Number(match[0]);
            if (n > maxNum) maxNum = n;
          }
        }
        const next = Math.max(storedSeq, maxNum) + 1;

        await tx.$executeRaw`
          UPDATE site_contents
          SET data_json = ${JSON.stringify({ seq: next })}, updated_at = NOW()
          WHERE \`key\` = ${seqKey}
        `;

        return `${letter}${String(next).padStart(3, '0')}`;
      }, { maxWait: 20000, timeout: 25000 });
    } catch (err: any) {
      const msg = String(err?.message || '');
      const isRetryable =
        err?.code === 'P2034' ||
        err?.code === 'P2028' ||
        msg.includes('1213') ||
        msg.toLowerCase().includes('deadlock') ||
        msg.toLowerCase().includes('unable to start a transaction');
      if (isRetryable && attempt < 9) {
        await new Promise((r) => setTimeout(r, 20 + Math.floor(Math.random() * 50)));
        continue;
      }
      throw err;
    }
  }
  throw new Error('Failed to allocate next customer ID after retries');
}
