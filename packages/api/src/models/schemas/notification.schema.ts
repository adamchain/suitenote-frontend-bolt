import mongoose, { Schema, Document } from 'mongoose';
import type { NotificationType } from './notificationPreference.schema';

// In-app notification record
export interface Notification {
  _id: string;
  organizationId: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  // Link to related entity
  entityType?: string; // 'contact', 'task', 'invoice', etc.
  entityId?: string;
  // Link to navigate to
  link?: string;
  // Read status
  read: boolean;
  readAt?: Date;
  // Email status (if also sent via email)
  emailSent: boolean;
  emailSentAt?: Date;
  // Actor who triggered the notification (optional)
  triggeredBy?: string; // userId
  // Metadata for additional context
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotificationDocument extends Omit<Notification, '_id'>, Document {}

const NotificationSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    entityType: { type: String, trim: true },
    entityId: { type: Schema.Types.ObjectId },
    link: { type: String, trim: true },
    read: { type: Boolean, default: false },
    readAt: { type: Date },
    emailSent: { type: Boolean, default: false },
    emailSentAt: { type: Date },
    triggeredBy: { type: Schema.Types.ObjectId, ref: 'User' },
    metadata: { type: Schema.Types.Mixed },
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
NotificationSchema.index({ organizationId: 1 });
NotificationSchema.index({ organizationId: 1, userId: 1 });
NotificationSchema.index({ organizationId: 1, userId: 1, read: 1 });
NotificationSchema.index({ organizationId: 1, userId: 1, createdAt: -1 });
// TTL index to auto-delete old notifications after 90 days
NotificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export const NotificationModel = mongoose.model<NotificationDocument>('Notification', NotificationSchema);
