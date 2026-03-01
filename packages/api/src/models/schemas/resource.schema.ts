import mongoose, { Schema, Document, Types } from 'mongoose';
import type { Resource } from '@standard/shared';

export interface ResourceDocument extends Document {
  organizationId: Types.ObjectId;
  locationId?: Types.ObjectId;
  name: string;
  type: string;
  capacity?: number;
  description?: string;
  isActive: boolean;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const ResourceSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
    name: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true }, // 'room', 'vehicle', 'equipment', etc.
    capacity: { type: Number }, // For rooms, max occupants
    description: { type: String, trim: true },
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
ResourceSchema.index({ organizationId: 1, type: 1 });
ResourceSchema.index({ organizationId: 1, locationId: 1 });
ResourceSchema.index({ organizationId: 1, isActive: 1 });

export const ResourceModel = mongoose.model<ResourceDocument>('Resource', ResourceSchema);
