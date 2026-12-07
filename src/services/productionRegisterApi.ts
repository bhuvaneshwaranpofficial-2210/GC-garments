import { getAuthHeaders } from './api';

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
  history: Array<{
    timestamp: string;
    actorName: string;
    actorRole: string;
    previousStatus: WorkBranchStatus;
    newStatus: WorkBranchStatus;
    quantity: number | null;
    remarks: string;
  }>;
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

export interface ProductionRegisterRecord {
  orderId: string;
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
  events: ProductionRegisterEvent[];
  updatedAt: string;
  workflowStages: WorkflowStageRecord[];
  garmentBranches: {
    sareeFalls?: WorkBranchState;
    blouseEmbroidery?: WorkBranchState;
    bottoms?: WorkBranchState;
  };
}

export interface ProductionRegisterSummaryResponse {
  ok: boolean;
  date: string;
  actor: {
    userId: string;
    username: string;
    fullName: string;
    role: string;
  };
  dailyOverview: {
    openingPendingCutting: number;
    openingPendingStitching?: number;
    cuttingReceivedToday: number;
    cuttingCompletedToday: number;
    blouseCutToday?: number;
    kurthiCutToday?: number;
    cuttingInProgress?: number;
    handedOverToday: number;
    stitchingReceivedToday: number;
    stitchingStartedToday: number;
    stitchingCompletedToday: number;
    physicallyReturnedToday: number;
    archivedToday: number;
    closingPendingCutting: number;
    closingPendingStitching: number;
  };
  pendingBuckets: Record<string, ProductionRegisterRecord[]>;
  employeeReport: Array<{
    employeeName: string;
    cuttingCompleted: number;
    piecesCutTotal?: number;
    sareeFallsCompleted?: number;
    embroideryCompleted?: number;
    bottomsCompleted?: number;
    handovers: number;
    stitchingReceived: number;
    stitchingCompleted: number;
    returnsVerified: number;
    pendingWorkload: number;
    reworkRecords: number;
  }>;
  activeRecords: ProductionRegisterRecord[];
  blouseRecords?: ProductionRegisterRecord[];
  kurthiRecords?: ProductionRegisterRecord[];
  archivedRecords: ProductionRegisterRecord[];
}

export async function fetchProductionRegisterSummary(params: {
  date?: string;
  garmentType?: string;
  employee?: string;
  q?: string;
  status?: string;
}): Promise<ProductionRegisterSummaryResponse> {
  const qs = new URLSearchParams();
  if (params.date) qs.set('date', params.date);
  if (params.garmentType) qs.set('garmentType', params.garmentType);
  if (params.employee) qs.set('employee', params.employee);
  if (params.q) qs.set('q', params.q);
  if (params.status) qs.set('status', params.status);

  const res = await fetch(`/api/production-register/summary?${qs.toString()}`, {
    headers: getAuthHeaders(),
    credentials: 'include',
    cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Failed to load production register');
  return data;
}

export async function postProductionRegisterAction(
  orderId: string,
  payload: {
    action: ProductionRegisterActionType;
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
): Promise<{ ok: boolean; record: ProductionRegisterRecord }> {
  const res = await fetch(`/api/production-register/orders/${encodeURIComponent(orderId)}/action`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Action failed');
  return data;
}

export async function fetchProductionRegisterOrderDetail(orderId: string): Promise<{ ok: boolean; record: ProductionRegisterRecord }> {
  const res = await fetch(`/api/production-register/orders/${encodeURIComponent(orderId)}`, {
    headers: getAuthHeaders(),
    credentials: 'include',
    cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Failed to load order production workflow');
  return data;
}
