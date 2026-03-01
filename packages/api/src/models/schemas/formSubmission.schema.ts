import mongoose, { Schema, Document } from 'mongoose';

export interface FormSubmissionDoc extends Document {
  organizationId: mongoose.Types.ObjectId;
  formSchemaId: mongoose.Types.ObjectId;
  formVersion: number;
  // Submitter info
  submittedBy?: mongoose.Types.ObjectId; // User or ExternalUser if authenticated
  submitterType?: 'user' | 'external_user' | 'anonymous';
  contactId?: mongoose.Types.ObjectId; // If mapped to a contact
  // Submission data
  data: Record<string, unknown>;
  // File references (if form has file uploads)
  fileReferences?: Array<{
    fieldKey: string;
    documentId: mongoose.Types.ObjectId;
    fileName: string;
  }>;
  // Status
  status: 'submitted' | 'processing' | 'completed' | 'failed';
  // Workflow tracking
  workflowInstanceId?: mongoose.Types.ObjectId;
  // Processing info
  processedAt?: Date;
  processingError?: string;
  // Source tracking
  ipAddress?: string;
  userAgent?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const FormSubmissionSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    formSchemaId: { type: Schema.Types.ObjectId, ref: 'FormSchema', required: true },
    formVersion: { type: Number, required: true },
    submittedBy: { type: Schema.Types.ObjectId },
    submitterType: {
      type: String,
      enum: ['user', 'external_user', 'anonymous'],
      default: 'anonymous',
    },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact' },
    data: { type: Schema.Types.Mixed, required: true },
    fileReferences: [
      {
        fieldKey: { type: String, required: true },
        documentId: { type: Schema.Types.ObjectId, ref: 'Document', required: true },
        fileName: { type: String, required: true },
      },
    ],
    status: {
      type: String,
      required: true,
      enum: ['submitted', 'processing', 'completed', 'failed'],
      default: 'submitted',
    },
    workflowInstanceId: { type: Schema.Types.ObjectId, ref: 'WorkflowInstance' },
    processedAt: { type: Date },
    processingError: { type: String },
    ipAddress: { type: String },
    userAgent: { type: String },
    referrer: { type: String },
    utmSource: { type: String },
    utmMedium: { type: String },
    utmCampaign: { type: String },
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
FormSubmissionSchema.index({ organizationId: 1, formSchemaId: 1 });
FormSubmissionSchema.index({ organizationId: 1, createdAt: -1 });
FormSubmissionSchema.index({ organizationId: 1, status: 1 });
FormSubmissionSchema.index({ organizationId: 1, contactId: 1 });
FormSubmissionSchema.index({ workflowInstanceId: 1 });

export const FormSubmissionModel = mongoose.model<FormSubmissionDoc>(
  'FormSubmission',
  FormSubmissionSchema
);
