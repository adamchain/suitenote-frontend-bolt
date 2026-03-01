import mongoose, { Schema, Document } from 'mongoose';
import type { TaskNote } from '@standard/shared';

export interface TaskNoteDocument extends Omit<TaskNote, '_id'>, Document {}

const TaskNoteSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    taskId: { type: Schema.Types.ObjectId, ref: 'Task', required: true },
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
TaskNoteSchema.index({ organizationId: 1, taskId: 1, createdAt: -1 });
TaskNoteSchema.index({ authorId: 1 });

export const TaskNoteModel = mongoose.model<TaskNoteDocument>('TaskNote', TaskNoteSchema);
