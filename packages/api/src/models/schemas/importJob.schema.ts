import mongoose, { Schema, Document } from 'mongoose';

// Supported entity types for import
export type ImportEntityType =
  | 'contacts'
  | 'leads'
  | 'deals'
  | 'tasks'
  | 'meetings'
  | 'invoices'
  | 'services'
  | 'assets'
  | 'employees'
  | 'custom_module';

// Supported source platforms
export type SourcePlatform =
  | 'salesforce'
  | 'monday'
  | 'hubspot'
  | 'zoho'
  | 'pipedrive'
  | 'asana'
  | 'notion'
  | 'quickbooks'
  | 'csv'
  | 'excel'
  | 'other';

// Import job statuses
export type ImportJobStatus =
  | 'pending'
  | 'validating'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled';

// Field mapping configuration
export interface FieldMappingConfig {
  sourceField: string;
  targetField: string;
  transform?: 'none' | 'date' | 'currency' | 'phone' | 'split' | 'merge' | 'lookup' | 'boolean' | 'email';
  transformConfig?: Record<string, any>;
}

// Validation issue
export interface ValidationIssue {
  row: number;
  field?: string;
  issue: string;
  severity: 'error' | 'warning' | 'info';
  value?: any;
}

// Import error
export interface ImportError {
  row: number;
  message: string;
  field?: string;
  value?: any;
}

// Import options
export interface ImportOptions {
  skipDuplicates?: boolean;
  updateExisting?: boolean;
  duplicateMatchFields?: string[];
  defaultValues?: Record<string, any>;
  validateOnly?: boolean;
  // Entity-specific options
  contactType?: string;
  dealStage?: string;
  taskStatus?: string;
  leadStatus?: string;
  assignToUser?: mongoose.Types.ObjectId;
}

// Validation results
export interface ValidationResults {
  valid: number;
  invalid: number;
  warnings: number;
  issues: ValidationIssue[];
}

export interface ImportJobDocument extends Omit<Document, 'errors'> {
  organizationId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  type: ImportEntityType;
  customModuleId?: mongoose.Types.ObjectId;
  sourcePlatform?: SourcePlatform;
  status: ImportJobStatus;
  totalRecords: number;
  processedRecords: number;
  successCount: number;
  failureCount: number;
  skippedCount: number;
  duplicateCount: number;
  validationResults?: ValidationResults;
  fieldMapping?: Map<string, FieldMappingConfig>;
  options: ImportOptions;
  importErrors: ImportError[];
  data: Array<Record<string, any>>;
  originalFileName?: string;
  fileSize?: number;
  startedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ValidationIssueSchema = new Schema({
  row: { type: Number, required: true },
  field: { type: String },
  issue: { type: String, required: true },
  severity: { type: String, enum: ['error', 'warning', 'info'], required: true },
  value: { type: Schema.Types.Mixed }
}, { _id: false });

const FieldMappingConfigSchema = new Schema({
  sourceField: { type: String, required: true },
  targetField: { type: String, required: true },
  transform: {
    type: String,
    enum: ['none', 'date', 'currency', 'phone', 'split', 'merge', 'lookup', 'boolean', 'email'],
    default: 'none'
  },
  transformConfig: { type: Schema.Types.Mixed }
}, { _id: false });

const ImportJobSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },

    // Entity type being imported
    type: {
      type: String,
      required: true,
      enum: ['contacts', 'leads', 'deals', 'tasks', 'meetings', 'invoices', 'services', 'assets', 'employees', 'custom_module']
    },

    // For custom modules
    customModuleId: { type: Schema.Types.ObjectId, ref: 'CustomModule' },

    // Source platform for better mapping suggestions
    sourcePlatform: {
      type: String,
      enum: ['salesforce', 'monday', 'hubspot', 'zoho', 'pipedrive', 'asana', 'notion', 'quickbooks', 'csv', 'excel', 'other']
    },

    // Status tracking
    status: {
      type: String,
      required: true,
      enum: ['pending', 'validating', 'processing', 'completed', 'failed', 'cancelled'],
      default: 'pending'
    },

    // Progress metrics
    totalRecords: { type: Number, required: true },
    processedRecords: { type: Number, default: 0 },
    successCount: { type: Number, default: 0 },
    failureCount: { type: Number, default: 0 },
    skippedCount: { type: Number, default: 0 },
    duplicateCount: { type: Number, default: 0 },

    // Validation results (pre-import)
    validationResults: {
      valid: { type: Number, default: 0 },
      invalid: { type: Number, default: 0 },
      warnings: { type: Number, default: 0 },
      issues: [ValidationIssueSchema]
    },

    // Field mapping configuration
    fieldMapping: {
      type: Map,
      of: FieldMappingConfigSchema
    },

    // Import options
    options: {
      skipDuplicates: { type: Boolean, default: true },
      updateExisting: { type: Boolean, default: false },
      duplicateMatchFields: [{ type: String }],
      defaultValues: { type: Schema.Types.Mixed },
      validateOnly: { type: Boolean, default: false },
      contactType: { type: String },
      dealStage: { type: String },
      taskStatus: { type: String },
      leadStatus: { type: String },
      assignToUser: { type: Schema.Types.ObjectId, ref: 'User' }
    },

    // Error tracking
    importErrors: [{
      row: { type: Number, required: true },
      message: { type: String, required: true },
      field: { type: String },
      value: { type: Schema.Types.Mixed }
    }],

    // Raw data (excluded from JSON responses)
    data: { type: [Schema.Types.Mixed], required: true },

    // Original file info
    originalFileName: { type: String },
    fileSize: { type: Number },

    // Timestamps
    startedAt: { type: Date },
    completedAt: { type: Date }
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id;
        delete ret.__v;
        // Don't include full data in JSON responses (could be huge)
        delete ret.data;
        return ret;
      }
    }
  }
);

// Indexes for efficient queries
ImportJobSchema.index({ status: 1, createdAt: 1 });
ImportJobSchema.index({ organizationId: 1, createdAt: -1 });
ImportJobSchema.index({ organizationId: 1, type: 1, createdAt: -1 });
ImportJobSchema.index({ organizationId: 1, status: 1 });

// Virtual for progress percentage
ImportJobSchema.virtual('progress').get(function(this: ImportJobDocument) {
  if (this.totalRecords === 0) return 0;
  return Math.round((this.processedRecords / this.totalRecords) * 100);
});

export const ImportJobModel = mongoose.model<ImportJobDocument>('ImportJob', ImportJobSchema);
