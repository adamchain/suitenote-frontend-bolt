import mongoose, { Schema, Document } from 'mongoose';
import type { EventTypeConfig, ReminderConfig } from '@standard/shared';

export interface EventTypeDocument extends Omit<EventTypeConfig, '_id'>, Document {}

const ReminderConfigSchema = new Schema(
  {
    channel: { type: String, required: true, enum: ['email', 'sms', 'in_app'] },
    minutesBefore: { type: Number, required: true },
  },
  { _id: false }
);

const EventTypeSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    defaultDuration: { type: Number, required: true }, // minutes
    allowedParticipantTypes: [{ type: String }], // 'internal', 'contact', 'external'
    requiresResource: { type: Boolean, required: true, default: false },
    allowedResourceTypes: [{ type: String }], // 'room', 'vehicle', 'equipment', etc.
    reminderDefaults: [ReminderConfigSchema],
    color: { type: String, trim: true }, // For calendar display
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
EventTypeSchema.index({ organizationId: 1 });
EventTypeSchema.index({ organizationId: 1, name: 1 }, { unique: true });
EventTypeSchema.index({ organizationId: 1, isActive: 1 });

export const EventTypeModel = mongoose.model<EventTypeDocument>('EventType', EventTypeSchema);
