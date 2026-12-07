import crypto from 'crypto';
import { getPrisma } from '../prisma';
import type { AuthPayload } from '../middleware/auth';

export type ProductionRegisterStage =
  | 'PENDING_CUTTING'
  | 'CUTTING_IN_PROGRESS'
  | 'CUTTING_COMPLETED_AWAITING_HANDOVER'
  | 'HANDOVER_AWAITING_STITCHING_ACCEPTANCE'
  | 'STITCHING_RECEIVED_NOT_STARTED'
  | 'STITCHING_IN_PROGRESS'
  | 'STITCHING_COMPLETED_AWAITING_RETURN'
  | 'RETURNED_AWAITING_VERIFICATION'
  | 'REWORK_REQUIRED'
  | 'ARCHIVED';

export type HandoverAcceptanceStatus =
  | 'NOT_HANDED_OVER'
  | 'PENDING_ACCEPTANCE'
  | 'ACCEPTED'
  | 'DISCREPANCY';

export type ProductionRegisterActionType =
  | 'CUTTING_START'
  | 'CUTTING_COMPLETE'
  | 'HANDOVER_INITIATE'
  | 'HANDOVER_ACCEPT'
  | 'HANDOVER_DISCREPANCY'
  | 'STITCHING_START'
  | 'STITCHING_COMPLETE'
  | 'PHYSICAL_RETURN'
  | 'RETURN_VERIFY'
  | 'REWORK_REOPEN'
  | 'RESOLVE_DISCREPANCY'
  | 'AUTHORIZED_CORRECTION'
  | 'BRANCH_CONFIGURE'
  | 'BRANCH_UPDATE'
  | 'STAGE_UPDATE';

export type WorkBranchKey = 'SAREE_FALLS' | 'BLOUSE_EMBROIDERY' | 'BOTTOMS';
export type WorkBranchStatus = 'NOT_REQUIRED' | 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'ON_HOLD';
export type StageProgressStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'BLOCKED' | 'ON_HOLD' | 'NOT_REQUIRED';

export interface GarmentWorkflowStageDef {
  index: number;
  stageId: string;
  name: string;
  description: string;
  allowedRoles: string[];
  whatsappMilestone?: string | null;
}

