import mongoose, { Schema, Document } from 'mongoose';
import type { IntakeSubmission } from '@standard/shared';

export interface IntakeSubmissionDocument extends Omit<IntakeSubmission, '_id'>, Document {}

const IntakeSubmissionSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    formId: { type: Schema.Types.ObjectId, ref: 'IntakeForm', required: true },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead' }, // Created lead if applicable
    data: { type: Schema.Types.Mixed, required: true }, // Form field values
    source: {
      ip: { type: String },
      userAgent: { type: String },
      referrer: { type: String },
      utmSource: { type: String },
      utmMedium: { type: String },
      utmCampaign: { type: String },
    },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'processed', 'rejected'],
      default: 'pending',
    },
    processedAt: { type: Date },
    processedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    rejectionReason: { type: String, trim: true },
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
IntakeSubmissionSchema.index({ organizationId: 1, createdAt: -1 });
IntakeSubmissionSchema.index({ organizationId: 1, formId: 1 });
IntakeSubmissionSchema.index({ organizationId: 1, status: 1 });
IntakeSubmissionSchema.index({ leadId: 1 });

export const IntakeSubmissionModel = mongoose.model<IntakeSubmissionDocument>('IntakeSubmission', IntakeSubmissionSchema);
