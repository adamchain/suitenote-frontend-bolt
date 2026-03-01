import mongoose, { Schema, Document, Types } from 'mongoose';

export interface GoogleCalendarConnection {
  _id: string;
  organizationId: Types.ObjectId;
  userId: Types.ObjectId; // The user who owns this connection
  email: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  scope: string[];
  calendarId: string; // The Google Calendar ID to sync with (usually 'primary')
  syncEnabled: boolean;
  lastSyncAt?: Date;
  lastSyncToken?: string; // Google's incremental sync token
  webhookChannelId?: string; // For push notifications
  webhookResourceId?: string;
  webhookExpiration?: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface GoogleCalendarConnectionDocument extends Document {
  organizationId: Types.ObjectId;
  userId: Types.ObjectId;
  email: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  scope: string[];
  calendarId: string;
  syncEnabled: boolean;
  lastSyncAt?: Date;
  lastSyncToken?: string;
  webhookChannelId?: string;
  webhookResourceId?: string;
  webhookExpiration?: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const GoogleCalendarConnectionSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    email: { type: String, required: true },
    accessToken: { type: String, required: true },
    refreshToken: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    scope: [{ type: String }],
    calendarId: { type: String, required: true, default: 'primary' },
    syncEnabled: { type: Boolean, default: true },
    lastSyncAt: { type: Date },
    lastSyncToken: { type: String }, // For incremental sync
    webhookChannelId: { type: String },
    webhookResourceId: { type: String },
    webhookExpiration: { type: Date },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = ret._id;
        // Never expose tokens in API responses
        delete ret.accessToken;
        delete ret.refreshToken;
        delete ret.lastSyncToken;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Unique constraint: one connection per user per org
GoogleCalendarConnectionSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
GoogleCalendarConnectionSchema.index({ webhookChannelId: 1 });

export const GoogleCalendarConnectionModel = mongoose.model<GoogleCalendarConnectionDocument>(
  'GoogleCalendarConnection',
  GoogleCalendarConnectionSchema
);
