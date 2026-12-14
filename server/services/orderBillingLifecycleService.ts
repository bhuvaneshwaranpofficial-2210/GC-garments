import crypto from 'crypto';
import { getPrisma } from '../prisma';
import { ORDER_INCLUDE } from '../repositories/orderRepository';
import { AuthPayload, canAccessBranch } from '../middleware/auth';
import { recordVerifiedOrderPayment } from './paymentIntegrityService';

export type AdditionalWorkApprovalStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED';

export type LifecyclePaymentStatus =
  | 'UNPAID'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'CREDIT_AUTHORIZED'
  | 'REFUND_PENDING';

export interface AdditionalWorkHistoryEntry {
  id: string;
  action: 'CREATED' | 'UPDATED' | 'STATUS_CHANGED';
  actor: string;
  timestamp: string;
  previousStatus?: AdditionalWorkApprovalStatus;
  newStatus?: AdditionalWorkApprovalStatus;
  previousCharge?: number;
  newCharge?: number;
  note: string;
}

export interface AdditionalWorkItem {
  id: string;
  description: string;
  reason: string;
  requestedBy: string;
  recordedBy: string;
  recordedAt: string;
  quantity: number;
  unitCharge: number;
  totalCharge: number;
  remarks: string;
  approvalStatus: AdditionalWorkApprovalStatus;
  approvalDate: string | null;
  approvalMethod: string | null;
  approvedBy: string | null;
  history: AdditionalWorkHistoryEntry[];
}

export interface ProvisionalEstimateSnapshot {
  title: 'PROVISIONAL ORDER ESTIMATE';
  notFinalInvoice: true;
  notice: string;
  orderId: string;
  billNumber: string;
  orderDate: string;
  dueDate: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: Array<{
    itemName: string;
    category: string;
    quantity: number;
    rate: number;
    amount: number;
  }>;
  subtotal: number;
  stitchingCharges: number;
  materialCharges: number;
  designCharges: number;
  otherCharges: number;
  prioritySurcharge: number;
  taxAmount: number;
  discount: number;
  estimatedTotal: number;
  initialAdvanceReceived: number;
  estimatedBalance: number;
  capturedAt: string;
}

export interface FinalInvoiceSnapshot {
  finalInvoiceNumber: string;
  version: number;
  locked: boolean;
  orderId: string;
  billNumber: string;
  invoiceDate: string;
  finalizedAt: string;
  finalizedBy: string;
  authorizedEmployeeId: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  originalOrderAmount: number;
  approvedAdditionalTotal: number;
  approvedAdditionalItems: Array<{
    id: string;
    description: string;
    quantity: number;
    unitCharge: number;
    totalCharge: number;
    approvalStatus: AdditionalWorkApprovalStatus;
    approvalMethod: string | null;
    approvalDate: string | null;
  }>;
  taxAmount: number;
  adjustments: number;
  discount: number;
  finalInvoiceAmount: number;
  advancePaid: number;
  otherPaymentsPaid: number;
  totalPaid: number;
  outstandingBalance: number;
  refundDue: number;
  paymentInstructions: string;
  revisionReason?: string;
}

export interface DispatchReceiptRecord {
  receiptNumber: string;
  paymentId: string;
  orderId: string;
  invoiceNumber: string;
  amount: number;
  paymentMethod: string;
  transactionReference: string;
  collectedBy: string;
  collectedAt: string;
  notes: string;
}

export interface CreditExceptionRecord {
  authorized: boolean;
  reason: string;
  authorizedBy: string;
  authorizedRole: string;
  authorizedAt: string;
  outstandingAtAuthorization: number;
}

export interface OrderBillingLifecycleState {
  orderId: string;
  provisionalEstimate: ProvisionalEstimateSnapshot;
  additionalWork: AdditionalWorkItem[];
  finalInvoice: FinalInvoiceSnapshot | null;
  invoiceRevisions: FinalInvoiceSnapshot[];
  receipts: DispatchReceiptRecord[];
  creditException: CreditExceptionRecord | null;
  processedIdempotencyKeys: string[];
  auditLog: Array<{
    id: string;
    action: string;
    actor: string;
    timestamp: string;
    details: string;
  }>;
  // Computed live fields attached on read:
  paymentSummary?: {
    advancePaid: number;
    otherPaymentsPaid: number;
    refundedTotal: number;
    totalPaid: number;
    activeTotalPayable: number;
    outstandingBalance: number;
    refundDue: number;
    paymentStatus: LifecyclePaymentStatus;
    payments: Array<{
      paymentId: string;
      amount: number;
      paymentType: string;
      paymentMethod: string;
      transactionReference: string;
      paymentDate: string;
      paymentStatus: string;
      receivedBy: string;
      notes: string;
    }>;
  };
  additionalWorkSummary?: {
    approvedTotal: number;
    pendingTotal: number;
    rejectedOrCancelledTotal: number;
    approvedCount: number;
    pendingCount: number;
  };
}

