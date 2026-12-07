import crypto from 'crypto';
import { getPrisma } from '../prisma';
import { assertDispatchPaymentGate, getOrderBillingLifecycle } from './orderBillingLifecycleService';

export interface StageDef {
  index: number;
  id: string;
  name: string;
  department: string;
  description: string;
  defaultNotification: string | null;
}

export const MASTER_PRODUCTION_STAGES: StageDef[] = [
  {
    index: 1,
    id: 'ORDER_RECEIVED',
    name: 'Order Received',
    department: 'Order Receiving',
    description: 'Verify customer details, garment type, delivery date, and measurements.',
    defaultNotification: 'We have received your order.',
  },
  {
    index: 2,
    id: 'SEGMENTATION',
    name: 'Segmentation',
    department: 'Segmentation',
    description: 'Examine garment and identify main fabric, lining, and component requirements.',
    defaultNotification: 'Your garment preparation has started.',
  },
  {
    index: 3,
    id: 'PATTERN_MARKING',
    name: 'Pattern Marking',
    department: 'Pattern Marking',
    description: 'Prepare required pattern and verify garment specifications.',
    defaultNotification: 'Your garment pattern is being prepared.',
  },
  {
    index: 4,
    id: 'CUTTING',
    name: 'Cutting',
    department: 'Cutting',
    description: 'Cut fabric using verified measurements and cutting sheet.',
    defaultNotification: 'Your garment material has been cut.',
  },
  {
    index: 5,
    id: 'MEASUREMENT_MARKING',
    name: 'Measurement Marking',
    department: 'Measurement Marking',
    description: 'Mark required measurements accurately on the cut garment material.',
    defaultNotification: 'Your garment measurements are being marked.',
  },
  {
    index: 6,
    id: 'DESIGNING',
    name: 'Designing',
    department: 'Designing',
    description: 'Complete required design work and verify design instructions.',
    defaultNotification: 'Your garment design is being prepared.',
  },
  {
    index: 7,
    id: 'A6_PAPER_GENERATION',
    name: 'A6 Paper Generation',
    department: 'A6 Paper Generation',
    description: 'Generate A6 production instruction sheet linked to the order.',
    defaultNotification: null,
  },
  {
    index: 8,
    id: 'DESIGN_ASSIGNMENT',
    name: 'Design Assignment',
    department: 'Design Assignment',
    description: 'Assign completed design and confirm A6 reference availability.',
    defaultNotification: null,
  },
  {
    index: 9,
    id: 'ACCESSORIES_PREPARATION',
    name: 'Accessories Preparation',
    department: 'Accessories Preparation',
    description: 'Collect and verify hooks, buttons, zippers, laces, and accessories.',
    defaultNotification: 'Your garment materials and accessories are being prepared.',
  },
  {
    index: 10,
    id: 'STITCHING',
    name: 'Stitching',
    department: 'Stitching',
    description: 'Assign tailor and stitch garment per A6 sheet and measurements.',
    defaultNotification: 'Your garment is now in stitching.',
  },
  {
    index: 11,
    id: 'QC',
    name: 'Quality Control (QC)',
    department: 'Quality Control',
    description: 'Inspect measurements, stitching quality, design accuracy, and finishing.',
    defaultNotification: 'Your garment is undergoing quality inspection.',
  },
  {
    index: 12,
    id: 'QC_APPROVAL',
    name: 'QC Approval',
    department: 'QC Approval',
    description: 'Authorise progression to packing after QC pass.',
    defaultNotification: 'Your garment has passed quality inspection.',
  },
  {
    index: 13,
    id: 'PACKING',
    name: 'Packing',
    department: 'Packing',
    description: 'Verify garment completion, order identification, and pack securely.',
    defaultNotification: 'Your garment is being packed.',
  },
  {
    index: 14,
    id: 'DISPATCH',
    name: 'Dispatch',
    department: 'Dispatch',
    description: 'Record dispatch method, tracking details, and confirm dispatch.',
    defaultNotification: 'Your garment has been dispatched.',
  },
  {
    index: 15,
    id: 'DELIVERY',
    name: 'Delivery',
    department: 'Delivery',
    description: 'Record genuine delivery confirmation and handover.',
    defaultNotification: 'Your garment has been delivered.',
  },
];

