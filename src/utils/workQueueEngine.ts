import { GarmentSpecification, Order, OrderPriority } from '../types/order';
import {
  isOrderCancelled,
  isOrderCuttingCompleted,
  isOrderDelivered,
  isOrderReadyForDispatch,
  isPieceEligibleForQc,
  isPieceEligibleForStitching,
} from './pipelineStage';

export type WorkPriorityCode = 'P1' | 'P2' | 'P3' | 'FCFS';
export type WorkQueueStage = 'CUTTING' | 'STITCHING' | 'QC' | 'PACKING' | 'DISPATCH' | 'COMPLETED';

export interface PriorityBadgeMeta {
  code: WorkPriorityCode;
  rank: 1 | 2 | 3 | 4;
  label: string;
  tierLabel: string;
  className: string;
}

export interface ArchiveFilterOptions {
  query?: string;
  dateFrom?: string;
  dateTo?: string;
  stage?: 'ALL' | WorkQueueStage;
}

/**
 * Maps existing GCG priority levels (Express/P1, Urgent/P2, Normal/P3, Unassigned/FCFS)
 * to deterministic queue ranks:
 *   1 = P1 (Highest Priority / Express)
 *   2 = P2 (Medium Priority / Urgent)
 *   3 = P3 (Normal Priority / Normal)
 *   4 = Unassigned / Standard FCFS
 */
export function resolveWorkPriorityRank(
  order: Pick<Order, 'billing'> | { priority?: string | number | null },
  workflowPriority?: number | string | null
): 1 | 2 | 3 | 4 {
  const rawBillingPriority =
    'billing' in order && order.billing
      ? order.billing.priority
      : 'priority' in order
        ? order.priority
        : undefined;

  const parseRaw = (val: unknown): 1 | 2 | 3 | 4 | null => {
    if (val === 1 || val === '1') return 1;
    if (val === 2 || val === '2') return 2;
    if (val === 3 || val === '3') return 3;
    const s = String(val ?? '').trim().toUpperCase();
    if (!s) return null;
    if (s === 'P1' || s === 'EXPRESS') return 1;
    if (s === 'P2' || s === 'URGENT') return 2;
    if (s === 'P3' || s === 'NORMAL') return 3;
    return null;
  };

  const wfRank = parseRaw(workflowPriority);
  const billingRank = parseRaw(rawBillingPriority);

  // Respect explicit higher priority from either billing priority or workflow engine
  if (wfRank !== null && billingRank !== null) {
    return (Math.min(wfRank, billingRank) as 1 | 2 | 3 | 4);
  }
  if (billingRank !== null) return billingRank;
  if (wfRank !== null) return wfRank;
  return 4;
}

export function getPriorityBadgeMeta(
  order: Pick<Order, 'billing'> | { priority?: string | number | null },
  workflowPriority?: number | string | null
): PriorityBadgeMeta {
  const rank = resolveWorkPriorityRank(order, workflowPriority);
  if (rank === 1) {
    return {
      code: 'P1',
      rank: 1,
      label: 'P1 · Express',
      tierLabel: 'P1 – Highest Priority',
      className: 'bg-red-100 text-red-900 border-red-300',
    };
  }
  if (rank === 2) {
    return {
      code: 'P2',
      rank: 2,
      label: 'P2 · Urgent',
      tierLabel: 'P2 – Medium Priority',
      className: 'bg-amber-100 text-amber-900 border-amber-300',
    };
  }
  if (rank === 3) {
    return {
      code: 'P3',
      rank: 3,
      label: 'P3 · Normal',
      tierLabel: 'P3 – Normal Priority',
      className: 'bg-[#F5EBD0] text-[#080808] border-[#EFE8D8]',
    };
  }
  return {
    code: 'FCFS',
    rank: 4,
    label: 'FCFS',
    tierLabel: 'Standard FCFS Queue',
    className: 'bg-[#F5EBD0] text-[#080808] border-[#EFE8D8]',
  };
}

/**
 * Extracts the IMMUTABLE original creation/received timestamp for FCFS queue positioning.
 * Strictly ignores `updatedAt` so editing or updating an order NEVER resets its queue position.
 */
