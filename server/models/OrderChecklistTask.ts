import mongoose, { Schema, Document } from 'mongoose';

export type ChecklistDepartment =
  | 'FRONT_DESK'
  | 'CUTTING'
  | 'STITCHING'
  | 'QC'
  | 'DISPATCH'
  | 'PAYMENT';

export interface IOrderChecklistTask extends Document {
  taskId: string;
  orderId: string;
  department: ChecklistDepartment;
  title: string;
  mandatory: boolean;
  orderIndex: number;
  status: 'PENDING' | 'COMPLETED';
  completedBy?: string;
  completedAt?: Date | null;
  notes?: string;
  templateId?: string;
  templateVersion?: number;
  createdAt: Date;
  updatedAt: Date;
}

const OrderChecklistTaskSchema = new Schema<IOrderChecklistTask>(
  {
    taskId: { type: String, required: true },
    orderId: { type: String, required: true, index: true },
    department: {
      type: String,
      enum: ['FRONT_DESK', 'CUTTING', 'STITCHING', 'QC', 'DISPATCH', 'PAYMENT'],
      required: true,
      index: true,
    },
    title: { type: String, required: true },
    mandatory: { type: Boolean, default: true },
    orderIndex: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['PENDING', 'COMPLETED'],
      default: 'PENDING',
      index: true,
    },
    completedBy: { type: String, default: '' },
    completedAt: { type: Date, default: null },
    notes: { type: String, default: '' },
    templateId: { type: String, default: '' },
    templateVersion: { type: Number, default: 1 },
  },
  { timestamps: true }
);

OrderChecklistTaskSchema.index({ orderId: 1, taskId: 1 }, { unique: true });

export const OrderChecklistTaskModel =
  mongoose.models.OrderChecklistTask ||
  mongoose.model<IOrderChecklistTask>('OrderChecklistTask', OrderChecklistTaskSchema);
