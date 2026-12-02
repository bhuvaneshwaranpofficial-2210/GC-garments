import mongoose, { Schema, Document } from 'mongoose';

export type MediaCategory =
  | 'ORDER_REFERENCE'
  | 'CATALOG_PRODUCT'
  | 'DESIGN_STUDIO'
  | 'ATTACHMENT'
  | 'HERO_BANNER'
  | 'CATEGORY_BANNER'
  | 'COLLECTION_COVER'
  | 'PROMO_BANNER'
  | 'EDITORIAL'
  | 'BRAND_ASSET'
  | 'INVENTORY_REFERENCE';

export const PUBLIC_MEDIA_CATEGORIES: MediaCategory[] = [
  'CATALOG_PRODUCT',
  'HERO_BANNER',
  'CATEGORY_BANNER',
  'COLLECTION_COVER',
  'PROMO_BANNER',
  'EDITORIAL',
  'BRAND_ASSET',
];

export interface IMediaAssetDoc extends Document {
  fileId: string;
  originalFilename: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  fileSize: number;
  checksum: string;
  storageType: 'BSON' | 'GRIDFS';
  data?: Buffer;
  gridfsFileId?: mongoose.Types.ObjectId;
  uploadedAt: Date;
  uploadedBy: string;
  branchId: string;
  orderId: string;
  garmentItemId: string;
  garmentType: string;
  customerId: string;
  category: MediaCategory;
  title: string;
  altText: string;
  notes: string;
  tags: string[];
  usageRefs: string[];
  width?: number;
  height?: number;
  isDeleted: boolean;
}

const MediaAssetSchema = new Schema<IMediaAssetDoc>(
  {
    fileId: { type: String, required: true, unique: true, index: true },
    originalFilename: { type: String, required: true },
    mimeType: {
      type: String,
      required: true,
      enum: ['image/jpeg', 'image/png', 'image/webp'],
    },
    fileSize: { type: Number, required: true },
    checksum: { type: String, required: true, index: true },
    storageType: {
      type: String,
      required: true,
      enum: ['BSON', 'GRIDFS'],
      default: 'BSON',
    },
    // Stored as BSON Binary in MongoDB Atlas for files <= 8MB; excluded by default from metadata queries
    data: { type: Buffer, select: false },
    // Reference to MongoDB GridFS file when fileSize > 8MB
    gridfsFileId: { type: Schema.Types.ObjectId, index: true },
    uploadedAt: { type: Date, default: Date.now, index: true },
    uploadedBy: { type: String, default: 'SYSTEM' },
    branchId: { type: String, default: 'BR-001', index: true },
    orderId: { type: String, default: '', index: true },
    garmentItemId: { type: String, default: '', index: true },
    garmentType: { type: String, default: '' },
    customerId: { type: String, default: '', index: true },
    category: {
      type: String,
      enum: [
        'ORDER_REFERENCE',
        'CATALOG_PRODUCT',
        'DESIGN_STUDIO',
        'ATTACHMENT',
        'HERO_BANNER',
        'CATEGORY_BANNER',
        'COLLECTION_COVER',
        'PROMO_BANNER',
        'EDITORIAL',
        'BRAND_ASSET',
        'INVENTORY_REFERENCE',
      ],
      default: 'ORDER_REFERENCE',
      index: true,
    },
    title: { type: String, default: '' },
    altText: { type: String, default: '' },
    notes: { type: String, default: '' },
    tags: { type: [String], default: [] },
    usageRefs: { type: [String], default: [] },
    width: { type: Number },
    height: { type: Number },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  {
    timestamps: true,
    collection: 'media_assets',
  }
);

MediaAssetSchema.index({ orderId: 1, garmentItemId: 1, isDeleted: 1 });
MediaAssetSchema.index({ customerId: 1, category: 1, isDeleted: 1 });

export const MediaAssetModel = mongoose.model<IMediaAssetDoc>('MediaAsset', MediaAssetSchema);
