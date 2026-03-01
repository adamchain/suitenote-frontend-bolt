import mongoose, { Schema, Document } from 'mongoose';

export interface CustomModuleRecordDocument extends Document {
  organizationId: mongoose.Types.ObjectId;
  moduleId: mongoose.Types.ObjectId; // Reference to CustomModule
  moduleName: string; // Denormalized for querying
  data: Record<string, unknown>; // Dynamic field values
  createdBy: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CustomModuleRecordSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    moduleId: { type: Schema.Types.ObjectId, ref: 'CustomModule', required: true },
    moduleName: { type: String, required: true, index: true },
    data: { type: Schema.Types.Mixed, default: {} },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Indexes
CustomModuleRecordSchema.index({ organizationId: 1, moduleName: 1 });
CustomModuleRecordSchema.index({ organizationId: 1, moduleId: 1 });
CustomModuleRecordSchema.index({ organizationId: 1, moduleName: 1, createdAt: -1 });

export const CustomModuleRecordModel = mongoose.model<CustomModuleRecordDocument>(
  'CustomModuleRecord',
  CustomModuleRecordSchema
);
