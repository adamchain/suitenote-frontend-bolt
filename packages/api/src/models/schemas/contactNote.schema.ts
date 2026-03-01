import mongoose, { Schema, Document } from 'mongoose';
import type { ContactNote } from '@standard/shared';

export interface ContactNoteDocument extends Omit<ContactNote, '_id'>, Document {}

const ContactNoteSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, trim: true },
    isInternal: { type: Boolean, required: true, default: true }, // Internal notes not visible to portal users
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
ContactNoteSchema.index({ organizationId: 1, contactId: 1, createdAt: -1 });
ContactNoteSchema.index({ authorId: 1 });

export const ContactNoteModel = mongoose.model<ContactNoteDocument>('ContactNote', ContactNoteSchema);
