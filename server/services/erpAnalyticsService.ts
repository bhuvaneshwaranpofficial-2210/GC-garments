import { getPrisma } from '../prisma';
import { AuthPayload } from '../middleware/auth';

export type ReportingPeriodPreset =
  | 'TODAY'
  | 'YESTERDAY'
  | 'THIS_WEEK'
  | 'PREVIOUS_WEEK'
  | 'THIS_MONTH'
  | 'PREVIOUS_MONTH'
  | 'THIS_QUARTER'
  | 'PREVIOUS_QUARTER'
  | 'THIS_YEAR'
  | 'PREVIOUS_YEAR'
  | 'CUSTOM';

export interface ResolvedReportingPeriod {
  preset: ReportingPeriodPreset;
  label: string;
  timezone: 'Asia/Kolkata';
  todayIso: string;
  startIso: string;
  endIso: string;
  previousStartIso: string;
  previousEndIso: string;
  previousLabel: string;
  startUtc: Date;
  endUtc: Date;
  previousStartUtc: Date;
  previousEndUtc: Date;
}

export interface KpiDeltaMetric {
  value: number;
  previousValue: number;
  diff: number;
  pctChange: number | null;
  zeroBaseline: boolean;
  displayChange: string;
  trend: 'up' | 'down' | 'flat';
  sentiment: 'positive' | 'negative' | 'neutral';
}

export interface ClvSegmentSettings {
  vipMinOrders: number;
  vipMinValue: number;
  highValueThreshold: number;
  inactiveDays: number;
}

export const DEFAULT_CLV_SETTINGS: ClvSegmentSettings = {
  vipMinOrders: 5,
  vipMinValue: 25000,
  highValueThreshold: 15000,
  inactiveDays: 90,
};

export interface TailorCapacitySettings {
  defaultMaxConcurrentUnits: number;
  categoryWeights: Record<string, number>;
}

export const DEFAULT_TAILOR_CAPACITY_SETTINGS: TailorCapacitySettings = {
  defaultMaxConcurrentUnits: 8,
  categoryWeights: {
    Bridal: 2.5,
    Anarkali: 2.0,
    Lehenga: 2.5,
    Gagra: 2.0,
    Blouse: 1.0,
    Kurthi: 1.0,
    Chudidhar: 1.25,
    Saree: 1.5,
  },
};

