import mongoose, { Schema, Document } from 'mongoose';
import type { TrashItem } from '@standard/shared';

export interface TrashItemDocument extends Omit<TrashItem, '_id'>, Document {}

const TrashItemSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    entityType: { type: String, required: true, trim: true }, // contact, task, file, etc.
    entityId: { type: Schema.Types.ObjectId, required: true },
    entityData: { type: Schema.Types.Mixed, required: true }, // Full snapshot of deleted entity
    relatedData: { type: Schema.Types.Mixed, default: {} }, // Related entities (notes, relationships, etc.)
    deletedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    deletedAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true }, // Auto-calculated: deletedAt + 7 days
    displayName: { type: String, required: true, trim: true }, // Human-readable name for display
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

// Indexes for efficient querying
TrashItemSchema.index({ organizationId: 1, deletedAt: -1 });
TrashItemSchema.index({ organizationId: 1, entityType: 1 });
TrashItemSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL index for auto-deletion

// Text index for search
TrashItemSchema.index({ displayName: 'text' });

export const TrashItemModel = mongoose.model<TrashItemDocument>('TrashItem', TrashItemSchema);
