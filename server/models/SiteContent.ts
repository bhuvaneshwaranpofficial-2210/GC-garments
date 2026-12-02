import mongoose, { Schema, Document } from 'mongoose';

export type SiteContentSection =
  | 'HERO'
  | 'ANNOUNCEMENT'
  | 'CATEGORY'
  | 'COLLECTION'
  | 'PROMO_BANNER'
  | 'EDITORIAL'
  | 'FAQ'
  | 'CONTACT'
  | 'SEO_OVERRIDE';

export interface ISiteContentDoc extends Document {
  key: string;
  section: SiteContentSection;
  title: string;
  subtitle?: string;
  body?: string;
  mediaFileIds: string[];
  seoTitle?: string;
  seoDescription?: string;
  data?: Record<string, any>;
  isPublished: boolean;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const SiteContentSchema = new Schema<ISiteContentDoc>(
  {
    key: { type: String, required: true, unique: true, index: true },
    section: {
      type: String,
      required: true,
      enum: [
        'HERO',
        'ANNOUNCEMENT',
        'CATEGORY',
        'COLLECTION',
        'PROMO_BANNER',
        'EDITORIAL',
        'FAQ',
        'CONTACT',
        'SEO_OVERRIDE',
      ],
      index: true,
    },
    title: { type: String, required: true },
    subtitle: { type: String, default: '' },
    body: { type: String, default: '' },
    mediaFileIds: { type: [String], default: [] },
    seoTitle: { type: String, default: '' },
    seoDescription: { type: String, default: '' },
    data: { type: Schema.Types.Mixed, default: {} },
    isPublished: { type: Boolean, default: true, index: true },
    updatedBy: { type: String, default: 'SYSTEM' },
  },
  {
    timestamps: true,
    collection: 'site_contents',
  }
);

export const SiteContentModel = mongoose.model<ISiteContentDoc>('SiteContent', SiteContentSchema);
