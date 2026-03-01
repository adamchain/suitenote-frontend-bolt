import mongoose, { Schema, Document } from 'mongoose';
import type { Team } from '@standard/shared';

export interface TeamDocument extends Omit<Team, '_id'>, Document {}

const TeamSettingsSchema = new Schema(
  {
    sharedCalendarEnabled: { type: Boolean, default: false },
    adminCalendarUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    canSharePortals: { type: Boolean, default: false },
    sharedPortalContactIds: [{ type: Schema.Types.ObjectId, ref: 'Contact' }],
    notifyOnMemberJoin: { type: Boolean, default: true },
    notifyOnMemberLeave: { type: Boolean, default: true },
  },
  { _id: false }
);

const TeamSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    color: { type: String, default: '#106ebe' },
    icon: { type: String, default: 'users' },
    memberIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    leaderId: { type: Schema.Types.ObjectId, ref: 'User' },
    settings: { type: TeamSettingsSchema, default: () => ({}) },
    isActive: { type: Boolean, default: true },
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
TeamSchema.index({ organizationId: 1 });
TeamSchema.index({ organizationId: 1, name: 1 }, { unique: true });
TeamSchema.index({ organizationId: 1, isActive: 1 });
TeamSchema.index({ memberIds: 1 });
TeamSchema.index({ leaderId: 1 });

export const TeamModel = mongoose.model<TeamDocument>('Team', TeamSchema);