export class BillingLifecycleError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = 'BILLING_LIFECYCLE_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const PROVISIONAL_NOTICE =
  'This is a preliminary estimate based on the requirements and specifications recorded at the time of order placement. The final invoice will be prepared after production is completed and will reflect any approved additional work, alterations, or changes requested during production.';

const REVISION_AND_CREDIT_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'BRANCH_MANAGER', 'ACCOUNTS']);

function round2(n: number): number {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

function siteKey(orderId: string): string {
  return `BILLING_LC_${orderId}`;
}

export function buildProvisionalSnapshot(ord: any): ProvisionalEstimateSnapshot {
  const subtotal = round2(Number(ord.subtotal || 0));
  const stitchingCharges = round2(Number(ord.stitchingCharges || 0));
  const materialCharges = round2(Number(ord.materialCharges || 0));
  const designCharges = round2(Number(ord.designCharges || 0));
  const otherCharges = round2(Number(ord.otherCharges || 0));
  const prioritySurcharge = round2(Number(ord.prioritySurcharge || 0));
  const discount = round2(Number(ord.discount || 0));
  // orderMutationService already includes stitching/material/design/other charges inside subtotal.
  // Only sum individual charges if subtotal is 0 (legacy records).
  const baseBeforePriority =
    subtotal > 0
      ? subtotal
      : round2(stitchingCharges + materialCharges + designCharges + otherCharges);
  const computedTotal = Math.max(
    0,
    round2(baseBeforePriority + prioritySurcharge - discount)
  );
  const grandTotal = round2(Number(ord.grandTotal || computedTotal));
  const snapGst =
    ord?.prioritySnapshotJson && typeof ord.prioritySnapshotJson === 'object'
      ? Number((ord.prioritySnapshotJson as any).gstAmount || 0)
      : 0;
  const taxAmount =
    snapGst > 0 ? round2(snapGst) : Math.max(0, round2(grandTotal - computedTotal));
  const initialAdvanceReceived = round2(Number(ord.advanceAmount || ord.amountPaid || 0));
  const estimatedBalance = Math.max(0, round2(grandTotal - initialAdvanceReceived));

  const items = Array.isArray(ord.items) && ord.items.length > 0
    ? ord.items.map((it: any) => ({
        itemName: String(it.itemName || 'Garment'),
        category: String(it.category || ''),
        quantity: Number(it.quantity || 1),
        rate: round2(Number(it.rate || 0)),
        amount: round2(Number(it.amount || 0)),
      }))
    : (Array.isArray(ord.garmentSpecs) ? ord.garmentSpecs : []).map((g: any) => ({
        itemName: String(g.garmentType || 'Garment'),
        category: String(g.category || ''),
        quantity: Number(g.quantity || 1),
        rate: 0,
        amount: 0,
      }));

  return {
    title: 'PROVISIONAL ORDER ESTIMATE',
    notFinalInvoice: true,
    notice: PROVISIONAL_NOTICE,
    orderId: ord.id,
    billNumber: String(ord.billNumber || ord.id),
    orderDate: String(ord.orderDateStr || ''),
    dueDate: String(ord.dueDateStr || ''),
    customerId: String(ord.customerId || ''),
    customerName: String(ord.customerNameSnap || ''),
    customerPhone: String(ord.customerPhoneSnap || ''),
    customerAddress: String(ord.customerAddressSnap || ''),
    items,
    subtotal,
    stitchingCharges,
    materialCharges,
    designCharges,
    otherCharges,
    prioritySurcharge,
    taxAmount,
    discount,
    estimatedTotal: grandTotal,
    initialAdvanceReceived,
    estimatedBalance,
    capturedAt: new Date().toISOString(),
  };
}

function summarizePayments(payments: any[], activeTotalPayable: number, creditAuthorized: boolean) {
  let advancePaid = 0;
  let otherPaymentsPaid = 0;
  let refundedTotal = 0;

  const list = (payments || []).map((p) => {
    const amt = round2(Number(p.amount || 0));
    const pType = String(p.paymentType || 'PARTIAL').toUpperCase();
    const pStatus = String(p.paymentStatus || 'VERIFIED').toUpperCase();
    if (pStatus === 'REFUNDED' || pType === 'REFUND') {
      refundedTotal = round2(refundedTotal + amt);
    } else if (pStatus === 'VERIFIED') {
      if (pType === 'ADVANCE') advancePaid = round2(advancePaid + amt);
      else otherPaymentsPaid = round2(otherPaymentsPaid + amt);
    }
    return {
      paymentId: String(p.paymentId),
      amount: amt,
      paymentType: pType,
      paymentMethod: String(p.paymentMethod || 'CASH'),
      transactionReference: String(p.transactionReference || ''),
      paymentDate: p.paymentDate ? new Date(p.paymentDate).toISOString() : new Date().toISOString(),
      paymentStatus: pStatus,
      receivedBy: String(p.receivedBy || 'STAFF'),
      notes: String(p.notes || ''),
    };
  });

  const totalPaid = Math.max(0, round2(advancePaid + otherPaymentsPaid - refundedTotal));
  const outstandingBalance = Math.max(0, round2(activeTotalPayable - totalPaid));
  const refundDue = totalPaid > activeTotalPayable + 0.01 ? round2(totalPaid - activeTotalPayable) : 0;

  let paymentStatus: LifecyclePaymentStatus = 'UNPAID';
  if (refundDue > 0.01) paymentStatus = 'REFUND_PENDING';
  else if (outstandingBalance <= 0.01 && activeTotalPayable > 0) paymentStatus = 'PAID';
  else if (creditAuthorized && outstandingBalance > 0.01) paymentStatus = 'CREDIT_AUTHORIZED';
  else if (totalPaid > 0 && outstandingBalance > 0.01) paymentStatus = 'PARTIALLY_PAID';

  return {
    advancePaid,
    otherPaymentsPaid,
    refundedTotal,
    totalPaid,
    activeTotalPayable: round2(activeTotalPayable),
    outstandingBalance,
    refundDue,
    paymentStatus,
    payments: list,
  };
}

function summarizeAdditionalWork(items: AdditionalWorkItem[]) {
  let approvedTotal = 0;
  let pendingTotal = 0;
  let rejectedOrCancelledTotal = 0;
  let approvedCount = 0;
  let pendingCount = 0;

  for (const it of items) {
    const charge = round2(Number(it.totalCharge || 0));
    if (it.approvalStatus === 'APPROVED') {
      approvedTotal = round2(approvedTotal + charge);
      approvedCount += 1;
    } else if (it.approvalStatus === 'PENDING_APPROVAL') {
      pendingTotal = round2(pendingTotal + charge);
      pendingCount += 1;
    } else {
      rejectedOrCancelledTotal = round2(rejectedOrCancelledTotal + charge);
    }
  }

  return {
    approvedTotal,
    pendingTotal,
    rejectedOrCancelledTotal,
    approvedCount,
    pendingCount,
  };
}

async function saveLifecycleState(orderId: string, state: OrderBillingLifecycleState, actor: string) {
  const prisma = getPrisma();
  const payload = { ...state };
  delete payload.paymentSummary;
  delete payload.additionalWorkSummary;

  await prisma.siteContent.upsert({
    where: { key: siteKey(orderId) },
    create: {
      key: siteKey(orderId),
      section: 'ORDER_BILLING_LIFECYCLE',
      title: `Billing Lifecycle ${orderId}`,
      dataJson: payload as any,
      updatedBy: actor,
    },
    update: {
      dataJson: payload as any,
      updatedBy: actor,
    },
  });
}

async function loadOrderAndRawState(orderId: string, user?: AuthPayload) {
  const prisma = getPrisma();
  const ord = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      ...ORDER_INCLUDE,
      payments: { orderBy: { paymentDate: 'asc' } },
    },
  });
  if (!ord) {
    throw new BillingLifecycleError(404, `Order ${orderId} not found.`, 'ORDER_NOT_FOUND');
  }
  if (user && !canAccessBranch(user, ord.branchId || 'BR-001')) {
    throw new BillingLifecycleError(403, 'Forbidden: Branch access denied.', 'BRANCH_FORBIDDEN');
  }

  const row = await prisma.siteContent.findUnique({ where: { key: siteKey(orderId) } });
  let state: OrderBillingLifecycleState;
  if (row?.dataJson && typeof row.dataJson === 'object') {
    const raw = row.dataJson as any;
    state = {
      orderId,
      provisionalEstimate: raw.provisionalEstimate || buildProvisionalSnapshot(ord),
      additionalWork: Array.isArray(raw.additionalWork) ? raw.additionalWork : [],
      finalInvoice: raw.finalInvoice || null,
      invoiceRevisions: Array.isArray(raw.invoiceRevisions) ? raw.invoiceRevisions : [],
      receipts: Array.isArray(raw.receipts) ? raw.receipts : [],
      creditException: raw.creditException || null,
      processedIdempotencyKeys: Array.isArray(raw.processedIdempotencyKeys) ? raw.processedIdempotencyKeys : [],
      auditLog: Array.isArray(raw.auditLog) ? raw.auditLog : [],
    };
  } else {
    state = {
      orderId,
      provisionalEstimate: buildProvisionalSnapshot(ord),
      additionalWork: [],
      finalInvoice: null,
      invoiceRevisions: [],
      receipts: [],
      creditException: null,
      processedIdempotencyKeys: [],
      auditLog: [
        {
          id: `BL-AUD-${Date.now()}`,
          action: 'PROVISIONAL_ESTIMATE_CREATED',
          actor: user?.fullName || user?.username || 'SYSTEM',
          timestamp: new Date().toISOString(),
          details: `Captured immutable provisional estimate (${stateTotalLabel(ord)}).`,
        },
      ],
    };
    await saveLifecycleState(orderId, state, user?.fullName || user?.username || 'SYSTEM');
  }

  return { ord, state };
}

