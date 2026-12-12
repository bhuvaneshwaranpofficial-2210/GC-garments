import { getPrisma } from '../prisma';

export type ProductionStageStatus =
  | 'AWAITING_CUTTING'
  | 'CUTTING'
  | 'AWAITING_STITCHING'
  | 'STITCHING'
  | 'AWAITING_QC'
  | 'QC_APPROVED'
  | 'REWORK';

export type FulfillmentStageStatus =
  | 'NOT_READY'
  | 'READY_FOR_PICKUP'
  | 'READY_FOR_DISPATCH'
  | 'DISPATCHED'
  | 'DELIVERED';

const GARMENT_PREFIX_MAP: Record<string, string> = {
  'blouse & saree': 'B',
  'blouse': 'B',
  'chudidhar': 'C',
  'chudi': 'C',
  'anarkali': 'A',
  'lehanga': 'L',
  'lehenga': 'L',
  'nighty': 'N',
  'frock': 'F',
  'pant type': 'P',
  'pant': 'P',
  'bottom': 'P',
};

export function getGarmentPrefix(garmentLabel: string): string {
  const lower = garmentLabel.trim().toLowerCase();
  for (const [key, prefix] of Object.entries(GARMENT_PREFIX_MAP)) {
    if (lower.includes(key)) {
      return prefix;
    }
  }
  const firstAlpha = lower.replace(/[^a-z]/g, '').charAt(0).toUpperCase();
  return firstAlpha || 'G';
}

export interface CreateJobsForOrderInput {
  orderId: string;
  customerId: string;
  customerName: string;
  dueDate?: string;
  priority?: 'Normal' | 'Urgent' | 'Express';
  measurements?: Record<string, any>;
  garmentQuantities?: Array<{
    id?: string;
    category?: string;
    label: string;
    quantity: number;
  }>;
  conversionRecords?: Record<string, any>;
  bottomWearRecords?: Array<{
    type: string;
    quantity: number;
    identificationColor?: string;
    measurements?: Record<string, any>;
    convertedMeasurements?: Record<string, any>;
  }>;
}

/**
 * Idempotently generates ProductionJob records for a confirmed order.
 * Uses upsert with $setOnInsert keyed by deterministic jobId so retries
 * never create duplicate production jobs.
 */
