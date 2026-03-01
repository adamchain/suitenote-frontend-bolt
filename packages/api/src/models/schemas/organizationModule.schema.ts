import mongoose, { Schema, Document } from 'mongoose';
import type { ObjectId } from '@standard/shared';

/**
 * Organization Module - Tracks installed modules per organization
 *
 * This is the source of truth for what software is installed and configured
 * for each tenant. The provisioning system creates these records, and the
 * dashboard/sidebar reads from them to determine what to show.
 */

export type ModuleInstallStatus = 'pending' | 'installing' | 'installed' | 'failed';

export interface OrganizationModule {
  _id: ObjectId;
  organizationId: ObjectId;
  moduleKey: string; // e.g., 'crm', 'tasks', 'contacts', 'portal', 'workflows', 'calendar'
  status: ModuleInstallStatus;
  installedAt?: Date;
  failedAt?: Date;
  failureReason?: string;
  config: Record<string, unknown>; // Module-specific configuration
  // Metadata about what was installed
  seedData?: {
    pipelineStagesCount?: number;
    lifecycleStatesCount?: number;
    eventTypesCount?: number;
    documentTypesCount?: number;
    workflowTemplatesCount?: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface OrganizationModuleDocument extends Omit<OrganizationModule, '_id'>, Document {}

const OrganizationModuleSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    moduleKey: {
      type: String,
      required: true,
      enum: [
        'contacts',
        'crm',
        'tasks',
        'calendar',
        'portal',
        'workflows',
        'files',
        'invoices',
        'assets',
        'reports',
        'messages',
        'emails',
        'signatures',
        'appointments',
        'meetings',
        'forms',
      ],
    },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'installing', 'installed', 'failed'],
      default: 'pending',
    },
    installedAt: { type: Date },
    failedAt: { type: Date },
    failureReason: { type: String },
    config: {
      type: Schema.Types.Mixed,
      default: {},
    },
    seedData: {
      pipelineStagesCount: { type: Number },
      lifecycleStatesCount: { type: Number },
      eventTypesCount: { type: Number },
      documentTypesCount: { type: Number },
      workflowTemplatesCount: { type: Number },
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Compound unique index - one module per organization
OrganizationModuleSchema.index(
  { organizationId: 1, moduleKey: 1 },
  { unique: true }
);

// Index for querying all modules by status
OrganizationModuleSchema.index({ organizationId: 1, status: 1 });

export const OrganizationModuleModel = mongoose.model<OrganizationModuleDocument>(
  'OrganizationModule',
  OrganizationModuleSchema
);
