import mongoose, { Schema, Document } from 'mongoose';

export interface ITailoringGarment extends Document {
  garmentId: string;
  name: string;
  category: string;
  description: string;
  imageUrl?: string;
  basePrice: number;
  turnaroundDays: number;
  isActive: boolean;
}

const TailoringGarmentSchema = new Schema<ITailoringGarment>(
  {
    garmentId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    category: { type: String, required: true },
    description: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    basePrice: { type: Number, required: true, min: 0 },
    turnaroundDays: { type: Number, default: 7, min: 1 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const TailoringGarmentModel =
  mongoose.models.TailoringGarment ||
  mongoose.model<ITailoringGarment>('TailoringGarment', TailoringGarmentSchema);

export interface ITailoringFabric extends Document {
  fabricId: string;
  name: string;
  code: string;
  category: string;
  imageUrl?: string;
  description: string;
  colors: string[];
  pricePerMetre: number;
  defaultMetres: number;
  compatibleGarments: string[];
  isActive: boolean;
}

const TailoringFabricSchema = new Schema<ITailoringFabric>(
  {
    fabricId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    code: { type: String, default: '' },
    category: { type: String, default: 'Silk' },
    imageUrl: { type: String, default: '' },
    description: { type: String, default: '' },
    colors: { type: [String], default: [] },
    pricePerMetre: { type: Number, required: true, min: 0 },
    defaultMetres: { type: Number, default: 2, min: 0.5 },
    compatibleGarments: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const TailoringFabricModel =
  mongoose.models.TailoringFabric ||
  mongoose.model<ITailoringFabric>('TailoringFabric', TailoringFabricSchema);

export interface ITailoringDesign extends Document {
  designId: string;
  name: string;
  code: string;
  designCategory: 'FRONT_NECK' | 'BACK_NECK' | 'SLEEVE' | 'SHOULDER' | 'OTHER';
  imageUrl?: string;
  description: string;
  additionalPrice: number;
  compatibleGarments: string[];
  displayOrder: number;
  isActive: boolean;
}

const TailoringDesignSchema = new Schema<ITailoringDesign>(
  {
    designId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    code: { type: String, default: '' },
    designCategory: {
      type: String,
      enum: ['FRONT_NECK', 'BACK_NECK', 'SLEEVE', 'SHOULDER', 'OTHER'],
      required: true,
    },
    imageUrl: { type: String, default: '' },
    description: { type: String, default: '' },
    additionalPrice: { type: Number, default: 0, min: 0 },
    compatibleGarments: { type: [String], default: [] },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const TailoringDesignModel =
  mongoose.models.TailoringDesign ||
  mongoose.model<ITailoringDesign>('TailoringDesign', TailoringDesignSchema);

export interface ITailoringWork extends Document {
  workId: string;
  name: string;
  description: string;
  imageUrl?: string;
  pricingMethod: 'FIXED' | 'PER_GARMENT' | 'PER_UNIT';
  price: number;
  compatibleGarments: string[];
  isActive: boolean;
}

const TailoringWorkSchema = new Schema<ITailoringWork>(
  {
    workId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    pricingMethod: { type: String, enum: ['FIXED', 'PER_GARMENT', 'PER_UNIT'], default: 'FIXED' },
    price: { type: Number, required: true, min: 0 },
    compatibleGarments: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const TailoringWorkModel =
  mongoose.models.TailoringWork ||
  mongoose.model<ITailoringWork>('TailoringWork', TailoringWorkSchema);

export interface ITailoringSettings extends Document {
  key: string;
  advancePercentage: number;
  deliveryCharge: number;
}

const TailoringSettingsSchema = new Schema<ITailoringSettings>(
  {
    key: { type: String, required: true, unique: true, default: 'GLOBAL' },
    advancePercentage: { type: Number, default: 50, min: 0, max: 100 },
    deliveryCharge: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

export const TailoringSettingsModel =
  mongoose.models.TailoringSettings ||
  mongoose.model<ITailoringSettings>('TailoringSettings', TailoringSettingsSchema);