export function getOriginalQueueTimestamp(
  order: Partial<Pick<Order, 'id' | 'createdAt' | 'customer' | 'billing'>>
): number {
  if (order.createdAt) {
    const ts = Date.parse(order.createdAt);
    if (Number.isFinite(ts) && ts > 0) return ts;
  }

  const billMatch = String(order.id || order.customer?.billNumber || '')
    .trim()
    .match(/^(\d{2})(\d{2})(\d{2})(\d{3})$/);
  if (billMatch) {
    const dd = parseInt(billMatch[1], 10);
    const mm = parseInt(billMatch[2], 10) - 1;
    const yy = 2000 + parseInt(billMatch[3], 10);
    const seq = parseInt(billMatch[4], 10);
    return Date.UTC(yy, mm, dd) + seq;
  }

  const dateStr = order.billing?.orderDate || order.customer?.date;
  if (dateStr) {
    const ts = Date.parse(dateStr);
    if (Number.isFinite(ts) && ts > 0) return ts;
  }

  return 0;
}

/**
 * WORK QUEUES = FCFS + PRIORITY OVERRIDE
 * Sorts operational work queues deterministically:
 *   1. Priority rank ascending (P1 -> P2 -> P3 -> Unassigned/FCFS)
 *   2. Original creation timestamp ascending (oldest pending work first — FCFS)
 *   3. Order ID ascending (deterministic tie-breaker across all devices/employees)
 */
export function sortWorkQueueFCFS<T extends Pick<Order, 'id' | 'billing' | 'createdAt' | 'customer'>>(
  orders: readonly T[],
  getWorkflowPriority?: (order: T) => number | string | null | undefined
): T[] {
  return [...orders].sort((a, b) => {
    const rankA = resolveWorkPriorityRank(a, getWorkflowPriority?.(a));
    const rankB = resolveWorkPriorityRank(b, getWorkflowPriority?.(b));
    if (rankA !== rankB) return rankA - rankB;

    const tsA = getOriginalQueueTimestamp(a);
    const tsB = getOriginalQueueTimestamp(b);
    if (tsA !== tsB) return tsA - tsB;

    return String(a.id || '').localeCompare(String(b.id || ''), undefined, { numeric: true });
  });
}

/**
 * Generic FCFS + Priority Override sorter for piece-level queues (Stitching, QC, Production Jobs).
 */
export function sortQueueItemsFCFS<T>(
  items: readonly T[],
  getOrder: (item: T) => Pick<Order, 'id' | 'billing' | 'createdAt' | 'customer'>,
  getWorkflowPriority?: (item: T) => number | string | null | undefined,
  getSecondaryId?: (item: T) => string | number
): T[] {
  return [...items].sort((a, b) => {
    const ordA = getOrder(a);
    const ordB = getOrder(b);

    const rankA = resolveWorkPriorityRank(ordA, getWorkflowPriority?.(a));
    const rankB = resolveWorkPriorityRank(ordB, getWorkflowPriority?.(b));
    if (rankA !== rankB) return rankA - rankB;

    const tsA = getOriginalQueueTimestamp(ordA);
    const tsB = getOriginalQueueTimestamp(ordB);
    if (tsA !== tsB) return tsA - tsB;

    const idCmp = String(ordA.id || '').localeCompare(String(ordB.id || ''), undefined, { numeric: true });
    if (idCmp !== 0) return idCmp;

    if (getSecondaryId) {
      return String(getSecondaryId(a)).localeCompare(String(getSecondaryId(b)), undefined, { numeric: true });
    }
    return 0;
  });
}

/**
 * EXISTING ORDER BOOK = STACK-STYLE ORDER LIST (LIFO / Newest on Top)
 * Newest active orders appear at the top; older active orders remain below.
 * Never overwrites or alters older orders; independent from operational FCFS queues.
 */
export function sortOrderBookStack<T extends Pick<Order, 'id' | 'createdAt' | 'customer' | 'billing'>>(
  orders: readonly T[]
): T[] {
  return [...orders].sort((a, b) => {
    const tsA = getOriginalQueueTimestamp(a);
    const tsB = getOriginalQueueTimestamp(b);
    if (tsB !== tsA) return tsB - tsA;

    return String(b.id || '').localeCompare(String(a.id || ''), undefined, { numeric: true });
  });
}

// ── AUTOMATIC STAGE ARCHIVING CLASSIFIERS (MUTUALLY EXCLUSIVE ACTIVE VS ARCHIVE) ──

export function hasActiveCuttingRework(order: Order): boolean {
  return Array.isArray(order.garmentSpecs) && order.garmentSpecs.some(
    (s) => s.qcDetails?.status === 'REWORK_REQUIRED' && s.qcDetails.reworkDepartment === 'Cutting'
  );
}

