import mongoose, { Schema, Document as MongoDocument } from 'mongoose';
import type { Folder } from '@standard/shared';

export interface FolderDocument extends Omit<Folder, '_id'>, MongoDocument {}

const FolderSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    parentId: { type: Schema.Types.ObjectId, ref: 'Folder' },
    color: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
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
FolderSchema.index({ organizationId: 1, parentId: 1 });
FolderSchema.index({ organizationId: 1, name: 1 });
FolderSchema.index({ organizationId: 1, createdAt: -1 });

export const FolderModel = mongoose.model<FolderDocument>('Folder', FolderSchema);
