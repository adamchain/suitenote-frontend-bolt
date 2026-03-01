import mongoose, { Schema, Document as MongoDocument } from 'mongoose';
import type { Document } from '@standard/shared';

export interface DocumentDocument extends Omit<Document, '_id'>, MongoDocument {}

const DocumentVersionSchema = new Schema(
  {
    versionNumber: { type: Number, required: true },
    storagePath: { type: String, required: true }, // GCS path
    fileName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    uploadedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false }
);

const DocumentSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    documentTypeId: { type: Schema.Types.ObjectId, ref: 'DocumentType', required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    // Linked entity (one of these)
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact' },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead' },
    workflowInstanceId: { type: Schema.Types.ObjectId, ref: 'WorkflowInstance' },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event' },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    assetId: { type: Schema.Types.ObjectId, ref: 'Asset' },
    taskId: { type: Schema.Types.ObjectId, ref: 'Task' },
    // Current version info (denormalized for quick access)
    currentVersion: { type: Number, required: true, default: 1 },
    storagePath: { type: String, required: true }, // Current GCS path
    fileName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    // Version history
    versions: [DocumentVersionSchema],
    // Visibility
    visibility: {
      type: String,
      required: true,
      enum: ['internal', 'portal_visible'],
      default: 'internal',
    },
    // Metadata
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    tags: [{ type: String, trim: true }],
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
DocumentSchema.index({ organizationId: 1, createdAt: -1 });
DocumentSchema.index({ organizationId: 1, documentTypeId: 1 });
DocumentSchema.index({ organizationId: 1, visibility: 1 });
DocumentSchema.index({ organizationId: 1, contactId: 1 });
DocumentSchema.index({ organizationId: 1, leadId: 1 });
DocumentSchema.index({ organizationId: 1, workflowInstanceId: 1 });
DocumentSchema.index({ organizationId: 1, eventId: 1 });
DocumentSchema.index({ organizationId: 1, invoiceId: 1 });
DocumentSchema.index({ organizationId: 1, assetId: 1 });
DocumentSchema.index({ organizationId: 1, taskId: 1 });
DocumentSchema.index({ uploadedBy: 1 });
DocumentSchema.index({ organizationId: 1, tags: 1 });
DocumentSchema.index({ organizationId: 1, name: 'text', fileName: 'text' });

export const DocumentModel = mongoose.model<DocumentDocument>('Document', DocumentSchema);
