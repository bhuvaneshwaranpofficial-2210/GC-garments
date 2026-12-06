export const toPaise = (amount: number | string | undefined | null): number => {
  const n = Number(amount || 0);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};

export const fromPaise = (paise: number): number => Math.round(paise) / 100;

export function recalculateBillingTotals(billing: Record<string, any> = {}): Record<string, any> {
  const items = Array.isArray(billing.items) ? billing.items : [];
  const itemsPaise = items.reduce((sum, item) => {
    const qty = Math.max(0, Number(item?.quantity || 0));
    const ratePaise = toPaise(item?.rate);
    const amountPaise = item?.amount !== undefined ? toPaise(item.amount) : qty * ratePaise;
    return sum + amountPaise;
  }, 0);

  const add = billing.additionalCharges || {};
  const extraPaise =
    toPaise(add.stitchingCharges) +
    toPaise(add.materialCharges) +
    toPaise(add.designCharges) +
    toPaise(add.otherCharges);
  const priorityPaise = Math.max(0, toPaise(billing.prioritySurcharge));
  const discountPaise = Math.max(0, toPaise(add.discount));

  const subtotalPaise = itemsPaise + extraPaise;
  const taxablePaise = Math.max(0, subtotalPaise + priorityPaise - discountPaise);
  const gstPercent = Math.max(0, Number(billing.gstPercent || 0));
  const gstPaise = Math.round((taxablePaise * gstPercent) / 100);
  const grandTotalPaise = taxablePaise + gstPaise;
  const paidPaise = Math.max(0, toPaise(billing.amountPaid ?? billing.advanceAmount));
  const balancePaise = Math.max(0, grandTotalPaise - paidPaise);

  let paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID' = 'UNPAID';
  if (grandTotalPaise > 0 && balancePaise === 0) {
    paymentStatus = 'PAID';
  } else if (paidPaise > 0) {
    paymentStatus = 'PARTIAL';
  }

  return {
    ...billing,
    subtotal: fromPaise(subtotalPaise),
    gstPercent,
    gstAmount: fromPaise(gstPaise),
    grandTotal: fromPaise(grandTotalPaise),
    amountPaid: fromPaise(paidPaise),
    balanceAmount: fromPaise(balancePaise),
    paymentStatus,
  };
}

export type CuttingOrderTypeValue = 'BLOUSE' | 'KURTHI';

export function normalizeCuttingOrderType(
  raw: unknown
): { ok: true; value: CuttingOrderTypeValue | null } | { ok: false; error: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: null };
  }
  const normalized = String(raw).trim().toUpperCase();
  if (normalized === 'BLOUSE' || normalized === 'KURTHI') {
    return { ok: true, value: normalized };
  }
  return { ok: false, error: 'Invalid order type. Must be BLOUSE or KURTHI.' };
}

export interface OrderMutationResult {
  valid: boolean;
  error?: string;
  sanitizedOrder?: Record<string, any>;
}

