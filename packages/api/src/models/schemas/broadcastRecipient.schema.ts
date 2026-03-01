import mongoose, { Schema, Document } from 'mongoose';

// Individual recipient tracking for a broadcast
export interface BroadcastRecipientDoc extends Document {
  organizationId: mongoose.Types.ObjectId;
  campaignId: mongoose.Types.ObjectId;
  contactId: mongoose.Types.ObjectId;
  email: string;
  // Personalization data snapshot
  firstName?: string;
  lastName?: string;
  // Status tracking
  status: 'pending' | 'sent' | 'delivered' | 'opened' | 'clicked' | 'failed' | 'bounced' | 'unsubscribed';
  // Message reference
  messageId?: mongoose.Types.ObjectId;
  externalId?: string; // SendGrid message ID
  // Timestamps
  sentAt?: Date;
  deliveredAt?: Date;
  openedAt?: Date;
  clickedAt?: Date;
  failedAt?: Date;
  failureReason?: string;
  // Tracking
  openCount: number;
  clickCount: number;
  clickedLinks?: string[];
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const BroadcastRecipientSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    campaignId: { type: Schema.Types.ObjectId, ref: 'BroadcastCampaign', required: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    firstName: { type: String },
    lastName: { type: String },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'sent', 'delivered', 'opened', 'clicked', 'failed', 'bounced', 'unsubscribed'],
      default: 'pending',
    },
    messageId: { type: Schema.Types.ObjectId, ref: 'Message' },
    externalId: { type: String },
    sentAt: { type: Date },
    deliveredAt: { type: Date },
    openedAt: { type: Date },
    clickedAt: { type: Date },
    failedAt: { type: Date },
    failureReason: { type: String },
    openCount: { type: Number, default: 0 },
    clickCount: { type: Number, default: 0 },
    clickedLinks: [{ type: String }],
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
BroadcastRecipientSchema.index({ organizationId: 1, campaignId: 1 });
BroadcastRecipientSchema.index({ campaignId: 1, status: 1 });
BroadcastRecipientSchema.index({ campaignId: 1, contactId: 1 }, { unique: true });
BroadcastRecipientSchema.index({ externalId: 1 });

export const BroadcastRecipientModel = mongoose.model<BroadcastRecipientDoc>(
  'BroadcastRecipient',
  BroadcastRecipientSchema
);
