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
  const discountPaise = Math.max(0, toPaise(add.discount));

  const subtotalPaise = itemsPaise + extraPaise;
  const grandTotalPaise = Math.max(0, subtotalPaise - discountPaise);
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
    grandTotal: fromPaise(grandTotalPaise),
    amountPaid: fromPaise(paidPaise),
    balanceAmount: fromPaise(balancePaise),
    paymentStatus,
  };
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

  const sanitized: Record<string, any> = { ...incoming };
  // Never allow client payload to overwrite immutable MongoDB _id or orderSource on updates
  delete sanitized._id;
  delete sanitized.__v;
  if (existing && existing.orderSource) {
    sanitized.orderSource = existing.orderSource;
  }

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