function stateTotalLabel(ord: any): string {
  return `₹${round2(Number(ord.grandTotal || 0)).toLocaleString('en-IN')}`;
}

function attachComputedSummaries(
  ord: any,
  state: OrderBillingLifecycleState
): OrderBillingLifecycleState {
  const additionalWorkSummary = summarizeAdditionalWork(state.additionalWork);
  const activePayable = state.finalInvoice
    ? state.finalInvoice.finalInvoiceAmount
    : state.provisionalEstimate.estimatedTotal;

  const paymentSummary = summarizePayments(
    ord.payments || [],
    activePayable,
    Boolean(state.creditException?.authorized)
  );

  // Sync live payment totals on finalInvoice view if present (without mutating locked pricing)
  const finalInvoice = state.finalInvoice
    ? {
        ...state.finalInvoice,
        advancePaid: paymentSummary.advancePaid,
        otherPaymentsPaid: paymentSummary.otherPaymentsPaid,
        totalPaid: paymentSummary.totalPaid,
        outstandingBalance: paymentSummary.outstandingBalance,
        refundDue: paymentSummary.refundDue,
      }
    : null;

  return {
    ...state,
    finalInvoice,
    paymentSummary,
    additionalWorkSummary,
  };
}

export async function getOrderBillingLifecycle(
  orderId: string,
  user?: AuthPayload
): Promise<OrderBillingLifecycleState> {
  const { ord, state } = await loadOrderAndRawState(orderId, user);
  return attachComputedSummaries(ord, state);
}