export async function syncProductionJobsForOrder(input: CreateJobsForOrderInput): Promise<any[]> {
  const {
    orderId,
    customerId,
    customerName,
    dueDate = '',
    priority = 'Normal',
    measurements = {},
    garmentQuantities = [],
    conversionRecords = {},
    bottomWearRecords = [],
  } = input;

  const jobsToCreate: Array<{
    jobId: string;
    orderItemId: string;
    garmentType: string;
    quantity: number;
    conversionInstructions: Record<string, any>;
    bottomWearDetails?: Array<{ type: string; quantity: number }>;
  }> = [];

  const usedJobIds = new Set<string>();

  const allocateJobId = (label: string): string => {
    const prefix = getGarmentPrefix(label);
    let candidate = `${prefix}-${orderId}`;
    let counter = 2;
    while (usedJobIds.has(candidate)) {
      candidate = `${prefix}${counter}-${orderId}`;
      counter += 1;
    }
    usedJobIds.add(candidate);
    return candidate;
  };

  for (let i = 0; i < garmentQuantities.length; i++) {
    const item = garmentQuantities[i];
    if (!item || !item.quantity || item.quantity <= 0) continue;

    const jobId = allocateJobId(item.label);
    const orderItemId = item.id || `${orderId}-item-${i + 1}`;
    const itemConversion =
      conversionRecords[item.label] ||
      conversionRecords[orderItemId] ||
      {};

    const isBottom =
      item.category === 'Bottoms / Pants' ||
      item.label.toLowerCase().includes('pant') ||
      item.label.toLowerCase().includes('salwar') ||
      item.label.toLowerCase().includes('chudidhar');

    jobsToCreate.push({
      jobId,
      orderItemId,
      garmentType: item.label,
      quantity: item.quantity,
      conversionInstructions: itemConversion,
      bottomWearDetails: isBottom
        ? bottomWearRecords.map((bw) => ({ type: bw.type, quantity: bw.quantity }))
        : [],
    });
  }

  // If bottomWearRecords exist and weren't already added as separate Pant items in garmentQuantities
  const hasPantItemInGarments = garmentQuantities.some(
    (g) => g.quantity > 0 && (g.category === 'Bottoms / Pants' || g.label.toLowerCase().includes('pant'))
  );

  if (!hasPantItemInGarments && bottomWearRecords.length > 0) {
    const validBottoms = bottomWearRecords.filter((bw) => bw && bw.quantity > 0);
    if (validBottoms.length > 0) {
      const totalPantQty = validBottoms.reduce((sum, bw) => sum + bw.quantity, 0);
      const jobId = allocateJobId('Pant');
      jobsToCreate.push({
        jobId,
        orderItemId: `${orderId}-bw-all`,
        garmentType: validBottoms.map((bw) => `${bw.type} (${bw.quantity})`).join(', '),
        quantity: totalPantQty,
        conversionInstructions: validBottoms[0]?.convertedMeasurements || conversionRecords['Pant Type'] || {},
        bottomWearDetails: validBottoms.map((bw) => ({
          type: bw.type,
          quantity: bw.quantity,
          identificationColor: bw.identificationColor || '',
        })),
      });
    }
  }

  const prisma = getPrisma();
  const results: any[] = [];

  for (const job of jobsToCreate) {
    const existing = await prisma.productionJob.findUnique({ where: { jobId: job.jobId } });
    if (existing) {
      results.push({
        ...existing,
        measurementSnapshot: existing.measurementSnapJson,
        conversionInstructions: existing.conversionInstJson,
        bottomWearDetails: existing.bottomWearJson,
        reworkHistory: existing.reworkHistoryJson,
        transitionHistory: existing.transitionHistoryJson,
      });
      continue;
    }

    const doc = await prisma.productionJob.upsert({
      where: { jobId: job.jobId },
      update: {
        garmentType: job.garmentType,
        quantity: job.quantity,
        measurementSnapJson: measurements,
        conversionInstJson: job.conversionInstructions,
        bottomWearJson: job.bottomWearDetails || [],
      },
      create: {
        jobId: job.jobId,
        orderId,
        orderItemId: job.orderItemId,
        customerId,
        customerName,
        garmentType: job.garmentType,
        quantity: job.quantity,
        measurementSnapJson: measurements,
        conversionInstJson: job.conversionInstructions,
        bottomWearJson: job.bottomWearDetails || [],
        assignedDepartment: 'CUTTING',
        assignedEmployee: '',
        priority,
        dueDate,
        productionStatus: 'AWAITING_CUTTING',
        fulfillmentStatus: 'NOT_READY',
        reworkHistoryJson: [],
        transitionHistoryJson: [
          {
            fromStatus: 'NONE',
            toStatus: 'AWAITING_CUTTING',
            department: 'FRONT_DESK',
            actor: 'System',
            timestamp: new Date().toISOString(),
            note: `Production job ${job.jobId} created on order confirmation`,
          },
        ],
      },
    });
    results.push({
      ...doc,
      measurementSnapshot: doc.measurementSnapJson,
      conversionInstructions: doc.conversionInstJson,
      bottomWearDetails: doc.bottomWearJson,
      reworkHistory: doc.reworkHistoryJson,
      transitionHistory: doc.transitionHistoryJson,
    });
  }

  return results;
}

/**
 * Synchronizes existing ProductionJob rows (or creates missing ones for active orders)
 * when an Order transitions across Cutting -> Stitching -> QC -> Dispatch -> Delivered.
 */