/**
 * Cutting completed -> removed from active Cutting queue and moved to Cutting Archive.
 * Re-enters active Cutting only if QC explicitly routes rework back to Cutting.
 */
export function isCuttingArchived(order: Order): boolean {
  if (isOrderCancelled(order)) return false;
  if (hasActiveCuttingRework(order)) return false;
  return isOrderCuttingCompleted(order);
}

export function isCuttingActive(order: Order): boolean {
  if (isOrderCancelled(order)) return false;
  return !isCuttingArchived(order);
}

/**
 * Stitching piece completed (READY_FOR_QC or beyond) -> removed from active Stitching queue
 * and moved to Stitching Archive.
 */
export function isStitchingPieceArchived(order: Order, spec: GarmentSpecification): boolean {
  if (isOrderCancelled(order)) return false;
  if (spec.qcDetails?.status === 'REWORK_REQUIRED' && spec.qcDetails.reworkDepartment !== 'Cutting') {
    return false;
  }
  if (isOrderDelivered(order)) return true;
  if (spec.stitchingDetails?.status === 'READY_FOR_QC') return true;
  if (spec.qcDetails?.status === 'PASSED') return true;
  const s = String(order.status || '').toUpperCase();
  return ['READY_FOR_QC', 'IN_QC', 'READY_FOR_DISPATCH', 'READY_FOR_TRIAL', 'COMPLETED', 'DELIVERED'].includes(s);
}

export function isStitchingPieceActive(order: Order, spec: GarmentSpecification): boolean {
  if (!isPieceEligibleForStitching(order, spec)) return false;
  return !isStitchingPieceArchived(order, spec);
}

/**
 * QC piece passed -> removed from active QC queue and moved to QC Archive.
 */
export function isQcPieceArchived(order: Order, spec: GarmentSpecification): boolean {
  if (isOrderCancelled(order)) return false;
  if (spec.qcDetails?.status === 'REWORK_REQUIRED') return false;
  if (isOrderDelivered(order)) return true;
  if (spec.qcDetails?.status === 'PASSED') return true;
  const s = String(order.status || '').toUpperCase();
  return ['READY_FOR_DISPATCH', 'READY_FOR_TRIAL', 'COMPLETED', 'DELIVERED'].includes(s);
}

export function isQcPieceActive(order: Order, spec: GarmentSpecification): boolean {
  if (!isPieceEligibleForQc(order, spec)) return false;
  return !isQcPieceArchived(order, spec);
}

/**
 * Active Dispatch queue: QC-passed orders ready for pickup/handover (not yet delivered).
 */
export function isDispatchActive(order: Order): boolean {
  return isOrderReadyForDispatch(order);
}

/**
 * Only fully dispatched/delivered orders move out of Active Order Book into Completed Orders Archive.
 */
export function isOrderCompletedArchive(order: Order): boolean {
  return isOrderDelivered(order);
}

export function isOrderBookActive(order: Order): boolean {
  if (isOrderCancelled(order)) return false;
  return !isOrderCompletedArchive(order);
}

/**
 * Resolves the completion date string (YYYY-MM-DD) for an archived order or stage.
 */
export function getOrderCompletionDateStr(order: Order, stage: 'ALL' | WorkQueueStage = 'ALL'): string {
  const toYmd = (raw?: string | null): string => {
    if (!raw) return '';
    const s = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const d = new Date(s);
    return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 10) : '';
  };

  if (stage === 'CUTTING') {
    return (
      toYmd((order.cuttingDetails as any)?.cuttingCompletedAt) ||
      toYmd(order.updatedAt) ||
      toYmd(order.createdAt)
    );
  }
  if (stage === 'STITCHING') {
    const latestStitch = (order.garmentSpecs || [])
      .map((g) => g.stitchingDetails?.completedAt)
      .filter(Boolean)
      .sort()
      .pop();
    return toYmd(latestStitch) || toYmd(order.updatedAt) || toYmd(order.createdAt);
  }
  if (stage === 'QC') {
    const latestQc = (order.garmentSpecs || [])
      .map((g) => g.qcDetails?.inspectedAt)
      .filter(Boolean)
      .sort()
      .pop();
    return toYmd(latestQc) || toYmd(order.updatedAt) || toYmd(order.createdAt);
  }
  return (
    toYmd(order.dispatchDetails?.deliveredAt) ||
    toYmd(order.updatedAt) ||
    toYmd(order.createdAt)
  );
}

