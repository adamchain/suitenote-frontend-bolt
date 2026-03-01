import mongoose, { Schema, Document } from 'mongoose';
import type { PipelineStage } from '@standard/shared';

export interface PipelineStageDocument extends Omit<PipelineStage, '_id'>, Document {}

const PipelineStageSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    order: { type: Number, required: true },
    isActive: { type: Boolean, required: true, default: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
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
PipelineStageSchema.index({ organizationId: 1, order: 1 });
PipelineStageSchema.index({ organizationId: 1, name: 1 }, { unique: true });

export const PipelineStageModel = mongoose.model<PipelineStageDocument>('PipelineStage', PipelineStageSchema);
