import mongoose, { Schema, Document } from 'mongoose';
import crypto from 'crypto';
import type { TeamInvitation, InvitationStatus } from '@standard/shared';

export interface InvitationDocument extends Omit<TeamInvitation, '_id'>, Document {}

const InvitationSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team' },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true }, // Optional phone for direct login support
    roleId: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'accepted', 'expired', 'revoked'] as InvitationStatus[],
      default: 'pending',
    },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true },
    token: { type: String, required: true, unique: true },
    acceptedAt: { type: Date },
    acceptedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    message: { type: String, trim: true },
    lastSentAt: { type: Date },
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
InvitationSchema.index({ organizationId: 1 });
InvitationSchema.index({ organizationId: 1, email: 1 });
InvitationSchema.index({ phone: 1, status: 1 }); // For phone-based login lookup
InvitationSchema.index({ token: 1 }, { unique: true });
InvitationSchema.index({ status: 1 });
InvitationSchema.index({ expiresAt: 1 });
InvitationSchema.index({ teamId: 1 });

// Generate unique token before saving
InvitationSchema.pre('save', function (next) {
  if (!this.token) {
    this.token = crypto.randomBytes(32).toString('hex');
  }
  next();
});

// Set default expiration (7 days)
InvitationSchema.pre('save', function (next) {
  if (!this.expiresAt) {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);
    this.expiresAt = expiresAt;
  }
  next();
});

export const InvitationModel = mongoose.model<InvitationDocument>('Invitation', InvitationSchema);
