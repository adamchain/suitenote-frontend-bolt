import mongoose, { Schema, Document } from 'mongoose';
import type { LeadNote } from '@standard/shared';

export interface LeadNoteDocument extends Omit<LeadNote, '_id'>, Document {}

const LeadNoteSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead', required: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, trim: true },
    isStarred: { type: Boolean, default: false },
    isCompleted: { type: Boolean, default: false },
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
LeadNoteSchema.index({ organizationId: 1, leadId: 1, createdAt: -1 });
LeadNoteSchema.index({ authorId: 1 });

export const LeadNoteModel = mongoose.model<LeadNoteDocument>('LeadNote', LeadNoteSchema);
