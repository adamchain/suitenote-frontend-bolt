import mongoose, { Schema, Document } from 'mongoose';
import type { Message, MessageChannel } from '@standard/shared';

export interface MessageDocument extends Omit<Message, '_id'>, Document {}

const MessageSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    channel: { type: String, required: true, enum: ['email', 'sms', 'in_app'] },
    // Recipient info
    recipientType: { type: String, required: true, enum: ['contact', 'user', 'external'] },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact' },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    externalEmail: { type: String, trim: true, lowercase: true },
    externalPhone: { type: String, trim: true },
    // Message content
    templateId: { type: Schema.Types.ObjectId, ref: 'MessageTemplate' },
    subject: { type: String, trim: true }, // For email
    body: { type: String, required: true },
    // Delivery tracking
    status: {
      type: String,
      required: true,
      enum: ['pending', 'queued', 'sent', 'delivered', 'failed', 'bounced', 'read'],
      default: 'pending',
    },
    sentAt: { type: Date },
    deliveredAt: { type: Date },
    readAt: { type: Date },
    failedAt: { type: Date },
    failureReason: { type: String, trim: true },
    // External service tracking
    externalId: { type: String, trim: true }, // SendGrid/Twilio message ID
    // Context
    workflowInstanceId: { type: Schema.Types.ObjectId, ref: 'WorkflowInstance' },
    workflowStepId: { type: String },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event' }, // If reminder
    broadcastCampaignId: { type: Schema.Types.ObjectId, ref: 'BroadcastCampaign' },
    // Sender
    sentBy: { type: Schema.Types.ObjectId, ref: 'User' },
    isAutomated: { type: Boolean, required: true, default: false },
    metadata: { type: Schema.Types.Mixed, default: {} },
    // Reply tracking
    hasReply: { type: Boolean, default: false },
    lastReplyAt: { type: Date },
    replyCount: { type: Number, default: 0 },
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
MessageSchema.index({ organizationId: 1, createdAt: -1 });
MessageSchema.index({ organizationId: 1, contactId: 1, createdAt: -1 });
MessageSchema.index({ organizationId: 1, userId: 1, createdAt: -1 });
MessageSchema.index({ organizationId: 1, channel: 1 });
MessageSchema.index({ organizationId: 1, status: 1 });
MessageSchema.index({ workflowInstanceId: 1 });
MessageSchema.index({ eventId: 1 });
MessageSchema.index({ broadcastCampaignId: 1 });
MessageSchema.index({ externalId: 1 });

export const MessageModel = mongoose.model<MessageDocument>('Message', MessageSchema);
