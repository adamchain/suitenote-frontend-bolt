import mongoose, { Schema, Document } from 'mongoose';
import type { Task } from '@standard/shared';

export interface TaskDocument extends Omit<Task, '_id'>, Document {}

const TaskSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workflowInstanceId: { type: Schema.Types.ObjectId, ref: 'WorkflowInstance' }, // Optional for standalone tasks
    workflowStepId: { type: String }, // Optional for standalone tasks
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'in_progress', 'completed', 'blocked'],
      default: 'pending',
    },
    priority: {
      type: String,
      required: true,
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal',
    },
    tags: {
      type: [String],
      enum: ['urgent', 'follow_up', 'review', 'waiting'],
      default: [],
    },
    dueAt: { type: Date },
    startedAt: { type: Date },
    completedAt: { type: Date },
    completedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    blockedReason: { type: String, trim: true },
    // Subtasks (checklist items)
    subtasks: {
      type: [
        {
          id: { type: String, required: true },
          title: { type: String, required: true, trim: true },
          completed: { type: Boolean, default: false },
          completedAt: { type: Date },
          order: { type: Number, required: true },
        },
      ],
      default: [],
    },
    // Privacy & team settings
    isPrivate: { type: Boolean, default: true }, // Default to private (only assignee/creator can see)
    teamId: { type: Schema.Types.ObjectId, ref: 'Team' },
    // Context links
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact' },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead' },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event' },
    documentId: { type: Schema.Types.ObjectId, ref: 'Document' },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    assetId: { type: Schema.Types.ObjectId, ref: 'Asset' },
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
TaskSchema.index({ organizationId: 1, createdAt: -1 });
TaskSchema.index({ organizationId: 1, assignedTo: 1, status: 1 });
TaskSchema.index({ organizationId: 1, status: 1 });
TaskSchema.index({ organizationId: 1, dueAt: 1, status: 1 });
TaskSchema.index({ organizationId: 1, priority: 1, status: 1 });
TaskSchema.index({ organizationId: 1, tags: 1 });
TaskSchema.index({ organizationId: 1, createdBy: 1 });
TaskSchema.index({ organizationId: 1, teamId: 1 });
TaskSchema.index({ organizationId: 1, isPrivate: 1 });
TaskSchema.index({ workflowInstanceId: 1 });
TaskSchema.index({ contactId: 1 });
TaskSchema.index({ leadId: 1 });

export const TaskModel = mongoose.model<TaskDocument>('Task', TaskSchema);
