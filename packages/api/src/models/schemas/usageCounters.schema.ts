import mongoose, { Schema, Document } from 'mongoose';
import type { UsageCounters } from '@standard/shared';

export interface UsageCountersDocument extends Omit<UsageCounters, '_id'>, Document {}

const UsageCountersSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, unique: true },
    emailsSentThisMonth: { type: Number, required: true, default: 0 },
    smsSentThisMonth: { type: Number, required: true, default: 0 },
    storageUsedBytes: { type: Number, required: true, default: 0 },
    activeUsers: { type: Number, required: true, default: 0 },
    contactCount: { type: Number, required: true, default: 0 },
    workflowTemplateCount: { type: Number, required: true, default: 0 },
    monthResetDate: { type: Date, required: true },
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
UsageCountersSchema.index({ organizationId: 1 }, { unique: true });

// Method to check if month should reset
UsageCountersSchema.methods.checkAndResetMonthly = async function () {
  const now = new Date();
  if (now >= this.monthResetDate) {
    // Reset monthly counters
    this.emailsSentThisMonth = 0;
    this.smsSentThisMonth = 0;
    // Set next reset date to first day of next month
    this.monthResetDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    await this.save();
  }
};

export const UsageCountersModel = mongoose.model<UsageCountersDocument>('UsageCounters', UsageCountersSchema);
