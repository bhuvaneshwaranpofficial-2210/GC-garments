import mongoose, { Schema, Document } from 'mongoose';
import { ChecklistDepartment } from './OrderChecklistTask';

export interface IChecklistTemplateTask {
  taskId: string;
  title: string;
  mandatory: boolean;
  orderIndex: number;
}

export interface IChecklistTemplate extends Document {
  templateId: string;
  name: string;
  department: ChecklistDepartment;
  garmentCategories: string[];
  isActive: boolean;
  version: number;
  tasks: IChecklistTemplateTask[];
  createdAt: Date;
  updatedAt: Date;
}

const ChecklistTemplateSchema = new Schema<IChecklistTemplate>(
  {
    templateId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    department: {
      type: String,
      enum: ['FRONT_DESK', 'CUTTING', 'STITCHING', 'QC', 'DISPATCH', 'PAYMENT'],
      required: true,
      index: true,
    },
    garmentCategories: { type: [String], default: [] },
    isActive: { type: Boolean, default: true, index: true },
    version: { type: Number, default: 1 },
    tasks: {
      type: [
        {
          taskId: { type: String, required: true },
          title: { type: String, required: true },
          mandatory: { type: Boolean, default: true },
          orderIndex: { type: Number, default: 0 },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

export const ChecklistTemplateModel =
  mongoose.models.ChecklistTemplate ||
  mongoose.model<IChecklistTemplate>('ChecklistTemplate', ChecklistTemplateSchema);