export function getIstDateStr(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function istStartUtc(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000+05:30`);
}

function istEndUtc(isoDate: string): Date {
  return new Date(`${isoDate}T23:59:59.999+05:30`);
}

function daysInUtcMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function fmtIsoYmd(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function resolveReportingPeriod(
  presetRaw?: string,
  customStart?: string,
  customEnd?: string,
  now = new Date()
): ResolvedReportingPeriod {
  const presetUpper = String(presetRaw || 'THIS_MONTH').toUpperCase() as ReportingPeriodPreset;
  const validPresets: ReportingPeriodPreset[] = [
    'TODAY',
    'YESTERDAY',
    'THIS_WEEK',
    'PREVIOUS_WEEK',
    'THIS_MONTH',
    'PREVIOUS_MONTH',
    'THIS_QUARTER',
    'PREVIOUS_QUARTER',
    'THIS_YEAR',
    'PREVIOUS_YEAR',
    'CUSTOM',
  ];
  const preset: ReportingPeriodPreset = validPresets.includes(presetUpper) ? presetUpper : 'THIS_MONTH';
  const todayIso = getIstDateStr(now);
  const [ty, tm0, td] = todayIso.split('-').map(Number);
  const tm = tm0 - 1;

  let startIso = todayIso;
  let endIso = todayIso;
  let previousStartIso = addDaysIso(todayIso, -1);
  let previousEndIso = addDaysIso(todayIso, -1);
  let label = 'Today';
  let previousLabel = 'Yesterday';

  const dayOfWeek = new Date(Date.UTC(ty, tm, td)).getUTCDay(); // 0=Sun..6=Sat
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  switch (preset) {
    case 'TODAY': {
      startIso = todayIso;
      endIso = todayIso;
      previousStartIso = addDaysIso(todayIso, -1);
      previousEndIso = previousStartIso;
      label = 'Today';
      previousLabel = 'Yesterday';
      break;
    }
    case 'YESTERDAY': {
      startIso = addDaysIso(todayIso, -1);
      endIso = startIso;
      previousStartIso = addDaysIso(todayIso, -2);
      previousEndIso = previousStartIso;
      label = 'Yesterday';
      previousLabel = 'Day Before Yesterday';
      break;
    }
    case 'THIS_WEEK': {
      startIso = addDaysIso(todayIso, mondayOffset);
      endIso = addDaysIso(startIso, 6);
      previousStartIso = addDaysIso(startIso, -7);
      previousEndIso = addDaysIso(startIso, -1);
      label = 'This Week (Mon–Sun)';
      previousLabel = 'Previous Week';
      break;
    }
    case 'PREVIOUS_WEEK': {
      const thisMon = addDaysIso(todayIso, mondayOffset);
      startIso = addDaysIso(thisMon, -7);
      endIso = addDaysIso(thisMon, -1);
      previousStartIso = addDaysIso(thisMon, -14);
      previousEndIso = addDaysIso(thisMon, -8);
      label = 'Previous Week';
      previousLabel = 'Prior Week';
      break;
    }
    case 'THIS_MONTH': {
      startIso = fmtIsoYmd(ty, tm, 1);
      endIso = fmtIsoYmd(ty, tm, daysInUtcMonth(ty, tm));
      const py = tm === 0 ? ty - 1 : ty;
      const pm = tm === 0 ? 11 : tm - 1;
      previousStartIso = fmtIsoYmd(py, pm, 1);
      previousEndIso = fmtIsoYmd(py, pm, daysInUtcMonth(py, pm));
      label = 'This Month';
      previousLabel = 'Previous Month';
      break;
    }
    case 'PREVIOUS_MONTH': {
      const py = tm === 0 ? ty - 1 : ty;
      const pm = tm === 0 ? 11 : tm - 1;
      startIso = fmtIsoYmd(py, pm, 1);
      endIso = fmtIsoYmd(py, pm, daysInUtcMonth(py, pm));
      const ppy = pm === 0 ? py - 1 : py;
      const ppm = pm === 0 ? 11 : pm - 1;
      previousStartIso = fmtIsoYmd(ppy, ppm, 1);
      previousEndIso = fmtIsoYmd(ppy, ppm, daysInUtcMonth(ppy, ppm));
      label = 'Previous Month';
      previousLabel = 'Prior Month';
      break;
    }
    case 'THIS_QUARTER': {
      const qStartMonth = Math.floor(tm / 3) * 3;
      const qEndMonth = qStartMonth + 2;
      startIso = fmtIsoYmd(ty, qStartMonth, 1);
      endIso = fmtIsoYmd(ty, qEndMonth, daysInUtcMonth(ty, qEndMonth));
      const pqStartMonth = qStartMonth === 0 ? 9 : qStartMonth - 3;
      const pqYear = qStartMonth === 0 ? ty - 1 : ty;
      const pqEndMonth = pqStartMonth + 2;
      previousStartIso = fmtIsoYmd(pqYear, pqStartMonth, 1);
      previousEndIso = fmtIsoYmd(pqYear, pqEndMonth, daysInUtcMonth(pqYear, pqEndMonth));
      label = `Q${Math.floor(tm / 3) + 1} ${ty}`;
      previousLabel = 'Previous Quarter';
      break;
    }
    case 'PREVIOUS_QUARTER': {
      const curQStart = Math.floor(tm / 3) * 3;
      const qStartMonth = curQStart === 0 ? 9 : curQStart - 3;
      const qYear = curQStart === 0 ? ty - 1 : ty;
      const qEndMonth = qStartMonth + 2;
      startIso = fmtIsoYmd(qYear, qStartMonth, 1);
      endIso = fmtIsoYmd(qYear, qEndMonth, daysInUtcMonth(qYear, qEndMonth));
      const pqStartMonth = qStartMonth === 0 ? 9 : qStartMonth - 3;
      const pqYear = qStartMonth === 0 ? qYear - 1 : qYear;
      const pqEndMonth = pqStartMonth + 2;
      previousStartIso = fmtIsoYmd(pqYear, pqStartMonth, 1);
      previousEndIso = fmtIsoYmd(pqYear, pqEndMonth, daysInUtcMonth(pqYear, pqEndMonth));
      label = 'Previous Quarter';
      previousLabel = 'Prior Quarter';
      break;
    }
    case 'THIS_YEAR': {
      startIso = fmtIsoYmd(ty, 0, 1);
      endIso = fmtIsoYmd(ty, 11, 31);
      previousStartIso = fmtIsoYmd(ty - 1, 0, 1);
      previousEndIso = fmtIsoYmd(ty - 1, 11, 31);
      label = `Year ${ty}`;
      previousLabel = `Year ${ty - 1}`;
      break;
    }
    case 'PREVIOUS_YEAR': {
      startIso = fmtIsoYmd(ty - 1, 0, 1);
      endIso = fmtIsoYmd(ty - 1, 11, 31);
      previousStartIso = fmtIsoYmd(ty - 2, 0, 1);
      previousEndIso = fmtIsoYmd(ty - 2, 11, 31);
      label = `Year ${ty - 1}`;
      previousLabel = `Year ${ty - 2}`;
      break;
    }
    case 'CUSTOM': {
      const cleanStart = /^\d{4}-\d{2}-\d{2}$/.test(String(customStart || '')) ? String(customStart) : fmtIsoYmd(ty, tm, 1);
      const cleanEnd = /^\d{4}-\d{2}-\d{2}$/.test(String(customEnd || '')) ? String(customEnd) : todayIso;
      startIso = cleanStart <= cleanEnd ? cleanStart : cleanEnd;
      endIso = cleanStart <= cleanEnd ? cleanEnd : cleanStart;
      const spanMs = Math.max(86400000, istStartUtc(endIso).getTime() - istStartUtc(startIso).getTime() + 86400000);
      const spanDays = Math.round(spanMs / 86400000);
      previousEndIso = addDaysIso(startIso, -1);
      previousStartIso = addDaysIso(startIso, -spanDays);
      label = `${startIso} to ${endIso}`;
      previousLabel = `${previousStartIso} to ${previousEndIso}`;
      break;
    }
  }

  return {
    preset,
    label,
    timezone: 'Asia/Kolkata',
    todayIso,
    startIso,
    endIso,
    previousStartIso,
    previousEndIso,
    previousLabel,
    startUtc: istStartUtc(startIso),
    endUtc: istEndUtc(endIso),
    previousStartUtc: istStartUtc(previousStartIso),
    previousEndUtc: istEndUtc(previousEndIso),
  };
}

export function computeDelta(
  current: number,
  previous: number,
  invertPolarity = false
): KpiDeltaMetric {
  const cur = Number.isFinite(current) ? Number(current.toFixed(2)) : 0;
  const prev = Number.isFinite(previous) ? Number(previous.toFixed(2)) : 0;
  const diff = Number((cur - prev).toFixed(2));
  const trend: 'up' | 'down' | 'flat' = diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat';

  let sentiment: 'positive' | 'negative' | 'neutral' = 'neutral';
  if (diff !== 0) {
    if (invertPolarity) {
      sentiment = diff > 0 ? 'negative' : 'positive';
    } else {
      sentiment = diff > 0 ? 'positive' : 'negative';
    }
  }

  if (prev === 0) {
    return {
      value: cur,
      previousValue: prev,
      diff,
      pctChange: null,
      zeroBaseline: true,
      displayChange: cur === 0 ? '0%' : 'No prior baseline',
      trend,
      sentiment,
    };
  }

  const pct = Number((((cur - prev) / Math.abs(prev)) * 100).toFixed(1));
  return {
    value: cur,
    previousValue: prev,
    diff,
    pctChange: pct,
    zeroBaseline: false,
    displayChange: `${pct > 0 ? '+' : ''}${pct}%`,
    trend,
    sentiment,
  };
}

export function normalizeOrderDateIso(orderDateStr?: string, createdAt?: Date): string {
  const s = String(orderDateStr || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const ddmmyyyy = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (ddmmyyyy) return `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;
  return createdAt ? getIstDateStr(new Date(createdAt)) : '';
}

export function isSuperRole(role?: string): boolean {
  return role === 'SUPER_ADMIN' || role === 'OWNER';
}

export function resolveAllowedBranchIds(
  user: AuthPayload,
  allBranchIds: string[],
  requestedBranchId?: string
): { scopedBranches: string[]; unrestricted: boolean } {
  const unrestricted = isSuperRole(user.role);
  const allowedPool = unrestricted
    ? allBranchIds
    : (user.branchIds && user.branchIds.length > 0 ? user.branchIds : ['BR-001']).filter((id) =>
        allBranchIds.length === 0 || allBranchIds.includes(id)
      );

  const req = String(requestedBranchId || '').trim();
  if (req && req !== 'ALL') {
    if (allowedPool.includes(req)) {
      return { scopedBranches: [req], unrestricted };
    }
    // Unauthorized branch filter ignored/denied cleanly to prevent leakage
    return { scopedBranches: allowedPool, unrestricted };
  }

  return { scopedBranches: allowedPool, unrestricted };
}

function isOrderCancelled(ord: any): boolean {
  const st = String(ord.status || '').toUpperCase();
  const ost = String(ord.orderStatus || '').toUpperCase();
  return st === 'CANCELLED' || ost === 'CANCELLED';
}

function isOrderDelivered(ord: any): boolean {
  const st = String(ord.status || '').toUpperCase();
  const fst = String(ord.fulfillmentStatus || '').toUpperCase();
  return st === 'DELIVERED' || fst === 'DELIVERED';
}

function isOrderCompleted(ord: any): boolean {
  const st = String(ord.status || '').toUpperCase();
  return isOrderDelivered(ord) || st === 'COMPLETED' || st === 'READY_FOR_DISPATCH' || st === 'DISPATCHED';
}

function isOrderInRange(ord: any, startIso: string, endIso: string): boolean {
  const dt = normalizeOrderDateIso(ord.orderDateStr, ord.createdAt);
  return Boolean(dt && dt >= startIso && dt <= endIso);
}

function isUtcInRange(dateVal: Date | string, startUtc: Date, endUtc: Date): boolean {
  const t = new Date(dateVal).getTime();
  return t >= startUtc.getTime() && t <= endUtc.getTime();
}

export async function getClvSettings(): Promise<ClvSegmentSettings> {
  const prisma = getPrisma();
  const row = await prisma.siteContent.findUnique({ where: { key: 'SPRINT3_CLV_SETTINGS' } }).catch(() => null);
  const raw = (row?.dataJson && typeof row.dataJson === 'object' ? row.dataJson : {}) as Record<string, any>;
  return {
    vipMinOrders: Number(raw.vipMinOrders) > 0 ? Number(raw.vipMinOrders) : DEFAULT_CLV_SETTINGS.vipMinOrders,
    vipMinValue: Number(raw.vipMinValue) > 0 ? Number(raw.vipMinValue) : DEFAULT_CLV_SETTINGS.vipMinValue,
    highValueThreshold:
      Number(raw.highValueThreshold) > 0
        ? Number(raw.highValueThreshold)
        : DEFAULT_CLV_SETTINGS.highValueThreshold,
    inactiveDays: Number(raw.inactiveDays) > 0 ? Number(raw.inactiveDays) : DEFAULT_CLV_SETTINGS.inactiveDays,
  };
}

export async function saveClvSettings(input: Partial<ClvSegmentSettings>, updatedBy = 'STAFF'): Promise<ClvSegmentSettings> {
  const prisma = getPrisma();
  const current = await getClvSettings();
  const next: ClvSegmentSettings = {
    vipMinOrders: Number(input.vipMinOrders) >= 1 ? Math.round(Number(input.vipMinOrders)) : current.vipMinOrders,
    vipMinValue: Number(input.vipMinValue) >= 0 ? Number(input.vipMinValue) : current.vipMinValue,
    highValueThreshold:
      Number(input.highValueThreshold) >= 0 ? Number(input.highValueThreshold) : current.highValueThreshold,
    inactiveDays: Number(input.inactiveDays) >= 1 ? Math.round(Number(input.inactiveDays)) : current.inactiveDays,
  };
  await prisma.siteContent.upsert({
    where: { key: 'SPRINT3_CLV_SETTINGS' },
    update: { dataJson: next as any, updatedBy: updatedBy.slice(0, 80) },
    create: {
      key: 'SPRINT3_CLV_SETTINGS',
      section: 'BI_SETTINGS',
      title: 'Customer Segmentation & CLV Thresholds',
      dataJson: next as any,
      isPublished: false,
      updatedBy: updatedBy.slice(0, 80),
    },
  });
  return next;
}

export async function getTailorCapacityConfig(): Promise<TailorCapacitySettings> {
  const prisma = getPrisma();
  const row = await prisma.siteContent.findUnique({ where: { key: 'SPRINT3_TAILOR_CAPACITY_CFG' } }).catch(() => null);
  const raw = (row?.dataJson && typeof row.dataJson === 'object' ? row.dataJson : {}) as Record<string, any>;
  return {
    defaultMaxConcurrentUnits:
      Number(raw.defaultMaxConcurrentUnits) > 0
        ? Number(raw.defaultMaxConcurrentUnits)
        : DEFAULT_TAILOR_CAPACITY_SETTINGS.defaultMaxConcurrentUnits,
    categoryWeights: {
      ...DEFAULT_TAILOR_CAPACITY_SETTINGS.categoryWeights,
      ...(raw.categoryWeights && typeof raw.categoryWeights === 'object' ? raw.categoryWeights : {}),
    },
  };
}

export async function saveTailorCapacityConfig(
  input: Partial<TailorCapacitySettings>,
  updatedBy = 'STAFF'
): Promise<TailorCapacitySettings> {
  const prisma = getPrisma();
  const current = await getTailorCapacityConfig();
  const next: TailorCapacitySettings = {
    defaultMaxConcurrentUnits:
      Number(input.defaultMaxConcurrentUnits) >= 1
        ? Number(input.defaultMaxConcurrentUnits)
        : current.defaultMaxConcurrentUnits,
    categoryWeights: {
      ...current.categoryWeights,
      ...(input.categoryWeights && typeof input.categoryWeights === 'object' ? input.categoryWeights : {}),
    },
  };
  await prisma.siteContent.upsert({
    where: { key: 'SPRINT3_TAILOR_CAPACITY_CFG' },
    update: { dataJson: next as any, updatedBy: updatedBy.slice(0, 80) },
    create: {
      key: 'SPRINT3_TAILOR_CAPACITY_CFG',
      section: 'BI_SETTINGS',
      title: 'Tailor Workload Capacity Weights',
      dataJson: next as any,
      isPublished: false,
      updatedBy: updatedBy.slice(0, 80),
    },
  });
  return next;
}

export async function getExecutiveDashboardAnalytics(params: {
  user: AuthPayload;
  period?: string;
  startDate?: string;
  endDate?: string;
  branchId?: string;
}) {
  const prisma = getPrisma();
  const periodInfo = resolveReportingPeriod(params.period, params.startDate, params.endDate);

  const branches = await prisma.branch.findMany({ orderBy: { branchId: 'asc' } });
  const allBranchIds = branches.map((b) => b.branchId);
  const { scopedBranches } = resolveAllowedBranchIds(params.user, allBranchIds, params.branchId);
  const branchSet = new Set(scopedBranches);

  const [orders, payments, expenses, wfRows, customers, commerceOrders, commercePayments] = await Promise.all([
    prisma.order.findMany({
      where: { branchId: { in: scopedBranches } },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.payment.findMany({
      where: { branchId: { in: scopedBranches }, paymentStatus: 'VERIFIED' },
      orderBy: { paymentDate: 'desc' },
    }),
    prisma.erpExpense.findMany({
      where: { branchId: { in: scopedBranches } },
      orderBy: { incurredAt: 'desc' },
    }),
    prisma.siteContent.findMany({ where: { section: 'PRODUCTION_WORKFLOW' } }),
    prisma.customer.findMany({ where: { isArchived: false }, select: { customerId: true, createdAt: true } }),
    isSuperRole(params.user.role) || ['MANAGER', 'STORE_MANAGER'].includes(params.user.role)
      ? prisma.commerceOrder.findMany({ select: { orderId: true, status: true, paymentStatus: true, totalAmount: true, createdAt: true } })
      : Promise.resolve([]),
    isSuperRole(params.user.role) || ['MANAGER', 'STORE_MANAGER'].includes(params.user.role)
      ? prisma.commercePayment.findMany({ select: { paymentId: true, status: true, amount: true, paidAt: true } })
      : Promise.resolve([]),
  ]);

  const wfMap = new Map<string, any>();
  for (const row of wfRows) {
    wfMap.set(row.key.replace(/^PROD_WF_/, ''), row.dataJson);
  }

  const curOrders = orders.filter((o) => isOrderInRange(o, periodInfo.startIso, periodInfo.endIso));
  const prevOrders = orders.filter((o) => isOrderInRange(o, periodInfo.previousStartIso, periodInfo.previousEndIso));

  const curPayments = payments.filter((p) => isUtcInRange(p.paymentDate, periodInfo.startUtc, periodInfo.endUtc));
  const prevPayments = payments.filter((p) =>
    isUtcInRange(p.paymentDate, periodInfo.previousStartUtc, periodInfo.previousEndUtc)
  );

  const curExpenses = expenses.filter((e) => isUtcInRange(e.incurredAt, periodInfo.startUtc, periodInfo.endUtc));
  const prevExpenses = expenses.filter((e) =>
    isUtcInRange(e.incurredAt, periodInfo.previousStartUtc, periodInfo.previousEndUtc)
  );

  const summarizeOrders = (list: typeof orders) => {
    const valid = list.filter((o) => !isOrderCancelled(o));
    const cancelled = list.filter((o) => isOrderCancelled(o));
    const delivered = valid.filter((o) => isOrderDelivered(o));
    const completed = valid.filter((o) => isOrderCompleted(o));
    const active = valid.filter((o) => !isOrderDelivered(o));
    const overdue = active.filter((o) => {
      const due = normalizeOrderDateIso(o.dueDateStr);
      return Boolean(due && due < periodInfo.todayIso);
    });
    const inCutting = active.filter((o) =>
      ['NEW', 'READY_FOR_CUTTING', 'IN_CUTTING', 'ON_HOLD'].includes(String(o.status).toUpperCase())
    );
    const inStitching = active.filter((o) =>
      ['CUTTING_COMPLETED', 'IN_STITCHING'].includes(String(o.status).toUpperCase())
    );
    const readyForQc = active.filter((o) => ['READY_FOR_QC', 'IN_QC'].includes(String(o.status).toUpperCase()));
    const readyForDelivery = active.filter((o) =>
      ['READY_FOR_DISPATCH', 'READY_FOR_TRIAL', 'COMPLETED', 'PACKING', 'DISPATCH'].includes(
        String(o.status).toUpperCase()
      )
    );
    const qcRejections = list.filter((o) => {
      const wf = wfMap.get(o.id);
      const qcd = o.qcDetailsJson as any;
      return Boolean((wf?.qcRejections?.length || 0) > 0 || qcd?.status === 'REJECTED' || qcd?.reworkRequired);
    });
    const reworkOrders = active.filter((o) => {
      const wf = wfMap.get(o.id);
      const qcd = o.qcDetailsJson as any;
      return String(o.productionStatus || '').toUpperCase().includes('REWORK') || Boolean(qcd?.reworkRequired) || (wf?.reworkHistory?.length || 0) > 0;
    });

    const totalOrderValue = valid.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
    const outstandingBalance = valid.reduce((s, o) => s + Math.max(0, Number(o.balanceAmount || 0)), 0);

    return {
      totalOrders: list.length,
      newOrders: valid.length,
      activeOrders: active.length,
      completedOrders: completed.length,
      deliveredOrders: delivered.length,
      pendingOrders: active.length,
      cancelledOrders: cancelled.length,
      overdueOrders: overdue.length,
      totalOrderValue,
      eligibleRevenue: totalOrderValue,
      outstandingBalance,
      inCutting: inCutting.length,
      inStitching: inStitching.length,
      readyForQc: readyForQc.length,
      qcRejections: qcRejections.length,
      reworkOrders: reworkOrders.length,
      readyForDelivery: readyForDelivery.length,
    };
  };

  const curOrdStats = summarizeOrders(curOrders);
  const prevOrdStats = summarizeOrders(prevOrders);
  // Active operational snapshot (non-cancelled undelivered orders across scoped branches)
  const snapshotStats = summarizeOrders(orders);

  const curCollections = curPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
  const prevCollections = prevPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
  const curExpTotal = curExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const prevExpTotal = prevExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);

  const profitCalculable = expenses.length > 0;
  const curProfit = profitCalculable ? curCollections - curExpTotal : null;
  const prevProfit = profitCalculable ? prevCollections - prevExpTotal : null;

  const kpis = {
    orders: {
      totalOrders: computeDelta(curOrdStats.totalOrders, prevOrdStats.totalOrders),
      newOrders: computeDelta(curOrdStats.newOrders, prevOrdStats.newOrders),
      activeOrders: computeDelta(snapshotStats.activeOrders, prevOrdStats.activeOrders),
      completedOrders: computeDelta(curOrdStats.completedOrders, prevOrdStats.completedOrders),
      deliveredOrders: computeDelta(curOrdStats.deliveredOrders, prevOrdStats.deliveredOrders),
      pendingOrders: computeDelta(snapshotStats.pendingOrders, prevOrdStats.pendingOrders, true),
      cancelledOrders: computeDelta(curOrdStats.cancelledOrders, prevOrdStats.cancelledOrders, true),
      overdueOrders: computeDelta(snapshotStats.overdueOrders, prevOrdStats.overdueOrders, true),
    },
    financial: {
      totalOrderValue: computeDelta(curOrdStats.totalOrderValue, prevOrdStats.totalOrderValue),
      revenue: computeDelta(curOrdStats.eligibleRevenue, prevOrdStats.eligibleRevenue),
      collections: computeDelta(curCollections, prevCollections),
      expenses: computeDelta(curExpTotal, prevExpTotal, true),
      outstandingBalance: computeDelta(snapshotStats.outstandingBalance, prevOrdStats.outstandingBalance, true),
      profit:
        curProfit !== null && prevProfit !== null
          ? computeDelta(curProfit, prevProfit)
          : null,
      profitNote: profitCalculable
        ? 'Net operating surplus = Verified Collections - Recorded ERP Expenses for period'
        : 'Expense ledger has no recorded workshop expenses yet; net profit withheld to avoid estimates.',
    },
    production: {
      inCutting: computeDelta(snapshotStats.inCutting, prevOrdStats.inCutting),
      inStitching: computeDelta(snapshotStats.inStitching, prevOrdStats.inStitching),
      readyForQc: computeDelta(snapshotStats.readyForQc, prevOrdStats.readyForQc),
      qcRejections: computeDelta(snapshotStats.qcRejections, prevOrdStats.qcRejections, true),
      reworkOrders: computeDelta(snapshotStats.reworkOrders, prevOrdStats.reworkOrders, true),
      readyForDelivery: computeDelta(snapshotStats.readyForDelivery, prevOrdStats.readyForDelivery),
    },
  };

  // Daily Order Trends (up to last 14 days in range)
  const dayBuckets = new Map<string, { date: string; orders: number; value: number; overdue: number }>();
  for (let i = 13; i >= 0; i--) {
    const dt = addDaysIso(periodInfo.endIso < periodInfo.todayIso ? periodInfo.endIso : periodInfo.todayIso, -i);
    dayBuckets.set(dt, { date: dt, orders: 0, value: 0, overdue: 0 });
  }
  for (const o of orders) {
    if (isOrderCancelled(o)) continue;
    const d = normalizeOrderDateIso(o.orderDateStr, o.createdAt);
    const bucket = dayBuckets.get(d);
    if (bucket) {
      bucket.orders += 1;
      bucket.value += Number(o.grandTotal || 0);
    }
    const due = normalizeOrderDateIso(o.dueDateStr);
    if (!isOrderDelivered(o) && due && due < periodInfo.todayIso && dayBuckets.has(due)) {
      dayBuckets.get(due)!.overdue += 1;
    }
  }
  const dailyOrderTrends = Array.from(dayBuckets.values());
  const overdueOrderTrends = dailyOrderTrends.map((d) => ({ date: d.date, overdueCount: d.overdue }));

  // Weekly Revenue Trends (last 8 weeks)
  const weeklyRevenueTrends: Array<{ weekStart: string; revenue: number; orders: number }> = [];
  for (let w = 7; w >= 0; w--) {
    const wEnd = addDaysIso(periodInfo.todayIso, -w * 7);
    const wStart = addDaysIso(wEnd, -6);
    const wOrders = orders.filter((o) => !isOrderCancelled(o) && isOrderInRange(o, wStart, wEnd));
    weeklyRevenueTrends.push({
      weekStart: wStart,
      revenue: Number(wOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0).toFixed(2)),
      orders: wOrders.length,
    });
  }

  // Monthly Collection Trends (last 6 calendar months)
  const [cy, cm0] = periodInfo.todayIso.split('-').map(Number);
  const monthlyCollectionTrends: Array<{ month: string; collections: number; revenue: number }> = [];
  for (let mOff = 5; mOff >= 0; mOff--) {
    const dt = new Date(Date.UTC(cy, cm0 - 1 - mOff, 1));
    const yy = dt.getUTCFullYear();
    const mm = dt.getUTCMonth();
    const mStart = fmtIsoYmd(yy, mm, 1);
    const mEnd = fmtIsoYmd(yy, mm, daysInUtcMonth(yy, mm));
    const monthKey = `${yy}-${String(mm + 1).padStart(2, '0')}`;
    const mCols = payments
      .filter((p) => {
        const pd = getIstDateStr(new Date(p.paymentDate));
        return pd >= mStart && pd <= mEnd;
      })
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const mRev = orders
      .filter((o) => !isOrderCancelled(o) && isOrderInRange(o, mStart, mEnd))
      .reduce((s, o) => s + Number(o.grandTotal || 0), 0);
    monthlyCollectionTrends.push({
      month: monthKey,
      collections: Number(mCols.toFixed(2)),
      revenue: Number(mRev.toFixed(2)),
    });
  }

  // Orders by Production Stage
  const stageCounts = new Map<string, number>();
  for (const o of orders) {
    if (isOrderCancelled(o)) continue;
    const wf = wfMap.get(o.id);
    const stageName = wf?.currentStageName || o.status || 'NEW';
    stageCounts.set(stageName, (stageCounts.get(stageName) || 0) + 1);
  }
  const ordersByProductionStage = Array.from(stageCounts.entries())
    .map(([stage, count]) => ({ stage, count }))
    .sort((a, b) => b.count - a.count);

  // Branch Performance (respects branch RBAC)
  const visibleBranches = branches.filter((b) => branchSet.has(b.branchId));
  const branchPerformance = visibleBranches.map((br) => {
    const brCurOrders = curOrders.filter((o) => o.branchId === br.branchId && !isOrderCancelled(o));
    const brAllOrders = orders.filter((o) => o.branchId === br.branchId && !isOrderCancelled(o));
    const brCols = curPayments
      .filter((p) => p.branchId === br.branchId)
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const brExp = curExpenses
      .filter((e) => e.branchId === br.branchId)
      .reduce((s, e) => s + Number(e.amount || 0), 0);
    const brDelivered = brCurOrders.filter((o) => isOrderDelivered(o));
    const onTimeCount = brDelivered.filter((o) => {
      const due = normalizeOrderDateIso(o.dueDateStr);
      const upd = getIstDateStr(new Date(o.updatedAt));
      return !due || upd <= due;
    }).length;
    return {
      branchId: br.branchId,
      branchName: br.name,
      orders: brCurOrders.length,
      revenue: Number(brCurOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0).toFixed(2)),
      collections: Number(brCols.toFixed(2)),
      expenses: Number(brExp.toFixed(2)),
      pendingWorkload: brAllOrders.filter((o) => !isOrderDelivered(o)).length,
      completedOrders: brCurOrders.filter((o) => isOrderCompleted(o)).length,
      onTimeDeliveryPct: brDelivered.length > 0 ? Math.round((onTimeCount / brDelivered.length) * 100) : null,
    };
  });

  // Department Workload Distribution
  const departmentWorkload = [
    { department: 'Order Desk / Booked', count: orders.filter((o) => !isOrderCancelled(o) && ['NEW', 'READY_FOR_CUTTING'].includes(String(o.status).toUpperCase())).length },
    { department: 'Cutting', count: snapshotStats.inCutting },
    { department: 'Stitching', count: snapshotStats.inStitching },
    { department: 'Quality Control', count: snapshotStats.readyForQc },
    { department: 'Rework', count: snapshotStats.reworkOrders },
    { department: 'Dispatch & Trial', count: snapshotStats.readyForDelivery },
  ];

  // Garment Category Performance
  const catMap = new Map<string, { category: string; orders: number; units: number; revenue: number }>();
  for (const o of curOrders) {
    if (isOrderCancelled(o)) continue;
    if (o.items && o.items.length > 0) {
      for (const it of o.items) {
        const cat = String(it.category || it.itemName || 'Bespoke Garment').trim();
        const prev = catMap.get(cat) || { category: cat, orders: 0, units: 0, revenue: 0 };
        prev.orders += 1;
        prev.units += Number(it.quantity || 1);
        prev.revenue += Number(it.amount || 0);
        catMap.set(cat, prev);
      }
    } else {
      const cat = 'Custom Order';
      const prev = catMap.get(cat) || { category: cat, orders: 0, units: 0, revenue: 0 };
      prev.orders += 1;
      prev.units += 1;
      prev.revenue += Number(o.grandTotal || 0);
      catMap.set(cat, prev);
    }
  }
  const garmentCategoryPerformance = Array.from(catMap.values())
    .map((c) => ({ ...c, revenue: Number(c.revenue.toFixed(2)) }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  // Payment Method Distribution
  const methodMap = new Map<string, { method: string; amount: number; count: number }>();
  for (const p of curPayments) {
    const m = String(p.paymentMethod || 'CASH').toUpperCase();
    const cur = methodMap.get(m) || { method: m, amount: 0, count: 0 };
    cur.amount += Number(p.amount || 0);
    cur.count += 1;
    methodMap.set(m, cur);
  }
  const paymentMethodDistribution = Array.from(methodMap.values()).map((x) => ({
    ...x,
    amount: Number(x.amount.toFixed(2)),
  }));

  // Delivery Performance
  const deliveredList = orders.filter((o) => !isOrderCancelled(o) && isOrderDelivered(o));
  const onTimeDeliveries = deliveredList.filter((o) => {
    const due = normalizeOrderDateIso(o.dueDateStr);
    const upd = getIstDateStr(new Date(o.updatedAt));
    return !due || upd <= due;
  }).length;
  const lateDeliveries = deliveredList.length - onTimeDeliveries;
  const deliveryPerformance = {
    totalDelivered: deliveredList.length,
    onTime: onTimeDeliveries,
    late: lateDeliveries,
    onTimeRatePct: deliveredList.length > 0 ? Number(((onTimeDeliveries / deliveredList.length) * 100).toFixed(1)) : null,
    trialPending: orders.filter((o) => String(o.status).toUpperCase() === 'READY_FOR_TRIAL').length,
    readyForDelivery: snapshotStats.readyForDelivery,
  };

  // Section 13 Advanced BI: Conversion, Retention, Efficiency, Health Overview
  const periodCommerceOrders = commerceOrders.filter((c) => isUtcInRange(c.createdAt, periodInfo.startUtc, periodInfo.endUtc));
  const periodCommercePayments = commercePayments.filter((p) => isUtcInRange(p.paidAt, periodInfo.startUtc, periodInfo.endUtc));
  const paidOnlineCount = periodCommercePayments.filter((p) => ['CAPTURED', 'PAID', 'SUCCESS', 'VERIFIED'].includes(String(p.status).toUpperCase())).length;
  const failedOnlineCount = periodCommercePayments.filter((p) => ['FAILED', 'CANCELLED'].includes(String(p.status).toUpperCase())).length;

  const customerOrderCounts = new Map<string, number>();
  for (const o of orders) {
    if (!isOrderCancelled(o) && o.customerId) {
      customerOrderCounts.set(o.customerId, (customerOrderCounts.get(o.customerId) || 0) + 1);
    }
  }
  const customersWithOrders = Array.from(customerOrderCounts.values());
  const returningCustomers = customersWithOrders.filter((cnt) => cnt >= 2).length;
  const qcInspected = deliveredList.length + snapshotStats.qcRejections;

  return {
    ok: true,
    period: {
      preset: periodInfo.preset,
      label: periodInfo.label,
      previousLabel: periodInfo.previousLabel,
      timezone: periodInfo.timezone,
      startIso: periodInfo.startIso,
      endIso: periodInfo.endIso,
      previousStartIso: periodInfo.previousStartIso,
      previousEndIso: periodInfo.previousEndIso,
    },
    allowedBranches: visibleBranches.map((b) => ({ branchId: b.branchId, name: b.name })),
    kpis,
    charts: {
      dailyOrderTrends,
      weeklyRevenueTrends,
      monthlyCollectionTrends,
      ordersByProductionStage,
      branchPerformance,
      departmentWorkload,
      garmentCategoryPerformance,
      paymentMethodDistribution,
      deliveryPerformance,
      overdueOrderTrends,
    },
    businessIntelligence: {
      conversionAnalytics: {
        onlineOrders: periodCommerceOrders.length,
        paidOnlinePayments: paidOnlineCount,
        failedOnlinePayments: failedOnlineCount,
        paymentSuccessRatePct:
          paidOnlineCount + failedOnlineCount > 0
            ? Number(((paidOnlineCount / (paidOnlineCount + failedOnlineCount)) * 100).toFixed(1))
            : null,
        note: 'Checkout abandonment & payment conversion calculated only when persisted commerce events exist.',
      },
      customerRetention: {
        totalTrackedCustomers: customers.length,
        customersWithValidOrders: customersWithOrders.length,
        returningCustomers,
        repeatPurchaseRatePct:
          customersWithOrders.length > 0
            ? Number(((returningCustomers / customersWithOrders.length) * 100).toFixed(1))
            : null,
      },
      productionEfficiency: {
        delayedOrders: snapshotStats.overdueOrders,
        reworkCount: snapshotStats.reworkOrders,
        qcFirstPassRatePct:
          qcInspected > 0
            ? Number((((qcInspected - snapshotStats.qcRejections) / qcInspected) * 100).toFixed(1))
            : null,
        bottleneckStage: ordersByProductionStage[0]?.stage || 'None',
      },
      businessHealthSummary: [
        {
          question: 'Are orders growing?',
          answer: kpis.orders.newOrders.zeroBaseline
            ? `${kpis.orders.newOrders.value} order(s) in ${periodInfo.label} (no baseline in ${periodInfo.previousLabel}).`
            : `${kpis.orders.newOrders.displayChange} vs ${periodInfo.previousLabel} (${kpis.orders.newOrders.value} vs ${kpis.orders.newOrders.previousValue}).`,
          status: kpis.orders.newOrders.sentiment,
        },
        {
          question: 'Are collections increasing?',
          answer: `₹${curCollections.toLocaleString('en-IN')} collected in ${periodInfo.label} (${kpis.financial.collections.displayChange}).`,
          status: kpis.financial.collections.sentiment,
        },
        {
          question: 'Which branch leads collections?',
          answer:
            [...branchPerformance].sort((a, b) => b.collections - a.collections)[0]?.branchName ||
            'Single Branch',
          status: 'neutral',
        },
        {
          question: 'What needs immediate management attention?',
          answer: `${snapshotStats.overdueOrders} overdue, ${snapshotStats.reworkOrders} rework, ${snapshotStats.readyForQc} awaiting QC, ₹${Math.round(snapshotStats.outstandingBalance).toLocaleString('en-IN')} outstanding balance.`,
          status: snapshotStats.overdueOrders > 0 || snapshotStats.reworkOrders > 0 ? 'negative' : 'positive',
        },
      ],
    },
  };
}

export type CustomerSegmentCode = 'VIP' | 'HIGH_VALUE' | 'REPEAT' | 'NEW' | 'INACTIVE' | 'REGULAR';

export async function getCustomerIntelligence(params: {
  user: AuthPayload;
  search?: string;
  branchId?: string;
  segment?: string;
  minOrders?: number;
  minSpend?: number;
  minLtv?: number;
  inactiveOnly?: boolean;
}) {
  const prisma = getPrisma();
  const [branches, settings] = await Promise.all([
    prisma.branch.findMany({ select: { branchId: true, name: true } }),
    getClvSettings(),
  ]);
  const allBranchIds = branches.map((b) => b.branchId);
  const { scopedBranches, unrestricted } = resolveAllowedBranchIds(params.user, allBranchIds, params.branchId);
  const branchSet = new Set(scopedBranches);

  const [customers, orders, payments] = await Promise.all([
    prisma.customer.findMany({
      where: { isArchived: false },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.order.findMany({
      where: { branchId: { in: scopedBranches } },
      include: { items: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.payment.findMany({
      where: { branchId: { in: scopedBranches }, paymentStatus: 'VERIFIED' },
    }),
  ]);

  const paymentsByOrder = new Map<string, number>();
  for (const p of payments) {
    paymentsByOrder.set(p.orderId, (paymentsByOrder.get(p.orderId) || 0) + Number(p.amount || 0));
  }

  const ordersByCust = new Map<string, typeof orders>();
  for (const o of orders) {
    const cid = o.customerId || o.rawCustomerId;
    if (!cid) continue;
    if (!ordersByCust.has(cid)) ordersByCust.set(cid, []);
    ordersByCust.get(cid)!.push(o);
  }

  const todayIso = getIstDateStr();
  const inactiveCutoffIso = addDaysIso(todayIso, -settings.inactiveDays);

  const enriched = customers
    .map((cust) => {
      const custOrders = ordersByCust.get(cust.customerId) || [];
      if (!unrestricted && params.branchId && params.branchId !== 'ALL' && custOrders.length === 0) {
        return null;
      }

      const eligibleOrders = custOrders.filter((o) => !isOrderCancelled(o) && !['REFUNDED', 'VOID'].includes(String(o.paymentStatus).toUpperCase()));
      const completedOrders = eligibleOrders.filter((o) => isOrderCompleted(o));

      let lifetimeValue = 0;
      let totalCollected = 0;
      let firstPurchaseDate: string | null = null;
      let lastPurchaseDate: string | null = null;
      const garmentCounts = new Map<string, { garment: string; count: number; value: number }>();

      const timeline = eligibleOrders.map((o) => {
        const ordDate = normalizeOrderDateIso(o.orderDateStr, o.createdAt);
        const ordTotal = Math.max(0, Number(o.grandTotal || 0));
        const verifiedPaid = Math.max(0, paymentsByOrder.get(o.id) || 0);
        lifetimeValue += ordTotal;
        totalCollected += verifiedPaid;
        if (ordDate) {
          if (!firstPurchaseDate || ordDate < firstPurchaseDate) firstPurchaseDate = ordDate;
          if (!lastPurchaseDate || ordDate > lastPurchaseDate) lastPurchaseDate = ordDate;
        }
        for (const it of o.items || []) {
          const g = String(it.category || it.itemName || 'Garment').trim();
          const cur = garmentCounts.get(g) || { garment: g, count: 0, value: 0 };
          cur.count += Number(it.quantity || 1);
          cur.value += Number(it.amount || 0);
          garmentCounts.set(g, cur);
        }
        return {
          orderId: o.id,
          billNumber: o.billNumber,
          date: ordDate,
          status: o.status,
          branchId: o.branchId,
          orderAmount: Number(ordTotal.toFixed(2)),
          collectedAmount: Number(verifiedPaid.toFixed(2)),
          outstandingAmount: Number(Math.max(0, ordTotal - verifiedPaid).toFixed(2)),
        };
      });

      const totalOutstanding = Number(Math.max(0, lifetimeValue - totalCollected).toFixed(2));
      const totalOrders = eligibleOrders.length;
      const averageOrderValue = totalOrders > 0 ? Number((lifetimeValue / totalOrders).toFixed(2)) : 0;
      const repeatPurchaseCount = Math.max(0, totalOrders - 1);

      const segments: CustomerSegmentCode[] = [];
      if (totalOrders >= settings.vipMinOrders && lifetimeValue >= settings.vipMinValue) {
        segments.push('VIP');
      }
      if (lifetimeValue >= settings.highValueThreshold) {
        segments.push('HIGH_VALUE');
      }
      if (totalOrders >= 2) {
        segments.push('REPEAT');
      } else if (totalOrders === 1) {
        segments.push('NEW');
      }
      if (lastPurchaseDate && lastPurchaseDate < inactiveCutoffIso) {
        segments.push('INACTIVE');
      }
      if (segments.length === 0) {
        segments.push('REGULAR');
      }

      const primaryBranch = eligibleOrders[eligibleOrders.length - 1]?.branchId || scopedBranches[0] || 'BR-001';
      if (params.branchId && params.branchId !== 'ALL' && !eligibleOrders.some((o) => o.branchId === params.branchId) && !branchSet.has(primaryBranch)) {
        return null;
      }

      return {
        customerId: cust.customerId,
        customerName: cust.customerName,
        primaryPhone: cust.primaryPhone,
        primaryBranch,
        totalOrders,
        completedOrders: completedOrders.length,
        cancelledOrdersExcluded: custOrders.length - eligibleOrders.length,
        lifetimeValue: Number(lifetimeValue.toFixed(2)),
        totalCollected: Number(totalCollected.toFixed(2)),
        totalOutstanding,
        averageOrderValue,
        firstPurchaseDate,
        lastPurchaseDate,
        repeatPurchaseCount,
        segments,
        primarySegment: segments[0],
        mostPurchasedGarments: Array.from(garmentCounts.values()).sort((a, b) => b.count - a.count).slice(0, 5),
        purchaseTimeline: timeline.reverse(),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const q = String(params.search || '').trim().toLowerCase();
  const segFilter = String(params.segment || '').trim().toUpperCase();

  const filtered = enriched.filter((c) => {
    if (q) {
      const hay = `${c.customerId} ${c.customerName} ${c.primaryPhone}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (params.branchId && params.branchId !== 'ALL' && !c.purchaseTimeline.some((t) => t.branchId === params.branchId)) {
      return false;
    }
    if (segFilter && segFilter !== 'ALL' && !c.segments.includes(segFilter as CustomerSegmentCode)) {
      return false;
    }
    if (params.inactiveOnly && !c.segments.includes('INACTIVE')) return false;
    if (Number.isFinite(params.minOrders) && Number(params.minOrders) > 0 && c.totalOrders < Number(params.minOrders)) return false;
    if (Number.isFinite(params.minSpend) && Number(params.minSpend) > 0 && c.totalCollected < Number(params.minSpend)) return false;
    if (Number.isFinite(params.minLtv) && Number(params.minLtv) > 0 && c.lifetimeValue < Number(params.minLtv)) return false;
    return true;
  });

  const segmentCounts = {
    ALL: enriched.length,
    VIP: enriched.filter((c) => c.segments.includes('VIP')).length,
    HIGH_VALUE: enriched.filter((c) => c.segments.includes('HIGH_VALUE')).length,
    REPEAT: enriched.filter((c) => c.segments.includes('REPEAT')).length,
    NEW: enriched.filter((c) => c.segments.includes('NEW')).length,
    INACTIVE: enriched.filter((c) => c.segments.includes('INACTIVE')).length,
    REGULAR: enriched.filter((c) => c.segments.includes('REGULAR')).length,
  };

  return {
    ok: true,
    settings,
    clvDefinition: 'Customer Lifetime Value = Net Eligible Order Value across non-cancelled historical orders. Collected Cash is reported separately.',
    segmentCounts,
    totals: {
      customerCount: filtered.length,
      totalLifetimeValue: Number(filtered.reduce((s, c) => s + c.lifetimeValue, 0).toFixed(2)),
      totalCollected: Number(filtered.reduce((s, c) => s + c.totalCollected, 0).toFixed(2)),
      totalOutstanding: Number(filtered.reduce((s, c) => s + c.totalOutstanding, 0).toFixed(2)),
    },
    customers: filtered,
  };
}

export async function getProductionCapacityAnalytics(params: {
  user: AuthPayload;
  branchId?: string;
  department?: string;
}) {
  const prisma = getPrisma();
  const [branches, cfg] = await Promise.all([
    prisma.branch.findMany({ orderBy: { branchId: 'asc' } }),
    getTailorCapacityConfig(),
  ]);
  const allBranchIds = branches.map((b) => b.branchId);
  const { scopedBranches } = resolveAllowedBranchIds(params.user, allBranchIds, params.branchId);
  const branchSet = new Set(scopedBranches);

  const [tailors, jobs, orders, wfRows] = await Promise.all([
    prisma.tailor.findMany({ where: { branchId: { in: scopedBranches }, active: true }, orderBy: { name: 'asc' } }),
    prisma.productionJob.findMany({ orderBy: { updatedAt: 'desc' } }),
    prisma.order.findMany({ where: { branchId: { in: scopedBranches } }, include: { items: true } }),
    prisma.siteContent.findMany({ where: { section: 'PRODUCTION_WORKFLOW' } }),
  ]);

  const orderMap = new Map<string, (typeof orders)[number]>();
  for (const o of orders) orderMap.set(o.id, o);
  const wfMap = new Map<string, any>();
  for (const r of wfRows) wfMap.set(r.key.replace(/^PROD_WF_/, ''), r.dataJson);

  const todayIso = getIstDateStr();
  const weightForGarment = (garmentType: string): { weight: number; isEstimate: boolean } => {
    const g = String(garmentType || '').toLowerCase();
    for (const [k, w] of Object.entries(cfg.categoryWeights)) {
      if (g.includes(k.toLowerCase())) return { weight: Number(w) || 1, isEstimate: false };
    }
    return { weight: 1.0, isEstimate: true };
  };

  const tailorAnalytics = tailors.map((t) => {
    const tNameLower = t.name.trim().toLowerCase();
    const assignedJobs = jobs.filter((j) => {
      const ord = orderMap.get(j.orderId);
      if (!ord || !branchSet.has(ord.branchId)) return false;
      return String(j.assignedEmployee || '').trim().toLowerCase() === tNameLower;
    });

    const assignedOrdersFallback = orders.filter((o) => {
      const stJson = (o.stitchingDetailsJson && typeof o.stitchingDetailsJson === 'object' ? o.stitchingDetailsJson : {}) as Record<string, any>;
      const assigned = String(stJson.tailorName || stJson.assignedTailor || '').trim().toLowerCase();
      return assigned && assigned === tNameLower;
    });

    // Deduplicate work items by orderId
    const workByOrderId = new Map<string, { garmentType: string; qty: number; dueDate: string; done: boolean; reworkCount: number; qcRejected: boolean; createdAt: Date; updatedAt: Date }>();
    for (const j of assignedJobs) {
      const ord = orderMap.get(j.orderId);
      const done = j.productionStatus === 'DELIVERED' || j.productionStatus === 'COMPLETED' || (ord ? isOrderCompleted(ord) : false);
      const reworks = Array.isArray(j.reworkHistoryJson) ? j.reworkHistoryJson.length : 0;
      const wf = wfMap.get(j.orderId);
      workByOrderId.set(j.orderId, {
        garmentType: j.garmentType,
        qty: Number(j.quantity || 1),
        dueDate: normalizeOrderDateIso(j.dueDate || ord?.dueDateStr),
        done,
        reworkCount: reworks || (wf?.reworkHistory?.length || 0),
        qcRejected: (wf?.qcRejections?.length || 0) > 0,
        createdAt: j.createdAt,
        updatedAt: j.updatedAt,
      });
    }
    for (const ord of assignedOrdersFallback) {
      if (!workByOrderId.has(ord.id)) {
        const wf = wfMap.get(ord.id);
        workByOrderId.set(ord.id, {
          garmentType: ord.items?.[0]?.category || ord.items?.[0]?.itemName || 'Garment',
          qty: ord.items?.reduce((s, i) => s + Number(i.quantity || 1), 0) || 1,
          dueDate: normalizeOrderDateIso(ord.dueDateStr),
          done: isOrderCompleted(ord),
          reworkCount: wf?.reworkHistory?.length || 0,
          qcRejected: (wf?.qcRejections?.length || 0) > 0,
          createdAt: ord.createdAt,
          updatedAt: ord.updatedAt,
        });
      }
    }

    const allWork = Array.from(workByOrderId.values());
    const activeWork = allWork.filter((w) => !w.done);
    const completedWork = allWork.filter((w) => w.done);
    const overdueWork = activeWork.filter((w) => Boolean(w.dueDate && w.dueDate < todayIso));
    const qcRejections = allWork.filter((w) => w.qcRejected).length;
    const reworkCount = allWork.reduce((s, w) => s + w.reworkCount, 0);

    let weightedUnits = 0;
    let hasUnmappedEstimate = false;
    for (const w of activeWork) {
      const { weight, isEstimate } = weightForGarment(w.garmentType);
      weightedUnits += weight * w.qty;
      if (isEstimate) hasUnmappedEstimate = true;
    }
    weightedUnits = Number(weightedUnits.toFixed(1));

    const maxUnits = cfg.defaultMaxConcurrentUnits;
    const utilizationPct = Math.round((weightedUnits / Math.max(1, maxUnits)) * 100);
    const workloadStatus: 'AVAILABLE' | 'NORMAL' | 'HIGH' | 'OVERLOADED' =
      weightedUnits === 0
        ? 'AVAILABLE'
        : utilizationPct >= 100
          ? 'OVERLOADED'
          : utilizationPct >= 75
            ? 'HIGH'
            : 'NORMAL';

    const avgCompletionHours =
      completedWork.length > 0
        ? Number(
            (
              completedWork.reduce(
                (s, w) => s + Math.max(1, (new Date(w.updatedAt).getTime() - new Date(w.createdAt).getTime()) / 3600000),
                0
              ) / completedWork.length
            ).toFixed(1)
          )
        : null;

    return {
      tailorId: t.id,
      name: t.name,
      branchId: t.branchId,
      specialization: t.specialization,
      department: t.specialization.toLowerCase().includes('cut') ? 'CUTTING' : 'STITCHING',
      activeAssignments: activeWork.length,
      completedAssignments: completedWork.length,
      pendingWork: activeWork.length,
      overdueWork: overdueWork.length,
      qcRejections,
      reworkCount,
      avgCompletionHours,
      weightedUnits,
      capacityLimit: maxUnits,
      utilizationPct,
      workloadStatus,
      workloadLabel: hasUnmappedEstimate ? `${weightedUnits} units (est.)` : `${weightedUnits} units`,
    };
  });

  const deptFilter = String(params.department || '').trim().toUpperCase();
  const filteredTailors = deptFilter && deptFilter !== 'ALL'
    ? tailorAnalytics.filter((t) => t.department === deptFilter)
    : tailorAnalytics;

  const visibleBranches = branches.filter((b) => branchSet.has(b.branchId));
  const branchWorkload = visibleBranches.map((br) => {
    const brOrders = orders.filter((o) => o.branchId === br.branchId && !isOrderCancelled(o) && !isOrderDelivered(o));
    return {
      branchId: br.branchId,
      branchName: br.name,
      totalActiveWork: brOrders.length,
      pendingCutting: brOrders.filter((o) => ['NEW', 'READY_FOR_CUTTING', 'IN_CUTTING', 'ON_HOLD'].includes(String(o.status).toUpperCase())).length,
      pendingStitching: brOrders.filter((o) => ['CUTTING_COMPLETED', 'IN_STITCHING'].includes(String(o.status).toUpperCase())).length,
      qcPending: brOrders.filter((o) => ['READY_FOR_QC', 'IN_QC'].includes(String(o.status).toUpperCase())).length,
      rework: brOrders.filter((o) => {
        const wf = wfMap.get(o.id);
        return String(o.productionStatus || '').toUpperCase().includes('REWORK') || (wf?.reworkHistory?.length || 0) > 0;
      }).length,
      overdueProduction: brOrders.filter((o) => {
        const due = normalizeOrderDateIso(o.dueDateStr);
        return Boolean(due && due < todayIso);
      }).length,
    };
  });

  return {
    ok: true,
    config: cfg,
    tailors: filteredTailors,
    branchWorkload,
  };
}

export async function getFinanceAndGstAnalytics(params: {
  user: AuthPayload;
  period?: string;
  startDate?: string;
  endDate?: string;
  branchId?: string;
}) {
  const prisma = getPrisma();
  const periodInfo = resolveReportingPeriod(params.period, params.startDate, params.endDate);
  const branches = await prisma.branch.findMany({ orderBy: { branchId: 'asc' } });
  const allBranchIds = branches.map((b) => b.branchId);
  const { scopedBranches } = resolveAllowedBranchIds(params.user, allBranchIds, params.branchId);
  const branchSet = new Set(scopedBranches);

  const [orders, payments, expenses] = await Promise.all([
    prisma.order.findMany({ where: { branchId: { in: scopedBranches } }, orderBy: { createdAt: 'desc' } }),
    prisma.payment.findMany({ where: { branchId: { in: scopedBranches } }, orderBy: { paymentDate: 'desc' } }),
    prisma.erpExpense.findMany({ where: { branchId: { in: scopedBranches } }, orderBy: { incurredAt: 'desc' } }),
  ]);

  const periodOrders = orders.filter((o) => !isOrderCancelled(o) && isOrderInRange(o, periodInfo.startIso, periodInfo.endIso));
  const periodPayments = payments.filter((p) => isUtcInRange(p.paymentDate, periodInfo.startUtc, periodInfo.endUtc));
  const periodExpenses = expenses.filter((e) => isUtcInRange(e.incurredAt, periodInfo.startUtc, periodInfo.endUtc));

  // GST Reporting from persisted prioritySnapshotJson.gstPercent & gstAmount
  let gstCollected = 0;
  let taxableSales = 0;
  const gstByRateMap = new Map<string, { rate: number; taxableAmount: number; gstAmount: number; orderCount: number }>();
  const gstByBranchMap = new Map<string, { branchId: string; taxableAmount: number; gstAmount: number; orderCount: number }>();
  const gstByMonthMap = new Map<string, { month: string; taxableAmount: number; gstAmount: number; orderCount: number }>();

  for (const o of periodOrders) {
    const snap = (o.prioritySnapshotJson && typeof o.prioritySnapshotJson === 'object' ? o.prioritySnapshotJson : {}) as Record<string, any>;
    const rate = Number(snap.gstPercent || 0);
    const grand = Number(o.grandTotal || 0);
    const gstAmt = Number(snap.gstAmount || 0);
    const taxable = Math.max(0, grand - gstAmt);

    gstCollected += gstAmt;
    if (rate > 0 || gstAmt > 0) {
      taxableSales += taxable;
    }

    const rKey = String(rate);
    const rCur = gstByRateMap.get(rKey) || { rate, taxableAmount: 0, gstAmount: 0, orderCount: 0 };
    rCur.taxableAmount += taxable;
    rCur.gstAmount += gstAmt;
    rCur.orderCount += 1;
    gstByRateMap.set(rKey, rCur);

    const bCur = gstByBranchMap.get(o.branchId) || { branchId: o.branchId, taxableAmount: 0, gstAmount: 0, orderCount: 0 };
    bCur.taxableAmount += taxable;
    bCur.gstAmount += gstAmt;
    bCur.orderCount += 1;
    gstByBranchMap.set(o.branchId, bCur);

    const ordIso = normalizeOrderDateIso(o.orderDateStr, o.createdAt);
    const mKey = ordIso ? ordIso.slice(0, 7) : 'Unknown';
    const mCur = gstByMonthMap.get(mKey) || { month: mKey, taxableAmount: 0, gstAmount: 0, orderCount: 0 };
    mCur.taxableAmount += taxable;
    mCur.gstAmount += gstAmt;
    mCur.orderCount += 1;
    gstByMonthMap.set(mKey, mCur);
  }

  // Order-to-Payment Reconciliation (never mutates records, flags mismatches)
  const verifiedByOrder = new Map<string, number>();
  const refundsTotal = periodPayments
    .filter((p) => String(p.paymentStatus).toUpperCase().includes('REFUND'))
    .reduce((s, p) => s + Number(p.amount || 0), 0);

  let cashCollections = 0;
  let upiCollections = 0;
  let cardCollections = 0;
  let otherCollections = 0;
  let advanceCollections = 0;

  for (const p of payments) {
    if (p.paymentStatus === 'VERIFIED') {
      verifiedByOrder.set(p.orderId, (verifiedByOrder.get(p.orderId) || 0) + Number(p.amount || 0));
    }
  }
  for (const p of periodPayments) {
    if (p.paymentStatus !== 'VERIFIED') continue;
    const amt = Number(p.amount || 0);
    const method = String(p.paymentMethod || 'CASH').toUpperCase();
    if (method.includes('CASH')) cashCollections += amt;
    else if (method.includes('UPI')) upiCollections += amt;
    else if (method.includes('CARD')) cardCollections += amt;
    else otherCollections += amt;

    if (String(p.paymentType).toUpperCase() === 'ADVANCE') {
      advanceCollections += amt;
    }
  }

  const mismatches: Array<{
    orderId: string;
    billNumber: string;
    branchId: string;
    grandTotal: number;
    orderAmountPaid: number;
    verifiedPaymentsSum: number;
    balanceAmount: number;
    difference: number;
    category: 'TX_SUM_MISMATCH' | 'OVERPAYMENT_EXCEEDS_TOTAL' | 'BALANCE_EQUATION_MISMATCH';
    reason: string;
  }> = [];

  const duplicatePayments: Array<{
    orderId: string;
    amount: number;
    paymentMethod: string;
    paymentIds: string[];
    timestamps: string[];
  }> = [];

  const customerMismatches: Array<{
    orderId: string;
    orderCustomerId: string;
    rawCustomerId: string;
    paymentCustomerIds: string[];
    reason: string;
  }> = [];

  const paymentsByOrder = new Map<string, typeof payments>();
  for (const p of payments) {
    const bucket = paymentsByOrder.get(p.orderId) || [];
    bucket.push(p);
    paymentsByOrder.set(p.orderId, bucket);
  }

  let excessOverpayments = 0;
  let totalBilled = 0;
  let totalRecordedPaid = 0;

  for (const o of orders) {
    if (isOrderCancelled(o)) continue;
    const grand = Number(Number(o.grandTotal || 0).toFixed(2));
    const txSum = Number((verifiedByOrder.get(o.id) || 0).toFixed(2));
    const orderPaid = Number(Number(o.amountPaid || 0).toFixed(2));
    const bal = Number(Number(o.balanceAmount || 0).toFixed(2));

    totalBilled += grand;
    totalRecordedPaid += orderPaid;

    if (orderPaid > grand + 0.01 || txSum > grand + 0.01) {
      const effectivePaid = Math.max(orderPaid, txSum);
      const excess = Number((effectivePaid - grand).toFixed(2));
      excessOverpayments += excess;
      mismatches.push({
        orderId: o.id,
        billNumber: o.billNumber || o.id,
        branchId: o.branchId,
        grandTotal: grand,
        orderAmountPaid: orderPaid,
        verifiedPaymentsSum: txSum,
        balanceAmount: bal,
        difference: excess,
        category: 'OVERPAYMENT_EXCEEDS_TOTAL',
        reason: `Collected amount (₹${effectivePaid.toLocaleString('en-IN')}) exceeds order grand total (₹${grand.toLocaleString('en-IN')}) by ₹${excess.toLocaleString('en-IN')}.`,
      });
    } else if (Math.abs(orderPaid - txSum) > 0.01) {
      mismatches.push({
        orderId: o.id,
        billNumber: o.billNumber || o.id,
        branchId: o.branchId,
        grandTotal: grand,
        orderAmountPaid: orderPaid,
        verifiedPaymentsSum: txSum,
        balanceAmount: bal,
        difference: Number((orderPaid - txSum).toFixed(2)),
        category: 'TX_SUM_MISMATCH',
        reason:
          txSum === 0 && orderPaid > 0
            ? 'Order records paid amount without verified Payment transaction row.'
            : 'Order amountPaid differs from verified Payment transactions sum.',
      });
    } else if (Math.abs(orderPaid + bal - grand) > 0.01) {
      mismatches.push({
        orderId: o.id,
        billNumber: o.billNumber || o.id,
        branchId: o.branchId,
        grandTotal: grand,
        orderAmountPaid: orderPaid,
        verifiedPaymentsSum: txSum,
        balanceAmount: bal,
        difference: Number((orderPaid + bal - grand).toFixed(2)),
        category: 'BALANCE_EQUATION_MISMATCH',
        reason: `Order balance math inconsistent: paid (₹${orderPaid}) + balance (₹${bal}) != grand total (₹${grand}).`,
      });
    }

    const ordPays = (paymentsByOrder.get(o.id) || []).filter((p) => p.paymentStatus === 'VERIFIED');
    if (ordPays.length > 1) {
      const sorted = [...ordPays].sort(
        (a, b) => new Date(a.createdAt || a.paymentDate).getTime() - new Date(b.createdAt || b.paymentDate).getTime()
      );
      for (let i = 1; i < sorted.length; i++) {
        const prev = sorted[i - 1];
        const curr = sorted[i];
        const dtMs = Math.abs(
          new Date(curr.createdAt || curr.paymentDate).getTime() -
            new Date(prev.createdAt || prev.paymentDate).getTime()
        );
        if (
          Math.abs(Number(curr.amount) - Number(prev.amount)) <= 0.01 &&
          curr.paymentMethod === prev.paymentMethod &&
          dtMs <= 60_000
        ) {
          duplicatePayments.push({
            orderId: o.id,
            amount: Number(curr.amount),
            paymentMethod: curr.paymentMethod,
            paymentIds: [prev.paymentId, curr.paymentId],
            timestamps: [
              new Date(prev.createdAt || prev.paymentDate).toISOString(),
              new Date(curr.createdAt || curr.paymentDate).toISOString(),
            ],
          });
        }
      }
    }

    const payCustIds = Array.from(new Set(ordPays.map((p) => String(p.customerId || '').trim()).filter(Boolean)));
    const canonicalCid = String(o.customerId || o.rawCustomerId || '').trim();
    if (canonicalCid && payCustIds.some((cid) => cid !== canonicalCid)) {
      customerMismatches.push({
        orderId: o.id,
        orderCustomerId: o.customerId || '',
        rawCustomerId: o.rawCustomerId || '',
        paymentCustomerIds: payCustIds,
        reason: 'Payment customerId differs from canonical order customerId.',
      });
    }
  }

  const visibleBranches = branches.filter((b) => branchSet.has(b.branchId));
  const branchFinance = visibleBranches.map((br) => {
    const brOrds = periodOrders.filter((o) => o.branchId === br.branchId);
    const brCols = periodPayments
      .filter((p) => p.branchId === br.branchId && p.paymentStatus === 'VERIFIED')
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const brExp = periodExpenses
      .filter((e) => e.branchId === br.branchId)
      .reduce((s, e) => s + Number(e.amount || 0), 0);
    const brOut = orders
      .filter((o) => !isOrderCancelled(o) && o.branchId === br.branchId)
      .reduce((s, o) => s + Math.max(0, Number(o.balanceAmount || 0)), 0);
    return {
      branchId: br.branchId,
      branchName: br.name,
      revenue: Number(brOrds.reduce((s, o) => s + Number(o.grandTotal || 0), 0).toFixed(2)),
      collections: Number(brCols.toFixed(2)),
      expenses: Number(brExp.toFixed(2)),
      outstanding: Number(brOut.toFixed(2)),
    };
  });

  const totalCollections = Number((cashCollections + upiCollections + cardCollections + otherCollections).toFixed(2));
  const totalExpenses = Number(periodExpenses.reduce((s, e) => s + Number(e.amount || 0), 0).toFixed(2));
  const remainingBalances = Number(
    orders
      .filter((o) => !isOrderCancelled(o))
      .reduce((s, o) => s + Math.max(0, Number(o.balanceAmount || 0)), 0)
      .toFixed(2)
  );

  return {
    ok: true,
    period: {
      preset: periodInfo.preset,
      label: periodInfo.label,
      startIso: periodInfo.startIso,
      endIso: periodInfo.endIso,
      timezone: periodInfo.timezone,
    },
    disclaimer: 'Operational accounting summaries computed from persisted billing and Payment records; review with a qualified accountant for statutory tax filings.',
    summary: {
      totalSales: Number(totalBilled.toFixed(2)),
      totalCollected: totalCollections,
      totalOutstanding: remainingBalances,
      totalExpenses,
      totalRefunds: Number(refundsTotal.toFixed(2)),
      netProfit: Number((totalCollections - totalExpenses - refundsTotal).toFixed(2)),
    },
    gstSummary: {
      gstCollected: Number(gstCollected.toFixed(2)),
      taxableSales: Number(taxableSales.toFixed(2)),
      byRate: Array.from(gstByRateMap.values()).map((r) => ({
        ...r,
        taxableAmount: Number(r.taxableAmount.toFixed(2)),
        gstAmount: Number(r.gstAmount.toFixed(2)),
      })),
      byBranch: Array.from(gstByBranchMap.values()).map((b) => ({
        ...b,
        taxableAmount: Number(b.taxableAmount.toFixed(2)),
        gstAmount: Number(b.gstAmount.toFixed(2)),
      })),
      byMonth: Array.from(gstByMonthMap.values()).map((m) => ({
        ...m,
        taxableAmount: Number(m.taxableAmount.toFixed(2)),
        gstAmount: Number(m.gstAmount.toFixed(2)),
      })),
    },
    reconciliation: {
      cashCollections: Number(cashCollections.toFixed(2)),
      upiCollections: Number(upiCollections.toFixed(2)),
      cardCollections: Number(cardCollections.toFixed(2)),
      otherCollections: Number(otherCollections.toFixed(2)),
      totalCollections,
      advancePayments: Number(advanceCollections.toFixed(2)),
      remainingBalances,
      refunds: Number(refundsTotal.toFixed(2)),
      mismatchCount: mismatches.length,
      mismatches: mismatches.slice(0, 100),
      duplicatePaymentCount: duplicatePayments.length,
      duplicatePayments: duplicatePayments.slice(0, 100),
      customerMismatchCount: customerMismatches.length,
      customerMismatches: customerMismatches.slice(0, 100),
      overallBilledVsCollected: {
        totalBilled: Number(totalBilled.toFixed(2)),
        totalOrderPaidRecorded: Number(totalRecordedPaid.toFixed(2)),
        totalVerifiedCollected: Number(
          Array.from(verifiedByOrder.values())
            .reduce((s, v) => s + v, 0)
            .toFixed(2)
        ),
        totalOutstanding: remainingBalances,
        excessOverpayments: Number(excessOverpayments.toFixed(2)),
        equationDelta: Number((totalRecordedPaid + remainingBalances - totalBilled).toFixed(2)),
      },
    },
    branchFinance,
    monthlySummary: {
      periodLabel: periodInfo.label,
      totalCollections,
      totalExpenses,
      totalRefunds: Number(refundsTotal.toFixed(2)),
      outstandingPayments: remainingBalances,
      netCashFlow: Number((totalCollections - totalExpenses - refundsTotal).toFixed(2)),
    },
  };
}
