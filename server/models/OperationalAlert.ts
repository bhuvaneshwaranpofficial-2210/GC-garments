import mongoose, { Schema, Document } from 'mongoose';

export interface IOperationalAlert extends Document {
  alertKey: string;
  orderId: string;
  department: string;
  type: 'OVERDUE_ORDER' | 'PENDING_WORK' | 'MANDATORY_INCOMPLETE';
  title: string;
  reason: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const OperationalAlertSchema = new Schema<IOperationalAlert>(
  {
    alertKey: { type: String, required: true, unique: true, index: true },
    orderId: { type: String, required: true, index: true },
    department: { type: String, default: 'OPERATIONS' },
    type: {
      type: String,
      enum: ['OVERDUE_ORDER', 'PENDING_WORK', 'MANDATORY_INCOMPLETE'],
      default: 'OVERDUE_ORDER',
    },
    title: { type: String, required: true },
    reason: { type: String, default: '' },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const OperationalAlertModel =
  mongoose.models.OperationalAlert ||
  mongoose.model<IOperationalAlert>('OperationalAlert', OperationalAlertSchema);
