import mongoose, { Schema, Document } from 'mongoose';

export interface InboundEmailDocument extends Document {
  organizationId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId; // Owner of this email (who connected the Gmail account)
  messageId: string; // Gmail message ID or Postmark MessageID
  threadId?: string; // Gmail thread ID for conversation grouping
  from: string;
  fromName?: string;
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  textBody?: string;
  htmlBody?: string;
  strippedTextReply?: string; // Just the reply text without quoted content
  // Link to original outbound message (for threading)
  originalMessageId?: mongoose.Types.ObjectId;
  originalExternalId?: string; // Postmark ID of the original message
  // Contact association
  contactId?: mongoose.Types.ObjectId;
  // Direction: inbound (received) or outbound (sent)
  direction: 'inbound' | 'outbound';
  // Attachments info
  attachments?: {
    name: string;
    contentType: string;
    contentLength: number;
    contentId?: string;
  }[];
  // Status
  status: 'received' | 'processed' | 'failed' | 'sent';
  processedAt?: Date;
  // Actual email timestamp (from Gmail internalDate or Date header)
  receivedAt?: Date;
  // Read tracking
  readAt?: Date;
  readBy?: mongoose.Types.ObjectId;
  // Metadata
  headers?: Record<string, string>;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const inboundEmailSchema = new Schema(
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
    messageId: {
      type: String,
      required: true,
      // Note: unique constraint is handled by compound index below
    },
    threadId: {
      type: String,
      index: true,
    },
    from: {
      type: String,
      required: true,
    },
    fromName: String,
    to: {
      type: String,
      required: true,
    },
    cc: String,
    bcc: String,
    subject: {
      type: String,
      required: true,
    },
    textBody: String,
    htmlBody: String,
    strippedTextReply: String,
    originalMessageId: {
      type: Schema.Types.ObjectId,
      ref: 'Message',
      index: true,
    },
    originalExternalId: {
      type: String,
      index: true,
    },
    contactId: {
      type: Schema.Types.ObjectId,
      ref: 'Contact',
      index: true,
    },
    direction: {
      type: String,
      enum: ['inbound', 'outbound'],
      default: 'inbound',
    },
    attachments: [
      {
        name: String,
        contentType: String,
        contentLength: Number,
        contentId: String,
      },
    ],
    status: {
      type: String,
      enum: ['received', 'processed', 'failed', 'sent'],
      default: 'received',
    },
    processedAt: Date,
    receivedAt: Date, // Actual email timestamp
    readAt: Date,
    readBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    headers: Schema.Types.Mixed,
    metadata: Schema.Types.Mixed,
  },
  {
    timestamps: true,
  }
);

// Indexes
// Compound unique index for upsert operations - must be unique per user+messageId
inboundEmailSchema.index({ userId: 1, messageId: 1 }, { unique: true });
inboundEmailSchema.index({ userId: 1, createdAt: -1 });
inboundEmailSchema.index({ userId: 1, from: 1 });
inboundEmailSchema.index({ userId: 1, contactId: 1, createdAt: -1 });
// Thread index for conversation grouping
inboundEmailSchema.index({ userId: 1, threadId: 1, createdAt: 1 });
// Unread index for fast unread count
inboundEmailSchema.index({ userId: 1, direction: 1, readAt: 1 });
// Keep org-level index for admin queries
inboundEmailSchema.index({ organizationId: 1, createdAt: -1 });

export const InboundEmailModel = mongoose.model<InboundEmailDocument>('InboundEmail', inboundEmailSchema);