export async function addAdditionalWorkItem(
  orderId: string,
  input: {
    description: string;
    reason?: string;
    requestedBy?: string;
    quantity?: number;
    unitCharge: number;
    remarks?: string;
    approvalStatus?: AdditionalWorkApprovalStatus;
    approvalMethod?: string;
  },
  user: AuthPayload
): Promise<OrderBillingLifecycleState> {
  const { ord, state } = await loadOrderAndRawState(orderId, user);
  if (state.finalInvoice?.locked) {
    throw new BillingLifecycleError(
      409,
      'Final invoice is locked. Use the authorized invoice revision workflow to modify charges.',
      'INVOICE_LOCKED'
    );
  }

  const description = String(input.description || '').trim();
  const unitCharge = round2(Number(input.unitCharge));
  const quantity = Math.max(1, Math.round(Number(input.quantity || 1)));
  if (!description) {
    throw new BillingLifecycleError(400, 'Description of additional work is required.');
  }
  if (!Number.isFinite(unitCharge) || unitCharge < 0) {
    throw new BillingLifecycleError(400, 'Valid non-negative charge is required.');
  }

  const totalCharge = round2(quantity * unitCharge);
  const status: AdditionalWorkApprovalStatus =
    input.approvalStatus && ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CANCELLED'].includes(input.approvalStatus)
      ? input.approvalStatus
      : 'PENDING_APPROVAL';
  const now = new Date().toISOString();
  const actor = user.fullName || user.username || 'STAFF';

  const item: AdditionalWorkItem = {
    id: `ADDW-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    description,
    reason: String(input.reason || '').trim(),
    requestedBy: String(input.requestedBy || ord.customerNameSnap || 'Customer').trim(),
    recordedBy: actor,
    recordedAt: now,
    quantity,
    unitCharge,
    totalCharge,
    remarks: String(input.remarks || '').trim(),
    approvalStatus: status,
    approvalDate: status === 'APPROVED' ? now : null,
    approvalMethod: status === 'APPROVED' ? String(input.approvalMethod || 'IN_PERSON').trim() : null,
    approvedBy: status === 'APPROVED' ? actor : null,
    history: [
      {
        id: `HIS-${Date.now()}`,
        action: 'CREATED',
        actor,
        timestamp: now,
        newStatus: status,
        newCharge: totalCharge,
        note: `Recorded "${description}" (₹${totalCharge.toLocaleString('en-IN')}) as ${status}.`,
      },
    ],
  };

  state.additionalWork.push(item);
  state.auditLog.unshift({
    id: `BL-AUD-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    action: 'ADDITIONAL_WORK_ADDED',
    actor,
    timestamp: now,
    details: `${description} (Qty ${quantity} × ₹${unitCharge} = ₹${totalCharge}) — ${status}`,
  });

  await saveLifecycleState(orderId, state, actor);
  return attachComputedSummaries(ord, state);
}

