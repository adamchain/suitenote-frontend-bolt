import mongoose, { Schema, Document } from 'mongoose';

// Form field definition
export interface FormFieldDefinition {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'email' | 'phone' | 'date' | 'datetime' | 'select' | 'multiselect' | 'checkbox' | 'radio' | 'file' | 'signature';
  required: boolean;
  placeholder?: string;
  helpText?: string;
  defaultValue?: unknown;
  options?: Array<{ value: string; label: string }>;
  validation?: {
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
    pattern?: string;
    allowedMimeTypes?: string[];
    maxFileSizeBytes?: number;
  };
  conditionalOn?: {
    field: string;
    operator: 'equals' | 'not_equals' | 'contains' | 'exists';
    value?: unknown;
  };
  sortOrder: number;
}

// Notification settings interface
export interface FormNotificationSettings {
  enabled: boolean;
  notifyOnSubmission: boolean;
  recipientEmails: string[]; // Additional emails to notify
  notifyFormOwner: boolean; // Notify the user who created the form
  notifyOrgAdmins: boolean; // Notify all org admins
  includeSubmissionData: boolean; // Include form data in email
  customSubject?: string;
  customMessage?: string;
}

// Form schema interface
export interface FormSchemaDoc extends Document {
  organizationId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  category: string; // e.g., 'intake', 'checklist', 'survey', 'consent', 'custom'
  fields: FormFieldDefinition[];
  // Configuration
  allowMultipleSubmissions: boolean;
  requiresAuthentication: boolean;
  submitButtonText: string;
  successMessage: string;
  redirectUrl?: string;
  // Mapping to entities
  mapToContactFields?: Record<string, string>; // fieldKey -> contact attribute path
  createContactOnSubmit: boolean;
  // Workflow integration
  triggerWorkflowTemplateId?: mongoose.Types.ObjectId;
  // Notification settings
  notificationSettings?: FormNotificationSettings;
  createdBy?: mongoose.Types.ObjectId;
  // Versioning
  version: number;
  publishedVersion?: number;
  isPublished: boolean;
  // Status
  isActive: boolean;
  metadata?: Record<string, unknown>;
  // Preview image for social sharing
  previewImageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const FormFieldSchema = new Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    type: {
      type: String,
      required: true,
      enum: [
        'text',
        'textarea',
        'number',
        'email',
        'phone',
        'date',
        'datetime',
        'select',
        'multiselect',
        'checkbox',
        'radio',
        'file',
        'signature',
      ],
    },
    required: { type: Boolean, default: false },
    placeholder: { type: String },
    helpText: { type: String },
    defaultValue: { type: Schema.Types.Mixed },
    options: [
      {
        value: { type: String, required: true },
        label: { type: String, required: true },
      },
    ],
    validation: {
      minLength: { type: Number },
      maxLength: { type: Number },
      min: { type: Number },
      max: { type: Number },
      pattern: { type: String },
      allowedMimeTypes: [{ type: String }],
      maxFileSizeBytes: { type: Number },
    },
    conditionalOn: {
      field: { type: String },
      operator: { type: String, enum: ['equals', 'not_equals', 'contains', 'exists'] },
      value: { type: Schema.Types.Mixed },
    },
    sortOrder: { type: Number, default: 0 },
  },
  { _id: false }
);

const FormSchemaSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    category: {
      type: String,
      required: true,
      enum: ['intake', 'checklist', 'survey', 'consent', 'custom'],
      default: 'custom',
    },
    fields: [FormFieldSchema],
    allowMultipleSubmissions: { type: Boolean, default: true },
    requiresAuthentication: { type: Boolean, default: false },
    submitButtonText: { type: String, default: 'Submit', trim: true },
    successMessage: { type: String, default: 'Thank you for your submission!', trim: true },
    redirectUrl: { type: String, trim: true },
    mapToContactFields: { type: Schema.Types.Mixed },
    createContactOnSubmit: { type: Boolean, default: false },
    triggerWorkflowTemplateId: { type: Schema.Types.ObjectId, ref: 'WorkflowTemplate' },
    notificationSettings: {
      enabled: { type: Boolean, default: true },
      notifyOnSubmission: { type: Boolean, default: true },
      recipientEmails: [{ type: String }],
      notifyFormOwner: { type: Boolean, default: true },
      notifyOrgAdmins: { type: Boolean, default: false },
      includeSubmissionData: { type: Boolean, default: true },
      customSubject: { type: String },
      customMessage: { type: String },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    version: { type: Number, default: 1 },
    publishedVersion: { type: Number },
    isPublished: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
    previewImageUrl: { type: String },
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
FormSchemaSchema.index({ organizationId: 1, name: 1 });
FormSchemaSchema.index({ organizationId: 1, category: 1 });
FormSchemaSchema.index({ organizationId: 1, isPublished: 1, isActive: 1 });

export const FormSchemaModel = mongoose.model<FormSchemaDoc>('FormSchema', FormSchemaSchema);
