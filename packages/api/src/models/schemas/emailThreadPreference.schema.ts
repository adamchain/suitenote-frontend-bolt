import mongoose, { Schema, Document } from 'mongoose';

/**
 * EmailThreadPreference - Stores user-specific preferences for email threads
 * Tracks pinned status, archived status, etc. per user per thread
 */
export interface EmailThreadPreferenceDocument extends Document {
  organizationId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  threadId: string; // Gmail thread ID
  pinned: boolean;
  pinnedAt?: Date;
  archived?: boolean;
  archivedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const emailThreadPreferenceSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    threadId: {
      type: String,
      required: true,
      index: true,
    },
    pinned: {
      type: Boolean,
      default: false,
    },
    pinnedAt: Date,
    archived: {
      type: Boolean,
      default: false,
    },
    archivedAt: Date,
  },
  {
    timestamps: true,
  }
);

// Compound unique index - one preference record per user per thread
emailThreadPreferenceSchema.index({ userId: 1, threadId: 1 }, { unique: true });

// Index for querying pinned threads
emailThreadPreferenceSchema.index({ userId: 1, pinned: 1, pinnedAt: -1 });

export const EmailThreadPreferenceModel = mongoose.model<EmailThreadPreferenceDocument>(
  'EmailThreadPreference',
  emailThreadPreferenceSchema
);
