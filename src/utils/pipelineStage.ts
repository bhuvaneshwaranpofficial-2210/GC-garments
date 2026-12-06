import { CuttingStatus, GarmentSpecification, Order } from '../types/order';

export type OrderPipelineBucket =
  | 'CUTTING'
  | 'STITCHING'
  | 'QC'
  | 'DISPATCH'
  | 'DELIVERED'
  | 'CANCELLED';

export interface SlaAgingInfo {
  label: string;
  ageLabel: string;
  severity: 'OVERDUE' | 'DUE_TODAY' | 'DUE_SOON' | 'ON_TRACK' | 'DELIVERED';
  daysRemaining: number | null;
  ageDays: number | null;
}

export function isOrderCancelled(order: Partial<Order>): boolean {
  const s = String(order.status || '').toUpperCase();
  return s === 'CANCELLED';
}

export function isOrderDelivered(order: Partial<Order>): boolean {
  const s = String(order.status || '').toUpperCase();
  return s === 'DELIVERED' || Boolean(order.dispatchDetails?.isDelivered);
}

export function getOrderCuttingStatus(order: Order): CuttingStatus {
  if (order.cuttingDetails?.status) {
    return order.cuttingDetails.status;
  }
  const valid: CuttingStatus[] = ['NEW', 'READY_FOR_CUTTING', 'IN_CUTTING', 'CUTTING_COMPLETED', 'ON_HOLD'];
  if (valid.includes(order.status as CuttingStatus)) {
    return order.status as CuttingStatus;
  }
  if (
    ['IN_STITCHING', 'READY_FOR_QC', 'IN_QC', 'READY_FOR_DISPATCH', 'READY_FOR_TRIAL', 'COMPLETED', 'DELIVERED'].includes(
      String(order.status || '').toUpperCase()
    )
  ) {
    return 'CUTTING_COMPLETED';
  }
  return 'NEW';
}

export function isOrderCuttingCompleted(order: Order): boolean {
  if (getOrderCuttingStatus(order) === 'CUTTING_COMPLETED') return true;
  return [
    'CUTTING_COMPLETED',
    'IN_STITCHING',
    'READY_FOR_QC',
    'IN_QC',
    'READY_FOR_DISPATCH',
    'READY_FOR_TRIAL',
    'COMPLETED',
    'DELIVERED',
  ].includes(String(order.status || '').toUpperCase());
}

/**
 * Pieces ready for / currently in Stitching (excludes uncut NEW / IN_CUTTING and already-DELIVERED orders).
 */
export function isPieceEligibleForStitching(order: Order, spec: GarmentSpecification): boolean {
  if (isOrderCancelled(order) || isOrderDelivered(order)) return false;
  if (spec.qcDetails?.status === 'REWORK_REQUIRED' && spec.qcDetails.reworkDepartment !== 'Cutting') {
    return true;
  }
  if (spec.cuttingStatus === 'Completed') return true;
  if (isOrderCuttingCompleted(order)) return true;
  if (spec.stitchingDetails && spec.stitchingDetails.status && spec.stitchingDetails.status !== 'WAITING_FOR_STITCHING') {
    return true;
  }
  return false;
}

/**
 * Pieces eligible for QC queue: stitched / ready for QC / in QC / rework / passed-awaiting-dispatch.
 * Strictly excludes uncut NEW / IN_CUTTING / cancelled / already DELIVERED orders.
 */
export function isPieceEligibleForQc(order: Order, spec: GarmentSpecification): boolean {
  if (isOrderCancelled(order) || isOrderDelivered(order)) return false;
  const orderStatus = String(order.status || '').toUpperCase();
  if (spec.qcDetails?.status === 'PASSED' || spec.qcDetails?.status === 'REWORK_REQUIRED') {
    return true;
  }
  if (spec.stitchingDetails?.status === 'READY_FOR_QC') {
    return true;
  }
  if (['READY_FOR_QC', 'IN_QC', 'READY_FOR_DISPATCH', 'READY_FOR_TRIAL', 'COMPLETED'].includes(orderStatus)) {
    return true;
  }
  return false;
}

