import mongoose, { Schema, Document as MongoDocument } from 'mongoose';
import type { File, FileSigner } from '@standard/shared';

export interface FileDocument extends Omit<File, '_id'>, MongoDocument {}

const FileSignerSchema = new Schema(
  {
    email: { type: String, required: true },
    name: { type: String },
    phone: { type: String },
    role: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'opened', 'signed', 'declined'],
      default: 'pending',
    },
    signedAt: { type: Date },
    submitterId: { type: Number },
    embedSrc: { type: String },
  },
  { _id: false }
);

const FileVersionSchema = new Schema(
  {
    versionNumber: { type: Number, required: true },
    storagePath: { type: String, required: true }, // GCS path
    fileName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    uploadedAt: { type: Date, required: true, default: Date.now },
    isSignedVersion: { type: Boolean, default: false },
  },
  { _id: false }
);

const FileSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    fileTypeId: { type: Schema.Types.ObjectId, ref: 'FileType', required: true },
    folderId: { type: Schema.Types.ObjectId, ref: 'Folder' },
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
    projectId: { type: Schema.Types.ObjectId, ref: 'Project' },
    // Current version info (denormalized for quick access)
    currentVersion: { type: Number, required: true, default: 1 },
    storagePath: { type: String, required: true }, // Current GCS path
    fileName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    // Version history
    versions: [FileVersionSchema],
    // Visibility
    visibility: {
      type: String,
      required: true,
      enum: ['internal', 'portal_visible'],
      default: 'internal',
    },
    // E-Signature fields (DocuSeal integration)
    eSignatureStatus: {
      type: String,
      required: true,
      enum: ['none', 'pending', 'awaiting', 'completed', 'declined', 'expired'],
      default: 'none',
    },
    docusealTemplateId: { type: Number },
    docusealSubmissionId: { type: Number },
    signers: [FileSignerSchema],
    sentForSignatureAt: { type: Date },
    sentForSignatureBy: { type: Schema.Types.ObjectId, ref: 'User' },
    signedAt: { type: Date },
    signedDocumentPath: { type: String },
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
FileSchema.index({ organizationId: 1, createdAt: -1 });
FileSchema.index({ organizationId: 1, fileTypeId: 1 });
FileSchema.index({ organizationId: 1, folderId: 1 });
FileSchema.index({ organizationId: 1, visibility: 1 });
FileSchema.index({ organizationId: 1, contactId: 1 });
FileSchema.index({ organizationId: 1, leadId: 1 });
FileSchema.index({ organizationId: 1, workflowInstanceId: 1 });
FileSchema.index({ organizationId: 1, eventId: 1 });
FileSchema.index({ organizationId: 1, invoiceId: 1 });
FileSchema.index({ organizationId: 1, assetId: 1 });
FileSchema.index({ organizationId: 1, taskId: 1 });
FileSchema.index({ organizationId: 1, projectId: 1 });
FileSchema.index({ uploadedBy: 1 });
FileSchema.index({ organizationId: 1, tags: 1 });
FileSchema.index({ organizationId: 1, name: 'text', fileName: 'text' });
FileSchema.index({ organizationId: 1, eSignatureStatus: 1 });
FileSchema.index({ docusealSubmissionId: 1 });

export const FileModel = mongoose.model<FileDocument>('File', FileSchema);

// Also export as DocumentModel for backward compatibility
export const DocumentModel = FileModel;
export type DocumentDocument = FileDocument;
