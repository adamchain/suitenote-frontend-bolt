import mongoose, { Schema, Document } from 'mongoose';
import type { ModuleConfig, CoreModuleId, CustomFieldDefinition, CustomTabDefinition } from '@standard/shared';

export interface ModuleConfigDocument extends Omit<ModuleConfig, '_id'>, Document {}

const CustomFieldOptionSchema = new Schema(
  {
    value: { type: String, required: true },
    label: { type: String, required: true },
    color: { type: String },
  },
  { _id: false }
);

const CustomFieldDefinitionSchema = new Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    type: {
      type: String,
      required: true,
      enum: [
        'text', 'textarea', 'number', 'currency', 'email', 'phone', 'url',
        'date', 'datetime', 'boolean', 'select', 'multiselect',
        'user', 'contact', 'asset', 'file', 'image',
      ],
    },
    required: { type: Boolean, default: false },
    placeholder: { type: String },
    helpText: { type: String },
    options: [CustomFieldOptionSchema],
    min: { type: Number },
    max: { type: Number },
    step: { type: Number },
    minLength: { type: Number },
    maxLength: { type: Number },
    pattern: { type: String },
    showWhen: {
      field: { type: String },
      operator: { type: String, enum: ['equals', 'not_equals', 'contains', 'is_empty', 'is_not_empty'] },
      value: { type: Schema.Types.Mixed },
    },
    sortOrder: { type: Number, default: 0 },
    section: { type: String },
    width: { type: String, enum: ['full', 'half', 'third'], default: 'full' },
  },
  { _id: false }
);

const RelatedConfigSchema = new Schema(
  {
    relatedModuleId: { type: String, required: true },
    relationshipType: { type: String, required: true },
    displayFields: [{ type: String }],
    allowCreate: { type: Boolean, default: false },
    allowLink: { type: Boolean, default: true },
  },
  { _id: false }
);

const CustomTabDefinitionSchema = new Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    icon: { type: String },
    sortOrder: { type: Number, default: 0 },
    enabled: { type: Boolean, default: true },
    type: { type: String, required: true, enum: ['fields', 'related_list', 'activity_log', 'custom'] },
    fieldKeys: [{ type: String }],
    relatedConfig: RelatedConfigSchema,
  },
  { _id: false }
);

const ModuleConfigSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    moduleId: {
      type: String,
      required: true,
      enum: [
        'dashboard', 'emails', 'crm', 'messages', 'tools', 'forms', 'financials',
        'contacts', 'assets', 'tasks', 'calendar', 'files', 'invoices',
        'workflows', 'reports', 'portal', 'appointments', 'signatures', 'meetings',
        'tickets', 'projects'
      ] as CoreModuleId[],
    },
    enabled: { type: Boolean, default: true },
    singularLabel: { type: String, required: true },
    pluralLabel: { type: String, required: true },
    icon: { type: String },
    sortOrder: { type: Number, default: 0 },
    customFields: [CustomFieldDefinitionSchema],
    customTabs: [CustomTabDefinitionSchema],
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
ModuleConfigSchema.index({ organizationId: 1, moduleId: 1 }, { unique: true });
ModuleConfigSchema.index({ organizationId: 1, enabled: 1, sortOrder: 1 });

export const ModuleConfigModel = mongoose.model<ModuleConfigDocument>('ModuleConfig', ModuleConfigSchema);