export async function updateAdditionalWorkItem(
  orderId: string,
  itemId: string,
  input: {
    description?: string;
    reason?: string;
    quantity?: number;
    unitCharge?: number;
    remarks?: string;
    approvalStatus?: AdditionalWorkApprovalStatus;
    approvalMethod?: string;
  },
  user: AuthPayload
): Promise<OrderBillingLifecycleState> {
  const { ord, state } = await loadOrderAndRawState(orderId, user);
  if (state.finalInvoice?.locked) {
    throw new BillingLifecycleError(
      409,
      'Final invoice is locked. Use the authorized invoice revision workflow to modify charges.',
      'INVOICE_LOCKED'
    );
  }

  const idx = state.additionalWork.findIndex((x) => x.id === itemId);
  if (idx < 0) {
    throw new BillingLifecycleError(404, 'Additional work entry not found.', 'NOT_FOUND');
  }

  const existing = state.additionalWork[idx];
  const prevStatus = existing.approvalStatus;
  const prevCharge = existing.totalCharge;
  const now = new Date().toISOString();
  const actor = user.fullName || user.username || 'STAFF';

  const nextQty = input.quantity !== undefined ? Math.max(1, Math.round(Number(input.quantity))) : existing.quantity;
  const nextUnit = input.unitCharge !== undefined ? round2(Number(input.unitCharge)) : existing.unitCharge;
  if (!Number.isFinite(nextUnit) || nextUnit < 0) {
    throw new BillingLifecycleError(400, 'Valid non-negative charge is required.');
  }
  const nextTotal = round2(nextQty * nextUnit);
  const nextStatus =
    input.approvalStatus && ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CANCELLED'].includes(input.approvalStatus)
      ? input.approvalStatus
      : existing.approvalStatus;

  const updated: AdditionalWorkItem = {
    ...existing,
    description: input.description !== undefined ? String(input.description).trim() || existing.description : existing.description,
    reason: input.reason !== undefined ? String(input.reason).trim() : existing.reason,
    remarks: input.remarks !== undefined ? String(input.remarks).trim() : existing.remarks,
    quantity: nextQty,
    unitCharge: nextUnit,
    totalCharge: nextTotal,
    approvalStatus: nextStatus,
    approvalDate: nextStatus === 'APPROVED' ? existing.approvalDate || now : nextStatus === 'PENDING_APPROVAL' ? null : existing.approvalDate,
    approvalMethod:
      input.approvalMethod !== undefined
        ? String(input.approvalMethod).trim() || null
        : nextStatus === 'APPROVED'
          ? existing.approvalMethod || 'IN_PERSON'
          : existing.approvalMethod,
    approvedBy: nextStatus === 'APPROVED' ? actor : existing.approvedBy,
    history: [
      ...existing.history,
      {
        id: `HIS-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        action: nextStatus !== prevStatus ? 'STATUS_CHANGED' : 'UPDATED',
        actor,
        timestamp: now,
        previousStatus: prevStatus,
        newStatus: nextStatus,
        previousCharge: prevCharge,
        newCharge: nextTotal,
        note:
          nextStatus !== prevStatus
            ? `Status changed from ${prevStatus} to ${nextStatus} (${input.approvalMethod || 'STAFF'}).`
            : `Updated entry (₹${prevCharge} -> ₹${nextTotal}).`,
      },
    ],
  };

  state.additionalWork[idx] = updated;
  state.auditLog.unshift({
    id: `BL-AUD-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    action: nextStatus !== prevStatus ? 'ADDITIONAL_WORK_STATUS_CHANGED' : 'ADDITIONAL_WORK_UPDATED',
    actor,
    timestamp: now,
    details: `${updated.description}: ${prevStatus} -> ${nextStatus} (₹${nextTotal})`,
  });

  await saveLifecycleState(orderId, state, actor);
  return attachComputedSummaries(ord, state);
}

function buildFinalInvoiceSnapshot(params: {
  ord: any;
  state: OrderBillingLifecycleState;
  version: number;
  taxAmount: number;
  adjustments: number;
  discount: number;
  paymentInstructions: string;
  actor: string;
  actorId: string;
  revisionReason?: string;
}): FinalInvoiceSnapshot {
  const { ord, state, version } = params;
  const prov = state.provisionalEstimate;
  const approvedItems = state.additionalWork
    .filter((x) => x.approvalStatus === 'APPROVED')
    .map((x) => ({
      id: x.id,
      description: x.description,
      quantity: x.quantity,
      unitCharge: x.unitCharge,
      totalCharge: x.totalCharge,
      approvalStatus: x.approvalStatus,
      approvalMethod: x.approvalMethod,
      approvalDate: x.approvalDate,
    }));

  const approvedAdditionalTotal = round2(approvedItems.reduce((s, x) => s + Number(x.totalCharge || 0), 0));
  const originalOrderAmount = round2(prov.estimatedTotal);
  const taxAmount = Math.max(0, round2(params.taxAmount));
  const adjustments = round2(params.adjustments);
  const discount = Math.max(0, round2(params.discount));
  const finalInvoiceAmount = Math.max(
    0,
    round2(originalOrderAmount + approvedAdditionalTotal + taxAmount + adjustments - discount)
  );

  const paySum = summarizePayments(ord.payments || [], finalInvoiceAmount, Boolean(state.creditException?.authorized));
  const now = new Date().toISOString();
  const baseBill = String(ord.billNumber || ord.id).replace(/[^A-Za-z0-9_-]/g, '');

  return {
    finalInvoiceNumber: `GCG-INV-${baseBill}-V${version}`,
    version,
    locked: true,
    orderId: ord.id,
    billNumber: String(ord.billNumber || ord.id),
    invoiceDate: now,
    finalizedAt: now,
    finalizedBy: params.actor,
    authorizedEmployeeId: params.actorId,
    customerName: String(ord.customerNameSnap || ''),
    customerPhone: String(ord.customerPhoneSnap || ''),
    customerAddress: String(ord.customerAddressSnap || ''),
    originalOrderAmount,
    approvedAdditionalTotal,
    approvedAdditionalItems: approvedItems,
    taxAmount,
    adjustments,
    discount,
    finalInvoiceAmount,
    advancePaid: paySum.advancePaid,
    otherPaymentsPaid: paySum.otherPaymentsPaid,
    totalPaid: paySum.totalPaid,
    outstandingBalance: paySum.outstandingBalance,
    refundDue: paySum.refundDue,
    paymentInstructions:
      params.paymentInstructions ||
      'Please settle the outstanding invoice balance at the time of collection or dispatch.',
    ...(params.revisionReason ? { revisionReason: params.revisionReason } : {}),
  };
}

export async function finalizeStage13Invoice(
  orderId: string,
  input: {
    taxAmount?: number;
    adjustments?: number;
    discount?: number;
    paymentInstructions?: string;
    idempotencyKey?: string;
  },
  user: AuthPayload
): Promise<{ billing: OrderBillingLifecycleState; deduplicated: boolean }> {
  const { ord, state } = await loadOrderAndRawState(orderId, user);
  const idemKey = String(input.idempotencyKey || '').trim();

  if (idemKey && state.processedIdempotencyKeys.includes(`FINALIZE:${idemKey}`) && state.finalInvoice) {
    return { billing: attachComputedSummaries(ord, state), deduplicated: true };
  }

  if (state.finalInvoice?.locked) {
    throw new BillingLifecycleError(
      409,
      `Final invoice ${state.finalInvoice.finalInvoiceNumber} is already finalized and locked. Use invoice revision for authorized corrections.`,
      'ALREADY_FINALIZED'
    );
  }

  const actor = user.fullName || user.username || 'STAFF';
  const invoice = buildFinalInvoiceSnapshot({
    ord,
    state,
    version: 1,
    taxAmount: Number(input.taxAmount || 0),
    adjustments: Number(input.adjustments || 0),
    discount: Number(input.discount || 0),
    paymentInstructions: String(input.paymentInstructions || '').trim(),
    actor,
    actorId: user.userId || actor,
  });

  const prisma = getPrisma();
  const paySum = summarizePayments(ord.payments || [], invoice.finalInvoiceAmount, Boolean(state.creditException?.authorized));
  const dbPayStatus =
    paySum.outstandingBalance <= 0.01 && invoice.finalInvoiceAmount > 0
      ? 'PAID'
      : paySum.totalPaid > 0
        ? 'PARTIAL'
        : 'UNPAID';

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: {
        grandTotal: invoice.finalInvoiceAmount,
        otherCharges: round2(Number(ord.otherCharges || 0) + invoice.approvedAdditionalTotal + invoice.adjustments),
        discount: round2(Number(ord.discount || 0) + invoice.discount),
        amountPaid: paySum.totalPaid,
        balanceAmount: paySum.outstandingBalance,
        paymentStatus: dbPayStatus,
      },
    });

    const actorExists = user.userId
      ? await tx.staffUser.findUnique({ where: { userId: user.userId }, select: { userId: true } })
      : null;

    await tx.activityLog.create({
      data: {
        actorId: actorExists ? actorExists.userId : null,
        actorName: actor,
        actorRole: user.role || 'STAFF',
        branchId: ord.branchId || 'BR-001',
        entityType: 'INVOICE',
        entityId: orderId,
        action: 'FINAL_INVOICE_GENERATED',
        detailsJson: {
          finalInvoiceNumber: invoice.finalInvoiceNumber,
          version: invoice.version,
          originalOrderAmount: invoice.originalOrderAmount,
          approvedAdditionalTotal: invoice.approvedAdditionalTotal,
          finalInvoiceAmount: invoice.finalInvoiceAmount,
          totalPaid: paySum.totalPaid,
          outstandingBalance: paySum.outstandingBalance,
        },
      },
    });
  });

  state.finalInvoice = invoice;
  if (idemKey) {
    state.processedIdempotencyKeys = [...state.processedIdempotencyKeys, `FINALIZE:${idemKey}`].slice(-50);
  }
  state.auditLog.unshift({
    id: `BL-AUD-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    action: 'FINAL_INVOICE_GENERATED',
    actor,
    timestamp: invoice.finalizedAt,
    details: `Generated ${invoice.finalInvoiceNumber}: Final Total ₹${invoice.finalInvoiceAmount}, Paid ₹${paySum.totalPaid}, Balance ₹${paySum.outstandingBalance}.`,
  });

  await saveLifecycleState(orderId, state, actor);
  const refreshed = await loadOrderAndRawState(orderId, user);
  return { billing: attachComputedSummaries(refreshed.ord, refreshed.state), deduplicated: false };
}

export async function reviseFinalInvoice(
  orderId: string,
  input: {
    reason: string;
    taxAmount?: number;
    adjustments?: number;
    discount?: number;
    paymentInstructions?: string;
    approveWorkItemIds?: string[];
  },
  user: AuthPayload
): Promise<OrderBillingLifecycleState> {
  if (!REVISION_AND_CREDIT_ROLES.has(String(user.role || '').toUpperCase())) {
    throw new BillingLifecycleError(
      403,
      'Only authorized Accounts / Manager / Owner roles can revise a finalized invoice.',
      'REVISION_FORBIDDEN'
    );
  }

  const reason = String(input.reason || '').trim();
  if (!reason) {
    throw new BillingLifecycleError(400, 'A revision reason is mandatory to revise a finalized invoice.');
  }

  const { ord, state } = await loadOrderAndRawState(orderId, user);
  if (!state.finalInvoice) {
    throw new BillingLifecycleError(400, 'No finalized invoice exists yet to revise.', 'NO_FINAL_INVOICE');
  }

  const actor = user.fullName || user.username || 'STAFF';
  const now = new Date().toISOString();

  if (Array.isArray(input.approveWorkItemIds) && input.approveWorkItemIds.length > 0) {
    for (const item of state.additionalWork) {
      if (input.approveWorkItemIds.includes(item.id) && item.approvalStatus !== 'APPROVED') {
        const prev = item.approvalStatus;
        item.approvalStatus = 'APPROVED';
        item.approvalDate = now;
        item.approvedBy = actor;
        item.approvalMethod = 'AUTHORIZED_REVISION';
        item.history.push({
          id: `HIS-${Date.now()}`,
          action: 'STATUS_CHANGED',
          actor,
          timestamp: now,
          previousStatus: prev,
          newStatus: 'APPROVED',
          note: `Approved during invoice revision: ${reason}`,
        });
      }
    }
  }

  const prior = state.finalInvoice;
  state.invoiceRevisions.push({ ...prior, locked: true });
  const nextVersion = prior.version + 1;

  const revised = buildFinalInvoiceSnapshot({
    ord,
    state,
    version: nextVersion,
    taxAmount: input.taxAmount !== undefined ? Number(input.taxAmount) : prior.taxAmount,
    adjustments: input.adjustments !== undefined ? Number(input.adjustments) : prior.adjustments,
    discount: input.discount !== undefined ? Number(input.discount) : prior.discount,
    paymentInstructions:
      input.paymentInstructions !== undefined ? String(input.paymentInstructions).trim() : prior.paymentInstructions,
    actor,
    actorId: user.userId || actor,
    revisionReason: reason,
  });

  const prisma = getPrisma();
  const paySum = summarizePayments(ord.payments || [], revised.finalInvoiceAmount, Boolean(state.creditException?.authorized));
  const dbPayStatus =
    paySum.outstandingBalance <= 0.01 && revised.finalInvoiceAmount > 0
      ? 'PAID'
      : paySum.totalPaid > 0
        ? 'PARTIAL'
        : 'UNPAID';

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: {
        grandTotal: revised.finalInvoiceAmount,
        amountPaid: paySum.totalPaid,
        balanceAmount: paySum.outstandingBalance,
        paymentStatus: dbPayStatus,
      },
    });
    const actorExists = user.userId
      ? await tx.staffUser.findUnique({ where: { userId: user.userId }, select: { userId: true } })
      : null;
    await tx.activityLog.create({
      data: {
        actorId: actorExists ? actorExists.userId : null,
        actorName: actor,
        actorRole: user.role || 'STAFF',
        branchId: ord.branchId || 'BR-001',
        entityType: 'INVOICE',
        entityId: orderId,
        action: 'FINAL_INVOICE_REVISED',
        detailsJson: {
          previousInvoiceNumber: prior.finalInvoiceNumber,
          newInvoiceNumber: revised.finalInvoiceNumber,
          previousAmount: prior.finalInvoiceAmount,
          newAmount: revised.finalInvoiceAmount,
          reason,
        },
      },
    });
  });

  state.finalInvoice = revised;
  state.auditLog.unshift({
    id: `BL-AUD-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    action: 'FINAL_INVOICE_REVISED',
    actor,
    timestamp: now,
    details: `Revised ${prior.finalInvoiceNumber} -> ${revised.finalInvoiceNumber}: ${reason}`,
  });

  await saveLifecycleState(orderId, state, actor);
  const refreshed = await loadOrderAndRawState(orderId, user);
  return attachComputedSummaries(refreshed.ord, refreshed.state);
}

