import mongoose, { Schema, Document } from 'mongoose';
import type { MessageTemplate, MessageChannel } from '@standard/shared';

export interface MessageTemplateDocument extends Omit<MessageTemplate, '_id'>, Document {}

const MessageTemplateSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    channel: { type: String, required: true, enum: ['email', 'sms', 'in_app'] },
    subject: { type: String, trim: true }, // For email
    body: { type: String, required: true },
    variables: [{ type: String }], // e.g., ['{{firstName}}', '{{appointmentDate}}']
    isActive: { type: Boolean, required: true, default: true },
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
MessageTemplateSchema.index({ organizationId: 1 });
MessageTemplateSchema.index({ organizationId: 1, name: 1 }, { unique: true });
MessageTemplateSchema.index({ organizationId: 1, channel: 1 });
MessageTemplateSchema.index({ organizationId: 1, isActive: 1 });

export const MessageTemplateModel = mongoose.model<MessageTemplateDocument>(
  'MessageTemplate',
  MessageTemplateSchema
);
