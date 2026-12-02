import mongoose, { Schema, Document } from 'mongoose';

export type ProductionStageStatus =
  | 'AWAITING_CUTTING'
  | 'CUTTING'
  | 'AWAITING_STITCHING'
  | 'STITCHING'
  | 'AWAITING_QC'
  | 'REWORK'
  | 'QC_APPROVED';

export type FulfillmentStageStatus =
  | 'NOT_READY'
  | 'READY_FOR_PICKUP'
  | 'READY_FOR_DISPATCH'
  | 'DISPATCHED'
  | 'DELIVERED';

export interface ProductionTransitionEntry {
  fromStatus: string;
  toStatus: string;
  department: string;
  actor: string;
  timestamp: Date;
  note?: string;
}

export interface ReworkHistoryEntry {
  defectReason: string;
  routedToDepartment: 'CUTTING' | 'STITCHING';
  reportedBy: string;
  timestamp: Date;
  resolved: boolean;
}

export interface ProductionJobDocument extends Document {
  jobId: string;
  orderId: string;
  orderItemId: string;
  customerId: string;
  customerName: string;
  garmentType: string;
  quantity: number;
  measurementSnapshot: Record<string, any>;
  conversionInstructions: Record<string, any>;
  bottomWearDetails?: {
    type: string;
    quantity: number;
  }[];
  assignedDepartment: 'FRONT_DESK' | 'CUTTING' | 'STITCHING' | 'QC' | 'DISPATCH';
  assignedEmployee: string;
  priority: 'Normal' | 'Urgent' | 'Express';
  dueDate: string;
  productionStatus: ProductionStageStatus;
  fulfillmentStatus: FulfillmentStageStatus;
  reworkHistory: ReworkHistoryEntry[];
  transitionHistory: ProductionTransitionEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const ProductionJobSchema = new Schema<ProductionJobDocument>(
  {
    jobId: { type: String, required: true, unique: true, index: true },
    orderId: { type: String, required: true, index: true },
    orderItemId: { type: String, required: true, index: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    garmentType: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    measurementSnapshot: { type: Schema.Types.Mixed, default: {} },
    conversionInstructions: { type: Schema.Types.Mixed, default: {} },
    bottomWearDetails: { type: Schema.Types.Mixed, default: [] },
    assignedDepartment: {
      type: String,
      enum: ['FRONT_DESK', 'CUTTING', 'STITCHING', 'QC', 'DISPATCH'],
      default: 'CUTTING',
      index: true,
    },
    assignedEmployee: { type: String, default: '' },
    priority: { type: String, enum: ['Normal', 'Urgent', 'Express'], default: 'Normal' },
    dueDate: { type: String, default: '' },
    productionStatus: {
      type: String,
      enum: [
        'AWAITING_CUTTING',
        'CUTTING',
        'AWAITING_STITCHING',
        'STITCHING',
        'AWAITING_QC',
        'REWORK',
        'QC_APPROVED',
      ],
      default: 'AWAITING_CUTTING',
      index: true,
    },
    fulfillmentStatus: {
      type: String,
      enum: ['NOT_READY', 'READY_FOR_PICKUP', 'READY_FOR_DISPATCH', 'DISPATCHED', 'DELIVERED'],
      default: 'NOT_READY',
    },
    reworkHistory: { type: [Schema.Types.Mixed], default: [] },
    transitionHistory: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true, collection: 'production_jobs' }
);

export const ProductionJobModel = mongoose.model<ProductionJobDocument>(
  'ProductionJob',
  ProductionJobSchema
);
