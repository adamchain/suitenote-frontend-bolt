import mongoose, { Schema, Document } from 'mongoose';

// Types of notifications that can be configured
export type NotificationType =
  // Contact/CRM notifications
  | 'new_contact'
  | 'contact_state_change'
  | 'contact_assigned'
  // Sales notifications
  | 'new_lead'
  | 'lead_converted'
  | 'deal_won'
  | 'deal_lost'
  // Task notifications
  | 'task_assigned'
  | 'task_due_soon'
  | 'task_overdue'
  | 'task_completed'
  // Calendar notifications
  | 'event_reminder'
  | 'event_cancelled'
  | 'event_rescheduled'
  // Document notifications
  | 'document_uploaded'
  | 'document_signed'
  | 'signature_requested'
  // Financial notifications
  | 'invoice_created'
  | 'invoice_paid'
  | 'invoice_overdue'
  | 'payment_received'
  // Workflow notifications
  | 'workflow_started'
  | 'workflow_step_ready'
  | 'workflow_completed'
  | 'workflow_failed'
  // Chat/Messages notifications
  | 'chat_message_received'
  | 'chat_mention'
  | 'chat_direct_message'
  // Portal notifications
  | 'portal_user_login'
  | 'portal_message_received'
  // System notifications
  | 'daily_digest'
  | 'weekly_report';

// Channel preferences for each notification type
export interface NotificationChannels {
  email: boolean;
  inApp: boolean;
  // Future: push, sms
}

// Individual notification setting
export interface NotificationSetting {
  type: NotificationType;
  enabled: boolean;
  channels: NotificationChannels;
}

// User notification preferences
export interface NotificationPreference {
  _id: string;
  organizationId: string;
  userId: string;
  // Global settings
  globalEmailEnabled: boolean;
  globalInAppEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart?: string; // HH:mm format
  quietHoursEnd?: string; // HH:mm format
  timezone: string;
  // Digest settings
  dailyDigestEnabled: boolean;
  dailyDigestTime: string; // HH:mm format
  weeklyReportEnabled: boolean;
  weeklyReportDay: number; // 0-6, 0 = Sunday
  // Per-notification settings
  settings: NotificationSetting[];
  createdAt: Date;
  updatedAt: Date;
}

export interface NotificationPreferenceDocument extends Omit<NotificationPreference, '_id'>, Document {}

const NotificationChannelsSchema = new Schema(
  {
    email: { type: Boolean, default: true },
    inApp: { type: Boolean, default: true },
  },
  { _id: false }
);

const NotificationSettingSchema = new Schema(
  {
    type: {
      type: String,
      required: true,
      enum: [
        'new_contact', 'contact_state_change', 'contact_assigned',
        'new_lead', 'lead_converted', 'deal_won', 'deal_lost',
        'task_assigned', 'task_due_soon', 'task_overdue', 'task_completed',
        'event_reminder', 'event_cancelled', 'event_rescheduled',
        'document_uploaded', 'document_signed', 'signature_requested',
        'invoice_created', 'invoice_paid', 'invoice_overdue', 'payment_received',
        'workflow_started', 'workflow_step_ready', 'workflow_completed', 'workflow_failed',
        'chat_message_received', 'chat_mention', 'chat_direct_message',
        'portal_user_login', 'portal_message_received',
        'daily_digest', 'weekly_report',
      ],
    },
    enabled: { type: Boolean, default: true },
    channels: { type: NotificationChannelsSchema, default: () => ({}) },
  },
  { _id: false }
);

const NotificationPreferenceSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    globalEmailEnabled: { type: Boolean, default: true },
    globalInAppEnabled: { type: Boolean, default: true },
    quietHoursEnabled: { type: Boolean, default: false },
    quietHoursStart: { type: String }, // HH:mm
    quietHoursEnd: { type: String }, // HH:mm
    timezone: { type: String, default: 'America/New_York' },
    dailyDigestEnabled: { type: Boolean, default: false },
    dailyDigestTime: { type: String, default: '08:00' },
    weeklyReportEnabled: { type: Boolean, default: true },
    weeklyReportDay: { type: Number, default: 1, min: 0, max: 6 }, // Monday
    settings: [NotificationSettingSchema],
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
NotificationPreferenceSchema.index({ organizationId: 1 });
NotificationPreferenceSchema.index({ organizationId: 1, userId: 1 }, { unique: true });

export const NotificationPreferenceModel = mongoose.model<NotificationPreferenceDocument>(
  'NotificationPreference',
  NotificationPreferenceSchema
);

// Default notification settings for new users
export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSetting[] = [
  { type: 'new_contact', enabled: true, channels: { email: false, inApp: true } },
  { type: 'contact_state_change', enabled: true, channels: { email: false, inApp: true } },
  { type: 'contact_assigned', enabled: true, channels: { email: true, inApp: true } },
  { type: 'new_lead', enabled: true, channels: { email: true, inApp: true } },
  { type: 'lead_converted', enabled: true, channels: { email: false, inApp: true } },
  { type: 'deal_won', enabled: true, channels: { email: true, inApp: true } },
  { type: 'deal_lost', enabled: true, channels: { email: false, inApp: true } },
  { type: 'task_assigned', enabled: true, channels: { email: true, inApp: true } },
  { type: 'task_due_soon', enabled: true, channels: { email: true, inApp: true } },
  { type: 'task_overdue', enabled: true, channels: { email: true, inApp: true } },
  { type: 'task_completed', enabled: false, channels: { email: false, inApp: true } },
  { type: 'event_reminder', enabled: true, channels: { email: true, inApp: true } },
  { type: 'event_cancelled', enabled: true, channels: { email: true, inApp: true } },
  { type: 'event_rescheduled', enabled: true, channels: { email: true, inApp: true } },
  { type: 'document_uploaded', enabled: true, channels: { email: false, inApp: true } },
  { type: 'document_signed', enabled: true, channels: { email: true, inApp: true } },
  { type: 'signature_requested', enabled: true, channels: { email: true, inApp: true } },
  { type: 'invoice_created', enabled: false, channels: { email: false, inApp: true } },
  { type: 'invoice_paid', enabled: true, channels: { email: true, inApp: true } },
  { type: 'invoice_overdue', enabled: true, channels: { email: true, inApp: true } },
  { type: 'payment_received', enabled: true, channels: { email: true, inApp: true } },
  { type: 'workflow_started', enabled: false, channels: { email: false, inApp: true } },
  { type: 'workflow_step_ready', enabled: true, channels: { email: true, inApp: true } },
  { type: 'workflow_completed', enabled: true, channels: { email: false, inApp: true } },
  { type: 'workflow_failed', enabled: true, channels: { email: true, inApp: true } },
  { type: 'chat_message_received', enabled: true, channels: { email: true, inApp: true } },
  { type: 'chat_mention', enabled: true, channels: { email: true, inApp: true } },
  { type: 'chat_direct_message', enabled: true, channels: { email: true, inApp: true } },
  { type: 'portal_user_login', enabled: false, channels: { email: false, inApp: true } },
  { type: 'portal_message_received', enabled: true, channels: { email: true, inApp: true } },
  { type: 'daily_digest', enabled: false, channels: { email: true, inApp: false } },
  { type: 'weekly_report', enabled: true, channels: { email: true, inApp: false } },
];
