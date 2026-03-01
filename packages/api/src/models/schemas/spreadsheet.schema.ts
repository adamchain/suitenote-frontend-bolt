import mongoose, { Schema, Document as MongoDocument } from 'mongoose';

export interface SpreadsheetVersion {
  versionNumber: number;
  data: Record<string, unknown>;
  savedAt: Date;
  savedBy: mongoose.Types.ObjectId;
  changeDescription?: string;
}

export interface SpreadsheetSharing {
  userId: mongoose.Types.ObjectId;
  permission: 'view' | 'edit' | 'admin';
}

export interface SpreadsheetLinkedEntity {
  entityType: string;
  entityId: mongoose.Types.ObjectId;
}

export interface ISpreadsheet {
  organizationId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  folderId?: mongoose.Types.ObjectId; // Folder this spreadsheet belongs to
  data: Record<string, unknown>; // FortuneSheet JSON data
  currentVersion: number;
  versions: SpreadsheetVersion[];
  owner: mongoose.Types.ObjectId;
  visibility: 'internal' | 'portal_visible' | 'shared';
  linkedEntities: SpreadsheetLinkedEntity[];
  sharedWith: SpreadsheetSharing[];
  tags: string[];
  lastModifiedBy?: mongoose.Types.ObjectId;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface SpreadsheetDocument extends ISpreadsheet, MongoDocument {}

const SpreadsheetVersionSchema = new Schema(
  {
    versionNumber: { type: Number, required: true },
    data: { type: Schema.Types.Mixed, required: true },
    savedAt: { type: Date, required: true, default: Date.now },
    savedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    changeDescription: { type: String, trim: true },
  },
  { _id: false }
);

const SpreadsheetSharingSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    permission: { type: String, enum: ['view', 'edit', 'admin'], required: true },
  },
  { _id: false }
);

const SpreadsheetLinkedEntitySchema = new Schema(
  {
    entityType: { type: String, required: true },
    entityId: { type: Schema.Types.ObjectId, required: true },
  },
  { _id: false }
);

const SpreadsheetSchema = new Schema<SpreadsheetDocument>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    folderId: { type: Schema.Types.ObjectId, ref: 'Folder', default: null },

    // FortuneSheet data (current version)
    data: { type: Schema.Types.Mixed, required: true, default: [] },

    // Version tracking
    currentVersion: { type: Number, required: true, default: 1 },
    versions: [SpreadsheetVersionSchema],

    // Ownership & Sharing
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    visibility: {
      type: String,
      enum: ['internal', 'portal_visible', 'shared'],
      default: 'internal',
    },

    // Linked entities (can attach to Contact, Task, etc.)
    linkedEntities: [SpreadsheetLinkedEntitySchema],

    // Sharing settings
    sharedWith: [SpreadsheetSharingSchema],

    // Metadata
    tags: [{ type: String, trim: true }],
    lastModifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Indexes for efficient querying
SpreadsheetSchema.index({ organizationId: 1, createdAt: -1 });
SpreadsheetSchema.index({ organizationId: 1, owner: 1 });
SpreadsheetSchema.index({ organizationId: 1, visibility: 1 });
SpreadsheetSchema.index({ organizationId: 1, folderId: 1 });
SpreadsheetSchema.index({ organizationId: 1, name: 'text', description: 'text' });
SpreadsheetSchema.index({ organizationId: 1, 'linkedEntities.entityId': 1 });
SpreadsheetSchema.index({ organizationId: 1, 'sharedWith.userId': 1 });

export const SpreadsheetModel = mongoose.model<SpreadsheetDocument>('Spreadsheet', SpreadsheetSchema);
