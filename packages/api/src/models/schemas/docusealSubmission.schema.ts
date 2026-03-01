import mongoose, { Schema, Document } from 'mongoose';
import type { DocuSealSubmission, DocuSealSubmitter } from '@standard/shared';

export interface DocuSealSubmissionDocument extends Omit<DocuSealSubmission, '_id'>, Document {}

const DocuSealSubmitterSchema = new Schema(
  {
    id: { type: Number, required: true }, // DocuSeal submitter ID
    email: { type: String, required: true },
    name: { type: String },
    phone: { type: String },
    role: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'opened', 'sent', 'completed', 'declined'],
      default: 'pending',
    },
    sentAt: { type: Date },
    openedAt: { type: Date },
    completedAt: { type: Date },
    embedSrc: { type: String },
    values: { type: Schema.Types.Mixed },
  },
  { _id: false }
);

const DocuSealSubmissionSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    docusealId: { type: Number, required: true }, // DocuSeal's submission ID
    templateId: { type: Schema.Types.ObjectId, ref: 'DocuSealTemplate', required: true },
    templateName: { type: String }, // Denormalized for display
    docusealTemplateId: { type: Number, required: true },
    fileId: { type: Schema.Types.ObjectId, ref: 'File' }, // Link back to our file
    status: {
      type: String,
      required: true,
      enum: ['pending', 'awaiting', 'completed', 'expired'],
      default: 'pending',
    },
    submitters: [DocuSealSubmitterSchema],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    expireAt: { type: Date },
    completedAt: { type: Date },
    auditLogUrl: { type: String },
    documentUrls: [{ type: String }],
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
DocuSealSubmissionSchema.index({ organizationId: 1 });
DocuSealSubmissionSchema.index({ organizationId: 1, docusealId: 1 }, { unique: true });
DocuSealSubmissionSchema.index({ organizationId: 1, status: 1 });
DocuSealSubmissionSchema.index({ templateId: 1 });
DocuSealSubmissionSchema.index({ fileId: 1 });
DocuSealSubmissionSchema.index({ createdBy: 1 });

export const DocuSealSubmissionModel = mongoose.model<DocuSealSubmissionDocument>(
  'DocuSealSubmission',
  DocuSealSubmissionSchema
);
