import { getPrisma } from '../prisma';
import {
  decodeDynamicSpecsFromNeckDepthNotes,
  encodeDynamicSpecsToNeckDepthNotes,
  sanitizeDynamicSpecs,
} from '../../src/data/garmentSpecifications';
import {
  mergeMeasurementsIntoCustomerProfile,
  type MeasurementHistoryEntry,
} from '../../src/utils/customerMeasurementProfile';

function decToNum(v: any, fallback = 0): number {
  if (v === null || v === undefined || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function sanitizeGarmentQuantities(raw: any): any[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((g) => g && (g.id || g.label || g.category))
    .map((g) => ({
      id: String(g.id || g.label || '').slice(0, 80),
      category: String(g.category || g.label || '').slice(0, 80),
      label: String(g.label || g.category || '').slice(0, 80),
      quantity: Math.max(0, Math.floor(Number(g.quantity) || 0)),
      ...(g.isCustom ? { isCustom: true } : {}),
      ...(g.section ? { section: String(g.section) } : {}),
      ...(g.subGroup ? { subGroup: String(g.subGroup) } : {}),
      ...(g.requiresFullHeight ? { requiresFullHeight: true } : {}),
    }));
}

export function decToMeasVal(v: any): number | string {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'string' && v.includes('/')) return v.trim();
  const n = Number(v);
  return Number.isFinite(n) ? n : '';
}

export const ORDER_INCLUDE = {
  customer: {
    select: {
      customerId: true,
      measurementUnit: true,
      masterMeasurements: {
        select: { unit: true, longDressJson: true },
      },
    },
  },
  items: true,
  garmentSpecs: {
    orderBy: { garmentNumber: 'asc' as const },
    include: { materials: true },
  },
  measurementSnapshot: {
    include: { customFields: true },
  },
  notes: { orderBy: { createdAt: 'asc' as const } },
  statusHistory: { orderBy: { changedAt: 'asc' as const } },
  bottomWearRecords: true,
  manualConversions: true,
  referenceMediaLinks: { include: { media: true } },
};

export function toOrderDTO(row: any): Record<string, any> {
  const custSnap = (row.customerSnapshotJson && typeof row.customerSnapshotJson === 'object')
    ? row.customerSnapshotJson
    : {};

  const customer = {
    customerId: row.customerId || row.rawCustomerId || custSnap.customerId || '',
    oldRNo: row.oldRNo || custSnap.oldRNo || '',
    billNumber: row.billNumber || custSnap.billNumber || row.id,
    date: row.orderDateStr || custSnap.date || '',
    customerName: row.customerNameSnap || custSnap.customerName || 'Walk-in',
    nickname: custSnap.nickname || '',
    customerIntakeType: custSnap.customerIntakeType || undefined,
    orderSource: custSnap.orderSource || undefined,
    relationshipType: custSnap.relationshipType || 'D/O',
    fatherName: custSnap.fatherName || '',
    husbandName: custSnap.husbandName || '',
    primaryPhone: row.customerPhoneSnap || custSnap.primaryPhone || '',
    secondaryPhone: custSnap.secondaryPhone || '',
    additionalPhones: Array.isArray(custSnap.additionalPhones) ? custSnap.additionalPhones : [],
    email: row.customerEmailSnap || custSnap.email || '',
    doorNo: custSnap.doorNo || '',
    street: custSnap.street || '',
    city: custSnap.city || '',
    state: custSnap.state || '',
    pinCode: custSnap.pinCode || '',
    fullAddress: row.customerAddressSnap || custSnap.fullAddress || '',
    areaLocation: custSnap.areaLocation || '',
  };

  const ms = row.measurementSnapshot;
  const rawMeas = (ms?.rawMeasurementsJson && typeof ms.rawMeasurementsJson === 'object') ? ms.rawMeasurementsJson : {};
  const custMaster: Record<string, string> =
    row.customer?.masterMeasurements?.longDressJson &&
    typeof row.customer.masterMeasurements.longDressJson === 'object'
      ? (row.customer.masterMeasurements.longDressJson as Record<string, string>)
      : {};

  const lookupMaster = (masterKey?: string, legacyKeys?: string[]): number | string => {
    if (!masterKey) return '';
    const candidates = [masterKey, ...(legacyKeys || [])];
    for (const k of candidates) {
      const v = custMaster[k];
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        const str = String(v).trim();
        if (str.includes('/') || str.includes('-')) return str;
        const num = Number(str);
        return Number.isFinite(num) ? num : str;
      }
    }
    return '';
  };

  const measValOrRaw = (colVal: any, rawVal: any, masterKey?: string, legacyKeys?: string[]) => {
    const dec = decToMeasVal(colVal);
    if (dec !== '') return dec;
    if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') return rawVal;
    return lookupMaster(masterKey, legacyKeys);
  };

  const baseCustomFields: Array<{ id: string; code: string; label: string; value: any; note: string }> =
    Array.isArray(ms?.customFields) && ms.customFields.length > 0
      ? ms.customFields.map((cf: any) => ({
          id: cf.fieldKey,
          code: cf.fieldKey || cf.code || '',
          label: cf.label || '',
          value: cf.valueStr || '',
          note: cf.note || '',
        }))
      : Array.isArray(rawMeas.customFields)
        ? [...rawMeas.customFields]
        : [];

  // Merge Customer DB sleeve, garment-height, and skirt-length keys when not already on the order snapshot
  const existingCustomKeys = new Set(
    baseCustomFields.flatMap((cf) => [String(cf.id || '').trim(), String(cf.code || '').trim()]).filter(Boolean)
  );
  for (const [k, rawV] of Object.entries(custMaster)) {
    const v = rawV !== undefined && rawV !== null ? String(rawV).trim() : '';
    if (!v) continue;
    const isExtraKey =
      /^S[1-5]$/i.test(k) ||
      /^T[1-7]$/i.test(k) ||
      k.startsWith('garment_height:') ||
      k.startsWith('skirt_length:');
    if (!isExtraKey || existingCustomKeys.has(k)) continue;
    existingCustomKeys.add(k);
    baseCustomFields.push({
      id: k,
      code: k,
      label: k,
      value: v,
      note: v,
    });
  }

  const hasAnyMaster = Object.keys(custMaster).length > 0;
  const measurements =
    ms || hasAnyMaster
      ? {
          ...rawMeas,
          id: ms?.sourceId || rawMeas.id || 'meas-1',
          name: ms?.name || rawMeas.name || customer.customerName,
          unit:
            ms?.unit === 'cm' || row.customer?.masterMeasurements?.unit === 'cm'
              ? 'cm'
              : 'in',
          date: ms?.measuredDate || rawMeas.date || row.orderDateStr || '',
          shoulder: measValOrRaw(ms?.shoulder, rawMeas.shoulder, 'shoulder', ['01', '1']),
          chest: decToMeasVal(ms?.chest),
          bust: measValOrRaw(ms?.bust, rawMeas.bust, 'lowerChest', ['chest', 'bust', '03', '3']),
          upperBust: measValOrRaw(ms?.upperBust, rawMeas.upperBust, 'upperChest', ['upperBust', '02', '2']),
          underBust: measValOrRaw(ms?.underBust, rawMeas.underBust, 'upperHip', ['underBust', '04', '4']),
          shLowerChest: measValOrRaw(ms?.shLowerChest, rawMeas.shLowerChest, 'shLowerChest', ['09', '9']),
          shUpperHip: measValOrRaw(ms?.shUpperHip, rawMeas.shUpperHip, 'shUpperHip', ['10']),
          waist: measValOrRaw(ms?.waist, rawMeas.waist, 'waist', ['06', '6']),
          hip: measValOrRaw(ms?.hip, rawMeas.hip, 'seating', ['hip', '07', '7']),
          armhole: measValOrRaw(ms?.armhole, rawMeas.armhole, 'armhole', ['armHole', '20', '18']),
          sleeveLength: decToMeasVal(ms?.sleeveLength),
          sleeveRound: decToMeasVal(ms?.sleeveRound),
          bicep: decToMeasVal(ms?.bicep),
          elbow: decToMeasVal(ms?.elbow),
          wrist: decToMeasVal(ms?.wrist),
          blouseLength: measValOrRaw(ms?.blouseLength, rawMeas.blouseLength, 'blouseHeight', ['blouseLength', '08', '8']),
          topLength: measValOrRaw(ms?.topLength, rawMeas.topLength, 'bodyHeight', ['length', 'topLength', '18', '16']),
          frontLength: decToMeasVal(ms?.frontLength),
          backLength: decToMeasVal(ms?.backLength),
          frontNeckDepth: measValOrRaw(ms?.frontNeckDepth, rawMeas.frontNeckDepth, 'frontNeckHeight', ['frontNeckDepth', '22', '20']),
          backNeckDepth: measValOrRaw(ms?.backNeckDepth, rawMeas.backNeckDepth, 'backNeckHeight', ['backNeckDepth', '23', '21']),
          frontNeckWidth: decToMeasVal(ms?.frontNeckWidth),
          backNeckWidth: decToMeasVal(ms?.backNeckWidth),
          lowerWaist: measValOrRaw(ms?.lowerWaist, rawMeas.lowerWaist, 'lowerHip', ['lowerWaist', '05', '5']),
          lowerHip: decToMeasVal(ms?.lowerHip),
          thigh: decToMeasVal(ms?.thigh),
          knee: decToMeasVal(ms?.knee),
          calf: decToMeasVal(ms?.calf),
          ankle: decToMeasVal(ms?.ankle),
          bottomLength: measValOrRaw(ms?.bottomLength, rawMeas.bottomLength, 'bottomHeight', ['bottomLength', '19', '17']),
          inseam: decToMeasVal(ms?.inseam),
          outseam: decToMeasVal(ms?.outseam),
          crotch: decToMeasVal(ms?.crotch),
          customFields: baseCustomFields,
          notes: ms?.notes || rawMeas.notes || '',
        }
      : {};

  const conversionRecords: Record<string, any> = {};
  if (Array.isArray(row.manualConversions)) {
    for (const mc of row.manualConversions) {
      conversionRecords[mc.garmentKey] = mc.worksheetJson;
    }
  }

  const billing = {
    items: Array.isArray(row.items)
      ? row.items.map((it: any) => ({
          id: it.id,
          productId: it.productId || undefined,
          category: it.category || '',
          itemName: it.itemName,
          description: it.description || '',
          quantity: it.quantity,
          rate: decToNum(it.rate),
          amount: decToNum(it.amount),
        }))
      : [],
    additionalCharges: {
      stitchingCharges: decToNum(row.stitchingCharges),
      materialCharges: decToNum(row.materialCharges),
      designCharges: decToNum(row.designCharges),
      otherCharges: decToNum(row.otherCharges),
      discount: decToNum(row.discount),
    },
    subtotal: decToNum(row.subtotal),
    gstPercent: Number((row.prioritySnapshotJson as any)?.gstPercent || 0),
    gstAmount: Number((row.prioritySnapshotJson as any)?.gstAmount || 0),
    transactionRef: String((row.prioritySnapshotJson as any)?.transactionRef || ''),
    grandTotal: decToNum(row.grandTotal),
    advanceAmount: decToNum(row.advanceAmount),
    amountPaid: decToNum(row.amountPaid),
    balanceAmount: decToNum(row.balanceAmount),
    paymentMethod: row.paymentMethod || 'Cash',
    paymentStatus: row.paymentStatus || 'UNPAID',
    orderDate: row.orderDateStr || '',
    dueDate: row.dueDateStr || '',
    priority: row.priority || 'Normal',
    prioritySurcharge: decToNum(row.prioritySurcharge),
    prioritySnapshot: row.prioritySnapshotJson || undefined,
    deliveryNotes: row.deliveryNotes || '',
    referralId: row.referralId || '',
    referredBy: row.referredBy || '',
    referralNotes: row.referralNotes || '',
  };

  return {
    id: row.id,
    serialNumber: row.serialNumber || row.id,
    branchId: row.branchId || 'BR-001',
    idempotencyKey: row.idempotencyKey || undefined,
    orderSource: row.orderSource || 'OFFLINE',
    cuttingOrderType: row.cuttingOrderType === 'BLOUSE' || row.cuttingOrderType === 'KURTHI' ? row.cuttingOrderType : null,
    status: row.status,
    orderStatus: row.orderStatus,
    productionStatus: row.productionStatus,
    fulfillmentStatus: row.fulfillmentStatus,
    currentStep: row.currentStep ?? 1,
    customer,
    garmentQuantities: Array.isArray(row.garmentQuantitiesJson) ? row.garmentQuantitiesJson : [],
    quantitySummary: (() => {
      const list = Array.isArray(row.garmentQuantitiesJson) ? row.garmentQuantitiesJson : [];
      let totalBlouseQty = 0;
      let totalTopQty = 0;
      let totalBottomQty = 0;
      for (const g of list) {
        const q = Math.max(0, Math.floor(Number(g?.quantity) || 0));
        if (q <= 0) continue;
        if (g?.section === 'BLOUSE') totalBlouseQty += q;
        else if (g?.section === 'BOTTOM_WEAR') totalBottomQty += q;
        else totalTopQty += q;
      }
      return {
        totalBlouseQty,
        totalTopQty,
        totalBottomQty,
        totalOrderQty: totalBlouseQty + totalTopQty + totalBottomQty,
      };
    })(),
    conversionRecords,
    bottomWearRecords: Array.isArray(row.bottomWearRecords)
      ? row.bottomWearRecords.map((bw: any) => ({
          type: bw.bottomType,
          quantity: bw.quantity,
          identificationColor: bw.identificationColor || '',
          measurements: bw.measurementsJson || {},
          convertedMeasurements: bw.convertedMeasurementsJson || {},
        }))
      : [],
    measurements,
    garmentSpecs: Array.isArray(row.garmentSpecs)
      ? row.garmentSpecs.map((s: any) => {
          const decoded = decodeDynamicSpecsFromNeckDepthNotes(s.neckDepthNotes);
          return {
            id: s.id,
            garmentNumber: s.garmentNumber,
            category: s.category,
            title: s.title,
            sleeveType: s.sleeveType || '',
            garmentType: s.garmentType || '',
            slit: s.slit || 'No',
            zip: s.zip || 'No',
            lining: s.lining || 'Yes',
            neckType: s.neckType || 'Standard',
            frontNeckDesign: s.frontNeckDesign || '',
            backNeckDesign: s.backNeckDesign || '',
            frontHookOrBack: s.frontHookOrBack || 'Front Hook',
            neckDepthNotes: s.neckDepthNotes || '',
            dynamicSpecs: decoded.dynamicSpecs,
            fitting: s.fitting || 'M+',
            bottomStyle: s.bottomStyle || 'Salwar',
            regionalStyle: s.regionalStyle || '',
            cuttingStatus: s.cuttingStatus || 'Pending',
            stitchingDetails: s.stitchingDetailsJson || undefined,
            materials: Array.isArray(s.materials)
              ? s.materials.map((m: any) => ({
                  id: m.id,
                  category: m.category,
                  name: m.name,
                  quantity: m.quantity,
                  source: m.source,
                  receivedStatus: m.receivedStatus,
                  notes: m.notes,
                }))
              : [],
            referenceImages: Array.isArray(s.referenceImagesJson) ? s.referenceImagesJson : [],
            customerInstructions: s.customerInstructions || '',
            tailorInstructions: s.tailorInstructions || '',
            specialDesignNotes: s.specialDesignNotes || '',
          };
        })
      : [],
    billing,
    cuttingDetails: row.cuttingDetailsJson || undefined,
    stitchingDetails: row.stitchingDetailsJson || undefined,
    qcDetails: row.qcDetailsJson || undefined,
    dispatchDetails: row.dispatchDetailsJson || undefined,
    capacityOverride: row.capacityOverrideJson || undefined,
    customizationSnapshot: row.customizationSnapJson || undefined,
    referenceImages: Array.isArray(row.referenceImagesJson) ? row.referenceImagesJson : [],
    workflowHistory: Array.isArray(row.statusHistory)
      ? row.statusHistory.map((h: any) => ({
          fromStatus: h.fromStatus,
          toStatus: h.toStatus,
          stage: h.stage,
          changedBy: h.changedBy,
          role: h.role,
          timestamp: h.changedAt,
          note: h.note,
        }))
      : [],
    notificationHistory: Array.isArray(row.notificationHistoryJson) ? row.notificationHistoryJson : [],
    productionMilestones: row.productionMilestonesJson || undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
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

export async function listOrders(opts: {
  branchIds?: string[];
  allBranches?: boolean;
  customerId?: string;
  status?: string;
  orderSource?: 'ONLINE' | 'OFFLINE';
  cuttingOrderType?: 'BLOUSE' | 'KURTHI' | 'UNCLASSIFIED';
  q?: string;
  limit?: number;
}) {
  const prisma = getPrisma();
  const where: any = {};
  if (!opts.allBranches && Array.isArray(opts.branchIds) && opts.branchIds.length > 0) {
    where.branchId = { in: opts.branchIds };
  }
  if (opts.customerId) {
    where.OR = [{ customerId: opts.customerId }, { rawCustomerId: opts.customerId }];
  }
  if (opts.status) where.status = opts.status;
  if (opts.orderSource) where.orderSource = opts.orderSource;
  if (opts.cuttingOrderType === 'BLOUSE' || opts.cuttingOrderType === 'KURTHI') {
    where.cuttingOrderType = opts.cuttingOrderType;
  } else if (opts.cuttingOrderType === 'UNCLASSIFIED') {
    where.cuttingOrderType = null;
  }
  if (opts.q) {
    const pattern = `%${opts.q.trim()}%`;
    const matched = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM orders
      WHERE id COLLATE utf8mb4_unicode_ci LIKE ${pattern}
         OR bill_number COLLATE utf8mb4_unicode_ci LIKE ${pattern}
         OR customer_name_snap COLLATE utf8mb4_unicode_ci LIKE ${pattern}
         OR customer_phone_snap COLLATE utf8mb4_unicode_ci LIKE ${pattern}
         OR raw_customer_id COLLATE utf8mb4_unicode_ci LIKE ${pattern}
         OR COALESCE(CAST(cutting_order_type AS CHAR), '') COLLATE utf8mb4_unicode_ci LIKE ${pattern}
    `;
    if (matched.length === 0) {
      return [];
    }
    where.AND = [...(where.AND || []), { id: { in: matched.map((r) => r.id) } }];
  }

  const rows = await prisma.order.findMany({
    where,
    include: ORDER_INCLUDE,
    orderBy: { createdAt: 'desc' },
    take: opts.limit ?? 500,
  });
  return rows.map(toOrderDTO);
}

export async function findOrderById(id: string) {
  const prisma = getPrisma();
  const row = await prisma.order.findUnique({
    where: { id },
    include: ORDER_INCLUDE,
  });
  return row ? toOrderDTO(row) : null;
}

export async function findOrderByIdempotencyKey(key: string) {
  const prisma = getPrisma();
  const row = await prisma.order.findUnique({
    where: { idempotencyKey: key },
    include: ORDER_INCLUDE,
  });
  return row ? toOrderDTO(row) : null;
}

export async function allocateNextBillNumber(datePrefixDDMMYY: string): Promise<string> {
  const prisma = getPrisma();
  const seqKey = `BILL_SEQ_${datePrefixDDMMYY}`;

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

        // Always derive the next sequential number from actual persisted orders for this date
        // so Blouse & Kurthi orders follow one strictly linear sequence (001, 002, 003, ...)
        // without skipping numbers on abandoned drafts or pre-allocations.
        const rows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM orders WHERE LEFT(id, ${datePrefixDDMMYY.length}) = ${datePrefixDDMMYY}
        `;
        let maxSeq = 0;
        for (const r of rows) {
          const suffix = r.id.slice(datePrefixDDMMYY.length);
          if (/^\d+$/.test(suffix)) {
            const n = Number(suffix);
            if (n > maxSeq) maxSeq = n;
          }
        }

        const next = maxSeq + 1;
        await tx.$executeRaw`
          UPDATE site_contents
          SET data_json = ${JSON.stringify({ seq: next })}, updated_at = NOW()
          WHERE \`key\` = ${seqKey}
        `;

        return `${datePrefixDDMMYY}${String(next).padStart(3, '0')}`;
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
  throw new Error('Failed to allocate next bill number after retries');
}

export async function upsertOrderRecord(o: Record<string, any>) {
  const prisma = getPrisma();
  const oid = String(o.id);
  const b = o.billing || {};
  const add = b.additionalCharges || {};
  const m = o.measurements || {};
  const rawCid = String(o.customer?.customerId || '').trim();

  const saved = await prisma.$transaction(async (tx) => {
    let linkedCid: string | null = null;
    if (rawCid) {
      const custExists = await tx.customer.findUnique({ where: { customerId: rawCid }, select: { customerId: true } });
      if (custExists) linkedCid = custExists.customerId;
    }

    const payStat = String(b.paymentStatus || 'UNPAID').toUpperCase();
    const paymentStatus = payStat === 'PAID' || payStat === 'PARTIAL' ? payStat : 'UNPAID';
    const prio = b.priority === 'Urgent' || b.priority === 'Express' ? b.priority : 'Normal';

    await tx.order.upsert({
      where: { id: oid },
      update: {
        serialNumber: String(o.serialNumber || oid),
        branchId: o.branchId || 'BR-001',
        idempotencyKey: o.idempotencyKey || null,
        orderSource: o.orderSource === 'ONLINE' ? 'ONLINE' : 'OFFLINE',
        cuttingOrderType: o.cuttingOrderType === 'BLOUSE' || o.cuttingOrderType === 'KURTHI' ? o.cuttingOrderType : null,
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
        paymentStatus,
        priority: prio,
        prioritySurcharge: toDec(b.prioritySurcharge, 0),
        prioritySnapshotJson: {
          ...(typeof b.prioritySnapshot === 'object' && b.prioritySnapshot ? b.prioritySnapshot : {}),
          ...(Number(b.gstPercent || 0) > 0 ? { gstPercent: Number(b.gstPercent), gstAmount: Number(b.gstAmount || 0) } : {}),
          ...(b.transactionRef ? { transactionRef: String(b.transactionRef) } : {}),
        },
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
        garmentQuantitiesJson: sanitizeGarmentQuantities(o.garmentQuantities),
        productionMilestonesJson: o.productionMilestones || undefined,
        notificationHistoryJson: Array.isArray(o.notificationHistory) ? o.notificationHistory : [],
        referenceImagesJson: Array.isArray(o.referenceImages) ? o.referenceImages : [],
      },
      create: {
        id: oid,
        serialNumber: String(o.serialNumber || oid),
        branchId: o.branchId || 'BR-001',
        idempotencyKey: o.idempotencyKey || null,
        orderSource: o.orderSource === 'ONLINE' ? 'ONLINE' : 'OFFLINE',
        cuttingOrderType: o.cuttingOrderType === 'BLOUSE' || o.cuttingOrderType === 'KURTHI' ? o.cuttingOrderType : null,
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
        paymentStatus,
        priority: prio,
        prioritySurcharge: toDec(b.prioritySurcharge, 0),
        prioritySnapshotJson: {
          ...(typeof b.prioritySnapshot === 'object' && b.prioritySnapshot ? b.prioritySnapshot : {}),
          ...(Number(b.gstPercent || 0) > 0 ? { gstPercent: Number(b.gstPercent), gstAmount: Number(b.gstAmount || 0) } : {}),
          ...(b.transactionRef ? { transactionRef: String(b.transactionRef) } : {}),
        },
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
        garmentQuantitiesJson: sanitizeGarmentQuantities(o.garmentQuantities),
        productionMilestonesJson: o.productionMilestones || undefined,
        notificationHistoryJson: Array.isArray(o.notificationHistory) ? o.notificationHistory : [],
        referenceImagesJson: Array.isArray(o.referenceImages) ? o.referenceImages : [],
      },
    });

    // Phase 2: Parallel deletes + MeasurementSnapshot upsert
    const phase2Ops: Promise<any>[] = [];
    if (Array.isArray(b.items)) {
      phase2Ops.push(tx.orderItem.deleteMany({ where: { orderId: oid } }));
    }
    if (Array.isArray(o.garmentSpecs)) {
      phase2Ops.push(tx.orderGarmentSpec.deleteMany({ where: { orderId: oid } }));
    }
    if (o.measurements && typeof o.measurements === 'object') {
      phase2Ops.push(
        tx.measurementSnapshot.upsert({
          where: { orderId: oid },
          update: {
            sourceId: String(m.id || ''),
            name: String(m.name || ''),
            unit: m.unit === 'cm' ? 'cm' : 'in',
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
            unit: m.unit === 'cm' ? 'cm' : 'in',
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
        })
      );
      if (Array.isArray(m.customFields)) {
        phase2Ops.push(tx.measurementCustomField.deleteMany({ where: { orderId: oid } }));
      }
    }
    if (Array.isArray(o.bottomWearRecords)) {
      phase2Ops.push(tx.bottomWearRecord.deleteMany({ where: { orderId: oid } }));
    }
    if (Array.isArray(o.workflowHistory)) {
      phase2Ops.push(tx.orderStatusHistory.deleteMany({ where: { orderId: oid } }));
    }
    if (phase2Ops.length > 0) {
      await Promise.all(phase2Ops);
    }

    // Phase 3: Bulk createMany inserts + manualConversion upserts in parallel (eliminates N+1 round-trips)
    const phase3Ops: Promise<any>[] = [];
    const allMaterialsData: Array<any> = [];

    if (Array.isArray(b.items) && b.items.length > 0) {
      phase3Ops.push(
        tx.orderItem.createMany({
          data: b.items.map((it: any, idx: number) => {
            const rawItemId = String(it.id || `item-${idx + 1}`).trim();
            const scopedItemId = (rawItemId.startsWith(`${oid}-`) ? rawItemId : `${oid}-${rawItemId}`).slice(0, 64);
            return {
              id: scopedItemId,
              orderId: oid,
              category: String(it.category || ''),
              itemName: String(it.itemName || 'Garment'),
              description: String(it.description || ''),
              quantity: Number(it.quantity || 1),
              rate: toDec(it.rate, 0),
              amount: toDec(it.amount, 0),
            };
          }),
        })
      );
    }

    if (Array.isArray(o.garmentSpecs) && o.garmentSpecs.length > 0) {
      const specsData = o.garmentSpecs.map((s: any, idx: number) => {
        const sid = String(s.id || `${oid}-spec-${idx + 1}`).slice(0, 64);
        if (Array.isArray(s.materials)) {
          for (let mIdx = 0; mIdx < s.materials.length; mIdx++) {
            const mat = s.materials[mIdx];
            allMaterialsData.push({
              id: String(mat.id || `${sid}-mat-${mIdx + 1}`).slice(0, 64),
              garmentSpecId: sid,
              category: String(mat.category || '').slice(0, 64),
              name: String(mat.name || '').slice(0, 120),
              quantity: String(mat.quantity || '').slice(0, 64),
              source: String(mat.source || '').slice(0, 48),
              receivedStatus: String(mat.receivedStatus || '').slice(0, 32),
              notes: String(mat.notes || ''),
            });
          }
        }
        return {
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
          neckDepthNotes: s.dynamicSpecs
            ? encodeDynamicSpecsToNeckDepthNotes(
                sanitizeDynamicSpecs(String(s.category || s.title || ''), s.dynamicSpecs),
                decodeDynamicSpecsFromNeckDepthNotes(s.neckDepthNotes).plainNote
              )
            : String(s.neckDepthNotes || ''),
          fitting: String(s.fitting || 'M+').slice(0, 48),
          bottomStyle: String(s.bottomStyle || 'Salwar').slice(0, 64),
          regionalStyle: String(s.regionalStyle || '').slice(0, 64),
          cuttingStatus: String(s.cuttingStatus || 'Pending').slice(0, 32),
          stitchingDetailsJson: s.stitchingDetails || undefined,
          referenceImagesJson: Array.isArray(s.referenceImages) ? s.referenceImages : [],
          customerInstructions: String(s.customerInstructions || ''),
          tailorInstructions: String(s.tailorInstructions || ''),
          specialDesignNotes: String(s.specialDesignNotes || ''),
        };
      });
      phase3Ops.push(tx.orderGarmentSpec.createMany({ data: specsData }));
    }

    if (o.measurements && typeof o.measurements === 'object' && Array.isArray(m.customFields)) {
      const validFields = m.customFields.filter((f: any) => f && (f.id || f.code));
      if (validFields.length > 0) {
        phase3Ops.push(
          tx.measurementCustomField.createMany({
            data: validFields.map((f: any) => ({
              orderId: oid,
              fieldKey: String(f.id || f.code).slice(0, 48),
              code: String(f.code || f.id).slice(0, 24),
              label: String(f.label || f.code || f.id).slice(0, 120),
              valueStr:
                f.value !== undefined && f.value !== ''
                  ? String(f.value).slice(0, 48)
                  : f.note
                    ? String(f.note).slice(0, 48)
                    : '',
              note: String(f.note || '').slice(0, 255),
            })),
          })
        );
      }
    }

    if (Array.isArray(o.bottomWearRecords) && o.bottomWearRecords.length > 0) {
      phase3Ops.push(
        tx.bottomWearRecord.createMany({
          data: o.bottomWearRecords.map((bw: any) => ({
            orderId: oid,
            bottomType: String(bw.type || 'Salwar').slice(0, 64),
            quantity: Number(bw.quantity || 1),
            identificationColor: String(bw.identificationColor || '').slice(0, 48),
            measurementsJson: bw.measurements || undefined,
            convertedMeasurementsJson: bw.convertedMeasurements || undefined,
          })),
        })
      );
    }

    if (o.conversionRecords && typeof o.conversionRecords === 'object') {
      for (const [gKey, ws] of Object.entries(o.conversionRecords)) {
        const cType = gKey === '__WORKSHEET_KURTHI__' ? 'KURTHI' : 'ORDER_WORKSHEET';
        phase3Ops.push(
          tx.manualConversion.upsert({
            where: { orderId_conversionType_garmentKey: { orderId: oid, conversionType: cType, garmentKey: gKey.slice(0, 64) } },
            update: { worksheetJson: ws as any },
            create: {
              orderId: oid,
              conversionType: cType,
              garmentKey: gKey.slice(0, 64),
              customerId: rawCid,
              customerName: String(o.customer?.customerName || ''),
              billNumber: String(o.customer?.billNumber || oid),
              unit: m.unit === 'cm' ? 'cm' : 'in',
              worksheetJson: ws as any,
            },
          })
        );
      }
    }

    if (Array.isArray(o.workflowHistory) && o.workflowHistory.length > 0) {
      phase3Ops.push(
        tx.orderStatusHistory.createMany({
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
        })
      );
    }

    if (phase3Ops.length > 0) {
      await Promise.all(phase3Ops);
    }

    // Phase 4: Bulk insert garment materials (depends on orderGarmentSpec FK from Phase 3)
    //          + sync non-empty measurements back to CustomerMeasurement.longDressJson so all orders for this customer auto-fill
    const phase4Ops: Promise<any>[] = [];
    if (allMaterialsData.length > 0) {
      phase4Ops.push(tx.orderGarmentMaterial.createMany({ data: allMaterialsData }));
    }

    if (linkedCid && o.measurements && typeof o.measurements === 'object') {
      const measPatch: Record<string, string> = {};
      const fieldToMasterKey: Array<[string, string]> = [
        ['shoulder', 'shoulder'],
        ['upperBust', 'upperChest'],
        ['bust', 'lowerChest'],
        ['underBust', 'upperHip'],
        ['lowerWaist', 'lowerHip'],
        ['waist', 'waist'],
        ['hip', 'seating'],
        ['blouseLength', 'blouseHeight'],
        ['shLowerChest', 'shLowerChest'],
        ['shUpperHip', 'shUpperHip'],
        ['topLength', 'bodyHeight'],
        ['bottomLength', 'bottomHeight'],
        ['armhole', 'armhole'],
        ['frontNeckDepth', 'frontNeckHeight'],
        ['backNeckDepth', 'backNeckHeight'],
      ];
      for (const [ordField, masterKey] of fieldToMasterKey) {
        const raw = m[ordField];
        if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
          measPatch[masterKey] = String(raw).trim();
        }
      }
      if (Array.isArray(m.customFields)) {
        for (const f of m.customFields) {
          if (!f) continue;
          const k = String(f.id || f.code || '').trim();
          if (!k || /^cf-\d+$/i.test(k)) continue;
          const v =
            f.note !== undefined && String(f.note).trim() !== ''
              ? String(f.note).trim()
              : f.value !== undefined && String(f.value).trim() !== ''
                ? String(f.value).trim()
                : '';
          if (v) measPatch[k] = v;
        }
      }

      if (Object.keys(measPatch).length > 0) {
        const actorName = String(
          (Array.isArray(o.workflowHistory) && o.workflowHistory.length > 0
            ? o.workflowHistory[o.workflowHistory.length - 1]?.changedBy
            : '') ||
            o.updatedBy ||
            'STAFF'
        ).slice(0, 120);
        phase4Ops.push(
          (async () => {
            const existingCustMeas = await tx.customerMeasurement.findUnique({
              where: { customerId: linkedCid! },
              select: { longDressJson: true, conversionTemplateJson: true },
            });
            const prevDict =
              existingCustMeas?.longDressJson && typeof existingCustMeas.longDressJson === 'object'
                ? (existingCustMeas.longDressJson as Record<string, string>)
                : {};
            const prevConv =
              existingCustMeas?.conversionTemplateJson && typeof existingCustMeas.conversionTemplateJson === 'object'
                ? (existingCustMeas.conversionTemplateJson as Record<string, any>)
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
              incomingPatch: measPatch,
              unit: m.unit === 'cm' ? 'cm' : 'in',
              actor: actorName,
              orderId: oid,
              timestamp: nowIso,
            });

            const nextConv = {
              ...prevConv,
              __measurementProfileMeta: {
                recordedAt: prevMeta.recordedAt || nowIso,
                lastUpdatedAt: nowIso,
                lastUpdatedBy: actorName,
                history: mergeRes.fullHistory,
              },
            };

            await tx.customerMeasurement.upsert({
              where: { customerId: linkedCid! },
              update: {
                unit: m.unit === 'cm' ? 'cm' : 'in',
                longDressJson: mergeRes.mergedProfile,
                conversionTemplateJson: nextConv,
              },
              create: {
                customerId: linkedCid!,
                unit: m.unit === 'cm' ? 'cm' : 'in',
                longDressJson: mergeRes.mergedProfile,
                conversionTemplateJson: nextConv,
              },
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
              await tx.customerHistory.create({
                data: {
                  customerId: linkedCid!,
                  action: 'MEASUREMENT_UPDATED',
                  note: `Order #${oid} (${actorName}): ${summaryParts.join(', ')}${extraCount > 0 ? ` (+${extraCount} more)` : ''}`.slice(0, 255),
                },
              });
            }
          })()
        );
      }
    }

    if (phase4Ops.length > 0) {
      await Promise.all(phase4Ops);
    }

    return tx.order.findUnique({ where: { id: oid }, include: ORDER_INCLUDE });
  }, { maxWait: 25000, timeout: 30000 });

  return saved ? toOrderDTO(saved) : null;
}

export async function updateOrderCuttingTypeRecord(
  orderId: string,
  cuttingOrderType: 'BLOUSE' | 'KURTHI',
  actor: string,
  role: string,
  reason?: string
) {
  const prisma = getPrisma();
  const saved = await prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, cuttingOrderType: true },
    });
    if (!existing) return null;

    const prevLabel = existing.cuttingOrderType || 'UNCLASSIFIED';
    const noteText = reason && reason.trim()
      ? reason.trim()
      : existing.cuttingOrderType
        ? `Order workspace reclassified from ${prevLabel} to ${cuttingOrderType}`
        : `Historical order classified as ${cuttingOrderType}`;

    await tx.order.update({
      where: { id: orderId },
      data: { cuttingOrderType },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: prevLabel,
        toStatus: cuttingOrderType,
        stage: 'ORDER',
        changedBy: String(actor || 'STAFF').slice(0, 120),
        role: String(role || 'STAFF').slice(0, 32),
        note: noteText,
        changedAt: new Date(),
      },
    });

    return tx.order.findUnique({ where: { id: orderId }, include: ORDER_INCLUDE });
  });

  return saved ? toOrderDTO(saved) : null;
}

export async function deleteOrderRecord(id: string): Promise<boolean> {
  const prisma = getPrisma();
  return prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return false;
    await tx.payment.deleteMany({ where: { orderId: id } });
    await tx.order.delete({ where: { id } });
    return true;
  });
}