export function getOrderQcSummary(order: Order): {
  passed: boolean;
  totalSpecs: number;
  passedCount: number;
  reworkCount: number;
  pendingCount: number;
} {
  const specs = Array.isArray(order.garmentSpecs) ? order.garmentSpecs : [];
  const passedCount = specs.filter((s) => s.qcDetails?.status === 'PASSED').length;
  const reworkCount = specs.filter((s) => s.qcDetails?.status === 'REWORK_REQUIRED').length;
  const pendingCount = Math.max(0, specs.length - passedCount - reworkCount);
  const orderStatus = String(order.status || '').toUpperCase();

  const statusImpliesDispatchReady =
    ['READY_FOR_DISPATCH', 'READY_FOR_TRIAL', 'COMPLETED', 'DELIVERED'].includes(orderStatus) &&
    reworkCount === 0;

  const passed =
    reworkCount === 0 &&
    ((specs.length > 0 && passedCount === specs.length) || statusImpliesDispatchReady);

  return {
    passed,
    totalSpecs: specs.length,
    passedCount,
    reworkCount,
    pendingCount,
  };
}

/**
 * Only orders that passed QC / are ready for pickup or trial appear in Dispatch Ready queue.
 * Never shows uninspected NEW, IN_CUTTING, IN_STITCHING, or AWAITING_QC orders.
 */
export function isOrderReadyForDispatch(order: Order): boolean {
  if (isOrderCancelled(order) || isOrderDelivered(order)) return false;
  const qc = getOrderQcSummary(order);
  return qc.passed;
}

/**
 * Mutually exclusive order stage bucket used consistently across Dashboard, Sidebar, and Reports.
 */
export function getOrderPipelineBucket(order: Order): OrderPipelineBucket {
  if (isOrderCancelled(order)) return 'CANCELLED';
  if (isOrderDelivered(order)) return 'DELIVERED';
  if (isOrderReadyForDispatch(order)) return 'DISPATCH';

  const status = String(order.status || '').toUpperCase();
  const specs = Array.isArray(order.garmentSpecs) ? order.garmentSpecs : [];
  const hasReworkCutting = specs.some(
    (s) => s.qcDetails?.status === 'REWORK_REQUIRED' && s.qcDetails.reworkDepartment === 'Cutting'
  );
  if (hasReworkCutting) return 'CUTTING';

  const hasQcWork =
    ['READY_FOR_QC', 'IN_QC'].includes(status) ||
    specs.some((s) => s.stitchingDetails?.status === 'READY_FOR_QC' || s.qcDetails?.status === 'REWORK_REQUIRED');
  if (hasQcWork) return 'QC';

  if (['CUTTING_COMPLETED', 'IN_STITCHING'].includes(status) || isOrderCuttingCompleted(order)) {
    return 'STITCHING';
  }

  return 'CUTTING';
}

export function computeSlaAging(dueDateStr?: string, createdAtStr?: string, isDone?: boolean, now = new Date()): SlaAgingInfo {
  if (isDone) {
    return { label: 'Completed', ageLabel: 'Done', severity: 'DELIVERED', daysRemaining: null, ageDays: null };
  }

  const parseDay = (raw?: string): Date | null => {
    const s = String(raw || '').trim();
    if (!s) return null;
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      const d = new Date(`${s.slice(0, 10)}T00:00:00`);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const m = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
    if (m) {
      const d = new Date(`${m[3]}-${m[2]}-${m[1]}T00:00:00`);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
  };

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const due = parseDay(dueDateStr);
  const created = parseDay(createdAtStr);

  const daysRemaining = due ? Math.round((due.getTime() - today.getTime()) / 86400000) : null;
  const ageDays = created ? Math.max(0, Math.round((today.getTime() - created.getTime()) / 86400000)) : null;
  const ageLabel = ageDays === null ? '—' : ageDays === 0 ? 'Created today' : `${ageDays}d in queue`;

  if (daysRemaining === null) {
    return { label: 'No due date', ageLabel, severity: 'ON_TRACK', daysRemaining: null, ageDays };
  }
  if (daysRemaining < 0) {
    const overdueDays = Math.abs(daysRemaining);
    return {
      label: `Overdue ${overdueDays}d`,
      ageLabel,
      severity: 'OVERDUE',
      daysRemaining,
      ageDays,
    };
  }
  if (daysRemaining === 0) {
    return { label: 'Due Today', ageLabel, severity: 'DUE_TODAY', daysRemaining: 0, ageDays };
  }
  if (daysRemaining <= 2) {
    return { label: `Due in ${daysRemaining}d`, ageLabel, severity: 'DUE_SOON', daysRemaining, ageDays };
  }
  return { label: `${daysRemaining}d left`, ageLabel, severity: 'ON_TRACK', daysRemaining, ageDays };
}
