import mongoose, { Schema, Document } from 'mongoose';
import type { WorkflowInstance, WorkflowStepInstance } from '@standard/shared';

export interface WorkflowInstanceDocument extends Omit<WorkflowInstance, '_id'>, Document {}

const WorkflowStepInstanceSchema = new Schema(
  {
    stepId: { type: String, required: true },
    stepName: { type: String, required: true },
    stepType: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'in_progress', 'completed', 'skipped', 'failed'],
      default: 'pending',
    },
    startedAt: { type: Date },
    completedAt: { type: Date },
    completedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    result: { type: Schema.Types.Mixed }, // Output/result of the step
    error: { type: String }, // Error message if failed
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const WorkflowInstanceSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    templateId: { type: Schema.Types.ObjectId, ref: 'WorkflowTemplate', required: true },
    templateVersion: { type: Number, required: true },
    templateName: { type: String, required: true }, // Denormalized for display
    subjectType: { type: String, required: true }, // 'contact', 'lead', 'asset', etc.
    subjectId: { type: Schema.Types.ObjectId, required: true },
    status: {
      type: String,
      required: true,
      enum: ['active', 'completed', 'cancelled', 'paused', 'failed'],
      default: 'active',
    },
    currentStepIndex: { type: Number, required: true, default: 0 },
    steps: [WorkflowStepInstanceSchema],
    startedAt: { type: Date, required: true, default: Date.now },
    completedAt: { type: Date },
    cancelledAt: { type: Date },
    cancelReason: { type: String, trim: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User' }, // Current owner/assignee
    dueDate: { type: Date },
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
WorkflowInstanceSchema.index({ organizationId: 1, createdAt: -1 });
WorkflowInstanceSchema.index({ organizationId: 1, status: 1 });
WorkflowInstanceSchema.index({ organizationId: 1, templateId: 1 });
WorkflowInstanceSchema.index({ organizationId: 1, subjectType: 1, subjectId: 1 });
WorkflowInstanceSchema.index({ organizationId: 1, ownerId: 1, status: 1 });
WorkflowInstanceSchema.index({ organizationId: 1, dueDate: 1, status: 1 });

export const WorkflowInstanceModel = mongoose.model<WorkflowInstanceDocument>(
  'WorkflowInstance',
  WorkflowInstanceSchema
);