export function validateAndPrepareOrderMutation(
  incoming: Record<string, any>,
  existing?: Record<string, any> | null,
  actor = 'STAFF'
): OrderMutationResult {
  if (!incoming || !incoming.id || !String(incoming.id).trim()) {
    return { valid: false, error: 'Order ID is mandatory' };
  }

  const hasCuttingOrderTypeProp =
    Object.prototype.hasOwnProperty.call(incoming, 'cuttingOrderType') &&
    incoming.cuttingOrderType !== undefined;
  const hasOrderTypeProp =
    Object.prototype.hasOwnProperty.call(incoming, 'orderType') &&
    incoming.orderType !== undefined;
  const hasRawType = hasCuttingOrderTypeProp || hasOrderTypeProp;
  const rawCuttingType = hasCuttingOrderTypeProp
    ? incoming.cuttingOrderType
    : hasOrderTypeProp
      ? incoming.orderType
      : undefined;
  const normalizedType = normalizeCuttingOrderType(rawCuttingType);
  if (!normalizedType.ok) {
    return { valid: false, error: normalizedType.error };
  }

  const existingTypeCheck = normalizeCuttingOrderType(existing?.cuttingOrderType);
  const existingType = existingTypeCheck.ok ? existingTypeCheck.value : null;

  let finalCuttingOrderType: CuttingOrderTypeValue | null = hasRawType
    ? normalizedType.value
    : existingType;

  if (Boolean(incoming.requireCuttingOrderType) && !finalCuttingOrderType) {
    return { valid: false, error: 'Order type (BLOUSE or KURTHI) is mandatory before saving an order.' };
  }

  const sanitized: Record<string, any> = { ...incoming };
  // Never allow client payload to overwrite immutable MySQL _id or orderSource on updates
  delete sanitized._id;
  delete sanitized.__v;
  delete sanitized.requireCuttingOrderType;
  delete sanitized.orderTypeChangeConfirmed;
  delete sanitized.orderTypeChangeReason;
  delete sanitized.orderType;

  if (existing && existing.orderSource) {
    sanitized.orderSource = existing.orderSource;
  }

  if (existingType && finalCuttingOrderType !== existingType) {
    const changeReason = String(incoming.orderTypeChangeReason || incoming.amendmentNote || '').trim();
    if (!Boolean(incoming.orderTypeChangeConfirmed) || !changeReason) {
      return {
        valid: false,
        error: 'Changing an order classification requires explicit confirmation and a reason.',
      };
    }
    const history = Array.isArray(sanitized.workflowHistory)
      ? [...sanitized.workflowHistory]
      : Array.isArray(existing?.workflowHistory)
        ? [...existing.workflowHistory]
        : [];
    history.unshift({
      fromStatus: existingType,
      toStatus: finalCuttingOrderType || 'UNCLASSIFIED',
      stage: 'ORDER',
      changedBy: actor,
      role: 'STAFF',
      timestamp: new Date().toISOString(),
      note: `Order workspace type changed (${existingType} -> ${finalCuttingOrderType || 'UNCLASSIFIED'}): ${changeReason}`,
    });
    sanitized.workflowHistory = history;
  }

  sanitized.cuttingOrderType = finalCuttingOrderType;

  // Normalize valid status enum (map legacy 'Confirmed' -> 'NEW' if passed by older billing panel)
  const VALID_ORDER_STATUSES = new Set([
    'NEW',
    'READY_FOR_CUTTING',
    'IN_CUTTING',
    'CUTTING_COMPLETED',
    'ON_HOLD',
    'IN_STITCHING',
    'READY_FOR_QC',
    'IN_QC',
    'READY_FOR_DISPATCH',
    'READY_FOR_TRIAL',
    'COMPLETED',
    'DELIVERED',
  ]);
  if (sanitized.status && !VALID_ORDER_STATUSES.has(String(sanitized.status))) {
    sanitized.status = existing?.status || 'NEW';
  }
  if (!sanitized.status) {
    sanitized.status = existing?.status || 'NEW';
  }

  // Normalize nested customer required fields safely
  if (sanitized.customer && typeof sanitized.customer === 'object') {
    sanitized.customer = {
      ...sanitized.customer,
      billNumber: String(sanitized.customer.billNumber || sanitized.id).trim(),
      date: String(sanitized.customer.date || new Date().toISOString().slice(0, 10)),
      fullAddress: String(sanitized.customer.fullAddress || ''),
    };
  }

  // Decimal-safe billing recalculation when billing is provided
  if (sanitized.billing) {
    sanitized.billing = recalculateBillingTotals(sanitized.billing);
  }

  const wasConfirmed =
    existing &&
    existing.status !== 'Draft' &&
    existing.orderStatus !== 'DRAFT';

  if (wasConfirmed) {
    // Protect confirmed customerId & measurements snapshot unless explicit amendmentNote is provided
    const hasAmendmentNote = Boolean(String(incoming.amendmentNote || '').trim());
    if (!hasAmendmentNote) {
      if (existing.measurements) {
        sanitized.measurements = existing.measurements;
      }
      if (existing.customer?.customerId && sanitized.customer) {
        sanitized.customer = {
          ...sanitized.customer,
          customerId: existing.customer.customerId,
        };
      }
    } else {
      const history = Array.isArray(existing.workflowHistory) ? [...existing.workflowHistory] : [];
      history.push({
        fromStatus: existing.status,
        toStatus: sanitized.status || existing.status,
        stage: 'AMENDMENT',
        changedBy: actor,
        timestamp: new Date().toISOString(),
        note: String(incoming.amendmentNote).trim(),
      });
      sanitized.workflowHistory = history;
    }
  }

  delete sanitized.amendmentNote;
  return { valid: true, sanitizedOrder: sanitized };
}
