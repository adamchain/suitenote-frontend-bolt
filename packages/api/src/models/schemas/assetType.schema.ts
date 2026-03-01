import mongoose, { Schema, Document } from 'mongoose';
import type { AssetType } from '@standard/shared';

export interface AssetTypeDocument extends Omit<AssetType, '_id'>, Document {}

const AssetTypeSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true }, // e.g., "Rental Unit", "Vehicle", "Equipment"
    description: { type: String, trim: true },
    // Industry-specific labels
    singularLabel: { type: String, required: true, trim: true }, // e.g., "Unit", "Vehicle", "Room"
    pluralLabel: { type: String, required: true, trim: true }, // e.g., "Units", "Vehicles", "Rooms"
    // Custom attributes schema (fields specific to this asset type)
    attributeSchema: [
      {
        key: { type: String, required: true },
        label: { type: String, required: true },
        type: {
          type: String,
          required: true,
          enum: ['text', 'number', 'boolean', 'date', 'select'],
        },
        required: { type: Boolean, default: false },
        options: [{ type: String }], // For select type
        defaultValue: { type: Schema.Types.Mixed },
      },
    ],
    // Scheduling integration
    isSchedulable: { type: Boolean, default: false }, // Can be booked/scheduled
    defaultDuration: { type: Number }, // Default booking duration in minutes
    // Inventory tracking
    trackInventory: { type: Boolean, default: false }, // Track quantities
    // Visual
    color: { type: String, default: '#6366f1' },
    icon: { type: String },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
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
AssetTypeSchema.index({ organizationId: 1, name: 1 }, { unique: true });
AssetTypeSchema.index({ organizationId: 1, isActive: 1, sortOrder: 1 });

export const AssetTypeModel = mongoose.model<AssetTypeDocument>('AssetType', AssetTypeSchema);
