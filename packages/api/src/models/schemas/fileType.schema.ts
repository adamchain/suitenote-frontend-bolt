import mongoose, { Schema, Document } from 'mongoose';
import type { FileTypeConfig } from '@standard/shared';

export interface FileTypeDocument extends Omit<FileTypeConfig, '_id'>, Document {}

const FileTypeSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    requiredForWorkflows: [{ type: String }], // Workflow template names that require this type
    defaultVisibility: {
      type: String,
      required: true,
      enum: ['internal', 'portal_visible'],
      default: 'internal',
    },
    allowedMimeTypes: [{ type: String }], // e.g., ['application/pdf', 'image/*']
    maxFileSizeBytes: { type: Number }, // Optional size limit
    isActive: { type: Boolean, required: true, default: true },
    // E-signature settings
    allowESignature: { type: Boolean, default: false },
    defaultTemplateId: { type: String }, // DocuSeal template ID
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
FileTypeSchema.index({ organizationId: 1 });
FileTypeSchema.index({ organizationId: 1, name: 1 }, { unique: true });
FileTypeSchema.index({ organizationId: 1, isActive: 1 });

export const FileTypeModel = mongoose.model<FileTypeDocument>('FileType', FileTypeSchema);

// Alias for backward compatibility
export const DocumentTypeModel = FileTypeModel;
export type DocumentTypeDocument = FileTypeDocument;
