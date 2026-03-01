import mongoose, { Schema, Document, Types } from 'mongoose';
import type { LabelConfig } from '@standard/shared';

export interface LabelConfigDocument extends Document {
  organizationId: Types.ObjectId;
  labels: Map<string, { singular: string; plural: string }>;
  statusLabels: Map<string, Map<string, string>>;
  fieldLabels: Map<string, Map<string, string>>;
  createdAt: Date;
  updatedAt: Date;
}

const LabelConfigSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    // Core entity label overrides
    labels: {
      type: Map,
      of: new Schema(
        {
          singular: { type: String, required: true },
          plural: { type: String, required: true },
        },
        { _id: false }
      ),
      default: {},
    },
    // Status/state label overrides
    statusLabels: {
      type: Map,
      of: {
        type: Map,
        of: String,
      },
      default: {},
    },
    // Field label overrides
    fieldLabels: {
      type: Map,
      of: {
        type: Map,
        of: String,
      },
      default: {},
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id;
        delete ret.__v;
        // Convert Maps to plain objects for JSON serialization
        if (ret.labels instanceof Map) {
          ret.labels = Object.fromEntries(ret.labels);
        }
        if (ret.statusLabels instanceof Map) {
          ret.statusLabels = Object.fromEntries(ret.statusLabels);
        }
        if (ret.fieldLabels instanceof Map) {
          ret.fieldLabels = Object.fromEntries(ret.fieldLabels);
        }
        return ret;
      },
    },
  }
);

// One config per organization
LabelConfigSchema.index({ organizationId: 1 }, { unique: true });

export const LabelConfigModel = mongoose.model<LabelConfigDocument>('LabelConfig', LabelConfigSchema);
