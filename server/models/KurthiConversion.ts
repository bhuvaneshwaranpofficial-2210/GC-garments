import mongoose, { Model } from 'mongoose';
import { IGarmentConversion, createConversionSchema } from './SareeConversion';

const KurthiConversionSchema = createConversionSchema('kurthi_conversions');

export const KurthiConversionModel: Model<IGarmentConversion> =
  mongoose.models.KurthiConversion ||
  mongoose.model<IGarmentConversion>('KurthiConversion', KurthiConversionSchema);
