import mongoose, { Schema, Document } from 'mongoose';

// Audience filter for targeting contacts
export interface AudienceFilter {
  field: string; // e.g., 'contactType', 'lifecycleStatus', 'attributes.city', 'tags'
  operator: 'equals' | 'not_equals' | 'contains' | 'not_contains' | 'in' | 'not_in' | 'exists' | 'not_exists' | 'greater_than' | 'less_than';
  value?: unknown;
}

// Broadcast campaign interface
export interface BroadcastCampaignDoc extends Document {
  organizationId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  channel: 'email'; // Only email in V1
  // Audience targeting
  audienceFilters: AudienceFilter[];
  audiencePreviewCount?: number;
  // Content - either templateId OR inline body
  templateId?: mongoose.Types.ObjectId;
  body?: string; // Inline HTML content (if no template)
  subject?: string; // Override template subject
  // Scheduling
  status: 'draft' | 'scheduled' | 'sending' | 'sent' | 'paused' | 'cancelled';
  scheduledFor?: Date;
  // Execution tracking
  startedAt?: Date;
  completedAt?: Date;
  // Stats
  recipientCount: number;
  sentCount: number;
  deliveredCount: number;
  openedCount: number;
  clickedCount: number;
  failedCount: number;
  bouncedCount: number;
  // Created by
  createdBy: mongoose.Types.ObjectId;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const AudienceFilterSchema = new Schema(
  {
    field: { type: String, required: true },
    operator: {
      type: String,
      required: true,
      enum: [
        'equals',
        'not_equals',
        'contains',
        'not_contains',
        'in',
        'not_in',
        'exists',
        'not_exists',
        'greater_than',
        'less_than',
      ],
    },
    value: { type: Schema.Types.Mixed },
  },
  { _id: false }
);

const BroadcastCampaignSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    channel: {
      type: String,
      required: true,
      enum: ['email'],
      default: 'email',
    },
    audienceFilters: [AudienceFilterSchema],
    audiencePreviewCount: { type: Number },
    templateId: { type: Schema.Types.ObjectId, ref: 'MessageTemplate' },
    body: { type: String }, // Inline HTML content when not using a template
    subject: { type: String, trim: true },
    status: {
      type: String,
      required: true,
      enum: ['draft', 'scheduled', 'sending', 'sent', 'paused', 'cancelled'],
      default: 'draft',
    },
    scheduledFor: { type: Date },
    startedAt: { type: Date },
    completedAt: { type: Date },
    recipientCount: { type: Number, default: 0 },
    sentCount: { type: Number, default: 0 },
    deliveredCount: { type: Number, default: 0 },
    openedCount: { type: Number, default: 0 },
    clickedCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    bouncedCount: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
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
BroadcastCampaignSchema.index({ organizationId: 1, status: 1 });
BroadcastCampaignSchema.index({ organizationId: 1, createdAt: -1 });
BroadcastCampaignSchema.index({ organizationId: 1, scheduledFor: 1, status: 1 });

export const BroadcastCampaignModel = mongoose.model<BroadcastCampaignDoc>(
  'BroadcastCampaign',
  BroadcastCampaignSchema
);
