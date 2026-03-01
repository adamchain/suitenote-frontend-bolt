import mongoose, { Schema, Document } from 'mongoose';
import type { DocuSealTemplate } from '@standard/shared';

export interface DocuSealTemplateDocument extends Omit<DocuSealTemplate, '_id'>, Document {}

const DocuSealTemplateFieldSchema = new Schema(
  {
    name: { type: String, required: true },
    type: {
      type: String,
      required: true,
      enum: ['text', 'signature', 'initials', 'date', 'checkbox', 'image', 'stamp'],
    },
    role: { type: String, required: true },
    required: { type: Boolean, default: true },
  },
  { _id: false }
);

const DocuSealTemplateSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    docusealId: { type: Number, required: true }, // DocuSeal's template ID
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    sourceFileId: { type: Schema.Types.ObjectId, ref: 'File' }, // Original file used to create template
    roles: [{ type: String }], // Signer roles defined in template
    fields: [DocuSealTemplateFieldSchema],
    isActive: { type: Boolean, default: true },
    createdFromPdf: { type: Boolean, default: false },
    previewUrl: { type: String },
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
DocuSealTemplateSchema.index({ organizationId: 1 });
DocuSealTemplateSchema.index({ organizationId: 1, docusealId: 1 }, { unique: true });
DocuSealTemplateSchema.index({ organizationId: 1, isActive: 1 });
DocuSealTemplateSchema.index({ sourceFileId: 1 });

export const DocuSealTemplateModel = mongoose.model<DocuSealTemplateDocument>(
  'DocuSealTemplate',
  DocuSealTemplateSchema
);
