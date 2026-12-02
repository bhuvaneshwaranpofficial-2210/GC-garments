import { ProductionJobModel, ProductionJobDocument, ProductionStageStatus, FulfillmentStageStatus } from '../models/ProductionJob';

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
export async function syncProductionJobsForOrder(input: CreateJobsForOrderInput): Promise<ProductionJobDocument[]> {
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

  const results: ProductionJobDocument[] = [];

  for (const job of jobsToCreate) {
    const doc = await ProductionJobModel.findOneAndUpdate(
      { jobId: job.jobId },
      {
        $setOnInsert: {
          jobId: job.jobId,
          orderId,
          orderItemId: job.orderItemId,
          customerId,
          customerName,
          garmentType: job.garmentType,
          quantity: job.quantity,
          measurementSnapshot: measurements,
          conversionInstructions: job.conversionInstructions,
          bottomWearDetails: job.bottomWearDetails || [],
          assignedDepartment: 'CUTTING',
          assignedEmployee: '',
          priority,
          dueDate,
          productionStatus: 'AWAITING_CUTTING' as ProductionStageStatus,
          fulfillmentStatus: 'NOT_READY' as FulfillmentStageStatus,
          reworkHistory: [],
          transitionHistory: [
            {
              fromStatus: 'NONE',
              toStatus: 'AWAITING_CUTTING',
              department: 'FRONT_DESK',
              actor: 'System',
              timestamp: new Date(),
              note: `Production job ${job.jobId} created on order confirmation`,
            },
          ],
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    if (doc) {
      results.push(doc);
    }
  }

  return results;
}