export async function authorizeCreditException(
  orderId: string,
  input: { reason: string },
  user: AuthPayload
): Promise<OrderBillingLifecycleState> {
  if (!REVISION_AND_CREDIT_ROLES.has(String(user.role || '').toUpperCase())) {
    throw new BillingLifecycleError(
      403,
      'Only authorized Accounts / Manager / Owner roles can approve a dispatch credit exception.',
      'CREDIT_EXCEPTION_FORBIDDEN'
    );
  }
  const reason = String(input.reason || '').trim();
  if (!reason) {
    throw new BillingLifecycleError(400, 'An explicit authorization reason is required for credit dispatch.');
  }

  const { ord, state } = await loadOrderAndRawState(orderId, user);
  const computed = attachComputedSummaries(ord, state);
  const outstanding = computed.paymentSummary?.outstandingBalance ?? 0;
  const actor = user.fullName || user.username || 'STAFF';
  const now = new Date().toISOString();

  state.creditException = {
    authorized: true,
    reason,
    authorizedBy: actor,
    authorizedRole: String(user.role || 'MANAGER'),
    authorizedAt: now,
    outstandingAtAuthorization: outstanding,
  };
  state.auditLog.unshift({
    id: `BL-AUD-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    action: 'DISPATCH_CREDIT_AUTHORIZED',
    actor,
    timestamp: now,
    details: `Authorized credit dispatch with outstanding balance ₹${outstanding}: ${reason}`,
  });

  const prisma = getPrisma();
  const actorExists = user.userId
    ? await prisma.staffUser.findUnique({ where: { userId: user.userId }, select: { userId: true } })
    : null;
  await prisma.activityLog.create({
    data: {
      actorId: actorExists ? actorExists.userId : null,
      actorName: actor,
      actorRole: user.role || 'STAFF',
      branchId: ord.branchId || 'BR-001',
      entityType: 'INVOICE',
      entityId: orderId,
      action: 'DISPATCH_CREDIT_AUTHORIZED',
      detailsJson: { reason, outstandingAtAuthorization: outstanding },
    },
  });

  await saveLifecycleState(orderId, state, actor);
  return attachComputedSummaries(ord, state);
}

export async function collectDispatchPayment(
  orderId: string,
  input: {
    amount: number;
    paymentMethod: string;
    transactionReference?: string;
    idempotencyKey?: string;
    notes?: string;
  },
  user: AuthPayload
): Promise<{
  payment: Record<string, any>;
  receipt: DispatchReceiptRecord;
  billing: OrderBillingLifecycleState;
  duplicatePrevented: boolean;
}> {
  const pre = await loadOrderAndRawState(orderId, user);
  const actor = user.fullName || user.username || 'STAFF';

  const payRes = await recordVerifiedOrderPayment({
    orderId,
    amount: Number(input.amount),
    paymentType: 'FINAL',
    paymentMethod: String(input.paymentMethod || 'CASH').toUpperCase(),
    provider: 'MANUAL',
    transactionReference: String(input.transactionReference || '').trim(),
    idempotencyKey: input.idempotencyKey,
    notes: String(input.notes || 'Stage 15 Dispatch payment collection').trim(),
    user,
  });

  const { ord, state } = await loadOrderAndRawState(orderId, user);
  const existingReceipt = state.receipts.find((r) => r.paymentId === payRes.payment.paymentId);
  let receipt: DispatchReceiptRecord;
  if (existingReceipt) {
    receipt = existingReceipt;
  } else {
    receipt = {
      receiptNumber: `GCG-RCP-${String(payRes.payment.paymentId).replace(/^PAY-/, '')}`,
      paymentId: payRes.payment.paymentId,
      orderId,
      invoiceNumber: pre.state.finalInvoice?.finalInvoiceNumber || String(ord.billNumber || orderId),
      amount: Number(payRes.payment.amount || input.amount),
      paymentMethod: String(payRes.payment.paymentMethod || input.paymentMethod),
      transactionReference: String(payRes.payment.transactionReference || ''),
      collectedBy: actor,
      collectedAt: new Date().toISOString(),
      notes: String(input.notes || ''),
    };
    state.receipts.push(receipt);
    state.auditLog.unshift({
      id: `BL-AUD-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      action: 'DISPATCH_PAYMENT_COLLECTED',
      actor,
      timestamp: receipt.collectedAt,
      details: `Collected ₹${receipt.amount} (${receipt.paymentMethod}) — Receipt ${receipt.receiptNumber}.`,
    });
    await saveLifecycleState(orderId, state, actor);
  }

  return {
    payment: payRes.payment,
    receipt,
    billing: attachComputedSummaries(ord, state),
    duplicatePrevented: payRes.duplicatePrevented,
  };
}

export async function assertDispatchPaymentGate(orderId: string): Promise<void> {
  const { ord, state } = await loadOrderAndRawState(orderId);
  const computed = attachComputedSummaries(ord, state);
  const outstanding = computed.paymentSummary?.outstandingBalance ?? 0;
  if (outstanding > 0.01 && !state.creditException?.authorized) {
    throw new BillingLifecycleError(
      409,
      `Dispatch blocked: Outstanding balance ₹${outstanding.toLocaleString('en-IN')} must be collected or backed by an authorized credit exception before dispatch.`,
      'DISPATCH_PAYMENT_REQUIRED'
    );
  }
}
