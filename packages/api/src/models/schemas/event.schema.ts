import mongoose, { Schema, Document } from 'mongoose';
import type { Event, EventParticipant, ReminderConfig } from '@standard/shared';

export interface EventDocument extends Omit<Event, '_id'>, Document {}

const EventParticipantSchema = new Schema(
  {
    type: { type: String, required: true, enum: ['internal', 'contact', 'external'] },
    userId: { type: Schema.Types.ObjectId, ref: 'User' }, // For internal
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact' }, // For contact
    externalEmail: { type: String, trim: true, lowercase: true }, // For external
    externalName: { type: String, trim: true }, // For external
    status: {
      type: String,
      required: true,
      enum: ['pending', 'confirmed', 'declined', 'tentative'],
      default: 'pending',
    },
    respondedAt: { type: Date },
  },
  { _id: false }
);

const ReminderSchema = new Schema(
  {
    channel: { type: String, required: true, enum: ['email', 'sms', 'in_app'] },
    minutesBefore: { type: Number, required: true },
  },
  { _id: false }
);

const EventSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workflowInstanceId: { type: Schema.Types.ObjectId, ref: 'WorkflowInstance' },
    workflowStepId: { type: String },
    eventTypeId: { type: Schema.Types.ObjectId, ref: 'EventType' },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
    resourceId: { type: Schema.Types.ObjectId, ref: 'Resource' },
    location: { type: String, trim: true }, // Text location (address, room name, etc.)
    conferenceLink: { type: String, trim: true }, // Video conference link (Google Meet, Zoom, etc.)
    conferenceType: { type: String, enum: ['google_meet', 'zoom', 'teams', 'other'] },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    isAllDay: { type: Boolean, required: true, default: false },
    status: {
      type: String,
      required: true,
      enum: ['scheduled', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show'],
      default: 'scheduled',
    },
    participants: [EventParticipantSchema],
    portalVisible: { type: Boolean, default: true }, // Whether to show in client portal
    reminders: [ReminderSchema],
    remindersSent: [{ type: String }], // Track which reminders have been sent
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    cancelledAt: { type: Date },
    cancelledBy: { type: Schema.Types.ObjectId, ref: 'User' },
    cancelReason: { type: String, trim: true },
    completedAt: { type: Date },
    notes: { type: String, trim: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
    // Google Calendar sync fields
    googleCalendarEventId: { type: String }, // ID of the event in Google Calendar
    googleCalendarSyncedAt: { type: Date }, // Last time this event was synced with Google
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
EventSchema.index({ organizationId: 1, startAt: 1 });
EventSchema.index({ organizationId: 1, endAt: 1 });
EventSchema.index({ organizationId: 1, status: 1 });
EventSchema.index({ organizationId: 1, eventTypeId: 1 });
EventSchema.index({ organizationId: 1, locationId: 1, startAt: 1 });
EventSchema.index({ organizationId: 1, resourceId: 1, startAt: 1 });
EventSchema.index({ organizationId: 1, 'participants.userId': 1, startAt: 1 });
EventSchema.index({ organizationId: 1, 'participants.contactId': 1, startAt: 1 });
EventSchema.index({ workflowInstanceId: 1 });
EventSchema.index({ createdBy: 1 });
EventSchema.index({ organizationId: 1, googleCalendarEventId: 1 });

export const EventModel = mongoose.model<EventDocument>('Event', EventSchema);
