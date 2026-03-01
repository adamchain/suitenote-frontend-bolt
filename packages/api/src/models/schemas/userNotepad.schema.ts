import mongoose, { Schema, Document } from 'mongoose';

// New folder/note structure
export interface INoteFolder {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface INoteAttachment {
  id: string;
  name: string;
  url: string;
  type: string;
  size: number;
}

export interface INote {
  id: string;
  folderId: string;
  title: string;
  content: string;
  plainText: string;
  attachments: INoteAttachment[];
  createdAt: string;
  updatedAt: string;
}

export interface IUserNotepad extends Document {
  userId: mongoose.Types.ObjectId;
  organizationId: mongoose.Types.ObjectId;
  // New structure
  folders: INoteFolder[];
  notes: INote[];
  // Legacy fields (for migration support)
  tabs?: Array<{
    id: string;
    label: string;
  }>;
  activeTabId?: string;
  content?: Record<string, string>;
  updatedAt: Date;
  createdAt: Date;
}

const UserNotepadSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    // New structure
    folders: [{
      id: { type: String, required: true },
      name: { type: String, required: true },
      createdAt: { type: String },
      updatedAt: { type: String },
    }],
    notes: [{
      id: { type: String, required: true },
      folderId: { type: String, required: true },
      title: { type: String, required: true },
      content: { type: String, default: '' },
      plainText: { type: String, default: '' },
      attachments: [{
        id: { type: String },
        name: { type: String },
        url: { type: String },
        type: { type: String },
        size: { type: Number },
      }],
      createdAt: { type: String },
      updatedAt: { type: String },
    }],
    // Legacy fields (kept for migration)
    tabs: [{
      id: { type: String },
      label: { type: String },
    }],
    activeTabId: {
      type: String,
    },
    content: {
      type: Schema.Types.Mixed,
      default: {},
    },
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

// Each user has one notepad per organization
UserNotepadSchema.index({ userId: 1, organizationId: 1 }, { unique: true });

export const UserNotepad = mongoose.model<IUserNotepad>('UserNotepad', UserNotepadSchema);
