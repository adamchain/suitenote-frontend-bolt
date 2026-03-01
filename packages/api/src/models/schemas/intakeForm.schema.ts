import mongoose, { Schema, Document } from 'mongoose';
import type { IntakeForm, FormField } from '@standard/shared';

export interface IntakeFormDocument extends Omit<IntakeForm, '_id'>, Document {}

const FormFieldSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    type: {
      type: String,
      required: true,
      enum: ['text', 'number', 'email', 'phone', 'date', 'select', 'multiselect', 'checkbox', 'textarea', 'file'],
    },
    required: { type: Boolean, required: true, default: false },
    options: [{ type: String }], // For select/multiselect
    placeholder: { type: String, trim: true },
    helpText: { type: String, trim: true },
    validation: {
      min: { type: Number },
      max: { type: Number },
      minLength: { type: Number },
      maxLength: { type: Number },
      pattern: { type: String },
    },
    order: { type: Number, required: true },
  },
  { _id: false }
);

const IntakeFormSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    fields: [FormFieldSchema],
    isActive: { type: Boolean, required: true, default: true },
    // What happens after form submission
    defaultStageId: { type: Schema.Types.ObjectId, ref: 'PipelineStage' },
    defaultAssignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    notifyUsers: [{ type: Schema.Types.ObjectId, ref: 'User' }], // Users to notify on submission
    notificationEmails: [{ type: String, trim: true }], // Email addresses to notify on submission
    redirectUrl: { type: String, trim: true }, // Optional redirect after submission
    successMessage: { type: String, trim: true, default: 'Thank you for your submission!' },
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
IntakeFormSchema.index({ organizationId: 1 });
IntakeFormSchema.index({ organizationId: 1, name: 1 }, { unique: true });
IntakeFormSchema.index({ organizationId: 1, isActive: 1 });

export const IntakeFormModel = mongoose.model<IntakeFormDocument>('IntakeForm', IntakeFormSchema);