export const BLOUSE_15_STAGES: StageDef[] = [
  { index: 1, id: 'ORDER_CONFIRMED', name: 'Order Confirmed', department: 'Front Desk', description: 'Customer order successfully confirmed.', defaultNotification: 'We have received and confirmed your Blouse order.' },
  { index: 2, id: 'MEASUREMENT_CONFIRMATION', name: 'Measurement Confirmation', department: 'Front Desk / Cutting', description: 'Measurements checked and confirmed.', defaultNotification: null },
  { index: 3, id: 'SEGREGATION', name: 'Segregation', department: 'Segregation', description: 'Separate and organise Saree Falls & Blouse Embroidery work.', defaultNotification: 'Your garment preparation has started.' },
  { index: 4, id: 'PATTERN_MARKING', name: 'Pattern Marking', department: 'Pattern Marking', description: 'Pattern marking completed.', defaultNotification: null },
  { index: 5, id: 'PATTERN_CUTTING', name: 'Pattern Cutting', department: 'Pattern Cutting', description: 'Pattern cutting completed.', defaultNotification: null },
  { index: 6, id: 'MAIN_CUTTING_DESIGNING', name: 'Main Cutting & Designing', department: 'Cutting', description: 'Main fabric cutting and designing completed.', defaultNotification: 'Your blouse material has been cut.' },
  { index: 7, id: 'ADDING_ACCESSORIES', name: 'Adding Accessories', department: 'Accessories', description: 'Required accessories added.', defaultNotification: null },
  { index: 8, id: 'READY_FOR_STITCHING', name: 'Ready for Stitching', department: 'Cutting', description: 'Cutting and preparation completed.', defaultNotification: null },
  { index: 9, id: 'SENT_FOR_STITCHING', name: 'Sent for Stitching', department: 'Stitching', description: 'Garments handed over for stitching.', defaultNotification: 'Your blouse is now in stitching.' },
  { index: 10, id: 'STITCHING_COMPLETED', name: 'Stitching Completed', department: 'Stitching', description: 'Stitching work completed.', defaultNotification: 'Stitching for your blouse is completed.' },
  { index: 11, id: 'QUALITY_CONTROL', name: 'Quality Control (QC)', department: 'Quality Control', description: 'Quality inspection.', defaultNotification: 'Your blouse is undergoing quality inspection.' },
  { index: 12, id: 'PACKING', name: 'Packing', department: 'Packing', description: 'Garment packing completed.', defaultNotification: null },
  { index: 13, id: 'FINAL_BILLING', name: 'Final Billing', department: 'Billing', description: 'Final bill generated.', defaultNotification: null },
  { index: 14, id: 'READY_FOR_DISPATCH', name: 'Ready for Dispatch', department: 'Dispatch', description: 'Order ready for collection or dispatch.', defaultNotification: 'Your blouse order is ready for collection/dispatch.' },
  { index: 15, id: 'DISPATCHED', name: 'Dispatched', department: 'Dispatch', description: 'Garment dispatched.', defaultNotification: 'Your blouse order has been dispatched.' },
];

export const KURTHI_15_STAGES: StageDef[] = BLOUSE_15_STAGES.map((s) =>
  s.index === 3
    ? {
        ...s,
        id: 'FOLDING',
        name: 'Folding',
        department: 'Folding / Bottoms',
        description: 'Required fabric folding completed (with Bottoms branch if applicable).',
      }
    : s
);

export function getStagesForCuttingOrderType(cuttingOrderType?: string | null): StageDef[] {
  const t = String(cuttingOrderType || '').toUpperCase();
  if (t === 'BLOUSE') return BLOUSE_15_STAGES;
  if (t === 'KURTHI') return KURTHI_15_STAGES;
  return MASTER_PRODUCTION_STAGES;
}

export type MilestoneStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'BLOCKED' | 'ON_HOLD' | 'REWORK_REQUIRED';

