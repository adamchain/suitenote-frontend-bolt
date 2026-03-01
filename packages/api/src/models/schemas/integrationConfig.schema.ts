import mongoose, { Schema, Document } from 'mongoose';

export type IntegrationProvider = 'stripe' | 'authorize_net' | 'sendgrid' | 'twilio' | 'google_calendar' | 'outlook_calendar' | 'docuseal';
export type IntegrationStatus = 'active' | 'disabled' | 'error' | 'pending_setup';

export interface IntegrationConfigDoc extends Document {
  organizationId: mongoose.Types.ObjectId;
  provider: IntegrationProvider;
  status: IntegrationStatus;
  // Encrypted credentials (in production, use proper encryption)
  credentials: Record<string, unknown>;
  // Scopes/permissions granted
  scope: string[];
  // Provider-specific settings
  settings: Record<string, unknown>;
  // Sync tracking
  lastSyncAt?: Date;
  lastSyncStatus?: 'success' | 'partial' | 'failed';
  lastSyncError?: string;
  // Connection info
  connectedAt?: Date;
  connectedBy?: mongoose.Types.ObjectId;
  // Error tracking
  errorCount: number;
  lastErrorAt?: Date;
  lastError?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const IntegrationConfigSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    provider: {
      type: String,
      required: true,
      enum: ['stripe', 'authorize_net', 'sendgrid', 'twilio', 'google_calendar', 'outlook_calendar', 'docuseal'],
    },
    status: {
      type: String,
      required: true,
      enum: ['active', 'disabled', 'error', 'pending_setup'],
      default: 'pending_setup',
    },
    credentials: { type: Schema.Types.Mixed, default: {} },
    scope: [{ type: String }],
    settings: { type: Schema.Types.Mixed, default: {} },
    lastSyncAt: { type: Date },
    lastSyncStatus: {
      type: String,
      enum: ['success', 'partial', 'failed'],
    },
    lastSyncError: { type: String },
    connectedAt: { type: Date },
    connectedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    errorCount: { type: Number, default: 0 },
    lastErrorAt: { type: Date },
    lastError: { type: String },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id;
        delete ret.__v;
        // Never expose credentials
        delete ret.credentials;
        return ret;
      },
    },
  }
);

// Indexes
IntegrationConfigSchema.index({ organizationId: 1, provider: 1 }, { unique: true });
IntegrationConfigSchema.index({ organizationId: 1, status: 1 });

export const IntegrationConfigModel = mongoose.model<IntegrationConfigDoc>(
  'IntegrationConfig',
  IntegrationConfigSchema
);
