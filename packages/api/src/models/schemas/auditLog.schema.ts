import mongoose, { Schema, Document } from 'mongoose';
import type { AuditLog } from '@standard/shared';

export interface AuditLogDocument extends Omit<AuditLog, '_id'>, Document {}

const AuditLogSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    actorId: { type: Schema.Types.ObjectId, required: true },
    actorType: {
      type: String,
      required: true,
      enum: ['user', 'external_user', 'system'],
    },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: Schema.Types.ObjectId, required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
    ipAddress: { type: String },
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
AuditLogSchema.index({ organizationId: 1, createdAt: -1 });
AuditLogSchema.index({ organizationId: 1, actorId: 1 });
AuditLogSchema.index({ organizationId: 1, entityType: 1, entityId: 1 });
AuditLogSchema.index({ organizationId: 1, action: 1 });

// Make audit logs immutable (no updates allowed)
AuditLogSchema.pre('updateOne', function () {
  throw new Error('Audit logs cannot be modified');
});

AuditLogSchema.pre('findOneAndUpdate', function () {
  throw new Error('Audit logs cannot be modified');
});

export const AuditLogModel = mongoose.model<AuditLogDocument>('AuditLog', AuditLogSchema);
