import mongoose, { Schema, Document } from 'mongoose';
import type { WorkflowTemplate, WorkflowStep, WorkflowTrigger } from '@standard/shared';

export interface WorkflowTemplateDocument extends Omit<WorkflowTemplate, '_id'>, Document {}

const WorkflowTriggerSchema = new Schema(
  {
    type: {
      type: String,
      required: true,
      enum: [
        'manual',
        'scheduled',
        'contact_state_change',
        'contact_created',
        'contact_updated',
        'intake_completed',
        'form_submitted',
        'task_created',
        'task_completed',
        'task_overdue',
        'invoice_created',
        'invoice_paid',
        'invoice_overdue',
        'document_uploaded',
        'document_signed',
        'event_created',
        'event_completed',
        'deal_stage_change',
        'deal_won',
        'deal_lost',
        'custom_field_change',
        'webhook',
        'lead_created',
        'meeting_created',
        'meeting_completed',
      ],
    },
    config: { type: Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const WorkflowStepSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      required: true,
      enum: [
        'create_task',
        'require_document',
        'update_contact_state',
        'schedule_event',
        'send_message',
        'send_document_for_signature',
        'create_and_send_invoice',
        'create_and_send_quote',
        'assign_owner',
        'wait',
        'conditional',
        'invite_to_portal',
        'update_custom_field',
        'add_tag',
        'remove_tag',
        'create_note',
        'webhook',
        'update_deal_stage',
        'create_deal',
        'send_sms',
        'create_calendar_event',
        'delay_until',
        'split_test',
        'go_to_step',
      ],
    },
    config: { type: Schema.Types.Mixed, required: true },
    order: { type: Number, required: true },
    execution: {
      type: String,
      enum: ['auto', 'manual'],
      default: 'manual',
    },
  },
  { _id: false }
);

const WorkflowTemplateSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    trigger: { type: WorkflowTriggerSchema, required: true },
    allowedSubjectTypes: [{ type: String, required: true }], // 'contact', 'lead', 'asset', etc.
    steps: [WorkflowStepSchema],
    version: { type: Number, required: true, default: 1 },
    isActive: { type: Boolean, required: true, default: true },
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
WorkflowTemplateSchema.index({ organizationId: 1 });
WorkflowTemplateSchema.index({ organizationId: 1, name: 1 }, { unique: true });
WorkflowTemplateSchema.index({ organizationId: 1, isActive: 1 });
WorkflowTemplateSchema.index({ organizationId: 1, 'trigger.type': 1 });

export const WorkflowTemplateModel = mongoose.model<WorkflowTemplateDocument>(
  'WorkflowTemplate',
  WorkflowTemplateSchema
);