export const BLOUSE_WORKFLOW_STAGES: GarmentWorkflowStageDef[] = [
  { index: 1, stageId: 'ORDER_CONFIRMED', name: 'Order Confirmed', description: 'Customer order successfully confirmed', allowedRoles: ['FRONT_DESK', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'], whatsappMilestone: 'ORDER_CONFIRMATION' },
  { index: 2, stageId: 'MEASUREMENT_CONFIRMATION', name: 'Measurement Confirmation', description: 'Measurements checked and confirmed', allowedRoles: ['FRONT_DESK', 'CUTTING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'] },
  { index: 3, stageId: 'SEGREGATION', name: 'Segregation', description: 'Separate and organise required garment work (Saree Falls & Embroidery)', allowedRoles: ['CUTTING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'] },
  { index: 4, stageId: 'PATTERN_MARKING', name: 'Pattern Marking', description: 'Pattern marking completed', allowedRoles: ['CUTTING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'] },
  { index: 5, stageId: 'PATTERN_CUTTING', name: 'Pattern Cutting', description: 'Pattern cutting completed', allowedRoles: ['CUTTING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'] },
  { index: 6, stageId: 'MAIN_CUTTING_DESIGNING', name: 'Main Cutting & Designing', description: 'Main fabric cutting and designing completed', allowedRoles: ['CUTTING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'], whatsappMilestone: 'PRODUCTION_PROGRESS' },
  { index: 7, stageId: 'ADDING_ACCESSORIES', name: 'Adding Accessories', description: 'Required accessories added', allowedRoles: ['CUTTING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'] },
  { index: 8, stageId: 'READY_FOR_STITCHING', name: 'Ready for Stitching', description: 'Cutting and preparation completed', allowedRoles: ['CUTTING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'] },
  { index: 9, stageId: 'SENT_FOR_STITCHING', name: 'Sent for Stitching', description: 'Garments handed over for stitching', allowedRoles: ['CUTTING', 'STITCHING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'], whatsappMilestone: 'PRODUCTION_PROGRESS' },
  { index: 10, stageId: 'STITCHING_COMPLETED', name: 'Stitching Completed', description: 'Stitching work completed', allowedRoles: ['STITCHING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'], whatsappMilestone: 'PRODUCTION_PROGRESS' },
  { index: 11, stageId: 'QUALITY_CONTROL', name: 'Quality Control (QC)', description: 'Quality inspection', allowedRoles: ['QC', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'], whatsappMilestone: 'TRIAL_READY' },
  { index: 12, stageId: 'PACKING', name: 'Packing', description: 'Garment packing completed', allowedRoles: ['QC', 'DISPATCH', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'] },
  { index: 13, stageId: 'FINAL_BILLING', name: 'Final Billing', description: 'Final bill generated', allowedRoles: ['FRONT_DESK', 'DISPATCH', 'ACCOUNTS', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'], whatsappMilestone: 'PAYMENT_RECEIPT' },
  { index: 14, stageId: 'READY_FOR_DISPATCH', name: 'Ready for Dispatch', description: 'Order ready for collection or dispatch', allowedRoles: ['DISPATCH', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'], whatsappMilestone: 'READY_FOR_PICKUP' },
  { index: 15, stageId: 'DISPATCHED', name: 'Dispatched', description: 'Garment dispatched', allowedRoles: ['DISPATCH', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'], whatsappMilestone: 'DISPATCHED' },
];

export const KURTHI_WORKFLOW_STAGES: GarmentWorkflowStageDef[] = BLOUSE_WORKFLOW_STAGES.map((s) =>
  s.index === 3
    ? {
        ...s,
        stageId: 'FOLDING',
        name: 'Folding',
        description: 'Required fabric folding completed (with Bottoms branch if applicable)',
      }
    : s
);

export interface WorkBranchHistoryEntry {
  timestamp: string;
  actorName: string;
  actorRole: string;
  previousStatus: WorkBranchStatus;
  newStatus: WorkBranchStatus;
  quantity: number | null;
  remarks: string;
}

export interface WorkBranchState {
  branchKey: WorkBranchKey;
  label: string;
  required: boolean;
  status: WorkBranchStatus;
  assignedEmployee: string;
  startedAt: string | null;
  completedAt: string | null;
  completedBy: string | null;
  quantity: number | null;
  remarks: string;
  history: WorkBranchHistoryEntry[];
}

export interface WorkflowStageRecord {
  index: number;
  stageId: string;
  name: string;
  status: StageProgressStatus;
  assignedEmployee: string;
  startedAt: string | null;
  completedAt: string | null;
  completedBy: string | null;
  remarks: string;
}

export interface ProductionRegisterEvent {
  eventId: string;
  type: ProductionRegisterActionType | 'AUTO_ARCHIVED';
  cycle: number;
  timestamp: string;
  dateKey: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  details: Record<string, any>;
}

export interface ProductionRegisterCycleSnapshot {
  cycle: number;
  cuttingStatus: string;
  cuttingStartedAt: string | null;
  cuttingCompletedAt: string | null;
  cuttingCompletedBy: string | null;
  piecesCut: number | null;
  cuttingRemarks: string;
  handoverAt: string | null;
  handedOverBy: string | null;
  piecesHandedOver: number | null;
  handoverAcceptanceStatus: HandoverAcceptanceStatus;
  receivedByStitching: string | null;
  receivedByStitchingAt: string | null;
  stitchingStartedAt: string | null;
  stitchingStartedBy: string | null;
  stitchingCompletedAt: string | null;
  stitchingCompletedBy: string | null;
  physicalReturnAt: string | null;
  physicalReturnedBy: string | null;
  returnVerifiedAt: string | null;
  returnVerifiedBy: string | null;
  archivedAt: string | null;
  archivedBy: string | null;
  totalProductionDurationMs: number | null;
}

export interface ProductionRegisterReworkEntry {
  cycle: number;
  reopenedAt: string;
  reopenedBy: string;
  reopenedByRole: string;
  reason: string;
  targetStage: 'PENDING_CUTTING' | 'STITCHING_RECEIVED_NOT_STARTED';
}

export interface ProductionRegisterState {
  orderId: string;
  version: number;
  cycle: number;
  currentStage: ProductionRegisterStage;

  cuttingStatus: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  cuttingStartedAt: string | null;
  cuttingCompletedAt: string | null;
  cuttingCompletedBy: string | null;
  piecesCut: number | null;
  cuttingRemarks: string;

  handoverAt: string | null;
  handedOverBy: string | null;
  piecesHandedOver: number | null;
  handoverAcceptanceStatus: HandoverAcceptanceStatus;
  receivedByStitching: string | null;
  receivedByStitchingAt: string | null;

  stitchingStartedAt: string | null;
  stitchingStartedBy: string | null;
  stitchingCompletedAt: string | null;
  stitchingCompletedBy: string | null;

  physicalReturnAt: string | null;
  physicalReturnedBy: string | null;
  returnVerifiedAt: string | null;
  returnVerifiedBy: string | null;

  hasUnresolvedRework: boolean;
  hasUnresolvedDiscrepancy: boolean;
  discrepancyNotes: string;
  reworkReason: string;
  reworkCount: number;
  reworkHistory: ProductionRegisterReworkEntry[];
  completedCycles: ProductionRegisterCycleSnapshot[];

  isArchived: boolean;
  archivedAt: string | null;
  archivedBy: string | null;
  totalProductionDurationMs: number | null;

  branches?: {
    sareeFalls?: WorkBranchState;
    blouseEmbroidery?: WorkBranchState;
    bottoms?: WorkBranchState;
  };
  stageProgress?: Record<string, WorkflowStageRecord>;
  whatsappMilestonesTriggered?: string[];

  events: ProductionRegisterEvent[];
  updatedAt: string;
}

export interface HydratedProductionRegisterRecord extends ProductionRegisterState {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  garmentType: string;
  cuttingOrderType: 'BLOUSE' | 'KURTHI' | 'UNCLASSIFIED';
  garmentSummary: string;
  orderDate: string;
  dueDate: string;
  branchId: string;
  orderedQuantity: number;
  erpOrderStatus: string;
  isDelayed: boolean;
  pendingSince: string | null;
  pendingDurationHours: number;
  finalProductionStatus: string;
  workflowStages: WorkflowStageRecord[];
  garmentBranches: {
    sareeFalls?: WorkBranchState;
    blouseEmbroidery?: WorkBranchState;
    bottoms?: WorkBranchState;
  };
}

export class ProductionRegisterError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const SITE_SECTION = 'PRODUCTION_REGISTER';
const KEY_PREFIX = 'PROD_REG_';

const ACTION_ALLOWED_ROLES: Record<ProductionRegisterActionType, string[]> = {
  CUTTING_START: ['CUTTING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'],
  CUTTING_COMPLETE: ['CUTTING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'],
  HANDOVER_INITIATE: ['CUTTING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'],
  HANDOVER_ACCEPT: ['STITCHING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'],
  HANDOVER_DISCREPANCY: ['STITCHING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'],
  STITCHING_START: ['STITCHING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'],
  STITCHING_COMPLETE: ['STITCHING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'],
  PHYSICAL_RETURN: ['STITCHING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'],
  RETURN_VERIFY: ['QC', 'DISPATCH', 'CUTTING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'],
  REWORK_REOPEN: ['QC', 'DISPATCH', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'],
  RESOLVE_DISCREPANCY: ['QC', 'DISPATCH', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'],
  AUTHORIZED_CORRECTION: ['QC', 'DISPATCH', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'],
  BRANCH_CONFIGURE: ['FRONT_DESK', 'CUTTING', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'],
  BRANCH_UPDATE: ['CUTTING', 'STITCHING', 'QC', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'],
  STAGE_UPDATE: ['FRONT_DESK', 'CUTTING', 'STITCHING', 'QC', 'DISPATCH', 'ACCOUNTS', 'BRANCH_MANAGER', 'OWNER', 'SUPER_ADMIN'],
};

export function toDateKey(isoOrDate?: string | Date | null): string {
  if (!isoOrDate) return '';
  if (typeof isoOrDate === 'string') {
    const m = isoOrDate.match(/^(\d{4}-\d{2}-\d{2})/);
    if (m) return m[1];
  }
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function createInitialState(orderId: string, createdAtIso: string): ProductionRegisterState {
  return {
    orderId,
    version: 1,
    cycle: 1,
    currentStage: 'PENDING_CUTTING',
    cuttingStatus: 'NOT_STARTED',
    cuttingStartedAt: null,
    cuttingCompletedAt: null,
    cuttingCompletedBy: null,
    piecesCut: null,
    cuttingRemarks: '',
    handoverAt: null,
    handedOverBy: null,
    piecesHandedOver: null,
    handoverAcceptanceStatus: 'NOT_HANDED_OVER',
    receivedByStitching: null,
    receivedByStitchingAt: null,
    stitchingStartedAt: null,
    stitchingStartedBy: null,
    stitchingCompletedAt: null,
    stitchingCompletedBy: null,
    physicalReturnAt: null,
    physicalReturnedBy: null,
    returnVerifiedAt: null,
    returnVerifiedBy: null,
    hasUnresolvedRework: false,
    hasUnresolvedDiscrepancy: false,
    discrepancyNotes: '',
    reworkReason: '',
    reworkCount: 0,
    reworkHistory: [],
    completedCycles: [],
    isArchived: false,
    archivedAt: null,
    archivedBy: null,
    totalProductionDurationMs: null,
    events: [],
    updatedAt: createdAtIso,
  };
}

function normalizeState(orderId: string, raw: any, fallbackIso: string): ProductionRegisterState {
  if (!raw || typeof raw !== 'object') {
    return createInitialState(orderId, fallbackIso);
  }
  const base = createInitialState(orderId, fallbackIso);
  return {
    ...base,
    ...raw,
    orderId,
    version: Number(raw.version || 1),
    cycle: Number(raw.cycle || 1),
    reworkCount: Number(raw.reworkCount || 0),
    reworkHistory: Array.isArray(raw.reworkHistory) ? raw.reworkHistory : [],
    completedCycles: Array.isArray(raw.completedCycles) ? raw.completedCycles : [],
    events: Array.isArray(raw.events) ? raw.events : [],
    isArchived: Boolean(raw.isArchived),
    hasUnresolvedRework: Boolean(raw.hasUnresolvedRework),
    hasUnresolvedDiscrepancy: Boolean(raw.hasUnresolvedDiscrepancy),
  };
}

function deriveGarmentInfo(ord: any): {
  garmentType: string;
  cuttingOrderType: 'BLOUSE' | 'KURTHI' | 'UNCLASSIFIED';
  garmentSummary: string;
  orderedQuantity: number;
} {
  const cuttingType =
    ord.cuttingOrderType === 'BLOUSE' || ord.cuttingOrderType === 'KURTHI'
      ? ord.cuttingOrderType
      : 'UNCLASSIFIED';

  const items = Array.isArray(ord.items) ? ord.items : [];
  let totalQty = 0;
  const parts: string[] = [];
  for (const it of items) {
    const qty = Number(it.quantity || 1);
    totalQty += qty;
    const label = String(it.itemName || it.category || 'Garment').trim();
    if (label) parts.push(`${label} x${qty}`);
  }

  if (totalQty === 0 && Array.isArray(ord.garmentSpecs) && ord.garmentSpecs.length > 0) {
    for (const sp of ord.garmentSpecs) {
      const qty = Number(sp.quantity || 1);
      totalQty += qty;
      const label = String(sp.category || 'Garment').trim();
      if (label) parts.push(`${label} x${qty}`);
    }
  }

  if (totalQty === 0) totalQty = 1;
  const summary = parts.length > 0 ? parts.join(', ') : cuttingType !== 'UNCLASSIFIED' ? cuttingType : 'Custom Garment';
  const garmentType =
    cuttingType !== 'UNCLASSIFIED'
      ? `${cuttingType}${parts.length > 0 ? ` (${parts[0]})` : ''}`
      : summary;

  return {
    garmentType,
    cuttingOrderType: cuttingType,
    garmentSummary: summary,
    orderedQuantity: totalQty,
  };
}

function getPendingSince(state: ProductionRegisterState, orderCreatedIso: string): string | null {
  if (state.isArchived) return null;
  switch (state.currentStage) {
    case 'PENDING_CUTTING':
      return orderCreatedIso;
    case 'CUTTING_IN_PROGRESS':
      return state.cuttingStartedAt || orderCreatedIso;
    case 'CUTTING_COMPLETED_AWAITING_HANDOVER':
      return state.cuttingCompletedAt || orderCreatedIso;
    case 'HANDOVER_AWAITING_STITCHING_ACCEPTANCE':
      return state.handoverAt || orderCreatedIso;
    case 'STITCHING_RECEIVED_NOT_STARTED':
      return state.receivedByStitchingAt || state.handoverAt || orderCreatedIso;
    case 'STITCHING_IN_PROGRESS':
      return state.stitchingStartedAt || state.receivedByStitchingAt || orderCreatedIso;
    case 'STITCHING_COMPLETED_AWAITING_RETURN':
      return state.stitchingCompletedAt || orderCreatedIso;
    case 'RETURNED_AWAITING_VERIFICATION':
      return state.physicalReturnAt || orderCreatedIso;
    case 'REWORK_REQUIRED':
      return state.reworkHistory.length > 0
        ? state.reworkHistory[state.reworkHistory.length - 1].reopenedAt
        : state.updatedAt || orderCreatedIso;
    default:
      return state.updatedAt || orderCreatedIso;
  }
}

function buildDefaultBranch(branchKey: WorkBranchKey, label: string): WorkBranchState {
  return {
    branchKey,
    label,
    required: false,
    status: 'NOT_REQUIRED',
    assignedEmployee: '',
    startedAt: null,
    completedAt: null,
    completedBy: null,
    quantity: null,
    remarks: '',
    history: [],
  };
}

function buildGarmentBranches(
  cuttingOrderType: 'BLOUSE' | 'KURTHI' | 'UNCLASSIFIED',
  rawBranches?: ProductionRegisterState['branches']
): HydratedProductionRegisterRecord['garmentBranches'] {
  if (cuttingOrderType === 'BLOUSE') {
    return {
      sareeFalls: rawBranches?.sareeFalls || buildDefaultBranch('SAREE_FALLS', 'Saree Falls'),
      blouseEmbroidery: rawBranches?.blouseEmbroidery || buildDefaultBranch('BLOUSE_EMBROIDERY', 'Blouse Embroidery'),
    };
  }
  if (cuttingOrderType === 'KURTHI') {
    return {
      bottoms: rawBranches?.bottoms || buildDefaultBranch('BOTTOMS', 'Bottoms'),
    };
  }
  return {};
}

function buildGarmentWorkflowStages(
  cuttingOrderType: 'BLOUSE' | 'KURTHI' | 'UNCLASSIFIED',
  rawProgress?: Record<string, WorkflowStageRecord>,
  createdIso?: string
): WorkflowStageRecord[] {
  if (cuttingOrderType === 'UNCLASSIFIED') return [];
  const defs = cuttingOrderType === 'BLOUSE' ? BLOUSE_WORKFLOW_STAGES : KURTHI_WORKFLOW_STAGES;
  return defs.map((def, idx) => {
    const saved = rawProgress?.[def.stageId];
    if (saved) return saved;
    const isFirst = idx === 0;
    return {
      index: def.index,
      stageId: def.stageId,
      name: def.name,
      status: isFirst ? 'COMPLETED' : idx === 1 ? 'IN_PROGRESS' : 'NOT_STARTED',
      assignedEmployee: '',
      startedAt: idx <= 1 ? createdIso || null : null,
      completedAt: isFirst ? createdIso || null : null,
      completedBy: isFirst ? 'SYSTEM_INIT' : null,
      remarks: '',
    };
  });
}

function areRequiredBranchesCompleted(
  cuttingOrderType: 'BLOUSE' | 'KURTHI' | 'UNCLASSIFIED',
  state: ProductionRegisterState
): { ok: boolean; pendingLabels: string[] } {
  const branches = buildGarmentBranches(cuttingOrderType, state.branches);
  const pendingLabels: string[] = [];
  for (const b of [branches.sareeFalls, branches.blouseEmbroidery, branches.bottoms]) {
    if (b && b.required && b.status !== 'COMPLETED') {
      pendingLabels.push(b.label);
    }
  }
  return { ok: pendingLabels.length === 0, pendingLabels };
}

export function hydrateRecord(ord: any, state: ProductionRegisterState, nowMs = Date.now()): HydratedProductionRegisterRecord {
  const { garmentType, cuttingOrderType, garmentSummary, orderedQuantity } = deriveGarmentInfo(ord);
  const createdIso = ord.createdAt instanceof Date ? ord.createdAt.toISOString() : String(ord.createdAt || new Date(nowMs).toISOString());
  const orderDate = ord.orderDateStr || toDateKey(createdIso);
  const dueDate = ord.dueDateStr || '';
  const pendingSince = getPendingSince(state, createdIso);
  const pendingDurationHours = pendingSince
    ? Math.max(0, Math.round(((nowMs - new Date(pendingSince).getTime()) / (1000 * 60 * 60)) * 10) / 10)
    : 0;

  const todayKey = new Date(nowMs).toISOString().slice(0, 10);
  const isDelayed = Boolean(!state.isArchived && dueDate && /^\d{4}-\d{2}-\d{2}$/.test(dueDate) && dueDate < todayKey);

  const finalProductionStatus = state.isArchived
    ? state.reworkCount > 0
      ? `COMPLETED_AFTER_REWORK (${state.reworkCount})`
      : 'VERIFIED_AND_ARCHIVED'
    : state.currentStage;

  const garmentBranches = buildGarmentBranches(cuttingOrderType, state.branches);
  const workflowStages = buildGarmentWorkflowStages(cuttingOrderType, state.stageProgress, createdIso);

  return {
    ...state,
    orderNumber: ord.billNumber || ord.id,
    customerName: ord.customerNameSnap || 'Walk-in Customer',
    customerPhone: ord.customerPhoneSnap || '',
    garmentType,
    cuttingOrderType,
    garmentSummary,
    orderDate,
    dueDate,
    branchId: ord.branchId || 'BR-001',
    orderedQuantity,
    erpOrderStatus: ord.status || 'NEW',
    isDelayed,
    pendingSince,
    pendingDurationHours,
    finalProductionStatus,
    workflowStages,
    garmentBranches,
  };
}

function canAutoArchive(state: ProductionRegisterState, cuttingOrderType: 'BLOUSE' | 'KURTHI' | 'UNCLASSIFIED' = 'UNCLASSIFIED'): boolean {
  const branchCheck = areRequiredBranchesCompleted(cuttingOrderType, state);
  return Boolean(
    state.cuttingCompletedAt &&
      state.handoverAcceptanceStatus === 'ACCEPTED' &&
      state.receivedByStitching &&
      state.stitchingCompletedAt &&
      state.physicalReturnAt &&
      state.returnVerifiedAt &&
      state.returnVerifiedBy &&
      !state.hasUnresolvedRework &&
      !state.hasUnresolvedDiscrepancy &&
      branchCheck.ok
  );
}

function tryAutoArchive(
  state: ProductionRegisterState,
  ordCreatedAt: Date,
  actorName: string,
  nowIso: string,
  dateKey: string,
  cuttingOrderType: 'BLOUSE' | 'KURTHI' | 'UNCLASSIFIED' = 'UNCLASSIFIED'
): void {
  if (state.isArchived || !canAutoArchive(state, cuttingOrderType)) return;
  const startMs = state.cuttingStartedAt ? new Date(state.cuttingStartedAt).getTime() : ordCreatedAt.getTime();
  const endMs = new Date(nowIso).getTime();
  state.isArchived = true;
  state.currentStage = 'ARCHIVED';
  state.archivedAt = nowIso;
  state.archivedBy = actorName;
  state.totalProductionDurationMs = Math.max(0, endMs - startMs);
  state.events.push({
    eventId: `EVT-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
    type: 'AUTO_ARCHIVED',
    cycle: state.cycle,
    timestamp: nowIso,
    dateKey,
    actorId: 'SYSTEM',
    actorName,
    actorRole: 'SYSTEM',
    details: {
      totalProductionDurationMs: state.totalProductionDurationMs,
    },
  });
}

function snapshotCycle(state: ProductionRegisterState): ProductionRegisterCycleSnapshot {
  return {
    cycle: state.cycle,
    cuttingStatus: state.cuttingStatus,
    cuttingStartedAt: state.cuttingStartedAt,
    cuttingCompletedAt: state.cuttingCompletedAt,
    cuttingCompletedBy: state.cuttingCompletedBy,
    piecesCut: state.piecesCut,
    cuttingRemarks: state.cuttingRemarks,
    handoverAt: state.handoverAt,
    handedOverBy: state.handedOverBy,
    piecesHandedOver: state.piecesHandedOver,
    handoverAcceptanceStatus: state.handoverAcceptanceStatus,
    receivedByStitching: state.receivedByStitching,
    receivedByStitchingAt: state.receivedByStitchingAt,
    stitchingStartedAt: state.stitchingStartedAt,
    stitchingStartedBy: state.stitchingStartedBy,
    stitchingCompletedAt: state.stitchingCompletedAt,
    stitchingCompletedBy: state.stitchingCompletedBy,
    physicalReturnAt: state.physicalReturnAt,
    physicalReturnedBy: state.physicalReturnedBy,
    returnVerifiedAt: state.returnVerifiedAt,
    returnVerifiedBy: state.returnVerifiedBy,
    archivedAt: state.archivedAt,
    archivedBy: state.archivedBy,
    totalProductionDurationMs: state.totalProductionDurationMs,
  };
}

function isTransientTxError(err: any): boolean {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  return (
    code === 'P2028' ||
    code === 'P2034' ||
    msg.includes('1213') ||
    msg.includes('Deadlock') ||
    msg.includes('Lock wait timeout')
  );
}

export interface ProductionActionInput {
  orderId: string;
  action: ProductionRegisterActionType;
  actor: AuthPayload;
  expectedVersion?: number;
  piecesCut?: number;
  cuttingRemarks?: string;
  piecesHandedOver?: number;
  reason?: string;
  discrepancyNotes?: string;
  targetStage?: 'PENDING_CUTTING' | 'STITCHING_RECEIVED_NOT_STARTED';
  correctionField?: 'piecesCut' | 'cuttingRemarks' | 'piecesHandedOver' | 'discrepancyNotes';
  correctionValue?: string | number;
  branchKey?: WorkBranchKey;
  required?: boolean;
  branchStatus?: WorkBranchStatus;
  quantity?: number;
  assignedEmployee?: string;
  remarks?: string;
  stageId?: string;
  stageStatus?: StageProgressStatus;
}

export async function applyProductionRegisterAction(input: ProductionActionInput): Promise<HydratedProductionRegisterRecord> {
  const prisma = getPrisma();
  const { orderId, action, actor } = input;

  const allowedRoles = ACTION_ALLOWED_ROLES[action];
  if (!allowedRoles || !allowedRoles.includes(actor.role)) {
    throw new ProductionRegisterError(403, 'FORBIDDEN_ACTION', `Role ${actor.role} is not permitted to perform ${action}.`);
  }

  const ord = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true, garmentSpecs: true },
  });
  if (!ord) {
    throw new ProductionRegisterError(404, 'ORDER_NOT_FOUND', `Order ${orderId} not found.`);
  }

  const key = `${KEY_PREFIX}${orderId}`;
  const createdIso = ord.createdAt instanceof Date ? ord.createdAt.toISOString() : new Date().toISOString();
  const initialJson = JSON.stringify(createInitialState(orderId, createdIso));

  // Pre-insert row outside transaction to prevent InnoDB gap-lock deadlocks
  await prisma.$executeRaw`
    INSERT IGNORE INTO site_contents (\`key\`, section, title, subtitle, body, data_json, is_published, updated_by, created_at, updated_at)
    VALUES (${key}, ${SITE_SECTION}, ${`Production Register ${orderId}`}, '', '', ${initialJson}, true, ${actor.fullName || actor.username}, NOW(), NOW())
  `;

  let lastErr: any;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const updatedState = await prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<Array<{ key: string; data_json: any }>>`
          SELECT \`key\`, data_json FROM site_contents WHERE \`key\` = ${key} FOR UPDATE
        `;
        const row = rows[0];
        const rawJson = typeof row?.data_json === 'string' ? JSON.parse(row.data_json) : row?.data_json;
        const state = normalizeState(orderId, rawJson, createdIso);

        if (input.expectedVersion !== undefined && Number(input.expectedVersion) !== state.version) {
          throw new ProductionRegisterError(
            409,
            'CONFLICT',
            `Order ${orderId} was updated by another device (expected v${input.expectedVersion}, current v${state.version}). Please refresh.`
          );
        }

        const now = new Date();
        const nowIso = now.toISOString();
        const dateKey = nowIso.slice(0, 10);
        const actorName = actor.fullName || actor.username;

        const recordEvent = (type: ProductionRegisterEvent['type'], details: Record<string, any> = {}) => {
          state.events.push({
            eventId: `EVT-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
            type,
            cycle: state.cycle,
            timestamp: nowIso,
            dateKey,
            actorId: actor.userId,
            actorName,
            actorRole: actor.role,
            details,
          });
        };

        switch (action) {
          case 'CUTTING_START': {
            if (state.isArchived) {
              throw new ProductionRegisterError(409, 'ALREADY_ARCHIVED', 'Order is already archived. Reopen for rework first.');
            }
            if (state.cuttingStartedAt && state.cuttingStatus !== 'NOT_STARTED') {
              throw new ProductionRegisterError(409, 'DUPLICATE_CUTTING_START', 'Cutting has already been started for this cycle.');
            }
            state.cuttingStatus = 'IN_PROGRESS';
            state.cuttingStartedAt = nowIso;
            state.currentStage = 'CUTTING_IN_PROGRESS';
            state.hasUnresolvedRework = false;
            recordEvent('CUTTING_START');
            break;
          }

          case 'CUTTING_COMPLETE': {
            if (state.isArchived) {
              throw new ProductionRegisterError(409, 'ALREADY_ARCHIVED', 'Order is already archived.');
            }
            if (state.cuttingCompletedAt) {
              throw new ProductionRegisterError(409, 'DUPLICATE_CUTTING_COMPLETE', 'Cutting completion has already been recorded for this cycle.');
            }
            const pieces = Number(input.piecesCut);
            if (!Number.isFinite(pieces) || pieces <= 0) {
              throw new ProductionRegisterError(400, 'INVALID_PIECES_CUT', 'Pieces cut must be a positive number.');
            }
            if (!state.cuttingStartedAt) {
              state.cuttingStartedAt = nowIso;
            }
            state.cuttingStatus = 'COMPLETED';
            state.cuttingCompletedAt = nowIso;
            state.cuttingCompletedBy = actorName;
            state.piecesCut = Math.floor(pieces);
            if (typeof input.cuttingRemarks === 'string') {
              state.cuttingRemarks = input.cuttingRemarks.trim().slice(0, 500);
            }
            state.currentStage = 'CUTTING_COMPLETED_AWAITING_HANDOVER';
            state.hasUnresolvedRework = false;
            recordEvent('CUTTING_COMPLETE', {
              piecesCut: state.piecesCut,
              remarks: state.cuttingRemarks,
            });
            break;
          }

          case 'HANDOVER_INITIATE': {
            if (state.isArchived) {
              throw new ProductionRegisterError(409, 'ALREADY_ARCHIVED', 'Order is already archived.');
            }
            if (!state.cuttingCompletedAt) {
              throw new ProductionRegisterError(400, 'CUTTING_NOT_COMPLETED', 'Cutting must be completed before handover.');
            }
            const gType = (ord.cuttingOrderType === 'BLOUSE' || ord.cuttingOrderType === 'KURTHI'
              ? ord.cuttingOrderType
              : 'UNCLASSIFIED') as 'BLOUSE' | 'KURTHI' | 'UNCLASSIFIED';
            const branchCheck = areRequiredBranchesCompleted(gType, state);
            if (!branchCheck.ok) {
              throw new ProductionRegisterError(
                400,
                'BRANCH_INCOMPLETE',
                `Cannot hand over to Stitching until required work branch(es) complete: ${branchCheck.pendingLabels.join(', ')}.`
              );
            }
            if (state.handoverAt && state.handoverAcceptanceStatus !== 'DISCREPANCY') {
              throw new ProductionRegisterError(409, 'DUPLICATE_HANDOVER', 'Handover has already been initiated for this cycle.');
            }
            const maxPieces = state.piecesCut || 1;
            const qty = input.piecesHandedOver !== undefined ? Math.floor(Number(input.piecesHandedOver)) : maxPieces;
            if (!Number.isFinite(qty) || qty <= 0 || qty > maxPieces) {
              throw new ProductionRegisterError(
                400,
                'INVALID_HANDOVER_QTY',
                `Handover quantity must be between 1 and ${maxPieces}.`
              );
            }
            state.handoverAt = nowIso;
            state.handedOverBy = actorName;
            state.piecesHandedOver = qty;
            state.handoverAcceptanceStatus = 'PENDING_ACCEPTANCE';
            state.currentStage = 'HANDOVER_AWAITING_STITCHING_ACCEPTANCE';
            recordEvent('HANDOVER_INITIATE', {
              piecesHandedOver: qty,
              partial: qty < maxPieces,
            });
            break;
          }

          case 'HANDOVER_ACCEPT': {
            if (state.isArchived) {
              throw new ProductionRegisterError(409, 'ALREADY_ARCHIVED', 'Order is already archived.');
            }
            if (!state.handoverAt) {
              throw new ProductionRegisterError(400, 'HANDOVER_NOT_INITIATED', 'Cutting handover must be initiated before stitching can accept.');
            }
            if (state.handoverAcceptanceStatus === 'ACCEPTED') {
              throw new ProductionRegisterError(409, 'DUPLICATE_ACCEPTANCE', 'Stitching receipt has already been confirmed.');
            }
            state.handoverAcceptanceStatus = 'ACCEPTED';
            state.receivedByStitching = actorName;
            state.receivedByStitchingAt = nowIso;
            state.currentStage = 'STITCHING_RECEIVED_NOT_STARTED';
            recordEvent('HANDOVER_ACCEPT', { piecesHandedOver: state.piecesHandedOver });
            break;
          }

          case 'HANDOVER_DISCREPANCY': {
            if (state.isArchived) {
              throw new ProductionRegisterError(409, 'ALREADY_ARCHIVED', 'Order is already archived.');
            }
            if (!state.handoverAt) {
              throw new ProductionRegisterError(400, 'HANDOVER_NOT_INITIATED', 'Handover must be initiated before reporting a discrepancy.');
            }
            const note = String(input.discrepancyNotes || input.reason || '').trim();
            if (!note) {
              throw new ProductionRegisterError(400, 'DISCREPANCY_NOTE_REQUIRED', 'Please describe the discrepancy or missing pieces.');
            }
            state.handoverAcceptanceStatus = 'DISCREPANCY';
            state.hasUnresolvedDiscrepancy = true;
            state.discrepancyNotes = note.slice(0, 500);
            state.currentStage = 'REWORK_REQUIRED';
            recordEvent('HANDOVER_DISCREPANCY', { notes: state.discrepancyNotes });
            break;
          }

          case 'STITCHING_START': {
            if (state.isArchived) {
              throw new ProductionRegisterError(409, 'ALREADY_ARCHIVED', 'Order is already archived.');
            }
            if (state.handoverAcceptanceStatus !== 'ACCEPTED') {
              throw new ProductionRegisterError(400, 'HANDOVER_NOT_ACCEPTED', 'Stitching must confirm handover receipt before starting stitching.');
            }
            if (state.stitchingStartedAt) {
              throw new ProductionRegisterError(409, 'DUPLICATE_STITCHING_START', 'Stitching has already started for this cycle.');
            }
            state.stitchingStartedAt = nowIso;
            state.stitchingStartedBy = actorName;
            state.currentStage = 'STITCHING_IN_PROGRESS';
            recordEvent('STITCHING_START');
            break;
          }

          case 'STITCHING_COMPLETE': {
            if (state.isArchived) {
              throw new ProductionRegisterError(409, 'ALREADY_ARCHIVED', 'Order is already archived.');
            }
            if (state.handoverAcceptanceStatus !== 'ACCEPTED') {
              throw new ProductionRegisterError(400, 'HANDOVER_NOT_ACCEPTED', 'Handover must be accepted before completing stitching.');
            }
            if (state.stitchingCompletedAt) {
              throw new ProductionRegisterError(409, 'DUPLICATE_STITCHING_COMPLETE', 'Stitching completion has already been recorded.');
            }
            if (!state.stitchingStartedAt) {
              state.stitchingStartedAt = nowIso;
              state.stitchingStartedBy = actorName;
            }
            state.stitchingCompletedAt = nowIso;
            state.stitchingCompletedBy = actorName;
            state.currentStage = 'STITCHING_COMPLETED_AWAITING_RETURN';
            recordEvent('STITCHING_COMPLETE');
            break;
          }

          case 'PHYSICAL_RETURN': {
            if (state.isArchived) {
              throw new ProductionRegisterError(409, 'ALREADY_ARCHIVED', 'Order is already archived.');
            }
            if (!state.stitchingCompletedAt) {
              throw new ProductionRegisterError(400, 'STITCHING_NOT_COMPLETED', 'Stitching must be completed before recording physical return.');
            }
            if (state.physicalReturnAt) {
              throw new ProductionRegisterError(409, 'DUPLICATE_PHYSICAL_RETURN', 'Physical return has already been recorded.');
            }
            state.physicalReturnAt = nowIso;
            state.physicalReturnedBy = actorName;
            state.currentStage = 'RETURNED_AWAITING_VERIFICATION';
            recordEvent('PHYSICAL_RETURN');
            break;
          }

          case 'RETURN_VERIFY': {
            if (state.isArchived) {
              throw new ProductionRegisterError(409, 'ALREADY_ARCHIVED', 'Order is already archived.');
            }
            if (!state.physicalReturnAt) {
              throw new ProductionRegisterError(400, 'PHYSICAL_RETURN_REQUIRED', 'Physical garment return must be recorded before verification.');
            }
            if (state.returnVerifiedAt) {
              throw new ProductionRegisterError(409, 'DUPLICATE_VERIFICATION', 'Return verification has already been recorded.');
            }
            state.returnVerifiedAt = nowIso;
            state.returnVerifiedBy = actorName;
            recordEvent('RETURN_VERIFY');
            const gTypeVerify = (ord.cuttingOrderType === 'BLOUSE' || ord.cuttingOrderType === 'KURTHI'
              ? ord.cuttingOrderType
              : 'UNCLASSIFIED') as 'BLOUSE' | 'KURTHI' | 'UNCLASSIFIED';
            tryAutoArchive(state, ord.createdAt, actorName, nowIso, dateKey, gTypeVerify);
            break;
          }

          case 'RESOLVE_DISCREPANCY': {
            if (!state.hasUnresolvedDiscrepancy && !state.hasUnresolvedRework) {
              throw new ProductionRegisterError(400, 'NO_OPEN_DISCREPANCY', 'There is no open discrepancy or rework flag to resolve.');
            }
            const note = String(input.reason || input.discrepancyNotes || 'Resolved').trim();
            state.hasUnresolvedDiscrepancy = false;
            state.hasUnresolvedRework = false;
            state.discrepancyNotes = note.slice(0, 500);
            if (state.handoverAcceptanceStatus === 'DISCREPANCY') {
              state.handoverAcceptanceStatus = state.receivedByStitching ? 'ACCEPTED' : 'PENDING_ACCEPTANCE';
            }
            if (!state.isArchived) {
              if (state.returnVerifiedAt) {
                const gTypeRes = (ord.cuttingOrderType === 'BLOUSE' || ord.cuttingOrderType === 'KURTHI'
                  ? ord.cuttingOrderType
                  : 'UNCLASSIFIED') as 'BLOUSE' | 'KURTHI' | 'UNCLASSIFIED';
                tryAutoArchive(state, ord.createdAt, actorName, nowIso, dateKey, gTypeRes);
              } else if (state.physicalReturnAt) {
                state.currentStage = 'RETURNED_AWAITING_VERIFICATION';
              } else if (state.stitchingCompletedAt) {
                state.currentStage = 'STITCHING_COMPLETED_AWAITING_RETURN';
              } else if (state.stitchingStartedAt) {
                state.currentStage = 'STITCHING_IN_PROGRESS';
              } else if (state.receivedByStitching) {
                state.currentStage = 'STITCHING_RECEIVED_NOT_STARTED';
              } else if (state.handoverAt) {
                state.currentStage = 'HANDOVER_AWAITING_STITCHING_ACCEPTANCE';
              } else if (state.cuttingCompletedAt) {
                state.currentStage = 'CUTTING_COMPLETED_AWAITING_HANDOVER';
              } else {
                state.currentStage = 'PENDING_CUTTING';
              }
            }
            recordEvent('RESOLVE_DISCREPANCY', { notes: state.discrepancyNotes });
            break;
          }

          case 'REWORK_REOPEN': {
            const reason = String(input.reason || '').trim();
            if (!reason) {
              throw new ProductionRegisterError(400, 'REWORK_REASON_REQUIRED', 'A rework reason is required to reopen production.');
            }
            const targetStage: 'PENDING_CUTTING' | 'STITCHING_RECEIVED_NOT_STARTED' =
              input.targetStage === 'PENDING_CUTTING' ? 'PENDING_CUTTING' : 'STITCHING_RECEIVED_NOT_STARTED';

            state.completedCycles.push(snapshotCycle(state));
            state.cycle += 1;
            state.isArchived = false;
            state.archivedAt = null;
            state.archivedBy = null;
            state.totalProductionDurationMs = null;
            state.hasUnresolvedRework = true;
            state.reworkReason = reason.slice(0, 500);
            state.reworkCount += 1;
            state.reworkHistory.push({
              cycle: state.cycle,
              reopenedAt: nowIso,
              reopenedBy: actorName,
              reopenedByRole: actor.role,
              reason: state.reworkReason,
              targetStage,
            });

            if (targetStage === 'PENDING_CUTTING') {
              state.cuttingStatus = 'NOT_STARTED';
              state.cuttingStartedAt = null;
              state.cuttingCompletedAt = null;
              state.cuttingCompletedBy = null;
              state.piecesCut = null;
              state.handoverAt = null;
              state.handedOverBy = null;
              state.piecesHandedOver = null;
              state.handoverAcceptanceStatus = 'NOT_HANDED_OVER';
              state.receivedByStitching = null;
              state.receivedByStitchingAt = null;
              state.stitchingStartedAt = null;
              state.stitchingStartedBy = null;
              state.stitchingCompletedAt = null;
              state.stitchingCompletedBy = null;
              state.physicalReturnAt = null;
              state.physicalReturnedBy = null;
              state.returnVerifiedAt = null;
              state.returnVerifiedBy = null;
            } else {
              // Reopen at stitching while keeping cutting & handover reference intact for the new cycle
              state.stitchingStartedAt = null;
              state.stitchingStartedBy = null;
              state.stitchingCompletedAt = null;
              state.stitchingCompletedBy = null;
              state.physicalReturnAt = null;
              state.physicalReturnedBy = null;
              state.returnVerifiedAt = null;
              state.returnVerifiedBy = null;
            }
            state.currentStage = 'REWORK_REQUIRED';
            recordEvent('REWORK_REOPEN', { reason: state.reworkReason, targetStage });
            break;
          }

          case 'AUTHORIZED_CORRECTION': {
            const reason = String(input.reason || '').trim();
            if (!reason || !input.correctionField || input.correctionValue === undefined) {
              throw new ProductionRegisterError(400, 'CORRECTION_INPUT_REQUIRED', 'Field, new value, and reason are required for authorized correction.');
            }
            const field = input.correctionField;
            const prevValue = (state as any)[field];
            if (field === 'piecesCut' || field === 'piecesHandedOver') {
              const num = Math.floor(Number(input.correctionValue));
              if (!Number.isFinite(num) || num <= 0) {
                throw new ProductionRegisterError(400, 'INVALID_CORRECTION_VALUE', 'Quantity must be a positive integer.');
              }
              (state as any)[field] = num;
            } else {
              (state as any)[field] = String(input.correctionValue).trim().slice(0, 500);
            }
            recordEvent('AUTHORIZED_CORRECTION', {
              field,
              previousValue: prevValue,
              newValue: (state as any)[field],
              reason,
            });
            break;
          }

          case 'BRANCH_CONFIGURE': {
            const gType =
              ord.cuttingOrderType === 'BLOUSE' || ord.cuttingOrderType === 'KURTHI'
                ? ord.cuttingOrderType
                : 'UNCLASSIFIED';
            if (gType === 'UNCLASSIFIED') {
              throw new ProductionRegisterError(
                400,
                'CLASSIFICATION_REQUIRED',
                'Order must be classified as BLOUSE or KURTHI before configuring work branches.'
              );
            }
            const bKey = input.branchKey;
            if (!bKey) {
              throw new ProductionRegisterError(400, 'BRANCH_KEY_REQUIRED', 'branchKey is required.');
            }
            if (gType === 'BLOUSE' && bKey === 'BOTTOMS') {
              throw new ProductionRegisterError(400, 'INVALID_BRANCH_FOR_GARMENT', 'Bottoms branch is only valid for KURTHI orders.');
            }
            if (gType === 'KURTHI' && (bKey === 'SAREE_FALLS' || bKey === 'BLOUSE_EMBROIDERY')) {
              throw new ProductionRegisterError(
                400,
                'INVALID_BRANCH_FOR_GARMENT',
                `${bKey} branch is only valid for BLOUSE orders.`
              );
            }

            if (!state.branches) state.branches = {};
            const propName =
              bKey === 'SAREE_FALLS'
                ? 'sareeFalls'
                : bKey === 'BLOUSE_EMBROIDERY'
                ? 'blouseEmbroidery'
                : 'bottoms';
            const label =
              bKey === 'SAREE_FALLS'
                ? 'Saree Falls'
                : bKey === 'BLOUSE_EMBROIDERY'
                ? 'Blouse Embroidery'
                : 'Bottoms';
            const cur = state.branches[propName] || buildDefaultBranch(bKey, label);
            const prevStatus = cur.status;
            const req = Boolean(input.required);
            cur.required = req;
            cur.status = req ? (cur.status === 'NOT_REQUIRED' ? 'PENDING' : cur.status) : 'NOT_REQUIRED';
            if (input.assignedEmployee !== undefined) cur.assignedEmployee = String(input.assignedEmployee).trim();
            if (input.quantity !== undefined) cur.quantity = Math.max(1, Math.floor(Number(input.quantity)));
            if (input.remarks !== undefined) cur.remarks = String(input.remarks).trim().slice(0, 300);
            cur.history.push({
              timestamp: nowIso,
              actorName,
              actorRole: actor.role,
              previousStatus: prevStatus,
              newStatus: cur.status,
              quantity: cur.quantity,
              remarks: cur.remarks || (req ? 'Marked Required' : 'Marked Not Required'),
            });
            state.branches[propName] = cur;
            recordEvent('BRANCH_CONFIGURE', { branchKey: bKey, required: req, status: cur.status });
            break;
          }

          case 'BRANCH_UPDATE': {
            const gType =
              ord.cuttingOrderType === 'BLOUSE' || ord.cuttingOrderType === 'KURTHI'
                ? ord.cuttingOrderType
                : 'UNCLASSIFIED';
            if (gType === 'UNCLASSIFIED') {
              throw new ProductionRegisterError(400, 'CLASSIFICATION_REQUIRED', 'Order must be classified as BLOUSE or KURTHI.');
            }
            const bKey = input.branchKey;
            const nextStatus = input.branchStatus;
            if (!bKey || !nextStatus) {
              throw new ProductionRegisterError(400, 'BRANCH_INPUT_REQUIRED', 'branchKey and branchStatus are required.');
            }
            if (gType === 'BLOUSE' && bKey === 'BOTTOMS') {
              throw new ProductionRegisterError(400, 'INVALID_BRANCH_FOR_GARMENT', 'Bottoms branch is not valid for BLOUSE.');
            }
            if (gType === 'KURTHI' && (bKey === 'SAREE_FALLS' || bKey === 'BLOUSE_EMBROIDERY')) {
              throw new ProductionRegisterError(400, 'INVALID_BRANCH_FOR_GARMENT', `${bKey} is not valid for KURTHI.`);
            }
            if (!state.branches) state.branches = {};
            const propName =
              bKey === 'SAREE_FALLS'
                ? 'sareeFalls'
                : bKey === 'BLOUSE_EMBROIDERY'
                ? 'blouseEmbroidery'
                : 'bottoms';
            const label =
              bKey === 'SAREE_FALLS'
                ? 'Saree Falls'
                : bKey === 'BLOUSE_EMBROIDERY'
                ? 'Blouse Embroidery'
                : 'Bottoms';
            const cur = state.branches[propName] || buildDefaultBranch(bKey, label);
            if (!cur.required && nextStatus !== 'NOT_REQUIRED') {
              cur.required = true;
            }
            if (cur.status === 'COMPLETED' && nextStatus === 'COMPLETED') {
              throw new ProductionRegisterError(409, 'DUPLICATE_BRANCH_COMPLETE', `${label} is already marked COMPLETED.`);
            }
            const prevStatus = cur.status;
            cur.status = nextStatus;
            if (nextStatus === 'IN_PROGRESS' && !cur.startedAt) cur.startedAt = nowIso;
            if (nextStatus === 'COMPLETED') {
              if (!cur.startedAt) cur.startedAt = nowIso;
              cur.completedAt = nowIso;
              cur.completedBy = actorName;
            }
            if (input.assignedEmployee !== undefined) cur.assignedEmployee = String(input.assignedEmployee).trim();
            else if (!cur.assignedEmployee) cur.assignedEmployee = actorName;
            if (input.quantity !== undefined) cur.quantity = Math.max(1, Math.floor(Number(input.quantity)));
            if (input.remarks !== undefined) cur.remarks = String(input.remarks).trim().slice(0, 300);

            cur.history.push({
              timestamp: nowIso,
              actorName,
              actorRole: actor.role,
              previousStatus: prevStatus,
              newStatus: nextStatus,
              quantity: cur.quantity,
              remarks: cur.remarks,
            });
            state.branches[propName] = cur;
            // Saree Falls, Embroidery & Bottoms updates remain internal (no customer WhatsApp sent)
            recordEvent('BRANCH_UPDATE', {
              branchKey: bKey,
              previousStatus: prevStatus,
              newStatus: nextStatus,
              quantity: cur.quantity,
              internalOnly: true,
            });
            break;
          }

          case 'STAGE_UPDATE': {
            const gType =
              ord.cuttingOrderType === 'BLOUSE' || ord.cuttingOrderType === 'KURTHI'
                ? ord.cuttingOrderType
                : 'UNCLASSIFIED';
            if (gType === 'UNCLASSIFIED') {
              throw new ProductionRegisterError(
                400,
                'CLASSIFICATION_REQUIRED',
                'Order must be classified as BLOUSE or KURTHI before updating garment workflow stages.'
              );
            }
            const stageId = String(input.stageId || '').trim();
            const nextStatus = input.stageStatus || 'COMPLETED';
            const defs = gType === 'BLOUSE' ? BLOUSE_WORKFLOW_STAGES : KURTHI_WORKFLOW_STAGES;
            const defIdx = defs.findIndex((d) => d.stageId === stageId);
            if (defIdx < 0) {
              throw new ProductionRegisterError(
                400,
                'INVALID_STAGE_FOR_GARMENT',
                `Stage ${stageId} does not belong to ${gType} workflow.`
              );
            }
            const def = defs[defIdx];
            if (!def.allowedRoles.includes(actor.role)) {
              throw new ProductionRegisterError(
                403,
                'FORBIDDEN_STAGE_ROLE',
                `Role ${actor.role} is not permitted to update ${def.name}.`
              );
            }

            if (!state.stageProgress) state.stageProgress = {};
            const hydratedStages = buildGarmentWorkflowStages(gType, state.stageProgress, createdIso);
            for (const hs of hydratedStages) {
              state.stageProgress[hs.stageId] = hs;
            }

            const curStage = state.stageProgress[stageId];
            if (curStage.status === 'COMPLETED' && nextStatus === 'COMPLETED') {
              throw new ProductionRegisterError(409, 'DUPLICATE_STAGE_COMPLETE', `Stage ${def.name} is already COMPLETED.`);
            }

            // Enforce branch completion before closing Segregation (BLOUSE) or Folding (KURTHI)
            if (
              nextStatus === 'COMPLETED' &&
              ((gType === 'BLOUSE' && stageId === 'SEGREGATION') || (gType === 'KURTHI' && stageId === 'FOLDING'))
            ) {
              const branchCheck = areRequiredBranchesCompleted(gType, state);
              if (!branchCheck.ok) {
                throw new ProductionRegisterError(
                  400,
                  'BRANCH_INCOMPLETE',
                  `Cannot complete ${def.name} until required branch(es) finish: ${branchCheck.pendingLabels.join(', ')}.`
                );
              }
            }

            const prevStatus = curStage.status;
            curStage.status = nextStatus;
            if (nextStatus === 'IN_PROGRESS' && !curStage.startedAt) curStage.startedAt = nowIso;
            if (nextStatus === 'COMPLETED') {
              if (!curStage.startedAt) curStage.startedAt = nowIso;
              curStage.completedAt = nowIso;
              curStage.completedBy = actorName;
              const nextDef = defs[defIdx + 1];
              if (nextDef && state.stageProgress[nextDef.stageId]?.status === 'NOT_STARTED') {
                state.stageProgress[nextDef.stageId].status = 'IN_PROGRESS';
                state.stageProgress[nextDef.stageId].startedAt = nowIso;
              }
            }
            if (input.assignedEmployee !== undefined) curStage.assignedEmployee = String(input.assignedEmployee).trim();
            else if (!curStage.assignedEmployee) curStage.assignedEmployee = actorName;
            if (input.remarks !== undefined) curStage.remarks = String(input.remarks).trim().slice(0, 300);

            if (nextStatus === 'COMPLETED' && def.whatsappMilestone) {
              if (!Array.isArray(state.whatsappMilestonesTriggered)) state.whatsappMilestonesTriggered = [];
              if (!state.whatsappMilestonesTriggered.includes(def.stageId)) {
                state.whatsappMilestonesTriggered.push(def.stageId);
              }
            }

            recordEvent('STAGE_UPDATE', {
              garmentType: gType,
              stageId,
              stageName: def.name,
              previousStatus: prevStatus,
              newStatus: nextStatus,
              whatsappMilestone: nextStatus === 'COMPLETED' ? def.whatsappMilestone || null : null,
            });
            break;
          }
        }

        state.version += 1;
        state.updatedAt = nowIso;

        await tx.$executeRaw`
          UPDATE site_contents
          SET data_json = ${JSON.stringify(state)}, updated_by = ${actorName}, updated_at = NOW()
          WHERE \`key\` = ${key}
        `;

        const staffRecord = actor.userId
          ? await tx.staffUser.findUnique({ where: { userId: actor.userId }, select: { userId: true } })
          : null;

        await tx.activityLog.create({
          data: {
            actorId: staffRecord ? actor.userId : null,
            actorName,
            actorRole: actor.role,
            branchId: ord.branchId || 'BR-001',
            entityType: 'PRODUCTION_REGISTER',
            entityId: orderId,
            action,
            detailsJson: {
              cycle: state.cycle,
              stage: state.currentStage,
              isArchived: state.isArchived,
              version: state.version,
            },
          },
        });

        return state;
      }, { maxWait: 20000, timeout: 25000 });

      return hydrateRecord(ord, updatedState);
    } catch (err: any) {
      if (err instanceof ProductionRegisterError) throw err;
      lastErr = err;
      if (isTransientTxError(err) && attempt < 3) {
        await new Promise((r) => setTimeout(r, 80 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

export interface RegisterSummaryFilters {
  date?: string;
  garmentType?: string;
  employee?: string;
  q?: string;
  status?: string;
  branchIds?: string[];
  allBranches?: boolean;
}

export async function getProductionRegisterOrderDetail(orderId: string): Promise<HydratedProductionRegisterRecord> {
  const prisma = getPrisma();
  const ord = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true, garmentSpecs: true },
  });
  if (!ord) {
    throw new ProductionRegisterError(404, 'ORDER_NOT_FOUND', `Order ${orderId} not found.`);
  }
  const key = `${KEY_PREFIX}${orderId}`;
  const row = await prisma.siteContent.findUnique({ where: { key } });
  const createdIso = ord.createdAt instanceof Date ? ord.createdAt.toISOString() : new Date().toISOString();
  const state = normalizeState(orderId, row?.dataJson, createdIso);
  return hydrateRecord(ord, state);
}

export async function buildProductionRegisterSummary(filters: RegisterSummaryFilters) {
  const prisma = getPrisma();
  const targetDate = filters.date && /^\d{4}-\d{2}-\d{2}$/.test(filters.date)
    ? filters.date
    : new Date().toISOString().slice(0, 10);

  const orderWhere: any = {};
  if (!filters.allBranches && Array.isArray(filters.branchIds) && filters.branchIds.length > 0) {
    orderWhere.branchId = { in: filters.branchIds };
  }

  const [orders, regRows] = await Promise.all([
    prisma.order.findMany({
      where: orderWhere,
      include: { items: true, garmentSpecs: true },
      orderBy: { createdAt: 'desc' },
      take: 300,
    }),
    prisma.siteContent.findMany({
      where: { section: SITE_SECTION },
    }),
  ]);

  const stateMap = new Map<string, ProductionRegisterState>();
  for (const r of regRows) {
    const oid = r.key.replace(/^PROD_REG_/, '');
    stateMap.set(oid, normalizeState(oid, r.dataJson, r.createdAt.toISOString()));
  }

  const allHydrated = orders.map((ord) => {
    const createdIso = ord.createdAt instanceof Date ? ord.createdAt.toISOString() : new Date().toISOString();
    const state = stateMap.get(ord.id) || createInitialState(ord.id, createdIso);
    return hydrateRecord(ord, state);
  });

  // Event-based Daily Overview calculations for `targetDate`
  let cuttingReceivedToday = 0;
  let cuttingCompletedToday = 0;
  let blouseCutToday = 0;
  let kurthiCutToday = 0;
  let cuttingInProgress = 0;
  let handedOverToday = 0;
  let stitchingReceivedToday = 0;
  let stitchingStartedToday = 0;
  let stitchingCompletedToday = 0;
  let physicallyReturnedToday = 0;
  let archivedToday = 0;
  let openingPendingCutting = 0;
  let openingPendingStitching = 0;
  let closingPendingCutting = 0;
  let closingPendingStitching = 0;

  for (const rec of allHydrated) {
    const orderCreatedKey = toDateKey(rec.orderDate);
    if (orderCreatedKey === targetDate) {
      cuttingReceivedToday += 1;
    }
    if (!rec.isArchived && rec.cuttingStatus === 'IN_PROGRESS') {
      cuttingInProgress += 1;
    }

    const firstCuttingCompletedKey = toDateKey(
      rec.events.find((e) => e.type === 'CUTTING_COMPLETE')?.dateKey || rec.cuttingCompletedAt
    );
    if (orderCreatedKey && orderCreatedKey < targetDate && (!firstCuttingCompletedKey || firstCuttingCompletedKey >= targetDate)) {
      openingPendingCutting += 1;
    }

    // Closing pending as of targetDate
    const wasCreatedOnOrBefore = !orderCreatedKey || orderCreatedKey <= targetDate;
    const isCuttingDoneOnOrBefore = Boolean(firstCuttingCompletedKey && firstCuttingCompletedKey <= targetDate);
    if (wasCreatedOnOrBefore && !isCuttingDoneOnOrBefore && !rec.isArchived) {
      closingPendingCutting += 1;
    }

    const acceptedKey = toDateKey(rec.events.find((e) => e.type === 'HANDOVER_ACCEPT')?.dateKey || rec.receivedByStitchingAt);
    const stitchDoneKey = toDateKey(rec.events.find((e) => e.type === 'STITCHING_COMPLETE')?.dateKey || rec.stitchingCompletedAt);
    if (acceptedKey && acceptedKey < targetDate && (!stitchDoneKey || stitchDoneKey >= targetDate)) {
      openingPendingStitching += 1;
    }
    if (acceptedKey && acceptedKey <= targetDate && (!stitchDoneKey || stitchDoneKey > targetDate) && !rec.isArchived) {
      closingPendingStitching += 1;
    }

    for (const evt of rec.events) {
      if (evt.dateKey !== targetDate) continue;
      if (evt.type === 'CUTTING_COMPLETE') {
        cuttingCompletedToday += 1;
        if (rec.cuttingOrderType === 'BLOUSE') blouseCutToday += 1;
        else if (rec.cuttingOrderType === 'KURTHI') kurthiCutToday += 1;
      }
      if (evt.type === 'HANDOVER_INITIATE') handedOverToday += 1;
      if (evt.type === 'HANDOVER_ACCEPT') stitchingReceivedToday += 1;
      if (evt.type === 'STITCHING_START') stitchingStartedToday += 1;
      if (evt.type === 'STITCHING_COMPLETE') stitchingCompletedToday += 1;
      if (evt.type === 'PHYSICAL_RETURN') physicallyReturnedToday += 1;
      if (evt.type === 'AUTO_ARCHIVED') archivedToday += 1;
    }
  }

  // Employee report built strictly from event history + active workload
  const empMap = new Map<
    string,
    {
      employeeName: string;
      cuttingCompleted: number;
      piecesCutTotal: number;
      sareeFallsCompleted: number;
      embroideryCompleted: number;
      bottomsCompleted: number;
      handovers: number;
      stitchingReceived: number;
      stitchingCompleted: number;
      returnsVerified: number;
      pendingWorkload: number;
      reworkRecords: number;
    }
  >();

  const ensureEmp = (name: string) => {
    const clean = name.trim();
    if (!clean) return null;
    let entry = empMap.get(clean);
    if (!entry) {
      entry = {
        employeeName: clean,
        cuttingCompleted: 0,
        piecesCutTotal: 0,
        sareeFallsCompleted: 0,
        embroideryCompleted: 0,
        bottomsCompleted: 0,
        handovers: 0,
        stitchingReceived: 0,
        stitchingCompleted: 0,
        returnsVerified: 0,
        pendingWorkload: 0,
        reworkRecords: 0,
      };
      empMap.set(clean, entry);
    }
    return entry;
  };

  for (const rec of allHydrated) {
    for (const evt of rec.events) {
      if (evt.actorRole === 'SYSTEM') continue;
      const emp = ensureEmp(evt.actorName);
      if (!emp) continue;
      if (evt.type === 'CUTTING_COMPLETE') {
        emp.cuttingCompleted += 1;
        emp.piecesCutTotal += Number(evt.details?.piecesCut || rec.piecesCut || 0);
      }
      if (evt.type === 'BRANCH_UPDATE' && evt.details?.newStatus === 'COMPLETED') {
        if (evt.details?.branchKey === 'SAREE_FALLS') emp.sareeFallsCompleted += 1;
        if (evt.details?.branchKey === 'BLOUSE_EMBROIDERY') emp.embroideryCompleted += 1;
        if (evt.details?.branchKey === 'BOTTOMS') emp.bottomsCompleted += 1;
      }
      if (evt.type === 'HANDOVER_INITIATE') emp.handovers += 1;
      if (evt.type === 'HANDOVER_ACCEPT') emp.stitchingReceived += 1;
      if (evt.type === 'STITCHING_COMPLETE') emp.stitchingCompleted += 1;
      if (evt.type === 'RETURN_VERIFY') emp.returnsVerified += 1;
      if (evt.type === 'REWORK_REOPEN' || evt.type === 'HANDOVER_DISCREPANCY') emp.reworkRecords += 1;
    }

    if (!rec.isArchived) {
      if (
        (rec.currentStage === 'STITCHING_RECEIVED_NOT_STARTED' || rec.currentStage === 'STITCHING_IN_PROGRESS') &&
        rec.receivedByStitching
      ) {
        const emp = ensureEmp(rec.receivedByStitching);
        if (emp) emp.pendingWorkload += 1;
      } else if (rec.currentStage === 'CUTTING_COMPLETED_AWAITING_HANDOVER' && rec.cuttingCompletedBy) {
        const emp = ensureEmp(rec.cuttingCompletedBy);
        if (emp) emp.pendingWorkload += 1;
      }
    }
  }

  // Apply search/garment/employee/status filters for lists
  const qLower = (filters.q || '').trim().toLowerCase();
  const garmentFilter = (filters.garmentType || '').trim().toUpperCase();
  const empFilter = (filters.employee || '').trim().toLowerCase();
  const statusFilter = (filters.status || '').trim().toUpperCase();

  const matchesFilters = (rec: HydratedProductionRegisterRecord) => {
    if (garmentFilter && garmentFilter !== 'ALL') {
      if (garmentFilter === 'BLOUSE' || garmentFilter === 'KURTHI') {
        if (rec.cuttingOrderType !== garmentFilter) return false;
      } else if (!rec.garmentType.toUpperCase().includes(garmentFilter)) {
        return false;
      }
    }
    if (empFilter) {
      const actors = [
        rec.cuttingCompletedBy,
        rec.handedOverBy,
        rec.receivedByStitching,
        rec.stitchingStartedBy,
        rec.stitchingCompletedBy,
        rec.physicalReturnedBy,
        rec.returnVerifiedBy,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!actors.includes(empFilter)) return false;
    }
    if (statusFilter && statusFilter !== 'ALL') {
      if (rec.currentStage !== statusFilter) return false;
    }
    if (qLower) {
      const hay = `${rec.orderId} ${rec.orderNumber} ${rec.customerName} ${rec.customerPhone} ${rec.garmentType}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  };

  const filtered = allHydrated.filter(matchesFilters);
  const activeRecords = filtered.filter((r) => !r.isArchived);
  const archivedRecords = filtered.filter((r) => r.isArchived);
  const blouseRecords = activeRecords.filter((r) => r.cuttingOrderType === 'BLOUSE');
  const kurthiRecords = activeRecords.filter((r) => r.cuttingOrderType === 'KURTHI');

  const pendingBuckets = {
    PENDING_CUTTING: activeRecords.filter((r) => r.currentStage === 'PENDING_CUTTING'),
    CUTTING_COMPLETED_AWAITING_HANDOVER: activeRecords.filter((r) => r.currentStage === 'CUTTING_COMPLETED_AWAITING_HANDOVER'),
    HANDOVER_AWAITING_STITCHING_ACCEPTANCE: activeRecords.filter((r) => r.currentStage === 'HANDOVER_AWAITING_STITCHING_ACCEPTANCE'),
    STITCHING_RECEIVED_NOT_STARTED: activeRecords.filter((r) => r.currentStage === 'STITCHING_RECEIVED_NOT_STARTED'),
    STITCHING_IN_PROGRESS: activeRecords.filter((r) => r.currentStage === 'STITCHING_IN_PROGRESS'),
    STITCHING_COMPLETED_AWAITING_RETURN: activeRecords.filter((r) => r.currentStage === 'STITCHING_COMPLETED_AWAITING_RETURN'),
    RETURNED_AWAITING_VERIFICATION: activeRecords.filter((r) => r.currentStage === 'RETURNED_AWAITING_VERIFICATION'),
    REWORK_REQUIRED: activeRecords.filter(
      (r) => r.currentStage === 'REWORK_REQUIRED' || r.hasUnresolvedRework || r.hasUnresolvedDiscrepancy
    ),
  };

  return {
    date: targetDate,
    blouseWorkflowStages: BLOUSE_WORKFLOW_STAGES,
    kurthiWorkflowStages: KURTHI_WORKFLOW_STAGES,
    dailyOverview: {
      openingPendingCutting,
      openingPendingStitching,
      cuttingReceivedToday,
      cuttingCompletedToday,
      blouseCutToday,
      kurthiCutToday,
      cuttingInProgress,
      handedOverToday,
      stitchingReceivedToday,
      stitchingStartedToday,
      stitchingCompletedToday,
      physicallyReturnedToday,
      archivedToday,
      closingPendingCutting,
      closingPendingStitching,
    },
    pendingBuckets,
    employeeReport: Array.from(empMap.values()).sort((a, b) =>
      a.employeeName.localeCompare(b.employeeName)
    ),
    activeRecords,
    blouseRecords,
    kurthiRecords,
    archivedRecords,
  };
}
