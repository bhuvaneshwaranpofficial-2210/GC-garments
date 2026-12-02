import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IGarmentConversion extends Document {
  orderId: string;
  customerId?: string;
  customerName?: string;
  billNumber?: string;
  unit: 'in' | 'cm';
  worksheet: Record<string, string>;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export function createConversionSchema(collectionName: string): Schema<IGarmentConversion> {
  return new Schema<IGarmentConversion>(
    {
      orderId: { type: String, required: true, unique: true, index: true },
      customerId: { type: String, default: '', index: true },
      customerName: { type: String, default: '' },
      billNumber: { type: String, default: '' },
      unit: { type: String, enum: ['in', 'cm'], default: 'in' },
      worksheet: { type: Schema.Types.Mixed, default: {} },
      updatedBy: { type: String, default: '' },
    },
    {
      timestamps: true,
      collection: collectionName,
    }
  );
}

const SareeConversionSchema = createConversionSchema('saree_conversions');

export const SareeConversionModel: Model<IGarmentConversion> =
  mongoose.models.SareeConversion ||
  mongoose.model<IGarmentConversion>('SareeConversion', SareeConversionSchema);