export async function syncProductionJobProgressFromOrder(order: Record<string, any>): Promise<void> {
  if (!order || !order.id) return;
  const prisma = getPrisma();
  const orderId = String(order.id);
  const status = String(order.status || 'NEW').toUpperCase();
  if (status === 'CANCELLED') return;

  const existingJobs = await prisma.productionJob.findMany({ where: { orderId } });

  if (existingJobs.length === 0) {
    const items = Array.isArray(order.garmentQuantities)
      ? order.garmentQuantities
      : Array.isArray(order.items)
        ? order.items.map((it: any) => ({
            id: it.id,
            category: it.category || '',
            label: it.itemName || it.category || 'Garment',
            quantity: Number(it.quantity || 1),
          }))
        : [];
    if (items.length > 0 && status !== 'DELIVERED') {
      await syncProductionJobsForOrder({
        orderId,
        customerId: String(order.customer?.customerId || order.customerId || ''),
        customerName: String(order.customer?.customerName || 'Customer'),
        dueDate: String(order.billing?.dueDate || order.dueDateStr || ''),
        priority: (order.billing?.priority || order.priority || 'Normal') as any,
        measurements: (order.measurements || order.measurementsJson || {}) as any,
        garmentQuantities: items,
        conversionRecords: (order.conversionRecords || order.conversionJson || {}) as any,
        bottomWearRecords: (order.bottomWearRecords || order.bottomWearJson || []) as any,
      });
    }
  }

  const jobs = await prisma.productionJob.findMany({ where: { orderId } });
  if (jobs.length === 0) return;

  const specs: any[] = Array.isArray(order.garmentSpecs) ? order.garmentSpecs : [];
  const reworkSpec = specs.find((s) => s?.qcDetails?.status === 'REWORK_REQUIRED');
  const allQcPassed =
    specs.length > 0 && specs.every((s) => s?.qcDetails?.status === 'PASSED');

  let nextDept: 'FRONT_DESK' | 'CUTTING' | 'STITCHING' | 'QC' | 'DISPATCH' = 'CUTTING';
  let nextProdStatus: ProductionStageStatus = 'AWAITING_CUTTING';
  let nextFulfillment: FulfillmentStageStatus = 'NOT_READY';

  if (status === 'DELIVERED' || order.dispatchDetails?.isDelivered) {
    nextDept = 'DISPATCH';
    nextProdStatus = 'QC_APPROVED';
    nextFulfillment = 'DELIVERED';
  } else if (
    ['READY_FOR_DISPATCH', 'READY_FOR_TRIAL', 'COMPLETED'].includes(status) ||
    allQcPassed
  ) {
    nextDept = 'DISPATCH';
    nextProdStatus = 'QC_APPROVED';
    nextFulfillment = 'READY_FOR_PICKUP';
  } else if (reworkSpec) {
    nextDept = reworkSpec.qcDetails?.reworkDepartment === 'Cutting' ? 'CUTTING' : 'STITCHING';
    nextProdStatus = 'REWORK';
    nextFulfillment = 'NOT_READY';
  } else if (['READY_FOR_QC', 'IN_QC'].includes(status)) {
    nextDept = 'QC';
    nextProdStatus = 'AWAITING_QC';
    nextFulfillment = 'NOT_READY';
  } else if (['IN_STITCHING', 'CUTTING_COMPLETED'].includes(status) || order.cuttingDetails?.status === 'CUTTING_COMPLETED') {
    nextDept = 'STITCHING';
    const hasAssignedTailor = specs.some((s) => Boolean(s?.stitchingDetails?.tailorName));
    nextProdStatus = hasAssignedTailor ? 'STITCHING' : 'AWAITING_STITCHING';
    nextFulfillment = 'NOT_READY';
  } else if (status === 'IN_CUTTING' || order.cuttingDetails?.status === 'IN_CUTTING') {
    nextDept = 'CUTTING';
    nextProdStatus = 'CUTTING';
    nextFulfillment = 'NOT_READY';
  }

  const assignedTailor =
    specs.find((s) => s?.stitchingDetails?.tailorName)?.stitchingDetails?.tailorName || '';
  const dueDate = String(order.billing?.dueDate || order.dueDateStr || '');
  const priority = String(order.billing?.priority || order.priority || 'Normal');

  for (const job of jobs) {
    const needsUpdate =
      job.assignedDepartment !== nextDept ||
      job.productionStatus !== nextProdStatus ||
      job.fulfillmentStatus !== nextFulfillment ||
      (assignedTailor && job.assignedEmployee !== assignedTailor);

    if (!needsUpdate) continue;

    const transitions: any[] = Array.isArray(job.transitionHistoryJson)
      ? [...(job.transitionHistoryJson as any[])]
      : [];
    if (job.productionStatus !== nextProdStatus || job.fulfillmentStatus !== nextFulfillment) {
      transitions.push({
        fromStatus: job.productionStatus,
        toStatus: nextProdStatus,
        department: nextDept,
        actor: 'OrderSync',
        timestamp: new Date().toISOString(),
        note: `Synced from Order status ${status}`,
      });
    }

    await prisma.productionJob.update({
      where: { jobId: job.jobId },
      data: {
        assignedDepartment: nextDept,
        productionStatus: nextProdStatus,
        fulfillmentStatus: nextFulfillment,
        ...(assignedTailor && { assignedEmployee: assignedTailor }),
        ...(dueDate && { dueDate }),
        ...(priority && { priority }),
        transitionHistoryJson: transitions,
      },
    });
  }
}
