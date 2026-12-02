import mongoose, { Schema, Document } from 'mongoose';

export type PublicationStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'PUBLISHED'
  | 'UNPUBLISHED'
  | 'ARCHIVED';

export type ProductAvailability =
  | 'IN_STOCK'
  | 'LOW_STOCK'
  | 'OUT_OF_STOCK'
  | 'MADE_TO_ORDER';

export type ImageAngle = 'front' | 'back' | 'side' | 'detail';

export interface CatalogImageMeta {
  url: string;
  angle: ImageAngle;
  isPrimary: boolean;
  size?: number;
  mimeType?: string;
}

export interface CatalogVariant {
  sku: string;
  size: string;
  color: string;
  stock: number;
  availability: ProductAvailability;
  priceAdjustment: number;
}

export interface CatalogProductDocument extends Document {
  productId: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  mrp?: number;
  costPrice?: number;
  publicationStatus: PublicationStatus;
  isActive: boolean;
  availability: ProductAvailability;
  customizable: boolean;
  images: string[];
  imageGallery: CatalogImageMeta[];
  mainImage: string;
  variants: CatalogVariant[];
  description: string;
  fabricNote: string;
  fabric?: string;
  occasion?: string;
  embellishment?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CatalogProductSchema = new Schema<CatalogProductDocument>(
  {
    productId: { type: String, required: true, unique: true, index: true },
    sku: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    category: { type: String, required: true, index: true },
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, min: 0 },
    costPrice: { type: Number, default: 0, min: 0 },
    publicationStatus: {
      type: String,
      enum: ['DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED'],
      default: 'DRAFT',
      index: true,
    },
    isActive: { type: Boolean, default: true, index: true },
    availability: {
      type: String,
      enum: ['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'MADE_TO_ORDER'],
      default: 'MADE_TO_ORDER',
    },
    customizable: { type: Boolean, default: true },
    images: { type: [String], default: [] },
    imageGallery: {
      type: [
        {
          url: { type: String, required: true },
          angle: { type: String, enum: ['front', 'back', 'side', 'detail'], default: 'front' },
          isPrimary: { type: Boolean, default: false },
          size: { type: Number, default: 0 },
          mimeType: { type: String, default: '' },
        },
      ],
      default: [],
    },
    mainImage: { type: String, default: '' },
    variants: {
      type: [
        {
          sku: { type: String, required: true },
          size: { type: String, required: true },
          color: { type: String, default: 'Standard' },
          stock: { type: Number, default: 0, min: 0 },
          availability: {
            type: String,
            enum: ['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'MADE_TO_ORDER'],
            default: 'IN_STOCK',
          },
          priceAdjustment: { type: Number, default: 0 },
        },
      ],
      default: [],
    },
    description: { type: String, default: '' },
    fabricNote: { type: String, default: '' },
    fabric: { type: String, default: '' },
    occasion: { type: String, default: '' },
    embellishment: { type: String, default: '' },
  },
  { timestamps: true }
);

export const CatalogProductModel =
  mongoose.models.CatalogProduct ||
  mongoose.model<CatalogProductDocument>('CatalogProduct', CatalogProductSchema);