export interface PriorityEvaluation {
  priority: 1 | 2 | 3;
  label: 'PRIORITY 1 — CRITICAL' | 'PRIORITY 2 — MEDIUM' | 'PRIORITY 3 — LOW';
  shortLabel: 'Critical' | 'Medium' | 'Low';
  reason: string;
  daysRemaining: number | null;
  overdue: boolean;
  dueToday: boolean;
  stageRisk: 'HIGH' | 'MEDIUM' | 'LOW';
}

function parseDueDate(dueDateStr?: string): Date | null {
  const s = String(dueDateStr || '').trim();
  if (!s) return null;
  // Supports YYYY-MM-DD and DD-MM-YYYY / DD/MM/YYYY
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const d = new Date(s.slice(0, 10) + 'T00:00:00');
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const m = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (m) {
    const d = new Date(`${m[3]}-${m[2]}-${m[1]}T00:00:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function calculateOrderPriority(params: {
  dueDateStr?: string;
  currentStageIndex: number;
  reworkActive?: boolean;
  blocked?: boolean;
  isDelivered?: boolean;
  now?: Date;
}): PriorityEvaluation {
  const now = params.now || new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const due = parseDueDate(params.dueDateStr);
  const daysRemaining = due ? Math.round((due.getTime() - today.getTime()) / 86400000) : null;
  const overdue = daysRemaining !== null && daysRemaining < 0 && !params.isDelivered;
  const dueToday = daysRemaining === 0 && !params.isDelivered;

  const remainingStages = Math.max(0, 15 - params.currentStageIndex);
  const stageRisk: 'HIGH' | 'MEDIUM' | 'LOW' =
    params.isDelivered
      ? 'LOW'
      : daysRemaining !== null && daysRemaining <= 3 && remainingStages >= 6
        ? 'HIGH'
        : daysRemaining !== null && daysRemaining <= 6 && remainingStages >= 4
          ? 'MEDIUM'
          : 'LOW';

  if (params.isDelivered) {
    return {
      priority: 3,
      label: 'PRIORITY 3 — LOW',
      shortLabel: 'Low',
      reason: 'Order delivered',
      daysRemaining,
      overdue: false,
      dueToday: false,
      stageRisk: 'LOW',
    };
  }

  const reasons: string[] = [];
  let priority: 1 | 2 | 3 = 3;

  if (overdue) {
    priority = 1;
    reasons.push(`Overdue by ${Math.abs(daysRemaining!)} day(s)`);
  } else if (dueToday) {
    priority = 1;
    reasons.push('Due today');
  } else if (daysRemaining !== null && daysRemaining <= 2) {
    priority = 1;
    reasons.push(`Due in ${daysRemaining} day(s)`);
  } else if (stageRisk === 'HIGH') {
    priority = 1;
    reasons.push(`High stage risk (${remainingStages} stages remaining, due in ${daysRemaining}d)`);
  } else if (params.blocked && (daysRemaining === null || daysRemaining <= 5)) {
    priority = 1;
    reasons.push('Production stage blocked');
  } else if (params.reworkActive && (daysRemaining === null || daysRemaining <= 5)) {
    priority = 1;
    reasons.push('QC rework required');
  } else if (daysRemaining !== null && daysRemaining <= 10) {
    priority = 2;
    reasons.push(`Due in ${daysRemaining} day(s)`);
  } else if (params.blocked || params.reworkActive || stageRisk === 'MEDIUM') {
    priority = 2;
    reasons.push(params.blocked ? 'Blocked stage' : params.reworkActive ? 'QC rework active' : 'Moderate stage risk');
  } else {
    priority = 3;
    reasons.push(daysRemaining !== null ? `Due in ${daysRemaining} day(s)` : 'Standard schedule');
  }

  return {
    priority,
    label:
      priority === 1 ? 'PRIORITY 1 — CRITICAL' : priority === 2 ? 'PRIORITY 2 — MEDIUM' : 'PRIORITY 3 — LOW',
    shortLabel: priority === 1 ? 'Critical' : priority === 2 ? 'Medium' : 'Low',
    reason: reasons.join(' · '),
    daysRemaining,
    overdue,
    dueToday,
    stageRisk,
  };
}

function mapLegacyOrderStatusToStageIndex(status?: string): number {
  const s = String(status || '').toUpperCase();
  if (s === 'DELIVERED') return 15;
  if (s === 'READY_FOR_DISPATCH' || s === 'DISPATCHED') return 14;
  if (s === 'QC_PASSED') return 13;
  if (s === 'READY_FOR_QC' || s === 'QC_PENDING') return 11;
  if (s === 'IN_STITCHING' || s === 'STITCHING') return 10;
  if (s === 'IN_CUTTING' || s === 'CUTTING_COMPLETED') return 5;
  if (s === 'NEW') return 2; // ORDER_RECEIVED done, SEGMENTATION in progress
  return 2;
}

export async function getOrInitWorkflow(orderId: string) {
  const prisma = getPrisma();
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return null;

  const key = `PROD_WF_${orderId}`;
  const row = await prisma.siteContent.findUnique({ where: { key } });
  let wf: any = row?.dataJson || null;

  const expectedWorkflowType =
    order.cuttingOrderType === 'BLOUSE'
      ? 'BLOUSE'
      : order.cuttingOrderType === 'KURTHI'
        ? 'KURTHI'
        : 'LEGACY';
  const stageDefs = getStagesForCuttingOrderType(order.cuttingOrderType);

  const shouldUpgradeFromLegacy =
    wf &&
    expectedWorkflowType !== 'LEGACY' &&
    (!wf.garmentWorkflowType || wf.garmentWorkflowType === 'LEGACY') &&
    Array.isArray(wf.stages) &&
    wf.stages.filter((s: any) => s.status === 'COMPLETED').length <= 1;

  if (!wf || !Array.isArray(wf.stages) || wf.stages.length !== 15 || shouldUpgradeFromLegacy) {
    const activeIdx = mapLegacyOrderStatusToStageIndex(order.status);
    const now = new Date().toISOString();
    const stages = stageDefs.map((def) => {
      const isDeliveredOrder = order.status === 'DELIVERED';
      let status: MilestoneStatus = 'NOT_STARTED';
      if (isDeliveredOrder || def.index < activeIdx) status = 'COMPLETED';
      else if (def.index === activeIdx) status = 'IN_PROGRESS';

      return {
        index: def.index,
        stageId: def.id,
        name: def.name,
        department: def.department,
        description: def.description,
        status,
        assignedStaff: null,
        startedAt: status === 'IN_PROGRESS' || status === 'COMPLETED' ? now : null,
        completedAt: status === 'COMPLETED' ? now : null,
        completedBy: status === 'COMPLETED' ? 'SYSTEM_INIT' : null,
        notes: '',
        attachments: [],
        materials: [],
        a6Reference: def.id === 'A6_PAPER_GENERATION' ? `A6-${order.id}` : null,
      };
    });

    wf = {
      orderId: order.id,
      garmentWorkflowType: expectedWorkflowType,
      dueDateStr: order.dueDateStr,
      currentStageIndex: activeIdx,
      currentStageId: stageDefs[activeIdx - 1]?.id || stageDefs[1]?.id || 'SEGMENTATION',
      stages,
      reworks: wf?.reworks || [],
      blockers: wf?.blockers || [],
      notifications: wf?.notifications || [],
      auditLog: wf?.auditLog || [
        {
          id: `AUD-${Date.now()}`,
          orderId: order.id,
          action: 'WORKFLOW_INITIALIZED',
          previousValue: null,
          newValue: stageDefs[activeIdx - 1]?.id || stageDefs[1]?.id || 'SEGMENTATION',
          user: 'SYSTEM',
          timestamp: now,
          reason: `Initialized ${expectedWorkflowType} 15-stage production workflow`,
        },
      ],
      manualPriority: null,
      processedIdempotencyKeys: [],
      updatedAt: now,
    };

    try {
      await prisma.siteContent.upsert({
        where: { key },
        update: { dataJson: wf, updatedBy: 'WORKFLOW_ENGINE' },
        create: {
          key,
          section: 'PRODUCTION_WORKFLOW',
          title: `Production Workflow ${order.id}`,
          dataJson: wf,
          updatedBy: 'WORKFLOW_ENGINE',
        },
      });
    } catch {
      const retryRow = await prisma.siteContent.findUnique({ where: { key } });
      if (retryRow?.dataJson) wf = retryRow.dataJson;
    }
  }

  return attachComputedSummary(wf, order);
}

export function attachComputedSummary(wf: any, order?: { dueDateStr?: string; status?: string }) {
  const stages: any[] = Array.isArray(wf.stages) ? wf.stages : [];
  const completedCount = stages.filter((s) => s.status === 'COMPLETED').length;
  const activeStage =
    stages.find((s) => s.status === 'IN_PROGRESS' || s.status === 'BLOCKED' || s.status === 'REWORK_REQUIRED') ||
    stages[stages.length - 1];
  const isDelivered = stages[14]?.status === 'COMPLETED';
  const reworkActive = (wf.reworks || []).some((r: any) => r.status !== 'COMPLETED');
  const blocked = stages.some((s) => s.status === 'BLOCKED');

  const autoPriority = calculateOrderPriority({
    dueDateStr: order?.dueDateStr ?? wf.dueDateStr,
    currentStageIndex: activeStage?.index || wf.currentStageIndex || 1,
    reworkActive,
    blocked,
    isDelivered,
  });

  const effectivePriority = wf.manualPriority
    ? {
        ...autoPriority,
        priority: wf.manualPriority.priority as 1 | 2 | 3,
        label:
          wf.manualPriority.priority === 1
            ? 'PRIORITY 1 — CRITICAL'
            : wf.manualPriority.priority === 2
              ? 'PRIORITY 2 — MEDIUM'
              : 'PRIORITY 3 — LOW',
        shortLabel:
          wf.manualPriority.priority === 1 ? 'Critical' : wf.manualPriority.priority === 2 ? 'Medium' : 'Low',
        isManualOverride: true,
        manualReason: wf.manualPriority.reason,
        manualBy: wf.manualPriority.updatedBy,
        manualAt: wf.manualPriority.updatedAt,
        autoPriority,
      }
    : { ...autoPriority, isManualOverride: false, autoPriority };

  return {
    ...wf,
    completedCount,
    totalStages: 15,
    progressLabel: `${completedCount} / 15 Milestones Completed`,
    currentStageId: activeStage?.stageId || 'DELIVERY',
    currentStageName: activeStage?.name || 'Delivery',
    currentDepartment: activeStage?.department || 'Delivery',
    currentStageStatus: activeStage?.status || 'NOT_STARTED',
    reworkActive,
    blocked,
    isDelivered,
    priorityInfo: effectivePriority,
  };
}

async function saveWorkflow(orderId: string, wf: any, actor: string) {
  const prisma = getPrisma();
  const key = `PROD_WF_${orderId}`;
  wf.updatedAt = new Date().toISOString();
  await prisma.siteContent.upsert({
    where: { key },
    update: { dataJson: wf, updatedBy: actor },
    create: {
      key,
      section: 'PRODUCTION_WORKFLOW',
      title: `Production Workflow ${orderId}`,
      dataJson: wf,
      updatedBy: actor,
    },
  });
}

function mapStageToOrderStatus(stageId: string): { status?: string; productionStatus?: string } {
  switch (stageId) {
    case 'CUTTING':
    case 'MAIN_CUTTING_DESIGNING':
      return { status: 'IN_CUTTING', productionStatus: 'CUTTING_STARTED' };
    case 'STITCHING':
    case 'SENT_FOR_STITCHING':
      return { status: 'IN_STITCHING', productionStatus: 'STITCHING_STARTED' };
    case 'STITCHING_COMPLETED':
      return { status: 'READY_FOR_QC', productionStatus: 'STITCHING_COMPLETED' };
    case 'QC':
    case 'QUALITY_CONTROL':
      return { status: 'READY_FOR_QC', productionStatus: 'READY_FOR_QC' };
    case 'QC_APPROVAL':
      return { status: 'QC_PASSED', productionStatus: 'QC_PASSED' };
    case 'DISPATCH':
    case 'READY_FOR_DISPATCH':
      return { status: 'READY_FOR_DISPATCH', productionStatus: 'READY_FOR_DISPATCH' };
    case 'DELIVERY':
    case 'DISPATCHED':
      return { status: 'DELIVERED', productionStatus: 'DISPATCHED' };
    default:
      return {};
  }
}

export async function completeWorkflowStage(
  orderId: string,
  params: {
    stageId: string;
    notes?: string;
    assignedStaff?: string;
    tailorName?: string;
    branchNote?: string;
    materials?: any[];
    actor: string;
    idempotencyKey?: string;
  }
) {
  const prisma = getPrisma();
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Error('Order not found');

  const wf = await getOrInitWorkflow(orderId);
  if (params.idempotencyKey && (wf.processedIdempotencyKeys || []).includes(params.idempotencyKey)) {
    return { workflow: wf, deduplicated: true };
  }

  const stageIdx = wf.stages.findIndex((s: any) => s.stageId === params.stageId);
  if (stageIdx < 0) throw new Error('Invalid production stage');

  const stage = wf.stages[stageIdx];
  if (stage.status === 'BLOCKED') {
    throw new Error('Stage is currently BLOCKED. Resolve the blocker before marking completed.');
  }
  if (stage.status !== 'IN_PROGRESS') {
    throw new Error(`Stage ${stage.name} is ${stage.status} and cannot be completed out of sequence.`);
  }

  if (stage.stageId === 'FINAL_BILLING') {
    const billing = await getOrderBillingLifecycle(orderId);
    if (!billing.finalInvoice?.locked) {
      throw new Error(
        'Stage 13 Final Billing requires finalizing and locking the Final Invoice before completing this stage.'
      );
    }
  }

  if (stage.stageId === 'DISPATCHED') {
    await assertDispatchPaymentGate(orderId);
  } else if (stage.stageId === 'DELIVERY') {
    const billing = await getOrderBillingLifecycle(orderId);
    if (billing.finalInvoice?.locked) {
      await assertDispatchPaymentGate(orderId);
    }
  }

  const nextStage = wf.stages[stageIdx + 1];
  if (nextStage && nextStage.stageId === 'STITCHING') {
    const tName = String(params.tailorName || '').trim();
    const bNote = String(params.branchNote || '').trim();
    if (!tName || !bNote) {
      throw new Error('Both Tailor Name and Branch Note are mandatory before entering Stitching.');
    }
    nextStage.assignedStaff = tName;
    nextStage.tailorName = tName;
    nextStage.branchNote = bNote;
  }

  const now = new Date().toISOString();
  stage.status = 'COMPLETED';
  stage.completedAt = now;
  stage.completedBy = params.actor;
  if (params.notes) stage.notes = params.notes;
  if (params.assignedStaff) stage.assignedStaff = params.assignedStaff;
  if (Array.isArray(params.materials)) stage.materials = params.materials;

  if (nextStage && nextStage.status === 'NOT_STARTED') {
    nextStage.status = 'IN_PROGRESS';
    nextStage.startedAt = now;
    wf.currentStageIndex = nextStage.index;
    wf.currentStageId = nextStage.stageId;
  } else {
    wf.currentStageIndex = stage.index;
    wf.currentStageId = stage.stageId;
  }

  // Trigger configured customer notification (deduplicated per stage)
  const def = getStagesForCuttingOrderType(order.cuttingOrderType)[stageIdx];
  if (def?.defaultNotification) {
    const alreadySent = (wf.notifications || []).some((n: any) => n.stageId === def.id);
    if (!alreadySent) {
      wf.notifications.unshift({
        id: `NTF-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        stageId: def.id,
        stageName: def.name,
        channel: 'CUSTOMER_PORTAL',
        recipientPhone: order.customerPhoneSnap,
        message: def.defaultNotification,
        status: 'QUEUED_FOR_PORTAL',
        triggeredAt: now,
        failureReason: null,
      });
    }
  }

  wf.auditLog.unshift({
    id: `AUD-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    orderId,
    action: 'STAGE_COMPLETED',
    previousValue: stage.stageId,
    newValue: nextStage ? nextStage.stageId : 'DELIVERED',
    user: params.actor,
    timestamp: now,
    reason: params.notes || `Completed ${stage.name}`,
  });

  if (params.idempotencyKey) {
    wf.processedIdempotencyKeys = [...(wf.processedIdempotencyKeys || []), params.idempotencyKey].slice(-50);
  }

  // Update Order status in MariaDB to match milestone progression
  const orderPatch = nextStage ? mapStageToOrderStatus(nextStage.stageId) : mapStageToOrderStatus('DELIVERY');
  if (stage.stageId === 'DELIVERY') {
    await prisma.order.update({
      where: { id: orderId },
      data: { status: 'DELIVERED', fulfillmentStatus: 'DELIVERED' },
    });
  } else if (orderPatch.status) {
    await prisma.order.update({
      where: { id: orderId },
      data: {
        status: orderPatch.status,
        ...(orderPatch.productionStatus ? { productionStatus: orderPatch.productionStatus } : {}),
      },
    });
  }

  await saveWorkflow(orderId, wf, params.actor);
  return { workflow: attachComputedSummary(wf, order), deduplicated: false };
}

export async function rejectQcWithRework(
  orderId: string,
  params: {
    problemDescription: string;
    problemCategory: string;
    responsibleDepartment: string;
    assignedStaff?: string;
    instructions?: string;
    priority?: string;
    dueDate?: string;
    actor: string;
  }
) {
  const prisma = getPrisma();
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Error('Order not found');

  const wf = await getOrInitWorkflow(orderId);
  const qcStage = wf.stages.find((s: any) => s.stageId === 'QC');
  if (!qcStage || qcStage.status !== 'IN_PROGRESS') {
    throw new Error('QC inspection must be IN_PROGRESS before rejecting QC.');
  }

  const now = new Date().toISOString();
  const reworkId = `RWK-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const reworkItem = {
    reworkId,
    attempt: (wf.reworks || []).length + 1,
    problemDescription: params.problemDescription,
    problemCategory: params.problemCategory,
    responsibleDepartment: params.responsibleDepartment,
    assignedStaff: params.assignedStaff || null,
    instructions: params.instructions || '',
    priority: params.priority || 'Priority 1',
    dueDate: params.dueDate || order.dueDateStr,
    status: 'IN_PROGRESS',
    createdBy: params.actor,
    createdAt: now,
    completedAt: null,
  };

  qcStage.status = 'REWORK_REQUIRED';
  wf.reworks.unshift(reworkItem);
  wf.auditLog.unshift({
    id: `AUD-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    orderId,
    action: 'QC_REJECTED_REWORK_CREATED',
    previousValue: 'QC',
    newValue: `${params.responsibleDepartment} (${reworkId})`,
    user: params.actor,
    timestamp: now,
    reason: params.problemDescription,
  });

  await prisma.order.update({
    where: { id: orderId },
    data: { productionStatus: 'PRODUCTION_ON_HOLD' },
  });

  await saveWorkflow(orderId, wf, params.actor);
  return attachComputedSummary(wf, order);
}

export async function completeReworkAndReturnToQc(
  orderId: string,
  params: { reworkId: string; resolutionNotes?: string; actor: string }
) {
  const prisma = getPrisma();
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Error('Order not found');

  const wf = await getOrInitWorkflow(orderId);
  const rw = (wf.reworks || []).find((r: any) => r.reworkId === params.reworkId);
  if (!rw) throw new Error('Rework task not found');
  if (rw.status === 'COMPLETED') throw new Error('Rework task already completed');

  const now = new Date().toISOString();
  rw.status = 'COMPLETED';
  rw.completedAt = now;
  rw.completedBy = params.actor;
  rw.resolutionNotes = params.resolutionNotes || '';

  const qcStage = wf.stages.find((s: any) => s.stageId === 'QC');
  if (qcStage) {
    qcStage.status = 'IN_PROGRESS';
    qcStage.notes = `Returned for QC reinspection after rework ${rw.reworkId}`;
  }

  wf.auditLog.unshift({
    id: `AUD-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    orderId,
    action: 'REWORK_COMPLETED_RETURNED_TO_QC',
    previousValue: rw.responsibleDepartment,
    newValue: 'QC',
    user: params.actor,
    timestamp: now,
    reason: params.resolutionNotes || 'Rework completed',
  });

  await prisma.order.update({
    where: { id: orderId },
    data: { status: 'READY_FOR_QC', productionStatus: 'READY_FOR_QC' },
  });

  await saveWorkflow(orderId, wf, params.actor);
  return attachComputedSummary(wf, order);
}

export async function setStageBlocker(
  orderId: string,
  params: {
    stageId: string;
    reason: string;
    responsibleDepartment: string;
    description?: string;
    assignedPerson?: string;
    expectedResolutionDate?: string;
    actor: string;
  }
) {
  const prisma = getPrisma();
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Error('Order not found');

  const wf = await getOrInitWorkflow(orderId);
  const stage = wf.stages.find((s: any) => s.stageId === params.stageId);
  if (!stage || stage.status !== 'IN_PROGRESS') {
    throw new Error('Only an IN_PROGRESS stage can be marked BLOCKED.');
  }

  const now = new Date().toISOString();
  const blockerId = `BLK-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  stage.status = 'BLOCKED';
  wf.blockers.unshift({
    blockerId,
    stageId: stage.stageId,
    reason: params.reason,
    responsibleDepartment: params.responsibleDepartment,
    description: params.description || '',
    assignedPerson: params.assignedPerson || '',
    expectedResolutionDate: params.expectedResolutionDate || '',
    status: 'OPEN',
    reportedBy: params.actor,
    reportedAt: now,
    resolvedAt: null,
  });

  wf.auditLog.unshift({
    id: `AUD-${Date.now()}`,
    orderId,
    action: 'STAGE_BLOCKED',
    previousValue: stage.stageId,
    newValue: `BLOCKED: ${params.reason}`,
    user: params.actor,
    timestamp: now,
    reason: params.reason,
  });

  await saveWorkflow(orderId, wf, params.actor);
  return attachComputedSummary(wf, order);
}

export async function resolveStageBlocker(
  orderId: string,
  params: { blockerId: string; resolutionNote?: string; actor: string }
) {
  const prisma = getPrisma();
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Error('Order not found');

  const wf = await getOrInitWorkflow(orderId);
  const blk = (wf.blockers || []).find((b: any) => b.blockerId === params.blockerId);
  if (!blk) throw new Error('Blocker not found');

  const now = new Date().toISOString();
  blk.status = 'RESOLVED';
  blk.resolvedAt = now;
  blk.resolvedBy = params.actor;
  blk.resolutionNote = params.resolutionNote || '';

  const stage = wf.stages.find((s: any) => s.stageId === blk.stageId);
  if (stage && stage.status === 'BLOCKED') {
    // Resumes stage to IN_PROGRESS without auto-completing it
    stage.status = 'IN_PROGRESS';
  }

  wf.auditLog.unshift({
    id: `AUD-${Date.now()}`,
    orderId,
    action: 'BLOCKER_RESOLVED',
    previousValue: 'BLOCKED',
    newValue: 'IN_PROGRESS',
    user: params.actor,
    timestamp: now,
    reason: params.resolutionNote || 'Blocker resolved',
  });

  await saveWorkflow(orderId, wf, params.actor);
  return attachComputedSummary(wf, order);
}

export async function setManualPriorityOverride(
  orderId: string,
  params: { priority: 1 | 2 | 3 | null; reason?: string; actor: string }
) {
  const prisma = getPrisma();
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Error('Order not found');

  const wf = await getOrInitWorkflow(orderId);
  const now = new Date().toISOString();
  const prev = wf.manualPriority ? `Manual P${wf.manualPriority.priority}` : 'AUTO';

  if (params.priority === null) {
    wf.manualPriority = null;
  } else {
    if (!params.reason?.trim()) throw new Error('Manual priority override requires a reason.');
    wf.manualPriority = {
      priority: params.priority,
      reason: params.reason.trim(),
      updatedBy: params.actor,
      updatedAt: now,
    };
  }

  wf.auditLog.unshift({
    id: `AUD-${Date.now()}`,
    orderId,
    action: params.priority === null ? 'PRIORITY_REVERTED_TO_AUTO' : 'PRIORITY_MANUAL_OVERRIDE',
    previousValue: prev,
    newValue: params.priority === null ? 'AUTO' : `Manual P${params.priority}`,
    user: params.actor,
    timestamp: now,
    reason: params.reason || 'Reverted to automatic priority',
  });

  await saveWorkflow(orderId, wf, params.actor);
  return attachComputedSummary(wf, order);
}
