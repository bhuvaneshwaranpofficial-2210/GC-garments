export type ProductionMilestoneId =
  | 'MS-MATERIAL-RECEIVED'
  | 'MS-CUTTING-FINISH'
  | 'MS-WENT-FOR-STITCHING'
  | 'MS-STITCHING-DONE'
  | 'MS-QC-DONE'
  | 'MS-READY-FOR-DISPATCH'
  | 'MS-DESPATCHED';

export interface ProductionMilestoneDef {
  milestoneId: ProductionMilestoneId;
  label: string;
  legacyTaskId?: string;
  allowedRoles: string[];
  targetOrderStatus?: string;
  hasNote?: boolean;
}

export const PRODUCTION_MILESTONES: ProductionMilestoneDef[] = [
  {
    milestoneId: 'MS-MATERIAL-RECEIVED',
    label: 'Material Received',
    // Intentionally NOT mapped to FD-1 (which means "Customer selected or registered")
    allowedRoles: ['ADMIN', 'MANAGER', 'FRONT_DESK', 'CUTTING'],
  },
  {
    milestoneId: 'MS-CUTTING-FINISH',
    label: 'Cutting Finish',
    legacyTaskId: 'CUT-4',
    allowedRoles: ['ADMIN', 'MANAGER', 'CUTTING'],
    targetOrderStatus: 'CUTTING_COMPLETED',
  },
  {
    milestoneId: 'MS-WENT-FOR-STITCHING',
    label: 'Went for Stitching',
    legacyTaskId: 'ST-1',
    allowedRoles: ['ADMIN', 'MANAGER', 'CUTTING', 'STITCHING'],
    targetOrderStatus: 'IN_STITCHING',
    hasNote: true,
  },
  {
    milestoneId: 'MS-STITCHING-DONE',
    label: 'Stitching Done',
    legacyTaskId: 'ST-2',
    allowedRoles: ['ADMIN', 'MANAGER', 'STITCHING'],
    targetOrderStatus: 'READY_FOR_QC',
  },
  {
    milestoneId: 'MS-QC-DONE',
    label: 'QC Done',
    legacyTaskId: 'QC-2',
    allowedRoles: ['ADMIN', 'MANAGER', 'QC'],
    targetOrderStatus: 'READY_FOR_DISPATCH',
  },
  {
    milestoneId: 'MS-READY-FOR-DISPATCH',
    label: 'Ready for Dispatch',
    legacyTaskId: 'DSP-1',
    allowedRoles: ['ADMIN', 'MANAGER', 'QC', 'DISPATCH', 'FRONT_DESK'],
    targetOrderStatus: 'READY_FOR_DISPATCH',
  },
  {
    milestoneId: 'MS-DESPATCHED',
    label: 'Despatched',
    legacyTaskId: 'DSP-2',
    allowedRoles: ['ADMIN', 'MANAGER', 'DISPATCH', 'FRONT_DESK'],
    targetOrderStatus: 'DELIVERED',
  },
];

export interface MilestoneStateRecord {
  milestoneId: ProductionMilestoneId;
  label: string;
  status: 'PENDING' | 'COMPLETED';
  completedBy?: string;
  completedAt?: string | null;
  notes?: string;
  hasNote?: boolean;
  source?: 'MILESTONE' | 'LEGACY_TASK' | 'NONE';
}

export function buildOrderMilestones(
  orderMilestones: Record<string, any> = {},
  legacyTasks: { taskId: string; status: string; completedBy?: string; completedAt?: any; notes?: string }[] = []
): MilestoneStateRecord[] {
  const legacyMap = new Map(legacyTasks.map((t) => [t.taskId, t]));

  return PRODUCTION_MILESTONES.map((def) => {
    const saved = orderMilestones?.[def.milestoneId];
    if (saved && (saved.status === 'COMPLETED' || saved.status === 'PENDING')) {
      return {
        milestoneId: def.milestoneId,
        label: def.label,
        status: saved.status,
        completedBy: saved.completedBy || '',
        completedAt: saved.completedAt || null,
        notes: saved.notes || '',
        hasNote: def.hasNote,
        source: 'MILESTONE',
      };
    }

    // Backward compatibility ONLY for non-FD-1 stages
    if (def.legacyTaskId) {
      const legacy = legacyMap.get(def.legacyTaskId);
      if (legacy && legacy.status === 'COMPLETED') {
        return {
          milestoneId: def.milestoneId,
          label: def.label,
          status: 'COMPLETED',
          completedBy: legacy.completedBy || '',
          completedAt: legacy.completedAt ? new Date(legacy.completedAt).toISOString() : null,
          notes: legacy.notes || '',
          hasNote: def.hasNote,
          source: 'LEGACY_TASK',
        };
      }
    }

    return {
      milestoneId: def.milestoneId,
      label: def.label,
      status: 'PENDING',
      completedBy: '',
      completedAt: null,
      notes: '',
      hasNote: def.hasNote,
      source: 'NONE',
    };
  });
}

export function validateMilestoneTransition(
  milestoneId: string,
  nextStatus: 'PENDING' | 'COMPLETED',
  userRole: string,
  currentMilestones: MilestoneStateRecord[]
): { valid: boolean; statusCode?: number; error?: string; def?: ProductionMilestoneDef } {
  const idx = PRODUCTION_MILESTONES.findIndex((m) => m.milestoneId === milestoneId);
  if (idx === -1) {
    return { valid: false, statusCode: 400, error: `Invalid milestone ID: ${milestoneId}` };
  }

  const def = PRODUCTION_MILESTONES[idx];
  const normalizedRole = String(userRole || '').toUpperCase();
  if (normalizedRole !== 'SUPER_ADMIN' && !def.allowedRoles.includes(normalizedRole)) {
    return {
      valid: false,
      statusCode: 403,
      error: `Role ${normalizedRole || 'UNKNOWN'} is not authorized to update "${def.label}"`,
    };
  }

  if (nextStatus === 'COMPLETED' && idx > 0) {
    const prev = currentMilestones[idx - 1];
    if (prev && prev.status !== 'COMPLETED') {
      return {
        valid: false,
        statusCode: 400,
        error: `Please complete "${prev.label}" before marking "${def.label}".`,
      };
    }
  }

  return { valid: true, def };
}
