import mongoose, { Schema, Document } from 'mongoose';

export type NotificationStatus = 'QUEUED' | 'SENT' | 'DELIVERED' | 'FAILED' | 'NOT_CONFIGURED';

export interface INotificationLog extends Document {
  notificationId: string;
  channel: 'WHATSAPP' | 'EMAIL';
  eventType: string;
  orderId?: string;
  customerId?: string;
  recipient: string;
  templateName?: string;
  messageBody: string;
  idempotencyKey?: string;
  status: NotificationStatus;
  providerMessageId?: string;
  attempts: number;
  lastError?: string;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationLogSchema = new Schema<INotificationLog>(
  {
    notificationId: { type: String, required: true, unique: true, index: true },
    channel: { type: String, enum: ['WHATSAPP', 'EMAIL'], required: true, index: true },
    eventType: { type: String, required: true, index: true },
    orderId: { type: String, default: '', index: true },
    customerId: { type: String, default: '' },
    recipient: { type: String, required: true },
    templateName: { type: String, default: '' },
    messageBody: { type: String, required: true },
    idempotencyKey: { type: String, unique: true, sparse: true },
    status: {
      type: String,
      enum: ['QUEUED', 'SENT', 'DELIVERED', 'FAILED', 'NOT_CONFIGURED'],
      default: 'QUEUED',
      index: true,
    },
    providerMessageId: { type: String, default: '' },
    attempts: { type: Number, default: 1 },
    lastError: { type: String, default: '' },
  },
  { timestamps: true }
);

export const NotificationLogModel =
  mongoose.models.NotificationLog ||
  mongoose.model<INotificationLog>('NotificationLog', NotificationLogSchema);
