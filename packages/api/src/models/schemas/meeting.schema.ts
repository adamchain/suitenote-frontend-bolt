import mongoose, { Schema, Document } from 'mongoose';
import type { Meeting } from '@standard/shared';

export interface MeetingDocument extends Omit<Meeting, '_id'>, Document {}

const MeetingAttendeeSchema = new Schema(
  {
    type: { type: String, required: true, enum: ['user', 'contact', 'external'] },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact' },
    email: { type: String, trim: true },
    name: { type: String, trim: true },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'accepted', 'declined', 'tentative'],
      default: 'pending',
    },
  },
  { _id: false }
);

// Agenda item schema for structured meeting content
const AgendaItemSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    duration: { type: Number }, // estimated minutes
    presenter: { type: Schema.Types.ObjectId, ref: 'User' },
    order: { type: Number, required: true, default: 0 },
    completed: { type: Boolean, default: false },
    notes: { type: String, trim: true },
  },
  { _id: false }
);

// Action item schema for follow-up tasks
const ActionItemSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    assigneeId: { type: Schema.Types.ObjectId, ref: 'User' },
    assigneeName: { type: String, trim: true }, // For external assignees
    dueDate: { type: Date },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: { type: String, enum: ['pending', 'in_progress', 'completed'], default: 'pending' },
    createdAt: { type: Date, default: Date.now },
    completedAt: { type: Date },
  },
  { _id: false }
);

const MeetingSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    startTime: { type: Date }, // Optional for impromptu meetings
    endTime: { type: Date }, // Optional for impromptu meetings
    location: { type: String, trim: true },
    meetingLink: { type: String, trim: true },
    status: {
      type: String,
      required: true,
      enum: ['scheduled', 'in_progress', 'completed', 'cancelled', 'no_show'],
      default: 'scheduled',
    },
    type: {
      type: String,
      required: true,
      enum: ['video_call', 'phone_call', 'in_person', 'other'],
      default: 'video_call',
    },
    hostId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    attendees: { type: [MeetingAttendeeSchema], default: [] },
    // Privacy & team settings
    isPrivate: { type: Boolean, default: false },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team' },
    // Context links
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact' },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead' },
    taskId: { type: Schema.Types.ObjectId, ref: 'Task' },
    // Meeting content - Notion-like structure
    agenda: { type: [AgendaItemSchema], default: [] },
    actionItems: { type: [ActionItemSchema], default: [] },
    notes: { type: String, trim: true },
    summary: { type: String, trim: true }, // AI-generated or manual summary
    reminder: { type: Number }, // minutes before meeting
    isRecurring: { type: Boolean, default: false },
    recurringPattern: { type: String, trim: true },
    // Meeting templates
    templateId: { type: String, trim: true },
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
MeetingSchema.index({ organizationId: 1, createdAt: -1 });
MeetingSchema.index({ organizationId: 1, hostId: 1, status: 1 });
MeetingSchema.index({ organizationId: 1, startTime: 1, endTime: 1 });
MeetingSchema.index({ organizationId: 1, status: 1 });
MeetingSchema.index({ organizationId: 1, teamId: 1 });
MeetingSchema.index({ contactId: 1 });
MeetingSchema.index({ leadId: 1 });
MeetingSchema.index({ 'attendees.userId': 1 });
MeetingSchema.index({ 'attendees.contactId': 1 });

export const MeetingModel = mongoose.model<MeetingDocument>('Meeting', MeetingSchema);