/**
 * Deduplicated Archive Search & Filter helper supporting:
 *   - Order number (id, billNumber, serialNumber)
 *   - Customer name
 *   - Phone number (primary, secondary, additional)
 *   - Date range (dateFrom / dateTo)
 *   - Workflow stage (CUTTING, STITCHING, QC, DISPATCH, COMPLETED)
 */
export function filterArchivedOrders(
  orders: readonly Order[],
  opts: ArchiveFilterOptions = {}
): Order[] {
  const stage = opts.stage || 'ALL';
  const q = String(opts.query || '').trim().toLowerCase();
  const dateFrom = String(opts.dateFrom || '').trim();
  const dateTo = String(opts.dateTo || '').trim();

  const seen = new Set<string>();
  const matched: Order[] = [];

  for (const ord of orders) {
    if (!ord || !ord.id || seen.has(ord.id)) continue;

    // Stage archive membership
    let inStageArchive = false;
    if (stage === 'COMPLETED' || stage === 'DISPATCH') {
      inStageArchive = isOrderCompletedArchive(ord);
    } else if (stage === 'CUTTING') {
      inStageArchive = isCuttingArchived(ord);
    } else if (stage === 'STITCHING') {
      inStageArchive =
        Array.isArray(ord.garmentSpecs) &&
        ord.garmentSpecs.some((sp) => isStitchingPieceArchived(ord, sp));
    } else if (stage === 'QC') {
      inStageArchive =
        Array.isArray(ord.garmentSpecs) &&
        ord.garmentSpecs.some((sp) => isQcPieceArchived(ord, sp));
    } else {
      // ALL archives: completed orders or any order with a completed stage
      inStageArchive =
        isOrderCompletedArchive(ord) ||
        isCuttingArchived(ord);
    }

    if (!inStageArchive) continue;

    if (dateFrom || dateTo) {
      const compDate = getOrderCompletionDateStr(ord, stage);
      if (dateFrom && (!compDate || compDate < dateFrom)) continue;
      if (dateTo && (!compDate || compDate > dateTo)) continue;
    }

    if (q) {
      const phones = [
        ord.customer?.primaryPhone || '',
        ord.customer?.secondaryPhone || '',
        ...(Array.isArray(ord.customer?.additionalPhones) ? ord.customer.additionalPhones : []),
      ]
        .join(' ')
        .toLowerCase();
      const hit =
        String(ord.id || '').toLowerCase().includes(q) ||
        String(ord.customer?.billNumber || '').toLowerCase().includes(q) ||
        String(ord.serialNumber || '').toLowerCase().includes(q) ||
        String(ord.customer?.customerName || '').toLowerCase().includes(q) ||
        String(ord.customer?.customerId || '').toLowerCase().includes(q) ||
        phones.includes(q);
      if (!hit) continue;
    }

    seen.add(ord.id);
    matched.push(ord);
  }

  // Archives show most recently completed/created first
  return matched.sort((a, b) => {
    const da = getOrderCompletionDateStr(a, stage);
    const db = getOrderCompletionDateStr(b, stage);
    if (db !== da) return db.localeCompare(da);
    return getOriginalQueueTimestamp(b) - getOriginalQueueTimestamp(a);
  });
}

/**
 * Updates an order's priority while strictly preserving its original `createdAt`
 * and recording an audit entry in `workflowHistory`.
 */
export function applyOrderPriorityChange(
  order: Order,
  newPriority: OrderPriority | null,
  actor: string,
  role: string,
  reason?: string
): Order {
  const prevPriority = order.billing?.priority || 'Normal';
  const nextPriority: OrderPriority = newPriority || 'Normal';
  const nowIso = new Date().toISOString();
  const note =
    reason ||
    (newPriority
      ? `Priority changed from ${prevPriority} to ${nextPriority}`
      : `Priority override removed (restored from ${prevPriority} to Normal FCFS)`);

  return {
    ...order,
    // Strictly preserve original createdAt!
    createdAt: order.createdAt,
    updatedAt: nowIso,
    billing: {
      ...order.billing,
      priority: nextPriority,
    },
    workflowHistory: [
      ...(Array.isArray(order.workflowHistory) ? order.workflowHistory : []),
      {
        fromStatus: order.status,
        toStatus: order.status,
        stage: 'ORDER',
        changedBy: actor || 'SYSTEM',
        role: role || 'STAFF',
        timestamp: nowIso,
        note: `[PRIORITY] ${note}`,
      },
    ],
  };
}
