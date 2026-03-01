import mongoose, { Schema, Document } from 'mongoose';
import type { AvailabilityRule, TimeSlot } from '@standard/shared';

export interface AvailabilityRuleDocument extends Omit<AvailabilityRule, '_id'>, Document {}

const TimeSlotSchema = new Schema(
  {
    dayOfWeek: { type: Number, required: true, min: 0, max: 6 }, // 0 = Sunday
    startTime: { type: String, required: true }, // HH:mm format
    endTime: { type: String, required: true }, // HH:mm format
  },
  { _id: false }
);

const AvailabilityRuleSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    // Scope: can apply to location, resource, or user
    locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
    resourceId: { type: Schema.Types.ObjectId, ref: 'Resource' },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    name: { type: String, required: true, trim: true },
    slots: [TimeSlotSchema],
    // Override dates (exceptions)
    excludeDates: [{ type: Date }], // Dates to exclude (holidays, etc.)
    timezone: { type: String, required: true, default: 'America/New_York' },
    isActive: { type: Boolean, required: true, default: true },
    effectiveFrom: { type: Date },
    effectiveTo: { type: Date },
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
AvailabilityRuleSchema.index({ organizationId: 1, locationId: 1 });
AvailabilityRuleSchema.index({ organizationId: 1, resourceId: 1 });
AvailabilityRuleSchema.index({ organizationId: 1, userId: 1 });
AvailabilityRuleSchema.index({ organizationId: 1, isActive: 1 });

export const AvailabilityRuleModel = mongoose.model<AvailabilityRuleDocument>(
  'AvailabilityRule',
  AvailabilityRuleSchema
);
