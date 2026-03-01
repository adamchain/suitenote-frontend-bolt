import mongoose, { Schema, Document } from 'mongoose';
import type { Session } from '@standard/shared';

export interface SessionDocument extends Omit<Session, '_id'>, Document {
  metadata?: Record<string, any>;
}

const SessionSchema = new Schema(
  {
    userId: { type: Schema.Types.Mixed, required: true }, // Can be ObjectId or string for pending signup
    userType: {
      type: String,
      required: true,
      enum: ['user', 'external_user'],
    },
    organizationId: { type: Schema.Types.Mixed, ref: 'Organization', required: true }, // Can be ObjectId or string
    refreshToken: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true },
    ipAddress: { type: String },
    userAgent: { type: String },
    metadata: { type: Schema.Types.Mixed }, // For storing pending signup data
  },
  {
    timestamps: true,
  }
);

// Indexes
SessionSchema.index({ userId: 1, userType: 1 });
SessionSchema.index({ refreshToken: 1 });
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL index

export const SessionModel = mongoose.model<SessionDocument>('Session', SessionSchema);
