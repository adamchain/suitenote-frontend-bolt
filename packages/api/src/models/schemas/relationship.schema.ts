import mongoose, { Schema, Document } from 'mongoose';
import type { Relationship } from '@standard/shared';

export interface RelationshipDocument extends Omit<Relationship, '_id'>, Document {}

const RelationshipSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    fromEntityType: { type: String, required: true, trim: true }, // e.g., 'contact', 'asset'
    fromEntityId: { type: Schema.Types.ObjectId, required: true },
    toEntityType: { type: String, required: true, trim: true },
    toEntityId: { type: Schema.Types.ObjectId, required: true },
    relationshipType: { type: String, required: true, trim: true }, // e.g., 'tenant_of', 'owns', 'assigned_to'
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

// Indexes for efficient querying
RelationshipSchema.index({ organizationId: 1 });
RelationshipSchema.index({ organizationId: 1, fromEntityType: 1, fromEntityId: 1 });
RelationshipSchema.index({ organizationId: 1, toEntityType: 1, toEntityId: 1 });
RelationshipSchema.index({ organizationId: 1, relationshipType: 1 });

// Unique constraint to prevent duplicate relationships
RelationshipSchema.index(
  {
    organizationId: 1,
    fromEntityType: 1,
    fromEntityId: 1,
    toEntityType: 1,
    toEntityId: 1,
    relationshipType: 1,
  },
  { unique: true }
);

export const RelationshipModel = mongoose.model<RelationshipDocument>('Relationship', RelationshipSchema);
