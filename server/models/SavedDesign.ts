import mongoose, { Schema, Document } from 'mongoose';

export type SavedDesignStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'MODIFICATION_REQUESTED'
  | 'ORDERED';

export interface IDesignApprovalEntry {
  action: string;
  actor: string;
  note?: string;
  timestamp: string;
}

export interface ISavedDesign extends Document {
  designProjectId: string;
  customerId: string;
  title: string;
  garmentId: string;
  garmentName: string;
  garmentCategory: string;
  silhouette: {
    view: 'front' | 'back' | 'side';
    style: string;
  };
  fabricId?: string;
  fabricName?: string;
  customerProvidedFabric: boolean;
  colorName: string;
  colorHex: string;
  frontNeckId?: string;
  frontNeckName?: string;
  backNeckId?: string;
  backNeckName?: string;
  sleeveId?: string;
  sleeveName?: string;
  sleeveLength?: string;
  borderStyle?: string;
  liningOption?: string;
  workIds: string[];
  workNames: string[];
  designNotes?: string;
  previewConfig: Record<string, any>;
  quotationSnapshot?: Record<string, any> | null;
  status: SavedDesignStatus;
  approvalHistory: IDesignApprovalEntry[];
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

const SavedDesignSchema = new Schema<ISavedDesign>(
  {
    designProjectId: { type: String, required: true, unique: true, index: true },
    customerId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    garmentId: { type: String, required: true },
    garmentName: { type: String, required: true },
    garmentCategory: { type: String, required: true },
    silhouette: {
      view: { type: String, enum: ['front', 'back', 'side'], default: 'front' },
      style: { type: String, default: 'Classic' },
    },
    fabricId: { type: String, default: '' },
    fabricName: { type: String, default: '' },
    customerProvidedFabric: { type: Boolean, default: false },
    colorName: { type: String, default: 'Burgundy' },
    colorHex: { type: String, default: '#571B2A' },
    frontNeckId: { type: String, default: '' },
    frontNeckName: { type: String, default: '' },
    backNeckId: { type: String, default: '' },
    backNeckName: { type: String, default: '' },
    sleeveId: { type: String, default: '' },
    sleeveName: { type: String, default: '' },
    sleeveLength: { type: String, default: 'Elbow' },
    borderStyle: { type: String, default: 'None' },
    liningOption: { type: String, default: 'Cotton Lining' },
    workIds: { type: [String], default: [] },
    workNames: { type: [String], default: [] },
    designNotes: { type: String, default: '' },
    previewConfig: { type: Schema.Types.Mixed, default: {} },
    quotationSnapshot: { type: Schema.Types.Mixed, default: null },
    status: {
      type: String,
      enum: ['DRAFT', 'SUBMITTED', 'APPROVED', 'MODIFICATION_REQUESTED', 'ORDERED'],
      default: 'DRAFT',
      index: true,
    },
    approvalHistory: {
      type: [
        {
          action: { type: String, required: true },
          actor: { type: String, required: true },
          note: { type: String, default: '' },
          timestamp: { type: String, required: true },
        },
      ],
      default: [],
    },
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

export const SavedDesignModel =
  mongoose.models.SavedDesign ||
  mongoose.model<ISavedDesign>('SavedDesign', SavedDesignSchema);
