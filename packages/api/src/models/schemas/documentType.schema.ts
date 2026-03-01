import mongoose, { Schema, Document } from 'mongoose';
import type { DocumentTypeConfig } from '@standard/shared';

export interface DocumentTypeDocument extends Omit<DocumentTypeConfig, '_id'>, Document {}

const DocumentTypeSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    requiredForWorkflows: [{ type: String }], // Workflow template names that require this doc type
    defaultVisibility: {
      type: String,
      required: true,
      enum: ['internal', 'portal_visible'],
      default: 'internal',
    },
    allowedMimeTypes: [{ type: String }], // e.g., ['application/pdf', 'image/*']
    maxFileSizeBytes: { type: Number }, // Optional size limit
    isActive: { type: Boolean, required: true, default: true },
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
DocumentTypeSchema.index({ organizationId: 1 });
DocumentTypeSchema.index({ organizationId: 1, name: 1 }, { unique: true });
DocumentTypeSchema.index({ organizationId: 1, isActive: 1 });

export const DocumentTypeModel = mongoose.model<DocumentTypeDocument>('DocumentType', DocumentTypeSchema);
