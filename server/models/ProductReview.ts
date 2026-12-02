import mongoose, { Schema, Document } from 'mongoose';

export type ReviewModerationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface IProductReview extends Document {
  reviewId: string;
  productId: string;
  customerId: string;
  customerDisplayName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  moderationStatus: ReviewModerationStatus;
  moderatedBy?: string;
  moderatedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ProductReviewSchema = new Schema<IProductReview>(
  {
    reviewId: { type: String, required: true, unique: true, index: true },
    productId: { type: String, required: true, index: true },
    customerId: { type: String, required: true, index: true },
    customerDisplayName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, default: '' },
    comment: { type: String, required: true },
    verifiedPurchase: { type: Boolean, default: false },
    moderationStatus: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    moderatedBy: { type: String, default: '' },
    moderatedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ProductReviewSchema.index({ productId: 1, customerId: 1 }, { unique: true });

export const ProductReviewModel =
  mongoose.models.ProductReview ||
  mongoose.model<IProductReview>('ProductReview', ProductReviewSchema);
